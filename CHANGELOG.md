# Changelog

## 0.6.0 — Stage 6 AI architecture
- Added modular AI state, perception, A* navigation and agent management in `ai-system.js`.
- Added LOS occlusion against world AABB colliders, patrol/investigate/engage/disabled states, bounded investigation and staggered decision updates.
- Added lifecycle/state events, snapshots, unique agent IDs and disposal.
- Added `AI_ARCHITECTURE.md` integration documentation. No live opponents or combat are claimed; FFA integration is Stage 7.

## 0.5.0 — Stage 5 Gunsmith
- Replaced the WEAPONS placeholder with a configuration workbench.
- Added per-weapon saved configurations, equipped weapon selection and fictional module options.
- Applied saved configurations to in-game capacity, firing interval, reload timing and aim view.
- Added save schema v1-to-v2 migration preserving existing profile data. Runtime verification is deferred to Stage 22.

## 0.4.0 — Stage 4 weapon architecture
- Added standalone fictional weapon catalog/state architecture and integrated range controls/HUD.
- Runtime and hardware verification are deferred to Stage 22.
