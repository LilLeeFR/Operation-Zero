# Game Mode Status

| Mode | Stage | Status | Core rules |
|---|---:|---|---|
| Free-for-All | 7 | Implemented; runtime QA deferred | Four AI rivals, 20 eliminations or four minutes |
| Team Deathmatch | 8 | Implemented; runtime QA deferred | 3v3, first to 30 or four minutes |
| Domination | 9 | Implemented; runtime QA deferred | Three capture zones, passive territory score, 100 points |
| Hardpoint | 9 | Implemented; runtime QA deferred | Four rotating zones, uncontested hold score, 100 points |
| Kill Confirmed | 9 | Implemented; runtime QA deferred | Confirm enemy tags, deny friendly tags, 30 points |
| King of the Hill | 9 | Implemented; runtime QA deferred | Central uncontested hill score, 100 points |
| Search and Destroy | 10 | Implemented; runtime QA deferred | Alternating 3v3 attack/defend rounds, one life per round, two plant sites, timed plant/defuse, bomb detonation and first to four round wins |
| Gun Game | 10 | Implemented; runtime QA deferred | Solo FFA against five AI rivals, eight weapon tiers, elimination advancement and final-tier victory |
| Zombies Survival | 13–15 | Base, progression, special enemies and Warden boss implemented; runtime QA deferred | Quarantine Yard, escalating waves, A* pursuit, points economy, four wall buys, ammo resupply, optional route gates, repairable barricades, Runner/Brute/Screamer variants, three-phase Warden with evadable shockwave telegraph, boss HUD and lifetime statistics |

## Shared implementation
- One human player; all other combatants are AI.
- Team modes use player + two BLUE AI versus three RED AI.
- Shared weapon/ammunition, health, AI perception, collision and result UI; respawns are disabled within Search and Destroy rounds and resume between rounds.
- Search and Destroy and Gun Game use the existing solo AI combat simulation; no online multiplayer is represented.
- No online multiplayer is represented.
- All eight multiplayer combat modes can deploy on any of the ten Stage 11 multiplayer maps; Training Compound remains a separate practice environment.
- Map-specific objective/site coordinates, spawns and AI patrols are supplied by `map-system.js`.

## Verification
Stage completion means source integration/review, not end-to-end browser QA. Stage 11 adds ten original multiplayer arenas with per-map collision, landmarks, spawns and objective locations. Stage 15 has isolated special-archetype/boss-controller/save tests, Stage 14 has isolated economy/purchase/repair/save tests and Stage 13 has isolated wave-state tests for first-wave spawning/clear, Wave 2 escalation, simultaneous-hostile cap and end-state transition. Stage 10 has isolated rule tests for planting, detonation, alternating sides, defusing, round timeout, elimination victory and Gun Game tier advancement. All runtime, hardware-controller, balance and performance verification is reserved for Stage 22.
