# Operation Zero Development Log

## Stage 3 — Controller implementation (source review complete; runtime verification deferred)
- Added Gamepad API detection, controller navigation, Xbox-compatible action map, remapping and persistent preferences.
- Corrected polling-detected disconnect fallback to reset active input source to keyboard/mouse.

## Stage 4 — Weapon architecture (source review complete; runtime verification deferred)
- Added standalone fictional weapon catalog/state architecture, magazine/reserve state, cooldown, reload, aim, switching, snapshots and events.
- Integrated mouse/controller fire and aim, keyboard/controller reload and switching, and weapon/ammo HUD.

## Stage 5 — Gunsmith (source review complete; runtime verification deferred)
- Added per-platform saved fictional builds, three configuration slots, effect descriptions, stat previews and equip action.
- Added save schema v1-to-v2 migration; WeaponSystem applies saved capacity, firing interval, reload timing and aim view.

## Stage 6 — AI architecture (source review complete; runtime verification deferred)
- Added binary-heap A* navigation grid from static AABB colliders, LOS/FOV perception, patrol/investigate/engage/disabled state machine, per-agent target resolver, agent lifecycle events and snapshots.
- Added reusable team-aware visible-opponent selection helper and `AI_ARCHITECTURE.md` integration contract.

## Stage 7 — Free-For-All (source integration and syntax review complete; runtime verification deferred)
- Added Training/FFA deployment selection and passed selected mode through main menu into the range.
- Spawned four distinct low-poly AI rivals with patrols, per-agent targeting, line-of-sight/FOV checks and rival-vs-rival/player engagements.
- Added obstruction-aware player raycast, fictional weapon damage, rival health, elimination/respawn, player health/death/respawn, four-minute/20-elimination rules, HUD, results, rematch and profile persistence.
- Added `FFA_MODE.md`.

## Stage 8 — Team Deathmatch (source integration and focused helper checks complete; runtime verification deferred)
- Added Team Deathmatch deployment selection and a 3v3 roster (player + two BLUE AI teammates versus three RED AI opponents).
- Added explicit AI team IDs and reusable visible-opponent selection that filters same-team candidates; BLUE AI will not target the player or BLUE teammates.
- Added team-colored shoulder/beacon identifiers and player-side friendly-fire prevention.
- Added team score credit for player eliminations, AI eliminations and player deaths; 30-point cap and four-minute time limit with draw support.
- Reused AI health, attack, elimination, respawn and player protection systems.
- Added BLUE/RED scoreboard labels and colors, team result text, same-mode rematch, controller-compatible result flow and team-specific saved profile counters.
- Updated the Player Profile with team match/win/loss/draw statistics and documented `TEAM_DEATHMATCH.md`.
- Parsed changed JavaScript modules and checked static DOM IDs. Focused target-selector tests verified same-team filtering, visibility filtering, no-target handling and preserved FFA target selection. No browser or controller test was run.

## Stage 22 verification backlog
Verify AI navigation around cover, visibility/occlusion, FFA rival engagements, TDM teammate protection and target selection, team scoring attribution, player/rival respawns, match clocks/score caps/ties, result screens, rematches, save persistence, keyboard/mouse and controller-only play, plus performance.

## Next task
Stage 9 — objective modes.
