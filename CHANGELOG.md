# Changelog

## 0.4.0 — Stage 4 weapon architecture
- Added standalone fictional weapon catalog/state architecture.
- Added per-weapon magazine/reserve state, firing cooldown, reload timing, aim state, weapon switching, snapshots and event callbacks.
- Added two fictional energy-weapon profiles for architecture integration.
- Exposed controller edge-press states to gameplay consumers.
- Integrated mouse/controller fire and aim, keyboard/controller reload and switching, and weapon HUD updates into the training range.
- Runtime and hardware verification are deferred to Stage 22.

## 0.3.0 — Stage 3 controller implementation
- Added Gamepad API detection with controller status, disconnect handling and reconnection.
- Added controller-only navigation for loading, main menu, settings, menu panels, training range and pause flow.
- Added Xbox-compatible gameplay mappings, remapping, stick dead zone, look sensitivity and vibration preference with local persistence.
- Added automatic keyboard/controller prompt switching and a controller-operable save-reset confirmation.
- Restored Stage 2 project modules from the uploaded source export and recreated its missing `rosie/roseblox.js` compatibility API.
- Runtime and hardware verification are deferred to Stage 22.
