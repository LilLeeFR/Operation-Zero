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
