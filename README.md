# Operation Zero

A solo first-person action game project built with Three.js and browser-native JavaScript modules.

## Current build
- Source version: 0.6.0
- Current stage: Stage 6 AI architecture complete at source-review level; Stage 7 FFA integration is next.
- Static website: no build step is configured; serve the repository root as a static site.
- Three.js is loaded through the import map in `index.html`.

## Implemented
- Loading screen and main menu with settings, profile and project information
- Three.js menu scene and 3D training range
- First-person keyboard/mouse movement, jump, sprint, gravity, collision and pause/resume
- Browser Gamepad API detection, Xbox-compatible mappings, menu navigation, remapping, dead zone, sensitivity, vibration preference and saved controller settings
- Modular fictional weapon architecture with switching, firing state, magazine/reserve tracking, reload timing, aim state and event callbacks
- Training-range weapon HUD and persistent Gunsmith configurations with fictional stat-changing modules
- Save schema v1-to-v2 migration preserving existing profile progress
- AI foundation: A* navigation grid, LOS/FOV perception, patrol/investigate/engage/disabled states, multi-agent lifecycle and events

## Planned
Visible AI opponents and FFA combat integration, team/objective modes, additional maps, zombies, loadouts, progression, full audio/visual polish and release verification are listed in `MASTER_ROADMAP.md`.

## Verification
Browser runtime, physical-controller and end-to-end gameplay tests are intentionally deferred until Stage 22. Source review is not represented as runtime testing. See `PROJECT_STATUS.md`, `AI_ARCHITECTURE.md` and `TEST_RESULTS.md`.

## Static hosting
No framework build command is configured. Publish the repository root with `index.html` as the entry page. Menu music is optional and is not included in this export.
