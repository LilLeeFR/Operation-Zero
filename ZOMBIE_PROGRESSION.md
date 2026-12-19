## Stage 48 — in-world Annex campaign archive and objective tracking
- Added a physical, route-gated Records Annex campaign archive terminal using the existing Annex terminal structure, with a dedicated beacon and chapter-state lighting.
- Added a read-only archive dialog backed by saved campaign progression: chapter tabs, locked/ready/complete states, lifetime objective progress, reward XP and recovered story intel.
- Connected keyboard interaction (E), Xbox interaction (X), D-pad chapter navigation, A selection and B/Escape/close-button exit. The modal traps keyboard focus and suspends match simulation while open.
- Added export-manifest registration and regression tests for route gating, terminal visibility, archive content, controller/keyboard wiring, simulation pause and focus containment.
- GitHub Actions run `50443757115` passed Node.js 20 syntax validation and all 174 tests (174 passed, 0 failed). Actual rendered GPU/browser interaction and physical controller use remain unverified external QA.

## Stage 47 — persistent Zombies Annex campaign chapters and narrative intel
- Connected the four existing campaign chapter definitions to the actual Zombies match-recording path; lifetime totals now include recovered secrets and sectors opened as well as the existing Annex activity counters.
- Added ordered, one-time chapter completion and story-intel unlocks across matches. Chapter rewards grant 600 / 1,000 / 1,500 / 2,200 progression XP through the existing match-finish progression path.
- Normalized duplicate and unknown chapter/intel IDs to protect saved profile state.
- Added the Zombies Career campaign timeline with objective progress, chapter status and recovered story intel; saved run details now identify chapters unlocked in that run.
- Added regression coverage for all four chapter thresholds, sequential prerequisites, cross-run progression, one-time rewards, malformed legacy collections and career UI integration.
- GitHub Actions run `50443386772` passed Node.js 20 syntax validation and all 169 tests (169 passed, 0 failed). Browser/GPU, physical-controller, assistive-technology, device-performance and production-deployment checks remain external release gates.

# Zombies Progression — Stage 14

## Economy

Every run begins with 750 points. Points are earned and spent inside the current run, persist through all waves and intermissions, and reset when a new run begins.

| Event | Points |
|---|---:|
| Hostile elimination | +100 |
| Headshot elimination bonus | +25 |
| Wave clear | +200 + 25 × wave number |

Points are awarded once per credited elimination. Equipment eliminations award the normal elimination amount; the headshot bonus is reserved for a confirmed weapon headshot.

## Weapon wall buys

Each station can be purchased once per run. The selected weapon becomes the active run's primary while the selected secondary and perks remain in place.

| Weapon | Cost |
|---|---:|
| VECTOR PULSE | 900 |
| BREAKER SHOT | 1,100 |
| LONGWATCH DMR | 1,400 |
| SENTINEL RAIL | 1,800 |

## Ammunition resupply

The AMMUNITION RESUPPLY station costs 450 points. It refills the active run's primary and secondary weapons to their configured magazine size and starting reserve capacity.

## Optional route gates

| Gate | Cost | Effect |
|---|---:|---|
| CENTRAL ACCESS GATE | 1,200 | Opens the central shortcut |
| RESEARCH WING GATE | 1,800 | Opens the northern shortcut |

Each gate is a physical mesh with a collision box. Buying a gate removes the mesh and collider, rebuilds the live A* navigation grid and invalidates agents' cached paths. Side lanes remain available, so players are not forced to buy a gate to finish a wave.

## Barricades

WEST WINDOW, EAST WINDOW and SOUTH WINDOW each have four physical boards. Zombies can attack a board when they reach its window while the operator is defending nearby. Each board costs 100 points to repair. Board meshes and collision boxes update as boards are lost or restored.

## Controls

- Keyboard: press **E** near a station, route gate or barricade.
- Xbox-compatible controller: press **X** near an available interaction. Outside interaction range, X remains reload.
- The Zombies HUD shows current points and the nearest available interaction with its cost. Insufficient points are clearly indicated.

## Run and profile persistence

Points, purchased wall weapons, opened routes and barricade condition persist throughout a run and reset on rematch/new deployment. At run end, the profile records lifetime points earned, wall weapons purchased, route gates unlocked and barricade repairs. The run results also show points earned/spent and purchases.

Save schema remains v3. Older profiles receive zero defaults for the new counters without losing existing progression.

## Verification boundary

The progression module passed isolated tests for economy rewards, purchases, duplicate purchase prevention, insufficient funds, ammo resupply, route unlocks, barricade repair limits, board damage/repair and save compatibility. Static source checks covered range integration, route collider removal, A* rebuild, barricade collision refresh, E/X interactions and UI/profile references. Browser gameplay, rendered collisions, actual AI route/barricade behavior, controller hardware, browser storage, balance, live-host and performance have not been verified and remain in the Stage 22 QA backlog.

## Persistent match records (Stage 24)

Completed runs are recorded in `save.zombieMatchHistory` (latest 20), including the wave reached, kills, survival seconds, points earned and spent, weapon purchases, route unlocks, barricade repairs, special kills, boss defeats, and completion timestamp. Player bests are tracked as `profile.zombieBestKills`, `profile.zombieBestSurvivalSeconds`, and `profile.zombieBestPoints`; `profile.highestWave` remains the career wave record. The match results screen surfaces best kills and best survival time. This is local save progression, not cloud synchronization.


## Records Annex tactical operation board — Stage 39
The Records Annex now contains an operation board unlocked after the Archive Warden is defeated. It launches the existing sequential Annex mission system with one of four selectable variants:
- Standard Containment: baseline target and reward multipliers.
- Rapid Response: 0.8 target multiplier (including hold duration) and 0.9 reward multiplier.
- High Pressure: 1.35 target multiplier and 1.5 reward multiplier.
- Containment Hold: 1.5 hold-duration multiplier, 1.15 multiplier for other objectives and 1.25 reward multiplier.

Elite-cycle scaling is applied before the selected variant multiplier. Completed variant counts are stored in each Zombies match record, per-match-modifier career stats and lifetime career totals. The board is keyboard and controller accessible and pauses match simulation while open. Verification: 128/128 automated tests passed in GitHub Actions run 50441220554.


## Multi-phase Annex operation chain — Stage 40
The operation board can launch the Containment Recovery Sequence. Its three phases require both Annex security upgrades, one completed eight-hostile recovery contract, and a scaled Annex hostile sweep. Each phase pays points; the full sequence adds a completion bonus. Repeat operations increase hostile requirements and rewards, while the permanent two-upgrade phase remains fixed so it can be completed again. The live range advances phases from actual upgrade purchases, recovery-contract completions and Annex eliminations. Chain starts, completions, points and per-variant totals persist in match history, modifier career stats and lifetime career totals. Verification: 132/132 automated tests passed in GitHub Actions run 50441499657.


## Annex containment surges — Stage 41
After the Archive Warden is defeated, containment surges can begin at Wave 8. Each cycle has a six-second warning, eighteen-second active vent phase and twelve-second cooldown, then becomes eligible again three waves later. The marked vent zone deals seven damage every 3.5 seconds to an exposed player, and active surges temporarily increase hostile movement speed by 15%. Surviving the active phase awards 1,000 points. Surge count, exposure damage and reward totals persist in match history, modifier career records and lifetime Zombies career totals. Verification: 137/137 automated tests passed in GitHub Actions run 50441746367.


## Event-specific Annex formations — Stage 42
The Surge Response formation is triggered when a containment surge becomes active; Operation Sweep is triggered when the multi-phase operation chain enters its hostile-sweep phase. Each formation has two additional hostiles and a 2.5-second warning telegraph before they spawn. Formation profiles apply bounded health, speed and damage multipliers and award a small per-elimination bonus. The director prevents overlapping formation spawns, tracks each formation's remaining members and records formations triggered/cleared, formation eliminations and bonus points in match history, modifier career stats and lifetime Zombies career totals. Verification: 142/142 automated tests passed in GitHub Actions run 50442029756.


## Adaptive Annex wave director — Stage 43
At each wave start, the director evaluates active containment surges, whether the operation chain is in its hostile-sweep phase, and previously cleared formations. It adjusts the actual wave spawn interval, alive limit, pending hostile count and reward multiplier within bounded profiles. Adaptive events create Annex elimination challenges with a target based on added pressure; Annex eliminations advance them and award points on completion. Incomplete challenges are marked expired when a later wave replaces them. Event/hostile/challenge/reward totals persist in match history, modifier career stats and lifetime Zombies career totals. Verification: 148/148 automated tests passed in GitHub Actions run 50442314548.


## Annex event contracts — Stage 44
The operation board offers three replayable contracts: Vent Stabilization requires a containment surge and a formation clear; Operation Sweep requires an operation-chain completion and an adaptive challenge; Adaptive Containment requires two adaptive challenges and two formation clears. Each contract captures current event counters at acceptance, so only new progress counts. One contract can be active at a time. Completion awards its points once; after completion, a contract can be accepted again with a 10% reward scale per subsequent acceptance. Accepted/completed totals, points and per-contract completions persist in match history, modifier career records and lifetime Zombies career totals. Verification: 154/154 automated tests passed in GitHub Actions run 50442523335.


## Linked tactical operations — Stage 45
The Annex operation board offers three tactical packages: Containment Command (event contract + operation chain + surge + formation clear), Archive Purge (operation chain + two adaptive challenges + two formation clears), and Full Annex Recovery (two event contracts + two operation chains + two surges). Each package captures an acceptance-time baseline, so earlier match events do not count. Only one tactical package can be active at a time. Completion awards once; repeat acceptances scale the reward by 12% per subsequent start and require fresh progress. Starts, completions, points and per-package totals persist in match history, modifier career records and lifetime Zombies career totals. Verification: 159/159 automated tests passed in GitHub Actions run 50442708800.


## Annex campaign milestones and cosmetic collection — Stage 46
Four lifetime milestones are evaluated from saved Zombies career totals: Annex Commander (one tactical operation), Vent Warden (five surges and five formation clears), Annex Strategist (five tactical operations and five event contracts), and Quarantine Legend (ten tactical operations, ten surges and ten adaptive challenges). Unlocks award progression XP and one-time cosmetic-only collection items: Annex Command Patch, Vent Warden Emblem, Annex Strategist Crest and Quarantine Legend Banner. The player profile stores the cosmetic IDs; save migration validates the collection and lifetime totals. Milestone XP is included in the existing match-finish progression award. Verification: 165/165 automated tests passed in GitHub Actions run 50443020912.
