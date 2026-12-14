# Changelog

## 1.1.3

PF2e Toolbelt is now declared as a hard requirement instead of a recommendation.
The module listens to Toolbelt's `pf2e-toolbelt.rollSave` hook, which is the
only place the degree of success and the target are available together — without
Toolbelt it does nothing at all. Foundry will now refuse to enable the module
unless Toolbelt is installed and active.

## 1.1.2

Initial public release.
