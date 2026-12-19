# Renderer Runtime Status

## Stages 113–116 — renderer lifecycle and accessibility resilience

- Responsive sizing uses the game container's measured dimensions with safe viewport fallbacks, so zero-sized or invalid layout measurements cannot create a zero-aspect camera or zero drawing buffer.
- Shared renderer guards normalize frame deltas to finite, nonnegative values capped at 100 ms and cap device pixel ratio to the active graphics-quality preset.
- A ResizeObserver keeps the renderer and active camera projection synchronized when the game container changes size, including orientation and responsive layout changes.
- WebGL context-loss events prevent default browser teardown, mark the renderer unavailable and suspend frame submission. The restoration event clears the state and refreshes viewport dimensions.
- Hidden documents skip simulation/render work to avoid wasting CPU/GPU while backgrounded.
- The menu idle camera and ember animation respect prefers-reduced-motion; the static menu scene remains available.
- dispose() stops the animation loop, disconnects the observer, removes resize/context listeners and disposes the Three.js renderer.
- window.operationZeroDiagnostics.getRuntimeStatus() exposes reduced-motion, visibility and context-loss state for QA without exposing mutable renderer internals.

## Stages 117–118 — Gamepad input resilience

- Gamepad button and axis arrays are validated before reading; missing arrays, null button slots, non-finite values and out-of-range axes are converted to neutral, bounded input instead of throwing from the animation-frame polling loop.
- A delayed disconnect event from an old controller cannot detach a replacement controller that reuses the same Gamepad index but has a different device ID.
- Regression coverage exercises malformed button/axis values and stale same-index disconnect events.

## Stages 119–122 — verification and release evidence

- Browser QA sweeps desktop, tablet portrait, phone portrait and phone landscape viewport sizes.
- Browser QA confirms reduced-motion detection and exercises WebGL context loss/restoration when Chromium exposes WEBGL_lose_context.
- Browser failures save a screenshot beside the JSON report; both local and production failure screenshots are retained as workflow artifacts.
- Renderer guard source and tests are included in the in-game source export manifest and release audit.
- Automated Chromium/SwiftShader checks do not replace physical GPU/browser, real Xbox controller/vibration, screen-reader or representative-device testing.