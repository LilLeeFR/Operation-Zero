# Operation Zero — Project Status

CURRENT_STAGE: 04 — Weapon architecture
LAST_COMPLETED_STAGE: 03 — controller implementation (runtime/hardware verification deferred to Stage 22)

## Completed / restored from the supplied Stage 2 export
- Cinematic loading screen, Operation Zero main menu, menu panels, profile and code-export entry
- One reusable Three.js renderer switching between the menu scene and the training range
- Original training compound, atmosphere, lighting, cover, range HUD and coordinates/speed display
- Stage 2 movement interface and keyboard/mouse bindings, jump, sprint, gravity, mesh collision and pause flow
- Persistent player save data and live project checkpoint/export

## Stage 3 implementation
- Standard Gamepad API controller detection, connection/disconnection and automatic reconnection
- Polling-detected disconnect fallback resets input mode and prompts to keyboard/mouse
- Controller navigation across loading screen, main menu, settings, menu panels, range and pause overlay
- Xbox-compatible default mapping for sticks, triggers, face buttons, shoulders, stick clicks and Menu
- Configurable button mapping, look sensitivity, stick dead zone and vibration preference with local persistence
- Keyboard/controller prompts switch according to the active input device

## Verification policy
- Stage 3 implementation is complete to the current code-review level. Browser runtime and physical-controller checks are intentionally deferred until Stage 22 so development does not depend on user testing between stages.
- Stage 22 must test controller connection/reconnection, controller-only navigation, settings persistence/remapping, gameplay movement/look/actions, pause/resume and keyboard fallback. Any defects found must be fixed before release.

## Known limitations
- The original `rosie/roseblox.js` was absent from the supplied project files; its API was recreated with lightweight Three.js AABB collision, not the original Rapier backend. Runtime comparison remains part of final QA.
- The export references menu artwork and music that were not included. The restored menu has a procedural/gradient visual fallback; no music asset is bundled.
- Weapon firing/aiming actions are mapped and exposed to the player controller; weapon systems begin in Stages 4–5.
- Stages 4–23 are not yet complete.

## Tests and evidence
- Source review completed for controller polling and disconnect fallback; fallback patch is committed.
- No browser runtime, physical gamepad or build test was run in this authoring environment.
- This repository is static and has no configured build command.

## Next action
Begin Stage 4: design a modular fictional weapon architecture that integrates with the existing player controller, input actions, HUD and save model. Preserve the controller action interface and defer end-to-end verification to Stage 22.
