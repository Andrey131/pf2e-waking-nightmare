# Changelog

## 1.1.4

The effect description now follows the language of whoever is looking at it.
It used to be translated once, at the moment the effect was created, so an
effect created in Russian stayed Russian forever — even after switching
Foundry's language. The text is now stored as a `@Localize` directive, which
the PF2e system resolves at render time (this is how PF2e stores the
descriptions of its own conditions). Effects that already exist are re-labelled
on the next world load.

## 1.1.3

PF2e Toolbelt is now declared as a hard requirement instead of a recommendation.
The module listens to Toolbelt's `pf2e-toolbelt.rollSave` hook, which is the
only place the degree of success and the target are available together — without
Toolbelt it does nothing at all. Foundry will now refuse to enable the module
unless Toolbelt is installed and active.

## 1.1.2

Initial public release.
