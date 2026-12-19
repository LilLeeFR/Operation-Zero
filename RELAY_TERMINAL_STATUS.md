# Relay Communications Terminal Status

## Implemented

- The Relay map contains a collidable communications-terminal pedestal with a readable CanvasTexture status display and local status light.
- The player can approach and activate the terminal with keyboard E or controller X. A single match-local transmission progresses from standby through transmission to completion, with a visible progress bar and status text.
- Start and completion transitions announce accessibly and play interface audio. The operation does not write player-save data and resets between matches.
- Replay events record transmission start/completion. Seeking reconstructs idle, in-progress and completed states from the event timeline and restores the display.
- The pedestal uses a static world collider; the screen and status light are map-owned visuals. The terminal is placed clear of authored cover and does not create dynamic collision or alter AI navigation.

## Automated verification

The Relay terminal tests cover map availability, placement clearance, proximity, invalid inputs, one-time start, bounded progress, exact completion, reset, replay seeking, accessible integration, texture disposal, static pedestal collision and the save-free interaction path.

## Runtime checks still required

- Inspect screen legibility and panel orientation in a rendered Relay match.
- Verify keyboard/controller interaction range and status announcements in browser.
- Scrub replays before, during and after transmission and confirm the display matches.
- Confirm the pedestal does not obstruct the Relay objective or AI routes on device.
