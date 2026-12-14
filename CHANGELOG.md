# Changelog

All notable changes to this module. Versions 1.0.0 – 1.0.3 were internal
iterations and were never published.

## 1.1.2

### Fixed

- **Extra damage now scales with the spell's rank.** `resolveRank` was reading
  `item.system.level.value`, which for a focus spell is always its base rank of
  1 — so the damage was stuck at 1 no matter the caster's level. It now uses
  `SpellPF2e#rank`, the effective rank, which applies `heightenedLevel` for
  regular spells and auto-heightens focus spells and cantrips to
  `ceil(actor.level / 2)`.
- Investigated why the previous fallbacks never fired: `flags.pf2e.casting` on a
  spell message only contains `{ id, tradition }`, never a rank, so the spell
  card could not be used as a source. The lookup order is now: card (if a rank is
  ever present) → effective spell rank → `ceil(level / 2)` for focus spells and
  cantrips → `heightenedLevel` → base rank.
- Handles the case where the spell arrives as a detached copy (a chat-message
  variant or a compendium UUID) by re-attaching it to its caster so the rank is
  computed correctly.

### Note

Effects applied before 1.1.2 have rank 1 recorded in their ledger. Re-cast the
spell (or remove the effect) to pick up the correct rank.

## 1.1.1

### Changed

- **The extra damage is no longer multiplied on a critical hit.** The modifier is
  flagged `critical: false` (the system's internal `DONT_DOUBLE_ON_CRIT`), so
  `createDamageFormula` moves it into a separate undoubled term: a crit produces
  `(2 * (2d6 + 4))[slashing], 1[mental]` instead of `2[mental]`. The row still
  appears in the dialog on both normal hits and crits.

## 1.1.0

### Changed

- **The extra damage moved into the damage roll dialog.** Instead of patching an
  already-built roll, the module now pushes a normal damage modifier
  (`game.pf2e.Modifier`) into the dialog's `formulaData` before it renders. The
  result is a toggleable "Waking Nightmare" row that behaves like a native
  modifier.

### Fixed

- **Apply / Undo Damage buttons restored.** The 1.0.3 approach hooked
  `DamageRoll#toMessage` and inserted an instance directly into `pool.rolls`,
  which corrupted the roll card and made the buttons disappear. The roll is now
  built entirely by the system, with no interference.
- **Resistances and immunities work again.** The damage arrives as a genuine
  `mental` instance produced by `createDamageFormula`, so `applyIWR` handles it
  natively (verified against a troll's mental resistance).
- The `applyDamage` wrapper is gone, so there are no conflicts with other damage
  modules.
- Added a warning when damage roll dialogs are disabled in the settings.
