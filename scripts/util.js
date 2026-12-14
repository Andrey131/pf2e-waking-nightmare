import { MODULE_ID } from "./const.js";

export function setting(key) {
  try {
    return game.settings.get(MODULE_ID, key);
  } catch {
    return undefined;
  }
}

export function debug(...args) {
  if (setting("debug")) console.log(`[${MODULE_ID}]`, ...args);
}

export function info(...args) {
  console.log(`[${MODULE_ID}]`, ...args);
}

export function warn(...args) {
  console.warn(`[${MODULE_ID}]`, ...args);
}

export function error(...args) {
  console.error(`[${MODULE_ID}]`, ...args);
}

/** True only on the single client that is allowed to mutate world state. */
export function isActiveGM() {
  const gm = game.users?.activeGM;
  return !!gm && gm.id === game.user?.id;
}
