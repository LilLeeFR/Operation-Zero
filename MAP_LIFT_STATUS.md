## Stage 91 — map rebuild safety
- Before map geometry is replaced, the active AI connector adapter is reset, the prior AI state/external goal is restored, and the outgoing lift is reset.
- Cross-map tests verify Blacksite and Foundry lift state isolation and replay event filtering by unique connector ID.
- GitHub Actions [50538746866](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50538746866) passed syntax validation and 533/533 tests.

## Stage 90 — second map-specific lift
- Added Foundry Maintenance Lift (`foundry-maintenance-lift`) as the second authored vertical connector. Its service-bay position, travel height, platform dimensions, travel speed and upper landing are distinct from the Blacksite Lab Service Lift.
- Shared Three.js map construction creates the platform, rails, landing, call panels and status light, registers the moving platform collider and updates collision during travel.
- The active map's lift is registered into the multi-level graph and uses the existing AI connector sequencer/lift coordinator. Occupancy blocking, AI navigation updates, replay events and reset remain integrated.
- GitHub Actions [50538585641](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50538585641) passed syntax validation and 530/530 tests. Browser-rendered Foundry operation remains unverified.

# Blacksite Service Lift Status

## Implemented

- Blacksite has a moving service platform inside the central laboratory, from the laboratory floor through a clear roof shaft to a rooftop landing.
- The platform travels from a flush lower landing to the rooftop level, with the upper landing aligned to the roof opening. The platform is physically collidable. Its world collider follows the platform every update. A grounded player riding the platform is carried with it; movement pauses if the player is in the shaft but not riding or if any AI agent occupies the lift footprint, preventing actors from being trapped.
- The platform uses contextual E/X call interaction from either landing. It moves at a bounded speed, rejects additional calls while travelling, and provides a visible status light.
- AI navigation is refreshed when the platform crosses the ground-level clearance threshold. The rooftop landing is aligned with the lift platform and the laboratory roof has a matching open shaft for player clearance. The platform remains a match-local system and resets to the lower landing.
- Replay events record lift target changes and blocked/unblocked transitions. Replay seeking reconstructs platform position while preserving pauses, then restores its dynamic collider and AI navigation state.

## Automated verification

- Pure state tests cover lift availability, proximity, call states, upper/lower travel, invalid deltas, blocked pauses, reset and replay reconstruction including mid-travel reversals.
- Live integration tests cover the platform collider, rider movement, AI navigation refresh, contextual input, event recording and replay restoration.

## Remaining runtime checks

- Verify that a player can board, ride and leave the platform at both landings in a rendered Blacksite match.
- Verify AI does not become trapped by the moving platform and that rooftop landing navigation remains stable.
- Scrub replays during both ascending and descending movement.
- Measure lower-end device performance and physical Xbox/keyboard interaction in browser.


## Automated verification
- GitHub Actions [50535938971](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50535938971) passed Node.js 20 syntax validation and 504/504 automated tests.
- Coverage includes state travel, player/AI occupancy pauses, navigation threshold changes, replay reconstruction including blocked intervals and dynamic collider integration.
- Rendered player boarding/riding, AI traversal and physical-device checks remain Stage 22 QA.

## Stage 92 — Foundry AI traversal verification

- Foundry's upper landing edge now meets the platform's left edge without overlapping the platform footprint, preventing premature landing arrival while the AI is still aboard.
- The full Foundry AI round trip is covered from lower call point through ascent, upper landing/dwell, return descent and lower exit.
- Coordinator completion restores patrol and clears agent/rider ownership and navigation references.
- GitHub Actions [50539026956](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50539026956) passed syntax validation and 534/534 automated tests.
- Browser-rendered player/AI riding and replay playback remain Stage 22 checks.

## Stage 93 — map adapter isolation

- Regression tests confirm Blacksite and Foundry routes select their own connector IDs and adapters, even when both adapter definitions are supplied.
- Maps without a physical connector return no route and leave the traversal sequencer idle.
- Completed routes release live graph/adapter/agent references. GitHub Actions [50539267393](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50539267393) passed syntax validation and 535/535 tests.

## Stage 94 — connector graph input and revision validation

- Connector definitions reject invalid IDs, costs, endpoint points and non-boolean state flags; invalid update patches are ignored without changing the graph revision.
- Cost, direction and kind mutations now increment graph revision so traversal can re-evaluate routing choices.
- GitHub Actions [50539432437](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50539432437) passed syntax validation and 538/538 tests.

## Stage 95 — safe obstruction recovery

- Connector obstruction regression coverage confirms an active adapter is not detached while unsafe, then resets once at a safe staging point.
- When a route becomes unavailable, actor ownership is retained; when the connector reopens, the adapter can start again without replacing the AI actor.
- Invalid adapter statuses and failed adapter starts are surfaced as explicit blocked reasons.
- GitHub Actions [50539617990](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50539617990) passed syntax validation and 540/540 tests.

## Stage 96 — physical lift clearance validation

- Added reusable shaft footprint and platform support tests for both authored lifts.
- Shaft occupancy includes a 0.12-unit safety margin; platform rider support uses an inset surface to avoid carrying actors who are merely near the platform.
- Both upper landings meet the platform edge, overlap across the full platform depth and match the lift's upper travel height.
- GitHub Actions [50539776657](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50539776657) passed syntax validation and 543/543 tests.

## Stage 97 — lift replay reconstruction integrity

- Replay state reconstruction now processes valid events in chronological order regardless of source array ordering.
- Events for another map's lift and malformed block/target payloads are ignored.
- Added reverse-seek and event-isolation coverage. GitHub Actions [50539922650](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50539922650) passed 545/545 tests.

## Stage 98 — dynamic collider synchronization

- A shared helper validates lift height, updates the platform transform and then refreshes the dynamic collider bounds in the correct order.
- Live movement and replay seeking both use this helper; invalid height values cannot mutate platform/collider state.
- Both maps' navigation obstruction threshold transitions are covered. GitHub Actions [50540196965](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50540196965) passed 548/548 tests.

## Stage 99 — invalid input and reset recovery

- Lift movement ignores malformed options and invalid delta values safely; only explicit boolean blocked=true pauses movement.
- Blacksite and Foundry reset tests cover lower, mid-travel, upper, blocked and replay-restored states. All return to the lower landing with blocked state cleared and navigation obstruction restored.
- GitHub Actions [50540334643](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50540334643) passed syntax validation and 550/550 tests.

## Stage 100 — map and actor lifecycle cleanup

- Map rebuild and match reset now share a single connector cleanup path that resets the coordinator/sequencer before the physical lift and collider.
- Missing AI actors release connector ownership without snapping the lift to the bottom while the shaft may still be occupied.
- GitHub Actions [50540484685](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50540484685) passed syntax validation and 550/550 tests.

## Stage 101 — upper-level AI clearance behavior

- Occupancy waits during approach-upper, upper dwell, upper wait and upper-platform approach now keep the AI at the upper landing.
- Added regression coverage to prevent cross-level staging errors. GitHub Actions [50540617440](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50540617440) passed 550/550 tests.

## Stage 102 — coordinator startup validation

- AI lift assignment validates finite actor coordinates and successful external-goal assignment before acquiring coordinator state.
- Failed assignment leaves the coordinator idle and preserves the actor's existing movement state. GitHub Actions [50540762067](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50540762067) passed syntax validation and 551/551 tests.
