# Zombies Progression

## Core systems
The Zombies experience is a separate endless survival mode set in the Quarantine Yard. It includes escalating waves, AI pursuit, player survival, hostile health, match results and a dedicated HUD.

## Progression and content
The existing codebase includes:
- Persistent Zombies eliminations, highest wave, match/death/points records and personal bests.
- Points economy, weapon wall buys, ammunition resupply, optional route gates and repairable barricades.
- Runner, Brute and Screamer special hostile archetypes.
- Warden boss encounters with phased health, telegraphed area effects and dedicated result/stat tracking.
- Challenges, achievements, milestones, modifier-specific career records and unlockable cosmetic rewards.
- Environmental discoveries, sector progression, Records Annex objectives, operations, surges, formations, contracts and connected narrative records.

## Source of truth
- `zombie-system.js`: wave loop, survival and combat integration.
- `zombie-progression.js`: persistent progression, challenges and records.
- `zombie-specials.js`: special hostiles and boss behavior.
- `range.js`: live Zombies arena and interaction wiring.
- `saves.js`: persistence and migration.

## Verification boundary
The project has extensive isolated automated coverage and Stage 481 passed 869/869 automated tests. Browser QA currently verifies Zombies launch, pause, resume and exit; full long-session wave progression, every discovery chain and representative-device performance still need dedicated runtime coverage.
