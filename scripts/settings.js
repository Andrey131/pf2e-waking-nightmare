import { MODULE_ID, DEFAULT_SPELL_SLUG } from "./const.js";

export function registerSettings() {
  game.settings.register(MODULE_ID, "enabled", {
    name: "WN.Settings.Enabled.Name",
    hint: "WN.Settings.Enabled.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(MODULE_ID, "applyFrightened", {
    name: "WN.Settings.ApplyFrightened.Name",
    hint: "WN.Settings.ApplyFrightened.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(MODULE_ID, "damage", {
    name: "WN.Settings.Damage.Name",
    hint: "WN.Settings.Damage.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
  });

  game.settings.register(MODULE_ID, "spellSlug", {
    name: "WN.Settings.SpellSlug.Name",
    hint: "WN.Settings.SpellSlug.Hint",
    scope: "world",
    config: true,
    type: String,
    default: DEFAULT_SPELL_SLUG,
  });

  game.settings.register(MODULE_ID, "debug", {
    name: "WN.Settings.Debug.Name",
    hint: "WN.Settings.Debug.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: false,
  });
}
