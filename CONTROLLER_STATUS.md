# Controller Status — Operation Zero

## Stage 3 implementation
- Uses the browser Gamepad API with standard Xbox-compatible button indices.
- Left stick moves; right stick looks; RT fires; LT aims; A jumps/selects; B crouches/backs out; X reloads/interacts; Y switches weapon; LB/RB trigger tactical/lethal actions; L3 sprints; R3 melees; Menu pauses.
- Menu navigation uses D-pad or left stick. A selects, B backs out, and Menu returns/backtracks where appropriate.
- Controller polling remains active on loading, menus and overlays; connection and disconnection are reflected in the UI.
- Button remapping, stick dead zone, look sensitivity and vibration can be configured in Settings and persist through localStorage.
- Keyboard and mouse controls remain available. The range controller accepts gamepad move/look/jump/crouch/sprint state alongside keyboard input.

## Verification status
- Static project validation passes with 0 blocking diagnostics; advisory diagnostics are low-confidence JavaScript type-inference hints.
- No physical gamepad or browser preview is available here.
- Required manual pass: connect/reconnect; navigate every main-menu item and settings control; remap and reload; test dead zone/sensitivity; enter range with controller only; test movement/look/jump/crouch/sprint and pause/resume/return; disconnect and reconnect during range.

## Known limitations
- The master export did not include the original `rosie/roseblox.js`; its exported API was recreated in `/rosie/roseblox.js` with lightweight Three.js AABB collision, not the original Rapier backend. Confirm movement/collision feel in browser before considering the stage verified.
- Fire, aim, reload, weapon switch and equipment inputs are available as mapped action states, but their gameplay effects await later weapon/equipment stages.
