# AI Lift-Aware Navigation Status

## Implemented

- On Blacksite matches, one eligible patrol AI is assigned a deterministic lift route using a dedicated navigation grid that excludes only the moving lift platform collider. The existing shared navigation grid remains authoritative for other AI.
- The patrol approaches a safe lower staging point, waits for the correct landing, boards the platform without horizontal teleporting, and is carried by the same platform delta as its visual model.
- At the rooftop level, the AI walks from the platform onto the upper landing edge, waits, returns to the platform only when it is at the upper landing, rides down, and walks off at the lower staging point. External movement goals are cleared and the AI's previous patrol state is restored at completion.
- The coordinator waits at safe staging points when the player or another AI occupies the shaft. A paused/moving lift cannot be boarded; a rider is carried while non-riders block unsafe motion.
- When the Blacksite access door or lift clearance changes, both the shared AI navigation grid and the coordinator's private route grid are rebuilt. The coordinator re-paths its active external goal after the door opens.
- The lift patrol is reset on match/map changes. During replay, live coordination is disabled; recorded AI actor samples and lift target/occupancy events reconstruct the route and platform motion.

## Automated verification

GitHub Actions [50536642929](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50536642929) passed Node.js 20 syntax validation and 513/513 automated tests.

Coverage includes coordinator startup, safe boarding, non-teleporting horizontal transitions, upper/lower landing waits, return trip, blocked shaft behavior, navigation refresh, external-goal reset and live range integration.

## Runtime verification still required

Browser-rendered AI approach, lift riding, rooftop disembarkation, model synchronization, combat-mode interaction, replay playback, physical controller input and performance remain Stage 22 checks. The coordinator is currently enabled only for the Blacksite service lift; maps without vertical connectors retain the existing flat-navigation behavior.
