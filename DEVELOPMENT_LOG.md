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

## Stage 10 — Search and Destroy + Gun Game (source integration and isolated rules tests complete; runtime verification deferred)
- Added `round-modes.js` with deterministic round rules and Gun Game progression.
- Added Search and Destroy: solo 3v3, alternating attack/defend sides, one life per operator per round, two marked plant sites, sustained plant/defuse interactions, bomb countdown/detonation, defender timeouts, elimination round wins and first-to-four match victory.
- Added AI routing to assigned sites and retargeting to the planted objective; surviving operators carry the round until the next round reset.
- Added Gun Game: five independent AI rivals, eight distinct weapon profiles, elimination-based advancement for human and AI operators, final-tier victory, timed fallback and a reusable final melee tier.
- Extended the existing weapon system with direct tier selection and added persistent Search and Destroy / Gun Game match statistics without resetting existing saves.
- Added both modes to PLAY, updated player profile statistics, and added `ROUND_MODES.md`.
- Focused rules tests passed for plant, detonation, alternating roles, defuse, round timeout, last-team elimination and Gun Game tier completion. Browser/controller/live-host/performance tests remain deferred to Stage 22.

## Stage 22 verification backlog
Verify Search and Destroy team assignment, round alternation, single-life elimination, plant/defuse input on keyboard and controller, AI site routing, bomb detonation, timeouts, round/match victory, rematches and saved statistics. Verify Gun Game human/AI tier advancement, weapon switching lockout, all eight profiles, melee range, respawns, timer fallback, victory/results and saved statistics. Also run every previous stage regression.

## Next task
Stage 11 — Map development.

## Next task
Stage 9 — objective modes.


## Stage 9 — Objective modes (source integration and logic review complete; runtime verification deferred)
- Added reusable objective rules/scoring for Domination, Hardpoint, Kill Confirmed and King of the Hill.
- Integrated all four modes as solo 3v3 BLUE-vs-RED matches with five AI agents, existing player combat/health/respawns, team-aware target selection and friendly-fire prevention.
- Domination has three independent capture zones and passive score for owned zones; contested zones pause capture and score.
- Hardpoint rotates among four locations every 45 seconds and awards score while only one team occupies the active zone.
- King of the Hill uses a central hold zone and the same uncontested scoring rule.
- Kill Confirmed drops team-colored tags on AI/player eliminations; opponents confirm tags for points and teammates deny their own tags. AI routes toward available tags when not engaging an opponent.
- Added objective markers, floating tag models, objective HUD, match end/results/rematch and backward-compatible profile counters.
- Added `OBJECTIVE_MODES.md` and `GAME_MODE_STATUS.md`; updated the project checkpoint and export manifest.
- Browser, rendered gameplay, controller hardware, live deployment and performance tests were not run; deferred to Stage 22.

## Stage 22 verification backlog
Verify all four objective rules, zone capture/contesting, hardpoint rotation, hill scoring, tag drops/confirmation/denial, AI objective navigation, team scoring, time/score endings, result/rematch flow, save counters, controller-only use and performance.

## Next task
Stage 10 — Search and Destroy and Gun Game.
