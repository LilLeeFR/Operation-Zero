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

## Stage 481 — accepted
- Replaced incremental mean accumulation with scaled summation to avoid overflow for large finite samples while preserving expected arithmetic for normal samples.
- Sparse sample materialization and conventional even-sized median remain covered.
- Regression coverage includes `[Number.MAX_VALUE, , Number.MAX_VALUE, 0]`.
- Automated verification [50664522101](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50664522101) passed 869/869 tests; browser QA [50664522128](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50664522128) passed 37 local and 36 live checks.
