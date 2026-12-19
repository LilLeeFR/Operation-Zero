# Blacksite Service Lift Status

## Implemented

- Blacksite has a moving service platform inside the central laboratory, with lower and upper landings connected by a short elevated service walkway.
- The platform is physically collidable. Its world collider follows the platform every update; the player and any AI agent standing on it are carried with the platform.
- The platform uses contextual E/X call interaction from either landing. It moves at a bounded speed, rejects additional calls while travelling, and provides a visible status light.
- AI navigation is refreshed as the platform changes elevation and when it reaches a landing. The platform remains a match-local system and resets to the lower landing.
- Replay events record lift target changes. Replay seeking reconstructs the platform position from the recorded timeline and restores its dynamic collider.

## Automated verification

- Pure state tests cover lift availability, proximity, call states, upper/lower travel, invalid deltas, reset and replay reconstruction including mid-travel reversals.
- Live integration tests cover the platform collider, rider movement, AI navigation refresh, contextual input, event recording and replay restoration.

## Remaining runtime checks

- Verify that a player can board, ride and leave the platform at both landings in a rendered Blacksite match.
- Verify AI does not become trapped by the moving platform and that upper landing navigation remains stable.
- Scrub replays during both ascending and descending movement.
- Measure lower-end device performance and physical Xbox/keyboard interaction in browser.
