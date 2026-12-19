# Performance Report — Stage 21

## Scope and measurement honesty

Stage 21 is a source-level performance pass. The repository is a browser-native Three.js project and the connected GitHub workflow does not provide a running browser, GPU, or physical gamepad in this development session. Therefore no FPS, frame-time improvement percentage, GPU timing, memory reduction, or device benchmark is claimed.

A rolling diagnostic API is now available after the game loads:

```js
window.operationZeroDiagnostics.getPerformanceSnapshot()
```

It reports up to 180 recent samples for:
- Total frame callback duration (milliseconds).
- Gameplay update callback duration (milliseconds).
- Renderer submission duration (milliseconds; CPU-side timing, not GPU execution time).
- Three.js render draw calls and triangles from the most recently rendered frame.
- Renderer geometry and texture counts.

The sample summaries include average, p95 and maximum. The diagnostic snapshot is read-only. It is intended for Stage 22 browser profiling and does not write to saves or alter gameplay. GPU timer queries are explicitly reported as unavailable.

## Changes made

### AI perception and targeting
- Replaced temporary vector creation in obstacle segment/AABB intersection with scalar slab calculations.
- Reused per-agent scratch vectors for eye position, target position, direction-to-target and movement direction.
- Used squared distance for target range filtering to avoid square roots for candidates that are not visible/closer.
- Constructed the shared candidate list once per combat update instead of rebuilding it for every AI agent.

These changes preserve the same FOV, view-distance, obstacle line-of-sight and target-team rules. No AI perception range or decision cadence was intentionally reduced.

### Zombies startup and HUD
- Added an option to defer navigation-grid rebuilding while barricade visuals/colliders are restored.
- Zombies startup now restores the barricades and performs one navigation-grid rebuild after all barricade colliders are in place, rather than rebuilding after each barricade.
- Throttled the Zombies HUD refresh to approximately 8.3 updates per second (0.12-second interval) instead of rewriting its DOM content every simulation frame. Gameplay simulation, enemy AI, boss telegraphs, combat and timers remain frame-updated.

### Renderer diagnostics
- Added a bounded 180-frame rolling sample buffer.
- Measures frame callback, active gameplay update and renderer submission CPU durations.
- Captures Three.js draw calls, triangles, geometry count and texture count.
- Exposed a read-only browser diagnostic function at `window.operationZeroDiagnostics.getPerformanceSnapshot()`.

## Known remaining performance work

- No real-browser baseline or post-change benchmark was captured in this environment.
- GPU execution time, shader compilation stalls, actual memory bytes, device thermals and dropped frames require browser/device profiling; renderer submission time is not GPU time.
- Geometry merging/instancing, map LOD/occlusion, shadow quality comparison, raycast candidate filtering, asset streaming and longer-session leak checks remain candidates for measured Stage 22 investigation. They should only be changed when profiling demonstrates a real bottleneck and regression checks protect visual/gameplay quality.
- AI navigation remains grid-based A*; Stage 21 did not reduce perception distances, agent counts, Zombie counts, map detail or gameplay features.

## Stage 22 measurement protocol

1. Capture the diagnostic snapshot in the browser at the same viewport and graphics preset before/after any further optimization.
2. Test Training, FFA, team/objective modes, Search & Destroy, Gun Game and Zombies, including a late Zombies wave and Warden encounter.
3. Record frame/update/render-submission average, p95 and maximum; draw calls, triangles, geometry and texture counts.
4. Compare Low, Balanced and High presets and at least one lower-powered device.
5. Check for sustained memory/geometry/texture growth across repeated matches, map changes, respawns and rematches.
6. Verify visual quality, input responsiveness, AI behavior and every mode after any additional optimization.

## Stage 21 result

Source-level optimizations and diagnostics are integrated. Stage 21 is complete at source-review level. Real runtime benchmarks and device verification remain explicitly assigned to Stage 22.
