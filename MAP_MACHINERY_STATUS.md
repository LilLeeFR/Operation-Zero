# Interactive Map Machinery Status

## Implemented

- **Harbor crane:** The Harbor switch drives a moving crane boom and suspended cargo. The boom swings smoothly and the load lowers/raises with bounded easing.
- **Foundry exhaust rotor:** A visible three-blade rotor is mounted on the eastern furnace tower. The Foundry switch starts/stops rotation and changes local indicator lighting.
- Both systems use the existing map-control interaction, reset between matches and integrate with recorded environment-control events.
- Replay seeking reconstructs Harbor boom/cargo motion across activation and deactivation events and computes the Foundry rotor angle from its activation time. During replay, frame updates read snapshots rather than advancing animation a second time.
- Geometry and materials are owned by their maps and disposed when maps are rebuilt. These machinery systems do not add collision or change player/AI navigation.

## Automated verification

- GitHub Actions [50534453571](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50534453571) passed Node.js 20 syntax validation and 485/485 automated tests.
- Coverage includes availability, activation/deactivation, bounded frame deltas, reset, replay timeline reconstruction and live range integration.

## Remaining runtime checks

- Inspect crane boom/cargo and rotor movement in rendered Harbor and Foundry matches.
- Confirm replay scrubbing visually reconstructs both systems.
- Measure lower-end device performance and physical Xbox/keyboard interaction in browser.
