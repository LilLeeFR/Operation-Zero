# Team Deathmatch — Stage 8

## Mode format
- Local solo match: the player is assigned to BLUE.
- Two BLUE AI teammates join the player; three RED AI opponents complete a 3v3 match.
- Four-minute match clock.
- First team to 30 eliminations wins. If time expires first, the higher team score wins; equal scores produce a draw.
- All AI agents respawn after 4.5 seconds. The player respawns at the existing player deployment point and receives 2.5 seconds of temporary protection.

## Team behavior
- Each AI agent carries an explicit team identifier through the shared AI system.
- A shared `selectEnemyTarget` helper chooses only visible opponents, excluding the agent itself and same-team candidates.
- BLUE AI agents protect the player by targeting RED opponents, never the player or BLUE teammates.
- RED AI agents target the player and BLUE AI agents.
- AI attacks and player hit resolution both respect team membership. Player shots intersecting a teammate do not damage that teammate and do not pass through them.
- Team-colored shoulder markers and beacons distinguish BLUE and RED characters.

## Scoring
- Player eliminations and BLUE AI eliminations add one point to BLUE.
- RED AI eliminations of BLUE AI or the player add one point to RED.
- Individual player eliminations and deaths are still tracked separately.
- The HUD displays BLUE score, RED score, time, player deaths and player condition.
- Match results show team totals, player eliminations and deaths, and win/loss/draw status.

## Persistence
- Completed team matches update overall match, elimination, death, shot, hit, headshot, win/loss and XP totals.
- Team-specific match, win, loss and draw totals are saved.
- Existing save data remains compatible; missing team counters default to zero without resetting player progress.
- The Player Profile displays the new team statistics.

## Controls
- Keyboard/mouse: WASD move, mouse look, left click fire, right click aim, R reload, Q switch weapon, Shift sprint, Space jump, Escape pause.
- Xbox-compatible controller: left stick move, right stick look, RT fire, LT aim, X reload, Y switch weapon, L3 sprint, A jump, Menu pause.
- Deployment and result screens retain keyboard and controller navigation. Rematch restarts the current mode.

## Boundaries and verification
- This is a single-player experience with computer-controlled teammates and opponents; it is not online multiplayer.
- Team Deathmatch reuses the existing training compound and combat/weapon systems.
- Team targeting, friendly-fire protection, scoring, respawns, save fields and UI wiring have passed source-level review and focused helper checks.
- Browser runtime, AI behavior in the rendered scene, controller hardware and match balance remain deferred to Stage 22.
