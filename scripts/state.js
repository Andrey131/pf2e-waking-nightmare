import { MODULE_ID, FLAG_KEY, EFFECT_SLUG } from "./const.js";

/** The actor's frightened condition item, or null. */
export function getFrightened(actor) {
  if (!actor) return null;
  const viaApi = actor.getCondition?.("frightened") ?? null;
  if (viaApi) return viaApi;
  return (
    actor.itemTypes?.condition?.find(
      (c) => c.slug === "frightened" && c.active !== false
    ) ?? null
  );
}

/** Current visible value of frightened (0 when absent). */
export function frightenedValue(actor) {
  const condition = getFrightened(actor);
  const raw = condition?.system?.value?.value ?? condition?.value ?? 0;
  const value = Number(raw);
  return Number.isFinite(value) ? value : 0;
}

/**
 * The module's rider effect on the actor, or null.
 * Also matches by slug so an effect left over from an earlier build (before
 * the flag scope was fixed) is still found and cleaned up instead of piling up.
 */
export function findNightmareEffect(actor) {
  if (!actor?.items) return null;
  return (
    actor.items.find(
      (item) =>
        item.type === "effect" &&
        (item.getFlag(MODULE_ID, FLAG_KEY) || item.slug === EFFECT_SLUG)
    ) ?? null
  );
}

/** Ledger stored on the rider effect. */
export function readLedger(effect) {
  const raw = effect?.getFlag?.(MODULE_ID, FLAG_KEY);
  return raw && typeof raw === "object" ? raw : null;
}
