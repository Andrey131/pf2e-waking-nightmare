# Waking Nightmare Automations

A Foundry VTT module for the PF2e system that automates the **Waking Nightmare** focus spell (*Player Core* pg. 377).

**Languages:** English | [Русский](README.ru.md)

## What it does

1. **Reads the save rolled with the PF2e Toolbelt button** and applies frightened by degree of success:

   | Outcome | Result |
   |---|---|
   | Critical success | unaffected |
   | Success | frightened 1 |
   | Failure | frightened 2 |
   | Critical failure | frightened 3 |

   An existing, stronger frightened is never lowered — the condition does not stack, the higher value wins.

2. **Places a "Waking Nightmare" marker effect** on the target so the state is visible in the effects panel and can be removed by hand if needed.

3. **Offers the extra mental damage in the damage roll dialog.** While the target is frightened by this spell, the damage roll dialog for a Strike gains a toggleable **"Waking Nightmare"** row with mental damage equal to **the rank the spell was cast at** (1 at rank 1, +1 per rank above — the spell's `Heightened (+1)` entry). Untick the checkbox and the damage is not added.

   Focus spells auto-heighten to `ceil(caster level / 2)`, so a 9th-level cleric deals 5. The rank is captured when the save is rolled, so levelling up mid-fight does not change an effect that is already running.

   The damage is **not multiplied on a critical hit** — it is added as a separate flat term, e.g. `(2 * (2d6 + 4))[slashing], 1[mental]`.

   It is injected as a native damage modifier rather than by patching a finished roll, so the formula, the chat card, the **Apply / Undo Damage** buttons, resistances, weaknesses and immunities are all handled by the PF2e system itself. The module never touches the damage application pipeline.

4. **Removes the effect when the spell's own fear ends.** The effect is deleted when:
   - frightened has decreased by as much as the spell granted;
   - the `frightened` condition is removed;
   - the fear was removed and re-applied as a different condition instance.

## Key design decision: the module never lowers frightened

The module **never writes** to the `frightened` condition and does not count turns. It only observes the actual value through `updateItem` / `deleteItem` hooks.

That makes it work correctly with everything already in the system:

| Situation | Behaviour |
|---|---|
| PF2e Workbench decrements frightened at end of turn | the real decrement is counted |
| Fear is held by an effect (`condition.isLocked`) | the value does not change → the damage continues while the fear remains |
| `condition.frightened.min` is above zero | the fear never expires → the damage continues |
| `dwarven-doughtiness`, `calm-and-centered` (frightened drops by 2) | the damage stops twice as early, in sync with the fear |
| Another source's fear is stronger than the spell's | the damage goes quiet after N decrements, the foreign fear stays |

Because the condition itself is never modified, fear from another source is left untouched automatically.

## Requirements

- Foundry VTT 14 (verified on 14.371)
- PF2e system 8.7+
- [PF2e Toolbelt](https://foundryvtt.com/packages/pf2e-toolbelt) — for the save buttons
- Damage roll dialogs must be enabled (PF2e settings). The extra damage is offered there; with dialogs turned off there is nowhere to offer it, and the module warns about this on startup.
- [lib-wrapper](https://foundryvtt.com/packages/lib-wrapper) is recommended but optional: if it is active the module registers through it, otherwise it patches the method directly.

## Installation

**From the Foundry package browser** (once the package is listed): search for "Waking Nightmare".

**By manifest URL:** *Add-on Modules → Install Module → Manifest URL*:

```
https://github.com/Andrey131/pf2e-waking-nightmare/releases/latest/download/module.json
```

Then enable **Waking Nightmare Automations** in *Manage Modules*.

## Settings

| Setting | Default | Meaning |
|---|---|---|
| Enable module | on | master switch |
| Apply frightened on save | on | apply frightened 1/2/3 itself. **Turn off** if PF2e Automations already applies frightened for this spell |
| Add extra mental damage on Strike hits | on | offer the extra damage row in the damage roll dialog |
| Spell slug | `waking-nightmare` | slug of the spell item the module reacts to |
| Debug logging | off | diagnostics to the browser console |

## Do not double up the fear

If PF2e Automations still has rules for Waking Nightmare that apply `frightened`, disable them (or untick **Apply frightened on save** here). Otherwise two sources compete for one condition. The value will not stack — the module takes the maximum — but the effects panel will show two entries.

## Verifying it works

1. Turn on **Debug logging** and open the console (F12).
2. Roll a save against Waking Nightmare with the Toolbelt button.
3. The console should log `Applied {...}` and `Resolved cast rank {rank: N}` — check that `rank` matches the cast rank (`ceil(level / 2)` for a focus spell).
4. Strike the target. The damage roll dialog should show the **"Waking Nightmare"** row; the console logs `Extra mental damage offered in the damage dialog`.
5. Toggle the checkbox — the roll button at the bottom of the dialog recalculates the formula.
6. Roll damage: the chat card shows a separate mental instance, the **Apply / Undo Damage** buttons are present, and a troll's mental resistance applies.
7. End the target's turn until the spell's fear runs out — the console logs `Removing rider effect`, the effect disappears, and the row no longer appears.

## Limitations

- The sleep/paralysis clause of the spell is **not automated** — apply it by hand.
- The extra damage is a separate mental instance and is **not doubled** on a critical hit.
- On half damage from the chat card, the extra damage is halved along with the rest.
- The extra damage row only appears in damage roll dialogs for **Strikes** (weapons, unarmed attacks, NPC natural attacks). Spell attacks and inline `@Damage` rolls do not get it.
- The module only reacts to saves rolled with the Toolbelt buttons (`pf2e-toolbelt.rollSave`). A save rolled manually from the character sheet is not processed.
- The damage roll dialog is patched through `foundry.appv1.api.Application#_render`. That is a private system surface; a major PF2e rewrite could require an update.

## Legal

This module contains no Paizo text or artwork. The spell icon is referenced from the PF2e system at runtime, not redistributed. Waking Nightmare and the Pathfinder brand are property of Paizo Inc.; this is an unofficial community module published under the ORC-compatible terms the PF2e system itself uses.

Code is licensed under the [MIT License](LICENSE).

## Changelog

See [CHANGELOG.md](CHANGELOG.md).
