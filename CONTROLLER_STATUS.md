## Stages 443–452 — live renderer and controller lifecycle hardening

- **443:** made the renderer follow live operating-system reduced-motion preference changes while the game remains open; menu camera and ember animation now react without a reload.
- **444:** added modern MediaQueryList and legacy Safari listener support with idempotent cleanup when the renderer is disposed.
- **445:** made renderer teardown idempotent so repeated disposal cannot release the WebGL renderer twice.
- **446:** guarded the animation loop and public renderer view/quality operations after disposal.
- **447:** disposed menu-owned geometries and materials and cleared the owned menu scene, without taking ownership of gameplay scenes.
- **448:** isolated exceptions thrown by controller event subscribers so remaining listeners still receive events and polling continues.
- **449:** validated event subscription callbacks and made unsubscribe idempotent while removing empty listener sets.
- **450:** limited controller remapping to supported standard Gamepad button indexes 0–31.
- **451:** rejected malformed connection/disconnection payloads and prevented duplicate or stale disconnect notifications.
- **452:** ignored unknown controller settings without persisting data or emitting misleading settings events.

**Automated acceptance:** [GitHub Actions verification 50580499942](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50580499942) passed **853/853 tests**, with zero failures and zero skips.

**Browser acceptance:** [Browser QA 50580499887](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50580499887) passed **37 local Chromium checks** and **36 live Cloudflare Worker checks**. Both runs verified that the renderer follows reduced-motion preference changes in both directions. WebGL startup/restoration, responsive viewports, forced-colors, Axe menu/settings audits, keyboard/controller simulation and Training/FFA/Zombies gameplay flows also passed. No uncaught browser exceptions or failed same-origin asset requests were recorded.

**Release evidence:** audit passed for **219 tracked source files**. Browser QA artifact: [17347014523](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50580499887/artifacts/17347014523).

**Cloudflare:** Worker version **882** receives **100%** traffic and passed the live browser suite. Its metadata does not expose a source Git SHA; exact source-to-deployment provenance remains unverified.


## Stage 20 — Persistent controller settings
- Existing button mappings, look sensitivity, stick dead zone and vibration continue to persist under `operation-zero-controller-settings`.
- Added optional invert-Y vertical look preference; old settings without this field default to normal (non-inverted) look.
- The right-stick vertical axis applies the saved inversion before gameplay consumes look input.
- Isolated tests passed for default, persisted toggle and normal/inverted vertical input. Physical-controller/browser verification remains deferred to Stage 22.

# Controller Status — Operation Zero

## Stage 3 implementation status
Implementation is complete to the current source-review level. End-to-end browser and physical-controller verification is deferred to Stage 22 so the user does not need to test between development stages.

- Uses the browser Gamepad API with standard Xbox-compatible button indices.
- Left stick moves; right stick looks; RT fires; LT aims; A jumps/selects; B crouches/backs out; X reloads/interacts; Y switches weapon; LB/RB trigger tactical/lethal actions; L3 sprints; R3 melees; Menu pauses.
- Menu navigation uses D-pad or left stick. A selects, B backs out, and Menu returns/backtracks where appropriate.
- Controller polling remains active on loading, menus and overlays; connection and disconnection are reflected in the UI.
- Polling-detected disconnects switch the active input source back to keyboard/mouse, keeping prompts synchronized if the browser misses its disconnect event.
- Button remapping, stick dead zone, look sensitivity and vibration can be configured in Settings and persist through localStorage.
- Keyboard and mouse controls remain available. The range controller accepts gamepad move/look/jump/crouch/sprint state alongside keyboard input.

## Deferred Stage 22 verification
- Connect/reconnect and status display.
- Controller-only navigation through loading, menus, settings and pause overlay.
- Remapping, cancel/remap flows, dead zone, sensitivity and persistence after reload.
- Controller-only range movement, look, jump, crouch, sprint and pause/resume/return.
- Disconnect/reconnect during range and keyboard fallback/prompt changes.
- Keyboard/mouse controls and pointer-lock pause behavior.

## Known limitations
- The master export did not include the original `rosie/roseblox.js`; its exported API was recreated in `/rosie/roseblox.js` with lightweight Three.js AABB collision, not the original Rapier backend. Confirm movement/collision feel in final browser QA.
- Fire, aim, reload, weapon switch and equipment inputs are available as mapped action states; their gameplay effects are implemented in later weapon/equipment stages.


## Stage 11 — Map selection
- The PLAY panel's map selector is included in the existing focusable panel controls.
- D-pad / left-stick horizontal navigation changes the focused select value; the existing panel focus logic dispatches a change event.
- Pressing A confirms the selected deployment, and the chosen map ID is forwarded to the range with the selected game mode.
- Actual controller hardware and full controller-only map deployment are deferred to Stage 22.


## Stage 12 — Loadouts and equipment
- The WEAPONS panel exposes all loadout profile fields as standard focusable select controls plus an active-loadout button; the existing panel focus traversal supports keyboard and D-pad/left-stick navigation.
- Primary/secondary switching uses the existing Y controller action. Tactical equipment uses LB and lethal equipment uses RB; both actions already exist in the controller action map and remain remappable.
- Keyboard equivalents are Q for weapon switching, G for tactical equipment and F for lethal equipment.
- Controller hardware, full match use and equipment balance remain deferred to Stage 22.


## Stages 107 and 110 — reconnect and API resilience
- Gamepad polling now refreshes the connected device identity when a replacement controller reuses the same Gamepad index, so the status badge and connection state do not remain tied to the previous device.
- A guarded Gamepad API reader tolerates temporary browser access exceptions and returns to polling, allowing later reconnects without reloading the game.
- Added unit tests for sparse Gamepad arrays, temporary API exceptions, recovery and same-index device replacement. Browser QA simulates standard Xbox A, B and D-pad navigation and disconnect handling.
- These are simulated standard Gamepad API checks, not a physical controller, Bluetooth, vibration or device-firmware certification.

## Stages 117–118 — Gamepad resilience
- Missing Gamepad button/axis arrays, null button slots, non-finite values and out-of-range axes now resolve to bounded neutral input instead of throwing in the animation-frame poller.
- A stale disconnect event from an older device cannot disconnect a replacement controller that reused the same index with a different device ID.
- Regression coverage validates malformed data and same-index replacement/disconnect event ordering.
- Physical Xbox controller, remapping and vibration checks remain external release gates.


## Stages 413–414 — hidden-page controller input lifecycle
- On page hide, clear held movement/look axes, active/pressed actions, previous button edges and pending menu navigation; cancel an in-progress remap and return prompts to keyboard mode without falsely disconnecting the controller.
- On resume, reset button-edge and navigation timing state so a button held through backgrounding cannot create a synthetic new press.
- Hidden-page polling keeps the Gamepad API connection state but only emits one reset while input is non-neutral, avoiding a per-frame stream of redundant reset notifications.
- Added regression tests for hidden/visible transitions, neutral hidden polling and symmetric document visibility listener installation/removal. Physical controller testing remains an external release gate.


## Stage 431 — bounded controller vibration input
- `rumble()` now validates finite intensity and duration values, clamps intensity to 0–1 and duration to 0–1000 ms, uses safe defaults for non-finite values, and returns without invoking the actuator for zero intensity or zero duration.
- Added regression coverage for no-op requests, clamping, and fallback values. Physical Xbox actuator behavior remains an external device-validation gate.


## Stages 453–461 — renderer preference, controller identity and lifecycle fixes (implementation only; acceptance pending)

- **453:** fixed a reduced-motion regression: the live preference is stored as a Boolean, so menu animation now evaluates that Boolean directly instead of incorrectly reading a nonexistent `.matches` property. Added a pure policy helper and regression coverage for both preference states.
- **454:** fixed sparse Gamepad index selection by matching the current device's stable `index` and compatible ID against actual Gamepad records rather than indexing a filtered array by the original browser index. Added a sparse-array regression test.
- **455:** made controller `stop()` idempotent; repeated stop calls no longer cancel/remove listeners repeatedly or emit duplicate neutralization events. Added regression coverage.
- **456:** isolated gameplay frame-update callback exceptions so a faulty update does not abort the renderer callback; the first consecutive failure is logged and successful updates clear the warning latch. Added helper tests for throwing callbacks and throwing error reporters.
- **457:** made valid controller setting updates return the normalized settings snapshot after persistence; added a test for clamping and the saved payload.
- **458:** made graphics-quality updates return an explicit success value while retaining the existing disposed-renderer rejection.
- **459:** remove the renderer canvas from its parent during teardown after disposing renderer-owned resources, preventing orphaned canvases on scene recreation. Added source regression coverage.
- **460:** ignore queued resize callbacks after renderer disposal, avoiding calls into a disposed WebGL renderer.
- **461:** ignore queued WebGL context-loss/restoration callbacks after disposal. Added regression assertions for both callback guards.

Implementation and regression-test changes are committed on `main`; latest commit: [fcdfa75cb019c2e2279bd632931e44e4cf324113](https://github.com/LilLeeFR/Operation-Zero/commit/fcdfa75cb019c2e2279bd632931e44e4cf324113).

**Verification limitation:** GitHub Actions runs have not appeared for the new commits. The local environment cannot resolve GitHub to clone the repository, and the available GitHub connection exposes workflow-run reads but no workflow-dispatch action. Therefore the newly added tests and syntax checks have not been executed in this session. The prior 853-test / 37-local / 36-live baseline belongs to the previous commit and must not be presented as verification of these changes. No Cloudflare deployment was performed.

## Stage 462 — acceptance and checkpoint reconciliation (blocked)

- Source and test changes were reviewed through GitHub file reads and commit diffs.
- Automated verification [50661488357](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50661488357) passed **858/858 tests, 0 failed, 0 skipped**. Browser QA [50661488506](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50661488506) is queued for rerun after an initial cancellation caused by concurrent commits.
- Physical Xbox controller/vibration, screen-reader, representative-device performance and exact Cloudflare source provenance remain external release gates.
- **Stage 462 is not complete.** Current next action: run the verification and browser QA workflows for commit `fcdfa75cb019c2e2279bd632931e44e4cf324113`, repair any failures, then update the verified test totals and checkpoint.


## Stages 462–471 — renderer diagnostics and controller input hardening

- **462:** completed acceptance for stages 453–461. GitHub Actions verification [50661488357](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50661488357) passed 858/858 tests; browser QA [50661488506](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50661488506) passed 37 local and 36 live checks; the 219-file release evidence audit passed.
- **463:** normalize renderer frame-time samples to finite, non-negative durations before storing diagnostics.
- **464:** add deterministic average, minimum, median, p95 and maximum timing summaries without mutating the bounded sample buffer.
- **465:** normalize renderer draw-call, triangle, geometry and texture counters to finite non-negative integers.
- **466:** connect normalized summaries and counters to the live renderer performance snapshot.
- **467:** centralize finite, clamped Gamepad axis normalization.
- **468:** centralize analog Gamepad button normalization, including malformed values and pressed-state fallback.
- **469:** centralize connected-controller selection while preserving current device identity and safe fallback behavior.
- **470:** clear stale button-edge and navigation state when a replacement controller takes over an existing Gamepad index.
- **471:** final automated syntax/test verification and local/live Chromium browser QA for stages 463–470; both workflows passed: 864/864 automated tests, 37 local Chromium checks, 36 live Worker checks, and the 219-file release evidence audit. Browser QA artifact: [17380707383](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50662120543/artifacts/17380707383).

The implementation and regression tests are committed on main. Stage 462 is complete. Stage 471 passed automated and local/live browser acceptance. External physical Xbox/vibration, screen-reader/assistive-technology, representative-device/GPU performance and exact Cloudflare source-to-deployment provenance gates remain open; no Cloudflare deployment is claimed.


## Stage 481 — renderer/controller acceptance
- Controller malformed-value normalization, dead-zone bounds, subscriber error isolation and vibration actuator guards passed the expanded automated suite.
- Verification [50664522101](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50664522101): 869/869 tests passed.
- Browser QA [50664522128](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50664522128): 37 local and 36 live checks passed.
- Physical Xbox controller, reconnection and vibration behavior remain unverified until actual hardware testing.
