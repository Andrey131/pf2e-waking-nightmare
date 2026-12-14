import { DEFAULT_SPELL_SLUG } from "./const.js";
import { setting, debug, isActiveGM } from "./util.js";
import {
  applyNightmare,
  nightmareValueForOutcome,
  removeNightmare,
} from "./nightmare.js";

/**
 * Finds the item the save was rolled against. Toolbelt hands us both the
 * origin chat message and the save message, so several fallbacks are used.
 */
async function resolveOriginItem(payload) {
  const direct = payload?.message?.item;
  if (direct?.slug) return direct;

  const flags =
    payload?.rollMessage?.flags?.pf2e ?? payload?.message?.flags?.pf2e ?? {};

  for (const key of ["item", "sourceId"]) {
    const uuid = flags?.origin?.[key] ?? null;
    if (!uuid) continue;
    try {
      const doc = await fromUuid(uuid);
      if (doc?.slug) return doc;
    } catch {
      /* ignore unresolvable uuid */
    }
  }

  return null;
}

/** Clamps an arbitrary value to a sane spell rank, or 0 when it is not one. */
function toRank(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  return Math.clamp(Math.round(numeric), 1, 10);
}

/**
 * The rank the spell was actually cast at, which is what the heightened mental
 * damage scales with.
 *
 * `SpellPF2e#rank` is the authoritative value: it applies `heightenedLevel` for
 * regular spells and auto-heightens focus spells and cantrips to
 * `ceil(actor.level / 2)`. The item's `system.level.value` must NOT be used
 * first - for a focus spell that is always its base rank of 1.
 *
 * Note that pf2e only stores `casting.id` and `casting.tradition` on a spell
 * message, never a rank, so there is usually nothing to read from the card.
 */
function resolveRank(payload, item) {
  const caster = item?.actor ?? payload?.message?.actor ?? null;

  const cast = toRank(
    payload?.message?.flags?.pf2e?.casting?.rank ??
      payload?.rollMessage?.flags?.pf2e?.casting?.rank
  );
  if (cast) return cast;

  // Re-attach a detached copy (chat-message variant, compendium UUID) to its
  // caster so that `SpellPF2e#rank` can auto-heighten it.
  const spell =
    (caster && item?.id ? caster.items?.get?.(item.id) : null) ?? item ?? null;

  if (spell?.actor) {
    const effective = toRank(spell.rank);
    if (effective) return effective;
  }

  // No actor: mirror what the system would compute for an auto-heightened spell.
  if (spell?.isFocusSpell === true || spell?.isCantrip === true) {
    // The level itself must not go through toRank - that clamps to 10, which
    // would turn a level 20 caster into rank 5 instead of rank 10.
    const level = Number(caster?.level ?? caster?.system?.details?.level?.value);
    if (Number.isFinite(level) && level > 0) {
      return Math.clamp(Math.ceil(level / 2), 1, 10);
    }
  }

  // An explicitly heightened spell, then the item's own rank as a last resort.
  return (
    toRank(spell?.system?.location?.heightenedLevel) ||
    toRank(spell?.system?.level?.value) ||
    1
  );
}

export async function handleToolbeltSave(payload, { reroll = false } = {}) {
  if (!setting("enabled")) return;
  if (!isActiveGM()) return;

  const actor = payload?.target?.actor ?? null;
  const outcome = payload?.data?.success ?? null;

  if (!actor || !outcome) {
    debug("Ignoring unusable save payload", payload);
    return;
  }

  const slug = String(setting("spellSlug") || DEFAULT_SPELL_SLUG)
    .trim()
    .toLowerCase();

  const origin = await resolveOriginItem(payload);
  const originSlug = String(origin?.slug ?? "").toLowerCase();

  if (originSlug !== slug) {
    debug("Not our spell", { originSlug, slug });
    return;
  }

  if (reroll) await removeNightmare(actor, "reroll");

  const value = nightmareValueForOutcome(outcome);
  if (!value) {
    debug("Critical success: target is unaffected", { actor: actor.name });
    return;
  }

  const rank = resolveRank(payload, origin);
  debug("Resolved cast rank", {
    actor: actor.name,
    spell: origin?.name ?? null,
    focus: origin?.isFocusSpell === true,
    baseRank: origin?.system?.level?.value ?? null,
    rank,
  });

  await applyNightmare({
    actor,
    value,
    rank,
    casterUuid:
      payload?.message?.actor?.uuid ??
      payload?.rollMessage?.flags?.pf2e?.origin?.actor ??
      null,
    originUuid:
      origin?.uuid ?? payload?.rollMessage?.flags?.pf2e?.origin?.item ?? null,
    applyFright: setting("applyFrightened"),
  });
}
