# Interactive Map Machinery Status

## Implemented

- The Foundry map has a visible three-blade exhaust rotor mounted on the eastern furnace tower.
- The Foundry switch controls both its local furnace indicator-light circuit and the exhaust rotor. The rotor visibly turns while powered and stops at its neutral position when switched off.
- Rotor geometry, lighting and state are map-owned and disposed with the map. The rotor has no collision and does not alter player or AI navigation.
- The active state resets between matches. Replay seeking reconstructs the rotor's rotation from the recorded switch activation time, rather than relying on playback frame history.

## Automated verification

- Pure state tests cover map availability, start/stop, deterministic angular progression, bounded frame deltas, invalid delta input, replay-time reconstruction and reset behavior.
- Live integration tests cover the Foundry rotor geometry, switch state, per-frame animation, replay restoration and project export manifest.

## Remaining runtime checks

- Inspect the rotor from ground level in a rendered Foundry match.
- Verify blade rotation, lighting and clipping from supported camera positions.
- Confirm replay scrubbing reproduces the correct rotor angle.
- Measure lower-end device performance and physical Xbox/keyboard interaction in browser.
