import { SAVE_HOOK, REROLL_HOOK } from "./const.js";
import { registerSettings } from "./settings.js";
import { handleToolbeltSave } from "./apply.js";
import { registerDamageHook } from "./damage.js";
import {
  onFrightenedCreated,
  onFrightenedDeleted,
  onFrightenedUpdated,
  refreshEffectText,
} from "./nightmare.js";
import { debug, warn, isActiveGM } from "./util.js";

Hooks.once("init", () => {
  registerSettings();
});

Hooks.once("ready", () => {
  if (game.system?.id !== "pf2e") {
    warn("This module only supports the PF2e system.");
    return;
  }

  registerDamageHook();

  // Effects created in another language keep that text until something rewrites
  // it; the description is resolved per client, but the name is a plain field.
  void refreshEffectText();

  Hooks.on(SAVE_HOOK, (payload) => {
    void handleToolbeltSave(payload);
  });

  Hooks.on(REROLL_HOOK, (payload) => {
    void handleToolbeltSave(payload, { reroll: true });
  });

  Hooks.on("updateItem", (item) => {
    const actor = item?.parent ?? item?.actor ?? null;
    if (actor?.documentName !== "Actor") return;
    if (item.slug !== "frightened") return;
    if (!isActiveGM()) return;
    void onFrightenedUpdated(actor, item);
  });

  Hooks.on("deleteItem", (item) => {
    const actor = item?.parent ?? item?.actor ?? null;
    if (actor?.documentName !== "Actor") return;
    if (item.slug !== "frightened") return;
    if (!isActiveGM()) return;
    void onFrightenedDeleted(actor, item);
  });

  Hooks.on("createItem", (item) => {
    const actor = item?.parent ?? item?.actor ?? null;
    if (actor?.documentName !== "Actor") return;
    if (item.slug !== "frightened") return;
    if (!isActiveGM()) return;
    void onFrightenedCreated(actor, item);
  });

  if (!game.modules.get("pf2e-toolbelt")?.active) {
    ui.notifications?.warn(game.i18n.localize("WN.Notify.NoToolbelt"));
  }

  // The extra damage is offered as a toggle inside the damage roll dialog, so
  // with dialogs turned off there is nowhere to offer it.
  if (game.user?.settings?.showDamageDialogs === false) {
    ui.notifications?.warn(game.i18n.localize("WN.Notify.NoDamageDialog"));
  }

  debug("Ready");
});
