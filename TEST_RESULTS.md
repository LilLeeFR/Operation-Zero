# Test Results — Stage 3

## Static checks
- Project validation (`three-0.184`): pass, 0 blocking diagnostics.
- Advisory review: 20 low-confidence JavaScript type-inference diagnostics. They concern dynamic DOM/JavaScript types; no missing imports or unsupported Three.js APIs were reported as blocking.

## Not run in this environment
- Browser preview/runtime playtest.
- Physical Xbox-compatible controller test.
- Pointer-lock behavior and real collision feel of the recreated controller module.
- Clipboard/download behavior under the final preview origin.

## Stage 1/2 preservation review
- Restored the exported menu structure and navigation, profile/save operations, `COPY ALL GAME CODE`, reusable Three.js renderer, menu scene, test-range layout, lighting, HUD and range entry/pause/return flow.
- The original `rosie/roseblox.js` file was absent from the uploaded export and active project. Its exported `createWorld`, `addStaticMesh`, `addPlayer` and `advance` interface was recreated using lightweight Three.js AABB collision, not the original Rapier backend; runtime behavior is unverified.
- The exported backdrop and menu music assets were absent. CSS/Three.js visuals remain available; the music file is treated as optional.

## Required manual verification
1. Load the preview and ensure the menu, ember scene and loading transition appear.
2. Navigate all main menu items and panels using only a controller; verify A selects, B backs out, and Menu behaves correctly.
3. Open Settings; test sliders, vibration, each remap, cancel/remap flows, reconnect and persisted settings after reload.
4. Enter the range using only a controller. Verify left/right sticks, triggers/action states, A jump, B crouch, L3 sprint, Menu pause, pause option focus, resume and return to main menu.
5. Confirm keyboard/mouse range controls and pointer-lock pause still function.
6. Disconnect/reconnect during the range and verify keyboard fallback and automatic prompt changes.
7. Verify the code export clipboard path and file-download fallback.

Until these runtime cases pass, Stage 3 stays implementation-complete but verification-pending; do not advance to Stage 4.
