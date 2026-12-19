# AI Connector Traversal Status

## Implemented

- Added `AIConnectorTraversalSequencer` to execute graph routes through connector-specific physical adapters.
- The sequencer validates that every connector in a planned route has an adapter before starting, then starts each adapter in route order and advances only after the active adapter reports completion.
- Each adapter owns its own collision, boarding, rider movement, occupancy and disembarkation rules. The sequencer owns route ordering, current-level tracking, lifecycle reset and safe replanning.
- Dynamic graph changes trigger replanning only when the active adapter explicitly reports a safe staging state. It does not detach an AI from a moving lift or occupied connector.
- A blocked route can be retried when graph availability changes. Missing adapters, unavailable routes and failed adapter starts do not report success.
- Integrated the sequencer with Blacksite's existing lift coordinator without replacing its proven rider/shaft handling. Replanning is restricted to safe lower staging states; match reset and missing-agent cleanup release the active adapter and external goal.
- Maps without authored connectors continue using the existing flat A* navigation system.

## Automated verification

GitHub Actions [50538207946](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50538207946) passed JavaScript syntax validation and 528/528 automated tests.

Coverage includes multi-hop adapter ordering, missing adapter rejection, blocked route replanning, safe/unsafe replanning behavior, same-level completion, adapter cleanup, Blacksite runtime integration and regression checks for the existing lift rider/navigation behavior.

## Remaining limitations

- Only the Blacksite service lift currently has a physical connector adapter. Additional physical lifts, stairs or ramps require authored geometry, collision, occupancy, traversal and replay implementations before being enabled.
- Browser-rendered traversal, replay playback, controller and real-device performance checks remain Stage 22 QA.
