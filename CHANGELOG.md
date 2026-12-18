# Changelog

## 0.7.0 — Stage 7 Free-For-All
- Added Training and Free-For-All deployment selection.
- Integrated four AI rivals with patrol, perception, target selection, rival-vs-rival engagements, health and respawns.
- Added obstruction-aware player hit detection, fictional weapon damage, player health and respawns.
- Added four-minute/20-elimination match rules, FFA HUD, results, rematch and profile stat persistence.
- Added backward-compatible death statistic and `FFA_MODE.md`. Browser runtime verification is deferred to Stage 22.

## 0.6.0 — Stage 6 AI architecture
- Added modular AI state, perception, A* navigation and agent management.
- Added LOS occlusion, patrol/investigate/engage/disabled states, bounded investigation, target resolver, lifecycle events and snapshots.

## 0.5.0 — Stage 5 Gunsmith
- Replaced the WEAPONS placeholder with saved fictional builds and stat-changing module options.
- Added save schema v1-to-v2 migration preserving existing profile data.
