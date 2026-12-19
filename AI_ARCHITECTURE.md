# AI Opponent Architecture — Stage 6

## Scope
Stage 6 establishes reusable AI foundations only. It does not add live opponents to the training range, match rules, attacks, damage, or scoring; those are integrated in later mode stages.

## Module
`ai-system.js` exports:
- `AI_STATES`: idle, patrol, investigate, engage and disabled.
- `AINavigationGrid`: builds a walkability grid from the existing world AABB colliders, converts between world/grid coordinates, finds routes with four-direction A* using a binary min-heap, and tests line of sight against the same static collision bounds.
- `AIAgent`: stores identity/team, position/velocity/facing, patrol route, perception limits, current state, last-known target, investigation timer and route progress.
- `AISystem`: owns agents, enforces unique IDs, advances agents, emits lifecycle/state-change events, returns snapshots and disposes cleanly.

## Decision flow
1. Agents evaluate perception on a staggered interval rather than every rendered frame.
2. A target is detected only inside the configured view distance and field-of-view cone, with an unobstructed segment to the target.
3. A visible target moves the agent to ENGAGE and records the last known position. The architecture intentionally does not fire or apply damage.
4. When visibility is lost, the agent enters INVESTIGATE, follows the last known position for a bounded 4.5-second simulation-time window, then returns to patrol or idle.
5. Patrol routes cycle through authored waypoints. Navigation uses A* over a precomputed grid and treats existing world collision boxes as blocked cells.
6. DISABLED agents stop movement and can be removed by the owning system.

## Integration contract for later stages
- Construct `new AISystem({ colliders: world.colliders, onEvent })`.
- Add agents with unique IDs, team, safe spawn position, patrol points and optional speed/perception tuning.
- Call `update(deltaSeconds, player.position)` from the gameplay simulation.
- Consume snapshots for visual presentation and state events for later combat/mode logic.
- Call `dispose()` when leaving a map.

## Boundaries and known limitations
- The system is not yet instantiated in the training range. Stage 7 will connect it to FFA and add visible opponents.
- Agents currently navigate and react to perception only. Combat decisions, projectile/hit resolution, health, animation, sound, team objectives and spawn selection are later-stage integrations.
- Navigation is a flat, four-neighbor grid over the current single-level test map. It does not support stairs, jumping, moving obstacles or multi-floor navigation.
- A* and perception are source-reviewed only. Browser performance and actual navigation around the authored cover must be checked in Stage 22.


## Team-aware target selection
- `selectEnemyTarget(agent, candidates, canSee, maxDistance)` selects the nearest visible opponent within range.
- It excludes the acting agent and any candidate carrying the same team identifier.
- FFA continues to work by assigning each rival a unique team identifier; Team Deathmatch uses shared BLUE/RED identifiers to prevent friendly targeting.


## Stage 76 — multi-event combat damage attribution
- `combat-attribution.js` maintains a bounded, match-scoped ledger per target. Each contribution records actor identity, accumulated damage, hit count, headshot count, most recent weapon identifier and last-hit time.
- Contributions expire after a 12-second window. The ledger is bounded to eight contributors per target and is cleared when a new standard combat match begins; resolving an elimination consumes that target's ledger exactly once.
- The elimination resolver identifies the credited actor, qualifying assists (20 or more contribution damage), per-actor damage summaries and total recent damage. It does not alter health, scoring or mode rules.
- Standard player weapon hits, AI damage and player area-equipment damage feed the ledger. Assist announcements are shown in the combat feed and attribution metadata is attached to the recorded replay elimination event.
- Replay payload normalization preserves nested attribution structures using bounded depth, key/array counts, string lengths and finite numeric values, so assists and contribution details survive replay storage normalization.
- Automated tests cover multi-hit/headshot aggregation, assist threshold, expired contributions, malformed/self damage, contributor bounds, reset, live range wiring and nested replay persistence. Real rendered combat and replay playback remain part of Stage 22 runtime QA.


## Stage 77 — coordinated objective assignment
- Added dependency-free `ai-coordination.js` with deterministic, team-aware objective assignment. Agents are sorted deterministically and distributed across eligible objectives using distance plus a bounded occupancy penalty; a retention bonus reduces unnecessary reassignment.
- Domination opponents are distributed across the map's control zones. Hardpoint and King of the Hill opponents receive the current active objective. Kill Confirmed opponents are assigned across opposing-team tags and do not target their own team's tags.
- Each agent exposes an objective ID and lead/support role in its snapshot. Objective routes replace the active patrol route without destroying the saved base route; when no eligible objective remains, the agent restores its original patrol route.
- The coordinator is separated from the Three.js runtime so deterministic assignment rules can be tested in Node without loading browser-only rendering dependencies. Automated coverage includes balanced deterministic assignment, team/tag filtering, retention hysteresis, invalid input, route integration and role state.
- GitHub Actions [50530974468](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50530974468) passed Node.js 20 syntax validation and 437/437 tests. Actual rendered AI movement remains Stage 22 runtime QA.


## Stage 87 — Blacksite lift-aware AI routing

- Added `ai-lift-coordinator.js`, a deterministic state machine for one eligible patrol AI on the Blacksite service lift. It directs the agent through lower approach, safe boarding, ascent, rooftop disembarkation, dwell, upper re-boarding, descent and lower exit.
- The AI uses a dedicated navigation grid that excludes the moving lift platform collider while preserving the shared navigation grid for all other agents. When the Blacksite access door or lift clearance changes, the coordinator's active route is rebuilt and the external goal is re-pathed.
- Boarding is restricted to the correct stationary landing. The AI is not horizontally teleported onto/off the platform; the platform delta carries its position and visual group while riding. Player/other-AI occupancy sends the patrol to a safe staging point; the lift pauses if a non-rider enters the shaft.
- External goals are cleared and the AI's previous patrol state is restored after the round trip or a match/map reset. Replay disables live coordinator updates and uses recorded AI actor samples plus lift movement/occupancy events.
- Verification: GitHub Actions [50536642929](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50536642929) passed Node.js 20 syntax validation and 513/513 automated tests. Rendered movement, animation synchronization and replay playback remain Stage 22 runtime checks.

