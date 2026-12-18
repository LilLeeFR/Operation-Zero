# Game Mode Status

| Mode | Stage | Status | Core rules |
|---|---:|---|---|
| Free-for-All | 7 | Implemented; runtime QA deferred | Four AI rivals, 20 eliminations or four minutes |
| Team Deathmatch | 8 | Implemented; runtime QA deferred | 3v3, first to 30 or four minutes |
| Domination | 9 | Implemented; runtime QA deferred | Three capture zones, passive territory score, 100 points |
| Hardpoint | 9 | Implemented; runtime QA deferred | Four rotating zones, uncontested hold score, 100 points |
| Kill Confirmed | 9 | Implemented; runtime QA deferred | Confirm enemy tags, deny friendly tags, 30 points |
| King of the Hill | 9 | Implemented; runtime QA deferred | Central uncontested hill score, 100 points |
| Search and Destroy | 10 | Planned | Round-based attack/defend objective |
| Gun Game | 10 | Planned | Weapon progression on eliminations |
| Zombies Survival | 13–15 | Planned | Waves, survival maps, special enemies and bosses |

## Shared implementation
- One human player; all other combatants are AI.
- Team modes use player + two BLUE AI versus three RED AI.
- Shared weapon/ammunition, health, respawn, AI perception, collision and result UI.
- No online multiplayer is represented.
- All current gameplay modes reuse the training compound; dedicated map development is Stage 11.

## Verification
Stage completion means source integration/review, not end-to-end browser QA. All runtime, hardware-controller, balance and performance verification is reserved for Stage 22.
