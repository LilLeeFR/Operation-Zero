# Interactive Map Control Status

## Implemented

- One original physical switch console is defined for each of the ten multiplayer maps.
- Each control has a unique ID, authored color, name, effect description and map-specific placement. Control-panel and three-lamp-array placements are checked against authored cover geometry.
- The switch console contains a visible lever, indicator panel, local emissive lamp strip and three point-light posts. Activation/deactivation changes only that console's dedicated materials and lights; shared environment-lamp materials are not mutated.
- The shared contextual interaction prompt supports keyboard E and controller X/reload input. The switch can be activated and deactivated, and the active/standby state is announced.
- Switch changes are recorded as `environment-control` replay events. Replay seeking reconstructs the latest recorded on/off state at the selected timestamp.
- Switch state and all associated visual output reset at the start of each new match. Controls are excluded from training and the Zombies Blacksite variant.

## Automated verification

The map-control tests cover all ten map definitions, unique colors and IDs, panel/light clearance from cover, proximity limits, invalid positions, activation/deactivation, cross-map rejection, reset behavior, local lighting isolation, replay event recording and replay seek restoration, plus keyboard/controller prompt integration.

Latest verified baseline: [GitHub Actions run 50532935143](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50532935143) passed Node.js 20 syntax validation and 466/466 tests. A follow-up run is verifying the final shared-material isolation adjustment.

## Remaining runtime checks

- Inspect each switch and its three-lamp circuit in the rendered map.
- Test physical Xbox controller input and keyboard proximity in a browser.
- Verify replay scrubbing visually restores the circuit state.
- Confirm no lighting or performance regressions on lower-end devices.
