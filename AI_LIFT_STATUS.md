# AI Lift-Aware Navigation Status

## Implemented

- A single eligible patrol AI on Blacksite can take a complete service-lift route: approach the lower call point, board the platform, ride to the upper landing, cross the upper service walkway, return to the platform, ride down and exit at the lower landing.
- The AI uses an external navigation goal only for the scripted lift journey. Its original AI state is restored and the external goal is cleared when the journey finishes or is reset.
- The designated AI rider is excluded from the lift occupancy blocker and is carried with the platform. Other AI agents in the lift footprint safely pause travel.
- The lift approach uses a navigation grid that excludes the platform collider so the AI can reach and board it without changing the normal navigation grid used by other agents.
- Replay records the lift calls and pause/resume events. The platform movement is reconstructed from those events; AI position snapshots remain part of the existing replay stream.

## Automated verification

- Coordinator tests cover lower approach, boarding, ascent, upper landing, dwell, return boarding, descent, lower exit, state restoration and reset.
- Integration checks cover external AIAgent goals, rider exclusion, AI vertical carry, navigation-grid isolation and replay event recording.

## Remaining runtime checks

- Confirm the AI visibly walks to both call points and boards/exits the platform in a rendered Blacksite match.
- Confirm the AI remains on the upper walkway and does not fall through the roof opening.
- Confirm other AI agents do not enter the lift footprint while it is moving.
- Scrub replay during the AI ascent, upper dwell and descent.
- Measure performance and test physical controller input in browser.
