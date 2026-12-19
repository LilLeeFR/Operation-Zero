# Multi-Level AI Navigation Status

## Stage 88 implementation

- Added `MultiLevelNavigationGraph`, a dependency-free graph for authored level connectors.
- Connector definitions are validated and uniquely identified. Each definition records source/destination levels, safe entry/exit staging points, travel cost, directionality, connector kind and dynamic availability.
- Route selection uses the lowest total travel-time route and supports multi-hop paths, one-way connectors and bidirectional connectors.
- Blocked or disabled connectors are excluded immediately; changing availability increments the graph revision so consumers can invalidate cached plans.
- Level-aware staging selection returns the nearest usable entry point and can optionally expose a blocked connector for wait/diagnostic behavior.
- Dynamic blocked state can be reset deterministically at lifecycle boundaries.
- The existing Blacksite lift is registered with the graph. AI lift assignment now requires a valid connector route and staging point before the existing physical lift coordinator starts.
- Live lift obstruction updates and replay seeking both synchronize connector availability.
- Maps without authored connectors retain the existing A* flat-navigation fallback. The graph does not replace ordinary ground navigation.

## Automated verification

GitHub Actions [50537885827](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50537885827) passed Node.js syntax validation and 520/520 automated tests. Coverage includes connector validation, duplicate rejection, multi-hop route cost, bidirectional traversal, blocked/disabled routing, recovery after obstruction, same-level routes, unreachable destinations, level-aware staging and graph revision/reset behavior.

The earlier source-integration run [50537883089](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50537883089) passed syntax validation and 513/513 tests before the new connector regression file was added.

## Remaining work and limits

- Additional physical connector implementations must supply their own platform/door/stair geometry, collision, rider movement, safe occupancy rules and replay events before being enabled on other maps.
- Browser-rendered AI navigation, lift boarding/riding/disembarking and replay playback remain Stage 22 runtime QA.
- Physical controller and device performance checks remain unverified.
