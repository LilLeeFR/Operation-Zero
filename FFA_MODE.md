# Free-For-All — Stage 7

## Mode rules
- Solo player versus four computer-controlled rivals in the existing training compound.
- Four-minute match clock.
- First combatant to 20 eliminations ends the match; otherwise the match ends when time expires.
- The player's result is a win when their elimination count exceeds the highest individual rival score.
- Rivals can acquire and engage the player or other rivals when their perception checks allow it.
- Eliminated rivals respawn after 4.5 seconds. The player respawns at the player deployment point after an elimination and receives a brief 2.5-second protection window.

## Combat and AI integration
- The Stage 6 A* navigation and perception system is instantiated using the training world's static collision boxes.
- Four original low-poly armored rival characters are created at separated deployment points and follow patrol routes.
- Each rival resolves a visible target from the player and other active rivals; the existing AI state machine handles patrol, engage and lost-target investigation.
- Rival attacks require engage state, range and current unobstructed line of sight.
- Player shots use the screen-center ray from the active camera and the scene's nearest intersection, so map geometry blocks shots. The equipped fictional weapon profile determines in-game damage; head hits use a separate game-balance value.
- Rival health bars appear after damage. Rivals are removed on elimination and re-created after the respawn delay.

## Match UI and profile
- FFA HUD shows player eliminations, rival leader score, remaining time, player losses and health.
- Results overlay reports win/loss and match totals, with rematch and return-to-menu actions.
- Controller navigation and A/B actions are wired for result actions; keyboard focus/Enter works through standard buttons.
- Completed matches update local profile matches, wins, losses, eliminations, deaths, shots, hits, headshots and XP. Existing save version remains compatible; missing death totals default to zero.

## Controls
- Keyboard/mouse: WASD move, mouse look, left click fire, right click aim, R reload, Q switch weapon, Shift sprint, Space jump, Escape pause.
- Xbox-compatible controller: left stick move, right stick look, RT fire, LT aim, X reload, Y switch weapon, L3 sprint, A jump, Menu pause.

## Boundaries
- This is local solo play against AI, not online multiplayer.
- The existing training compound is reused; no separate map selection is added.
- AI visuals, hit detection, combat balance, respawns and match flow are source-integrated but still require browser gameplay verification in Stage 22.
- No live-host deployment or runtime performance claim is made here.
