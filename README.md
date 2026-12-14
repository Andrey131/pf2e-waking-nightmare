# Waking Nightmare Automations

A Foundry VTT module for the PF2e system that automates the **Waking Nightmare** focus spell (*Player Core* pg. 377).

**Languages:** English | [Русский](README.ru.md)

<p align="center">
  <img src="docs/damage-dialog.png" width="330" alt="Extra mental damage offered as a toggleable modifier in the damage roll dialog">
  <img src="docs/effects-panel.png" width="420" alt="Frightened and the Waking Nightmare marker effect on the target">
</p>

<p align="center"><em>The extra damage appears as a normal modifier in the roll dialog — tick it or untick it and the formula recalculates. On the right, the marker effect on the target.</em></p>

## Features

- **Frightened by degree of success** when the save is rolled with the PF2e Toolbelt button: success → 1, failure → 2, critical failure → 3, critical success → unaffected. A stronger frightened from another source is never lowered.
- **A marker effect** on the target, visible in the effects panel.
- **Extra mental damage in the damage roll dialog** — a toggleable "Waking Nightmare" row equal to the rank the spell was cast at. Focus spells auto-heighten to half the caster's level, so a 9th-level cleric deals 5. Not doubled on a critical hit; resistances and immunities apply as usual.
- **Automatic cleanup** — the effect disappears when the spell's own fear ends, even if another source's stronger fear is still on the target.

## Requirements

- Foundry VTT 14 (verified on 14.371) and PF2e 8.7+
- **[PF2e Toolbelt](https://foundryvtt.com/packages/pf2e-toolbelt)** — required, see below
- Damage roll dialogs enabled in the PF2e settings
- [lib-wrapper](https://foundryvtt.com/packages/lib-wrapper) — recommended, not required

### Why PF2e Toolbelt is required

The module has to know that a save was rolled, and by how much it succeeded. The PF2e system offers no hook for that — there is no "a save was just rolled" event to subscribe to. Toolbelt is what provides one: its save buttons call `Hooks.callAll("pf2e-toolbelt.rollSave", …)` with the degree of success, the target and the origin spell card in a single payload. That payload is the module's only input.

What this means in practice:

- Saves rolled with Toolbelt's buttons on a spell card or an effect are handled.
- A save rolled by hand from the character sheet is **not** — there is no event to catch.
- Without Toolbelt the module does nothing at all, which is why it is declared as a hard requirement rather than a recommendation.

## Installation

*Add-on Modules → Install Module → Manifest URL*:

```
https://github.com/Andrey131/pf2e-waking-nightmare/releases/latest/download/module.json
```

Then enable **Waking Nightmare Automations** in *Manage Modules*.

## Settings

| Setting | Default | Meaning |
|---|---|---|
| Enable module | on | master switch |
| Apply frightened on save | on | apply frightened 1/2/3 itself. Turn off if PF2e Automations already does it for this spell |
| Add extra mental damage on Strike hits | on | offer the damage row in the roll dialog |
| Spell slug | `waking-nightmare` | which spell item to react to |
| Debug logging | off | diagnostics in the browser console |

## Compatibility

- End-of-turn fear decrement from PF2e Workbench, condition locks and `frightened.min` floors are all respected.
- If PF2e Automations still has rules for Waking Nightmare that apply frightened, disable one of the two — otherwise the effects panel shows two entries.

## Troubleshooting

- **The damage row doesn't appear** — check that damage roll dialogs are enabled in the PF2e settings and that the target carries the "Waking Nightmare" effect. Spell attacks and inline `@Damage` rolls never get the row.
- **Nothing happens after a save** — the module only reacts to saves rolled with the PF2e Toolbelt buttons, not to saves rolled manually from the character sheet.

## License

[MIT](LICENSE). Unofficial community module, not affiliated with Paizo. It contains no Paizo text or artwork.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).
