# Operation Zero

A solo first-person action game built with Three.js and browser-native JavaScript modules.

## Current build
- Source version: 0.7.0
- Current stage: Stage 7 Free-For-All complete at source-review level; Stage 8 team modes are next.
- Static website: no build step is configured; serve the repository root as a static site.
- Three.js is loaded through the import map in `index.html`.

## Implemented
- Loading screen, main menu, profile and project information
- Three.js menu scene and original 3D training compound
- First-person keyboard/mouse movement, jump, sprint, gravity, collision and pause/resume
- Browser Gamepad API detection, Xbox-compatible mappings, menu navigation, remapping and saved controller settings
- Fictional weapon architecture with switching, firing state, magazine/reserve tracking, reload timing, aim state and HUD
- Gunsmith workbench with per-weapon saved builds and fictional module effects
- AI foundation with A* navigation, LOS/FOV perception, patrol/investigate/engage states and agent management
- Solo Free-For-All against four computer-controlled rivals, including rival-vs-rival combat, hit detection, health, respawns, score, match clock, results and profile statistics

## Planned
Team modes, objective modes, additional maps, zombies, loadouts, progression, full audio/visual polish, performance optimization and release verification are listed in `MASTER_ROADMAP.md`.

## Verification
JavaScript syntax parsing and source integration checks were performed for Stage 7. Browser runtime, gameplay, physical-controller and end-to-end tests are deferred until Stage 22. Source review is not represented as runtime testing. See `PROJECT_STATUS.md`, `FFA_MODE.md` and `TEST_RESULTS.md`.

## Static hosting
No framework build command is configured. Publish the repository root with `index.html` as the entry page. Menu music is optional and is not included in this export.
