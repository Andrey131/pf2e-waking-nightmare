import { MODULE_ID } from "./const.js";
import { setting, debug, warn } from "./util.js";
import { findNightmareEffect, readLedger } from "./state.js";

/**
 * Extra damage is offered as a normal damage modifier inside the system's own
 * damage-roll dialog ("+1 mental" with a checkbox). Everything downstream -
 * the roll formula, the chat card, the Apply Damage buttons, resistances,
 * immunities and weaknesses - is then produced by the PF2e system itself, so
 * the module never has to touch an already built DamageRoll.
 *
 * This replaces the earlier approach of mutating the roll after it existed,
 * which corrupted the damage card and hid the Apply Damage buttons.
 */

const DAMAGE_TYPE = "mental";
const MODIFIER_SLUG = "waking-nightmare";
const DIALOG_TEMPLATE = "damage-modifier-dialog.hbs";

let registered = false;

/* -------------------------------------------------------------------------- */
/*  Detection                                                                  */
/* -------------------------------------------------------------------------- */

/** True for the PF2e damage-roll modifier dialog. */
function isDamageDialog(app) {
  const template = app?.options?.template;
  if (typeof template === "string" && template.includes(DIALOG_TEMPLATE)) {
    return true;
  }
  // Fallback in case a future system version stops declaring the template on
  // defaultOptions. The class is exposed under its own name.
  return app?.constructor?.name === "DamageModifierDialog";
}

/**
 * The spell only works on Strikes ("each time it's hit by a Strike"), so the
 * option is limited to attack damage rolls whose origin item is a weapon or a
 * natural (melee) attack. Spell attack rolls are excluded on purpose.
 */
function isStrikeRoll(context) {
  if (!context) return false;
  if (context.sourceType !== "attack") return false;

  // Be permissive when the origin item cannot be resolved: a missing bonus is
  // far worse than a checkbox the GM can simply untick.
  const item = context.self?.item ?? null;
  if (!item || typeof item.isOfType !== "function") return true;
  return item.isOfType("weapon", "melee");
}

function isEligibleRoll(context) {
  if (!context) return false;
  if (context.type && context.type !== "damage-roll") return false;
  return isStrikeRoll(context);
}

/* -------------------------------------------------------------------------- */
/*  Data                                                                       */
/* -------------------------------------------------------------------------- */

function targetActor(context) {
  const direct = context?.target?.actor ?? null;
  if (direct) return direct;

  const unresolved = context?.unresolved?.target?.actor ?? null;
  if (unresolved) return unresolved;

  return game.user?.targets?.first()?.actor ?? null;
}

/**
 * Amount of the extra damage: the rank the spell was cast at, because of
 * "Heightened (+1) The mental damage increases by 1." A focus spell is
 * auto-heightened to ceil(caster level / 2), so a level 9 cleric deals 5.
 * The rank is captured when the save is rolled and kept in the effect ledger,
 * so it does not drift if the caster levels up mid-duration.
 */
function nightmareBonus(actor) {
  const effect = findNightmareEffect(actor);
  if (!effect) return 0;

  const ledger = readLedger(effect);
  if (!ledger) return 0;

  const rank = Number(ledger.rank);
  const amount = Number.isFinite(rank) && rank > 0 ? Math.round(rank) : 1;
  return Math.clamp(amount, 1, 10);
}

/* -------------------------------------------------------------------------- */
/*  Injection                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Adds the bonus to `app.formulaData` before the dialog renders. The dialog's
 * own checkbox handler flips `ignored`/`enabled` on that very object, and the
 * system calls `createDamageFormula(formulaData)` once the dialog resolves -
 * so a modifier pushed here behaves exactly like a native one.
 */
function injectModifier(app) {
  const formulaData = app?.formulaData;
  if (!formulaData || !Array.isArray(formulaData.modifiers)) return;

  // Re-renders (every checkbox click re-renders) must not stack copies, and an
  // unchecked entry must stay unchecked.
  if (formulaData.modifiers.some((m) => m?.slug === MODIFIER_SLUG)) return;

  if (!setting("enabled") || !setting("damage")) return;

  const context = app.context ?? null;
  if (!isEligibleRoll(context)) return;

  const actor = targetActor(context);
  if (!actor) return;

  const amount = nightmareBonus(actor);
  if (amount <= 0) return;

  const Modifier = game.pf2e?.Modifier;
  if (typeof Modifier !== "function") {
    warn("game.pf2e.Modifier is unavailable; cannot offer the extra damage.");
    return;
  }

  formulaData.modifiers.push(
    new Modifier({
      slug: MODIFIER_SLUG,
      label: game.i18n.localize("WN.Damage.Label"),
      modifier: amount,
      type: "untyped",
      damageType: DAMAGE_TYPE,
      // System flag for "add this, but do not multiply it on a critical hit"
      // (the internal DONT_DOUBLE_ON_CRIT value). On a crit the formula becomes
      // something like `(2 * (2d6 + 4))[slashing], 1[mental]` - the mental part
      // stays flat. `null` would mean "double on crit".
      critical: false,
      enabled: true,
      ignored: false,
    })
  );

  debug("Extra mental damage offered in the damage dialog", {
    actor: actor.name,
    amount,
  });
}

/* -------------------------------------------------------------------------- */
/*  Registration                                                               */
/* -------------------------------------------------------------------------- */

export function registerDamageHook() {
  if (registered) return;

  const AppV1 = foundry.appv1?.api?.Application;
  if (!AppV1?.prototype?._render) {
    warn("Application#_render is unavailable; extra damage will not work.");
    return;
  }

  const run = (app) => {
    try {
      if (isDamageDialog(app)) injectModifier(app);
    } catch (err) {
      warn("Extra damage injection failed", err);
    }
  };

  const path = "foundry.appv1.api.Application.prototype._render";
  const libWrapper = globalThis.libWrapper;

  if (game.modules.get("lib-wrapper")?.active && libWrapper?.register) {
    libWrapper.register(
      MODULE_ID,
      path,
      function (wrapped, ...args) {
        run(this);
        return wrapped(...args);
      },
      "WRAPPER"
    );
  } else {
    const proto = AppV1.prototype;
    const original = proto._render;
    proto._render = function (...args) {
      run(this);
      return original.apply(this, args);
    };
  }

  registered = true;
  debug("Damage dialog hook registered");
}
