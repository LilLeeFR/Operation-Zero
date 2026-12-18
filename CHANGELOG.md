# Changelog

## 0.3.0 — Stage 3 controller implementation
- Added Gamepad API detection with controller status, disconnect handling and reconnection.
- Added controller-only navigation for the loading screen, main menu, settings, menu panels, the training range and pause flow.
- Added default Xbox-compatible gameplay mappings plus button remapping, stick dead zone, look sensitivity and vibration settings with local persistence.
- Added automatic keyboard/controller prompt switching and a controller-operable confirmation overlay for profile save reset.
- Restored the Stage 2 project modules from the uploaded source export and recreated its missing `rosie/roseblox.js` compatibility API.
- Runtime and hardware verification remain pending; see `TEST_RESULTS.md`.
