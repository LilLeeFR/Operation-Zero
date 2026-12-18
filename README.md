# Operation Zero

A solo first-person action game built with Three.js and browser-native JavaScript modules.

## Current build
- Source version: 1.7.0
- Current stage: Stage 17 graphics and realism complete at source/isolated-model-test level; Stage 18 audio is next.
- Static website: no build step is configured; serve the repository root as a static site.
- Three.js is loaded through the import map in `index.html`.

## Implemented
- Loading screen, main menu, profile and project information
- Three.js menu scene and original 3D training compound
- First-person keyboard/mouse movement, jump, sprint, gravity, collision and pause/resume
- Browser Gamepad API detection, Xbox-compatible mappings, menu navigation, remapping and saved controller settings
- Fictional weapon architecture with switching, firing state, magazine/reserve tracking, reload timing, aim state and HUD
- Gunsmith workbench with per-weapon saved builds and fictional module effects
- Three persistent Alpha/Bravo/Charlie loadouts with primary/secondary weapons, tactical and lethal equipment, and three perk slots
- Tactical Recon Pulse and Signal Disruptor; lethal Arc Charge and proximity Pulse Mine; Mobility, Fortified, Quick Hands and Scavenger gameplay perks
- Save schema v3 with migrations from v1/v2; active loadout selection and controller-compatible equipment actions
- AI foundation with binary-heap A* navigation, LOS/FOV perception, patrol/investigate/engage states and team-aware visible-opponent selection
- Dedicated Quarantine Yard Zombies mode with escalating endless waves, AI pursuit, contact damage, hostile health, player survival and a dedicated wave HUD
- Zombie-specific loadout equipment effects, weapon damage/head-hit logic, survival results and saved cumulative eliminations/highest wave
- Zombies points economy with kill/headshot/wave rewards, weapon wall buys, full ammo resupply, optional unlockable route gates and destructible/rebuildable barricades
- Keyboard/controller contextual interactions, points and station HUD, run-scoped purchases/route state and lifetime saved Zombies progression statistics
- Distinct Runner, Brute and Screamer special Zombies with speed-surge, heavy-impact and nearby-hostile support-pulse behaviors
- Warden boss on every fifth wave with three health phases, telegraphed evadable shockwaves, dedicated boss health/phase HUD, bonus points and saved special/boss statistics
- Shared player XP across multiplayer and Zombies, cumulative Level 1–50 progression, eight operator ranks, weapon/Gunsmith unlock milestones and level achievements
- Player Profile XP progress bar, rank, upcoming reward track, unlocked inventory and match-result XP/unlock summaries
- Detailed procedural operator and Zombie models with helmets, layered armor/clothing, team identification, archetype accents and speed-aware limb animations
- Procedural concrete/metal/fabric surface textures, industrial wall trim/supports/fixtures across all arenas, ACES filmic color, soft shadows and higher-contrast HUD readouts
- Solo Free-For-All against four computer-controlled rivals, including rival-vs-rival combat, hit detection, health, respawns, score, match clock, results and profile statistics
- Solo Team Deathmatch: player plus two BLUE AI teammates versus three RED AI opponents, with team-aware targeting, friendly-fire prevention, team scoring, respawns, results and saved team statistics
- Solo Domination, Hardpoint, Kill Confirmed and King of the Hill: 3v3 team matches with capture/hold scoring, hardpoint rotation, visible dog tags, AI objective routing, objective HUD, match results and saved statistics
- Solo Search and Destroy: alternating 3v3 attack/defend rounds, one life per operator per round, two plant sites, hold-to-plant/defuse, bomb countdown and first-to-four round wins
- Solo Gun Game: five AI rivals, eight weapon tiers, player/AI advancement on eliminations, final melee tier, timer fallback and saved statistics
- `map-system.js` supplies ten original multiplayer maps selectable from PLAY, plus the preserved Training Compound: Dustline Outpost, Floodgate, Blacksite 09, Iron Foundry, North Overpass, Redstone Quarry, Grey Harbor, Skyline Relay, Coldwatch Observatory and Echo Scrapyard. Each has its own procedural arena layout, cover, landmarks, collision, spawns, AI patrols and objective/site coordinates.

## Planned
Expanded audio, interface polish, saving/settings refinement, performance optimization and release verification are listed in `MASTER_ROADMAP.md`.

## Verification
JavaScript syntax compilation and source integration checks passed for Stages 8–17. Stage 17 mock-Three model tests verified both operator teams, all five Zombie archetypes, mesh/headshot identifiers, animated gait, per-character material ownership and procedural texture creation; static checks verified visual-system integration, non-colliding map detail, ACES/sRGB/soft-shadow settings and HUD contrast. Stage 11 map-data tests verified ten unique multiplayer arenas, eleven selectable environments including Training, unobstructed spawn/objective/site positions and grid-route reachability. Stage 15 isolated archetype and boss-controller tests verified Runner/Brute/Screamer/Warden wave selection, stat scaling, three Warden phases, telegraph timing, shockwave hit/miss resolution and save compatibility. Stage 14 isolated economy tests verified points rewards, weapon/ammo/route purchases, duplicate purchase prevention, insufficient-funds behavior, barricade damage/repair and saved progression counters. Stage 13 isolated wave tests verified Wave 1 spawning and clearing, Wave 2 scaling, simultaneous hostile cap and wave-system completion. Stage 12 isolated tests verified v1/v2 save migration, preserved profile progress, three loadout profiles, active selection, primary/secondary switching, Quick Hands reload timing and reserve restoration. Isolated tests passed for team targeting, Stage 9 objective rules, Stage 10 round/plant/defuse/timeout/elimination rules, Gun Game progression, weapon selection and save migration. Browser runtime, gameplay balance, physical-controller and end-to-end tests are deferred until Stage 22. Source review is not represented as runtime testing. See `PROJECT_STATUS.md`, `FFA_MODE.md`, `TEAM_DEATHMATCH.md`, `OBJECTIVE_MODES.md`, `ROUND_MODES.md`, `MAP_DATABASE.md`, `LOADOUTS_AND_EQUIPMENT.md`, `ZOMBIES_BASE.md`, `ZOMBIE_PROGRESSION.md`, `ZOMBIE_SPECIALS.md`, `PLAYER_PROGRESSION.md`, `VISUAL_UPGRADES.md`, `GAME_MODE_STATUS.md` and `TEST_RESULTS.md`.

## Static hosting
No framework build command is configured. Publish the repository root with `index.html` as the entry page. Menu music is optional and is not included in this export.
