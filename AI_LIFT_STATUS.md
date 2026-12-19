## Stage 91 — map transition cleanup and isolation
- `buildMapGeometry` now resets the active connector sequencer and adapter, restores the AI participant's prior state and clears its external movement goal, and resets the old map's lift before removing old geometry.
- Blacksite and Foundry lift instances retain independent travel and blocked state. Replay events are filtered by each lift's unique connector ID.
- GitHub Actions [50538746866](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50538746866) passed syntax validation and 533/533 automated tests.
- Actual browser map transitions during active traversal remain unverified.

## Stage 90 — Foundry lift adapter
- Added a second map-specific physical lift definition, `foundry-maintenance-lift`, on the Foundry multiplayer map. The existing shared builder creates the lift platform, shaft rails, upper landing, call panels and status light, and tracks the moving platform collider.
- The active map's lift is registered in the multi-level graph and passed through the AI connector sequencer. The existing lift coordinator owns approach, boarding, rider carry, occupancy pauses and disembarkation. Replay events are filtered by the lift's unique ID.
- Blacksite's original lift remains first in the definition list and its existing tests remain intact. Maps without a lift retain the flat A* fallback.
- Verification: GitHub Actions [50538585641](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50538585641) passed syntax validation and 530/530 automated tests.
- Browser-rendered Foundry lift and replay playback remain unverified.

## Stage 89 — traversal sequencer integration
- Blacksite's physical lift route now runs through `AIConnectorTraversalSequencer`. The sequencer owns route-step ordering and adapter lifecycle; `AILiftCoordinator` continues to own lift-specific staging, boarding, rider carry, landing transitions and occupied-shaft safety.
- Replanning is restricted to safe lower staging states and does not detach a rider or reset an active upper-level traversal. Match reset and missing-agent cleanup reset both sequencer and lift coordinator.
- GitHub Actions [50538207946](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50538207946) passed syntax validation and 528/528 automated tests. Only Blacksite currently has a physical lift adapter; additional map connectors remain unimplemented.

# AI Lift-Aware Navigation Status

## Implemented

- Stage 88 introduces a reusable multi-level connector graph for authored lifts, stairs, ramps and other level transitions. It supports multiple named connectors, directed or bidirectional travel, route selection by total travel time, level-aware staging selection, dynamic blocked/disabled state and graph revisions.
- Blacksite's existing lift is registered as a graph connector. AI lift assignment checks that a valid route and reachable staging point exist before starting; the existing lift coordinator still owns physical boarding, riding and disembarking. Replay seeking synchronizes connector obstruction state with the recorded lift state.
- Maps without a registered connector retain their existing flat-navigation path; the connector graph is empty and does not replace the shared A* grid.

- On Blacksite matches, one eligible patrol AI is assigned a deterministic lift route using a dedicated navigation grid that excludes only the moving lift platform collider. The existing shared navigation grid remains authoritative for other AI.
- The patrol approaches a safe lower staging point, waits for the correct landing, boards the platform without horizontal teleporting, and is carried by the same platform delta as its visual model.
- At the rooftop level, the AI walks from the platform onto the upper landing edge, waits, returns to the platform only when it is at the upper landing, rides down, and walks off at the lower staging point. External movement goals are cleared and the AI's previous patrol state is restored at completion.
- The coordinator waits at safe staging points when the player or another AI occupies the shaft. A paused/moving lift cannot be boarded; a rider is carried while non-riders block unsafe motion.
- When the Blacksite access door or lift clearance changes, both the shared AI navigation grid and the coordinator's private route grid are rebuilt. The coordinator re-paths its active external goal after the door opens.
- The lift patrol is reset on match/map changes. During replay, live coordination is disabled; recorded AI actor samples and lift target/occupancy events reconstruct the route and platform motion.

## Automated verification

Stage 88 connector-graph tests and range integration passed GitHub Actions [50537885827](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50537885827) with Node.js syntax validation and 520/520 automated tests. Stage 87 baseline remains [50536642929](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50536642929), 513/513.

Coverage includes coordinator startup, safe boarding, non-teleporting horizontal transitions, upper/lower landing waits, return trip, blocked shaft behavior, navigation refresh, external-goal reset and live range integration.

## Runtime verification still required

Browser-rendered AI approach, lift riding, rooftop disembarkation, model synchronization, combat-mode interaction, replay playback, physical controller input and performance remain Stage 22 checks. The physical connector execution path is enabled for the Blacksite service lift and the Foundry Maintenance Lift. Each map has its own lift ID, physical platform and adapter route; the active map's connector graph selects the corresponding adapter. Maps without an authored lift retain flat A* navigation. The Foundry round-trip regression now verifies both directions, upper landing dwell and patrol restoration. Remaining browser-rendered traversal, replay playback and physical-device checks are tracked under Stage 22.

## Stage 92 verification

- GitHub Actions [50539026956](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50539026956) passed syntax validation and 534/534 automated tests.
- Foundry's complete AI round trip returns the agent to patrol and releases coordinator ownership, rider, navigation and prior-state references.
- Browser-rendered lift traversal and replay playback remain unverified.

## Stage 93 — sequencer lifecycle and map isolation

- Completed connector routes release live agent, graph and adapter references; the completed route snapshot retains final level and route-step information without retaining runtime systems.
- Blacksite and Foundry graph tests confirm that only the active map's connector adapter is selected. A connector-free graph cannot start traversal.
- GitHub Actions [50539267393](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50539267393) passed syntax validation and 535/535 tests.

## Stage 94 — graph mutation safety

- Multi-level graph updates now advance revisions for routing cost and direction changes, in addition to connector availability, endpoints and landing coordinates. This ensures the sequencer can observe changed route topology/cost.
- Malformed connector definitions and updates are rejected without changing graph state. Connector definitions and endpoint points remain immutable.
- GitHub Actions [50539432437](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50539432437) passed syntax validation and 538/538 tests.

## Stage 95 — connector failure and recovery diagnostics

- The sequencer exposes distinct blocked reasons for adapter availability, failed starts, blocked results, malformed results and missing routes.
- Replanning remains gated by adapter safe-to-detach approval. A blocked route can retain its AI actor until graph changes make a valid route available again.
- GitHub Actions [50539617990](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50539617990) passed syntax validation and 540/540 tests.

## Stage 96 — shaft clearance and rider support

- AI/player shaft occupancy uses a safety margin around the platform footprint, so actors close to the lift edge still prevent unsafe motion.
- Player carry now requires the player to be grounded and within the actual inset platform support surface; proximity to the shaft alone no longer counts as riding.
- Blacksite and Foundry landing geometry checks confirm edge alignment and usable lateral overlap. GitHub Actions [50539776657](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50539776657) passed 543/543 tests.

## Stage 97 — replay event isolation

- Lift replay reconstruction filters by the active lift's unique connector ID and validates event timestamps/payloads before applying state.
- Out-of-order event arrays are processed chronologically, with stable ordering for events sharing a timestamp. Reverse seeking reconstructs from the event history deterministically.
- GitHub Actions [50539922650](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50539922650) passed syntax validation and 545/545 tests.

## Stage 98 — collider and navigation synchronization

- Live lift movement and replay reconstruction now use one validated helper to update the platform transform before refreshing its dynamic collision bounds.
- Navigation-clearance transitions are verified in both directions for Blacksite and Foundry.
- GitHub Actions [50540196965](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50540196965) passed syntax validation and 548/548 tests.

## Stage 99 — lift state reset resilience

- Invalid delta and occupancy option values no longer cause movement or unintended blocking; only explicit boolean blocked=true pauses a moving lift.
- Both authored map lifts reset correctly from mid-travel, upper, blocked and replay-restored states, returning to the lower landing and restoring navigation clearance.
- GitHub Actions [50540334643](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50540334643) passed 550/550 tests.

## Stage 100 — connector lifecycle integration

- A shared cleanup path now resets the sequencer and coordinator for map rebuild, match reset and AI actor removal.
- Map/match reset returns the physical lift to its lower landing and synchronizes the collider. Actor removal releases the missing AI's traversal state without forcibly moving a potentially occupied lift.
- GitHub Actions [50540484685](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50540484685) passed 550/550 tests.

## Stage 101 — upper landing clearance staging

- When shaft occupancy interrupts an AI after ascending, all upper-level approach/dwell/wait states retain the upper landing as their safe staging point. The AI is no longer redirected to the lower call point while on the upper level.
- GitHub Actions [50540617440](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50540617440) passed syntax validation and 550/550 tests.

## Stage 102 — atomic coordinator startup

- Coordinator startup rejects non-finite actor positions and requires external-goal assignment to succeed before storing agent ownership, navigation or traversal state.
- Failed startup leaves the coordinator idle and does not clear the actor's prior movement flag.
- GitHub Actions [50540762067](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50540762067) passed 551/551 tests.


## Stages 103–104 and 112 — integration hardening
- Stage 103 hardened AILiftCoordinator.setGoal() so navigation adapter exceptions do not abort a match; failed goal assignment is retried on the next coordinator update. Added full Blacksite and Foundry AI round-trip tests covering lower approach, boarding, vertical carry, upper landing, return boarding, descent, exit, patrol restoration and final lift state.
- Stage 104 rejects negative replay seek timestamps before changing lift state. Browser QA now runs the same full Chromium/SwiftShader suite against both the local repository and the live Cloudflare Worker.
- Stage 112 clamps connector adapter update deltas to finite values in the 0–0.1 second range, preventing negative, nonnumeric, nonfinite or oversized frame times from destabilizing physical connector updates.
- GitHub Actions run [50543906069](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50543906069) passed Node.js syntax validation and 563/563 automated tests. Browser QA [50543906011](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50543906011) passed both local and live Worker runs.
