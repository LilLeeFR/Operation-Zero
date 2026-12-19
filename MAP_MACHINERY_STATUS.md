# Interactive Map Machinery Status

## Implemented

- The Harbor map has an elevated cargo crane mounted on the harbor warehouse. Its switch smoothly swings the boom and lowers the suspended cargo; switching it off returns the boom and load toward their home positions.
- The Foundry map has a visible three-blade exhaust rotor mounted on the eastern furnace tower. Its switch spins the rotor while powered and stops it at the neutral position when switched off.
- Both systems use the shared contextual E/X interaction, reset between matches, record environment-control events and reconstruct their motion when replay seeking. Harbor replay reconstructs the boom/load easing across activation and deactivation intervals; Foundry replay derives rotor angle from the active interval.
- Crane/rotor visuals are map-owned and disposed with the map. They do not add world colliders or alter player/AI navigation. Replay rendering consumes recorded snapshots to avoid double-advancing animation.

## Automated verification

- GitHub Actions [50534453571](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50534453571) passed Node.js 20 syntax validation and 485/485 automated tests.
- Pure state tests cover map availability, start/stop, deterministic motion, bounded and invalid deltas, replay-time reconstruction and reset.
- Live integration tests cover the Harbor crane and Foundry rotor geometry, switch state, per-frame animation, replay restoration and project export manifest.

## Remaining runtime checks

- Inspect the crane and rotor from supported camera positions in rendered matches.
- Verify boom/load movement, blade rotation, clipping and lighting.
- Confirm replay scrubbing reproduces the correct crane/rotor state.
- Measure lower-end device performance and physical Xbox/keyboard interaction in browser.

