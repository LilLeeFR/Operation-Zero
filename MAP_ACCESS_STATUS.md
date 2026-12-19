# Interactive Map Access Status

## Implemented

- The Floodgate multiplayer map contains an authored retracting steel canal gate at the central water-channel threshold.
- The existing Floodgate switch controls both its dedicated signal-light circuit and the access gate. The gate moves vertically through a smooth, eased transition; its warning stripes move with the panel.
- A closed gate contributes a real static world collider. Opening removes that collider so the player and AI can pass; closing restores collision at the closed threshold before the panel finishes moving. AI navigation is rebuilt when the collider set changes, and active AI path goals are invalidated.
- Gate closure is rejected if the player or any AI agent occupies the canal threshold. The switch state is rolled back and an accessible warning is announced rather than trapping an actor.
- Gate state resets to closed between matches. Recorded environment-control events restore the gate state during replay seeking.
- Other multiplayer maps, Training and Zombies do not receive this gate.

## Automated verification

- Pure state tests cover map availability, open/closed toggles, idempotent state changes, invalid input and reset behavior.
- Occupancy tests cover players/agents inside the threshold, clear positions, invalid positions and custom bounds.
- Range integration tests cover gate construction, world-collider insertion/removal, animated movement, switch integration, AI navigation refresh, replay restoration and occupied-threshold close refusal.
- GitHub Actions [50533516048](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50533516048) passed Node.js 20 syntax validation and 472/472 automated tests. This is source and automated-test verification, not rendered browser verification.

## Remaining runtime checks

- Inspect the gate and its movement in a rendered Floodgate match.
- Confirm player and AI traversal on both sides of the opening/closing threshold.
- Verify replay scrubbing visually restores the gate position and collision state.
- Check lower-end device performance and physical Xbox/keyboard interaction in browser.
