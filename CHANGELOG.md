## 0.9.0 — Stage 9 Objective Modes
- Added Domination, Hardpoint, Kill Confirmed and King of the Hill deployments.
- Added solo 3v3 BLUE-vs-RED matches, objective-specific scoring, timers, capture/hold rules, rotating hardpoint and visible collectible/deniable tags.
- Added AI patrol routing toward objectives and tags, 3D objective markers, objective HUD, results/rematch and persistent objective match statistics.
- Added objective mode and game-mode status documentation. Browser runtime verification remains deferred to Stage 22.

# Changelog

## 0.8.0 — Stage 8 Team Deathmatch
- Added Team Deathmatch deployment alongside Training and Free-For-All.
- Added a 3v3 local match with two BLUE AI teammates and three RED opponents.
- Added team-aware AI target selection, same-team target exclusion and player friendly-fire protection.
- Added team-colored character identifiers, BLUE/RED scoring, player/AI kill attribution, respawns and 30-point/four-minute/draw match rules.
- Added team HUD, results, same-mode rematch, controller navigation and saved team match/win/loss/draw statistics.
- Added Player Profile team stats and `TEAM_DEATHMATCH.md`. Browser runtime verification is deferred to Stage 22.

## 0.7.0 — Stage 7 Free-For-All
- Added Training and Free-For-All deployment selection.
- Integrated four AI rivals with patrol, perception, target selection, rival-vs-rival engagements, health and respawns.
- Added obstruction-aware player hit detection, fictional weapon damage, player health and respawns.
- Added four-minute/20-elimination match rules, FFA HUD, results, rematch and profile stat persistence.
- Added backward-compatible death statistic and `FFA_MODE.md`. Browser runtime verification is deferred to Stage 22.

## 0.6.0 — Stage 6 AI architecture
- Added modular AI state, perception, A* navigation and agent management.
- Added LOS occlusion, patrol/investigate/engage/disabled states, bounded investigation, target resolver, lifecycle events and snapshots.
