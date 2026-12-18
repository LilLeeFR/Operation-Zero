# Operation Zero

A solo first-person shooter project built with Three.js and browser-native JavaScript modules.

## Current build

- Source version: 0.3.0
- Current stage: Stage 3 — controller implementation (browser and physical-controller verification pending)
- Static website: no build step is required; serve the repository root as a static site.
- Three.js is loaded through the import map in `index.html`.

## Implemented

- Loading screen and main menu with settings, profile, and project information
- Three.js menu scene and 3D training range
- First-person keyboard and mouse movement, look, jump, sprint, gravity, collision, and pause/resume
- Browser Gamepad API detection, Xbox-compatible default mappings, menu navigation, remapping, dead zone, sensitivity, vibration preference, and saved controller settings
- Local profile save data

## Not yet implemented

Weapon systems, AI opponents, multiplayer modes, additional maps, zombies, loadouts, progression, and release polish are planned in `MASTER_ROADMAP.md`. The controller implementation still needs browser and physical-controller playtesting. See `PROJECT_STATUS.md` and `TEST_RESULTS.md`.

## Static hosting

No framework build command is needed. Configure a static host to publish the repository root, with `index.html` as the entry page. The menu music file is optional and is not included in this export.
