import { MODULE_ID, FLAG_KEY, EFFECT_SLUG, EFFECT_IMG } from "./const.js";
import { debug, warn, setting, isActiveGM } from "./util.js";
import {
  getFrightened,
  frightenedValue,
  findNightmareEffect,
  readLedger,
} from "./state.js";

/**
 * Stored verbatim instead of the resolved string: the description is a
 * document field, so a localize() call at creation time would freeze the text
 * in whatever language the creating client happened to use. PF2e resolves
 * @Localize through a global TextEditor enricher, which is why the system
 * itself stores its own conditions this way.
 */
const DESCRIPTION_VALUE = "@Localize[WN.Effect.Description]";

/**
 * Frightened value granted by the spell, by degree of success.
 * Critical success is absent on purpose: the target is unaffected.
 */
export const FRIGHTENED_BY_OUTCOME = Object.freeze({
  success: 1,
  failure: 2,
  criticalFailure: 3,
});

export function nightmareValueForOutcome(outcome) {
  return FRIGHTENED_BY_OUTCOME[outcome] ?? 0;
}

/**
 * Raises frightened to at least `value` and returns the condition item id.
 * Never lowers an existing, stronger frightened: per the rules the condition
 * does not stack, the higher value wins.
 */
export async function raiseFrightened(actor, value) {
  const clamped = Math.min(Math.max(Number(value) || 0, 1), 4);
  const existing = getFrightened(actor);

  if (!existing) {
    await actor.increaseCondition("frightened", { value: clamped, max: 4 });
    return getFrightened(actor)?.id ?? null;
  }

  if (frightenedValue(actor) < clamped) {
    await game.pf2e.ConditionManager.updateConditionValue(
      existing.id,
      actor,
      clamped
    );
  }
  return existing.id;
}

function buildEffectData({
  rank,
  value,
  visible,
  conditionId,
  casterUuid,
  originUuid,
}) {
  const ledger = {
    remaining: value,
    initial: value,
    lastValue: visible,
    conditionId: conditionId ?? null,
    rank,
    caster: casterUuid ?? null,
    origin: originUuid ?? null,
    appliedAt: game.time?.worldTime ?? 0,
  };

  const data = {
    name: game.i18n.localize("WN.Effect.Name"),
    type: "effect",
    img: EFFECT_IMG,
    system: {
      description: { value: DESCRIPTION_VALUE },
      duration: { expiry: null, sustained: false, unit: "unlimited", value: -1 },
      level: { value: rank },
      rules: [],
      start: { initiative: null, value: 0 },
      tokenIcon: { show: true },
      traits: { rarity: "uncommon", value: [] },
      slug: EFFECT_SLUG,
    },
    // Flags must be scoped by module id, otherwise getFlag() cannot find them.
    flags: { [MODULE_ID]: { [FLAG_KEY]: ledger } },
  };

  if (originUuid) {
    data.system.context = {
      origin: { item: originUuid, actor: casterUuid ?? null },
    };
  }

  return data;
}

/**
 * Applies the spell's state to a target: optional frightened, plus the rider
 * effect that enables the extra mental damage.
 */
export async function applyNightmare({
  actor,
  value,
  rank,
  casterUuid,
  originUuid,
  applyFright = true,
}) {
  if (!actor) return;

  const conditionId = applyFright
    ? await raiseFrightened(actor, value)
    : (getFrightened(actor)?.id ?? null);

  const visible = frightenedValue(actor);

  // A second application refreshes the entry rather than stacking effects.
  const existing = findNightmareEffect(actor);
  if (existing) await existing.delete();

  const data = buildEffectData({
    rank,
    value,
    visible,
    conditionId,
    casterUuid,
    originUuid,
  });

  await actor.createEmbeddedDocuments("Item", [data]);

  debug("Applied", {
    actor: actor.name,
    value,
    rank,
    visible,
    conditionId,
  });
}

/** Removes the rider effect only. Never touches the frightened condition. */
export async function removeNightmare(actor, reason = "") {
  const effect = findNightmareEffect(actor);
  if (!effect) return;
  debug("Removing rider effect", { actor: actor?.name, reason });
  try {
    await effect.delete();
  } catch (err) {
    warn("Failed to remove rider effect", err);
  }
}

/**
 * Counts the decrement against the spell's own share of frightened.
 * Driven by observed changes, so it stays correct when another module
 * (PF2e Workbench) does the decrementing, when the condition is locked and
 * never decreases, or when some effect makes it drop by 2 per turn.
 */
export async function onFrightenedUpdated(actor, condition) {
  const effect = findNightmareEffect(actor);
  if (!effect) return;

  const ledger = readLedger(effect);
  if (!ledger) return;

  if (ledger.conditionId && condition.id !== ledger.conditionId) return;

  const current = Number(condition?.system?.value?.value);
  if (!Number.isFinite(current)) return;

  const last = Number.isFinite(ledger.lastValue) ? ledger.lastValue : current;
  const delta = last - current;

  let remaining = Number.isFinite(ledger.remaining)
    ? ledger.remaining
    : ledger.initial;

  if (delta > 0) remaining = Math.max(0, remaining - delta);

  if (remaining <= 0) {
    // If the condition is being held by another effect (a floor such as a
    // bard composition, or a granted/locked condition), the spell's fear has
    // not really run out - it simply cannot decrease any further. Keep the
    // rider until that effect goes away and the condition is removed.
    if (condition.isLocked === true) {
      await effect.setFlag(MODULE_ID, FLAG_KEY, {
        ...ledger,
        conditionId: ledger.conditionId ?? condition.id,
        remaining: 0,
        lastValue: current,
      });
      debug("Spell's share is spent but fear is held by an effect; keeping rider", {
        actor: actor.name,
      });
      return;
    }

    await removeNightmare(actor, "spell's frightened has run out");
    return;
  }

  if (current !== last || !ledger.conditionId) {
    await effect.setFlag(MODULE_ID, FLAG_KEY, {
      ...ledger,
      conditionId: ledger.conditionId ?? condition.id,
      remaining,
      lastValue: current,
    });
    debug("Ledger updated", { actor: actor.name, remaining, current });
  }
}

/** Frightened disappeared entirely, so the rider goes with it. */
export async function onFrightenedDeleted(actor, condition) {
  const effect = findNightmareEffect(actor);
  if (!effect) return;

  const ledger = readLedger(effect);
  if (ledger?.conditionId && condition?.id !== ledger.conditionId) return;

  await removeNightmare(actor, "frightened was removed");
}

/**
 * A different frightened instance appeared while ours was tracked, i.e. the
 * fear was removed and re-applied. Treated as the spell's fear having ended.
 */
export async function onFrightenedCreated(actor, condition) {
  const effect = findNightmareEffect(actor);
  if (!effect) return;

  const ledger = readLedger(effect);
  if (!ledger) return;

  // No condition was bound yet (the spell's frightened had not been applied
  // when the rider was created): adopt the instance that just appeared.
  if (!ledger.conditionId) {
    const current = Number(condition?.system?.value?.value);
    await effect.setFlag(MODULE_ID, FLAG_KEY, {
      ...ledger,
      conditionId: condition.id,
      lastValue: Number.isFinite(current) ? current : ledger.lastValue,
    });
    debug("Bound to frightened condition", { actor: actor.name });
    return;
  }

  if (condition.id === ledger.conditionId) return;

  // Another source opened its own frightened instance (for example a bard
  // composition that holds fear at a floor). While ours still exists we keep
  // tracking ours and ignore the newcomer.
  if (actor.items.get(ledger.conditionId)) {
    debug("Second frightened instance appeared; keeping the tracked one", {
      actor: actor.name,
      tracked: ledger.conditionId,
      newcomer: condition.id,
    });
    return;
  }

  await removeNightmare(actor, "frightened was removed and re-applied");
}

/**
 * Effects keep the language they were created in: the name is a plain string
 * field, and builds before 1.1.4 also baked the description. Rewrites both to
 * the language of the client running this, so switching Foundry's language does
 * not leave mixed text behind on effects that already exist.
 *
 * Only the name needs this from now on - the description is stored as a
 * @Localize directive and is resolved per client at render time.
 */
export async function refreshEffectText() {
  if (!isActiveGM() || !setting("enabled")) return;

  const name = game.i18n.localize("WN.Effect.Name");

  for (const actor of game.actors ?? []) {
    const updates = [];

    for (const item of actor.items ?? []) {
      if (item.type !== "effect") continue;
      if (!item.getFlag(MODULE_ID, FLAG_KEY) && item.slug !== EFFECT_SLUG) {
        continue;
      }

      const update = { _id: item.id };
      let changed = false;

      if (item.name !== name) {
        update.name = name;
        changed = true;
      }

      if ((item.system?.description?.value ?? "") !== DESCRIPTION_VALUE) {
        update["system.description.value"] = DESCRIPTION_VALUE;
        changed = true;
      }

      if (changed) updates.push(update);
    }

    if (updates.length === 0) continue;

    try {
      await actor.updateEmbeddedDocuments("Item", updates);
      debug("Refreshed effect text", {
        actor: actor.name,
        count: updates.length,
      });
    } catch (err) {
      warn("Failed to refresh effect text", { actor: actor?.name, err });
    }
  }
}
