# Operation Zero

A solo first-person action game built with Three.js and browser-native JavaScript modules.

## Current build
- Source version: 2.1.0
- Latest implemented development stage: Stage 142 — release evidence and CI integration. Stages 133–142 add strict Worker traffic/provenance checks, browser QA report validation, safe source manifests, checksum validation, manual gate aggregation and release-candidate audit integration. Current-batch CI verification passed: GitHub Actions run 50547314800 passed Node.js 20 syntax validation and 587/587 automated tests. Browser QA run 50547314845 passed 32 local-source checks and 31 live Cloudflare Worker checks; the strict evidence audit validated 207 tracked source files against the current Worker version 681.
- Stage 22 browser QA is being automated with Chromium/SwiftShader, Playwright and axe-core; this does not replace physical Xbox controller, real GPU/device performance or full assistive-technology testing.
- Stage 23 release candidates are gated by browser QA and checksummed source packaging. The candidate workflow does not deploy or publish a public release. Cloudflare API inspection observed Worker version 681 receiving 100% traffic in the latest deployment record; deployment metadata did not expose a source Git SHA. Stages 133–142 did not change production routing. Source-to-deployment correspondence remains unverified.
- Static website: no build step is configured; serve the repository root as a static site.
- Three.js is loaded through the import map in `index.html`.

## Implemented
- Loading screen, main menu, profile and project information
- Three.js menu scene and original 3D training compound
- First-person keyboard/mouse movement, jump, sprint, gravity, collision and pause/resume
- Browser Gamepad API detection, Xbox-compatible mappings, menu navigation, remapping and saved controller settings
- Accessible progression, achievement, Zombies challenge, milestone and campaign requirement status with meaningful progress values and automatic reward-state announcements
- Persistent accessibility preferences: color-vision filters, high-contrast mode, scalable interface/subtitle text, subtitle contrast/background, reduced UI motion and reduced camera-look sensitivity
- Independent master, effects, environment, music and dialogue audio channels (music/dialogue content not currently authored)
- Fictional weapon architecture with switching, firing state, magazine/reserve tracking, reload timing, aim state and HUD
- Gunsmith workbench with per-weapon saved builds and fictional module effects
- Persistent four-chapter Records Annex campaign with sequential lifetime objectives, recovered narrative intel, one-time chapter XP rewards and a career timeline
- Route-gated physical Records Annex campaign archive terminal with chapter navigation, lifetime objective progress, recovered intel, keyboard/Xbox support and accessible modal focus handling
- Bounded replay capture and persistence for standard modes and Zombies, with compact actor snapshots, event timelines, validated saves and automatic storage limits
- Replay Library and 3D reconstruction viewer with actor interpolation, first-person/chase/tactical cameras, timeline seek, pause/resume, restart, speed controls and replay deletion
- Configurable replay retention and storage budgets with UTF-8 byte estimates, pinned-record protection, previewed cleanup and explicit destructive confirmation; save recovery distinguishes loaded, saved, failed and unavailable states; reset removes stale backup/recovery copies only after a successful new-profile write.
- Accessible structured match results for standard modes and Zombies, with concise outcome summaries, final score/statistics, career-save/replay status, clear win/defeat/draw labels, and separately recorded incomplete match exits. Cinematic skip feedback is keyboard/Xbox accessible and restores focus to results.
- Persistent completed match history across all nine modes, capped at 20 validated records with map/date/outcome/score/kills/deaths/XP and replay links only while the replay is retained. Search, mode filters, empty states and incomplete-exit separation are integrated into the Match History menu.
- Career analytics combines saved lifetime profile counters with validated retained match records for mode breakdowns, W/L/D, K/D, accuracy, headshots, XP, recent form, accessible elimination/XP charts, Zombies bests and replay-linked drilldowns.
- Configurable replay retention and storage budgets, pinned-record protection, automatic cleanup and safe cleanup previews
- Skippable match-ending cinematics reconstructed from actual recorded match samples, with mode-specific titles, orbiting cameras, character animation, audio transitions and saved results
- Interactive 3D training stations with movement, camera, controller, interface and objective lessons; saved completion and individual lesson replay
- Deterministic per-map dynamic weather with transitions, clouds, rain, heavy rain, fog, thunderstorms, snow on suitable maps, wet materials, puddle sheen and weather ambience
- Breakable environmental crates, glass panels, light fixtures and barriers with visible damage stages, debris, collision/navigation cleanup and match-scoped reset
- Unlockable Records Annex tactical operation board with four playable objective variants, live objective scaling, keyboard/Xbox selection and persistent variant career statistics
- Multi-phase Containment Recovery operation chain requiring live Annex upgrades, completed recovery contracts and hostile eliminations; repeat runs scale objectives/rewards and persist per-variant career totals
- Dynamic Records Annex containment surges with warning/active/cooldown phases, marked vent hazard, player exposure damage, temporary hostile speed pressure and survival rewards; persistent surge career statistics
- Event-specific Annex hostile formations triggered by containment surges and operation-chain sweep phases, with 2.5-second spawn telegraphs, bounded stat/reward scaling and persistent formation-clearance records
- Adaptive Annex wave director that adjusts spawn pacing, alive limits, additional hostiles and reward multipliers from live surge/operation/formation state; timed Annex elimination challenges and career records
- Replayable Annex event contracts tied to surges, formations, operation chains and adaptive challenges, with baseline-safe progress, one-active-contract rules and persistent rewards/records
- Multi-system tactical operation packages combining event contracts, operation chains, containment surges, adaptive challenges and formations, with baseline-safe objective tracking and persistent completion rewards
- Persistent Annex campaign milestones with staged XP rewards and a saved cosmetic-only badge/emblem/banner collection; milestone progress is evaluated from lifetime career totals and displayed in Zombies Career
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
- Procedural Web Audio engine with 31 synthesized effects, eight weapon-specific firing profiles, movement, AI, Zombies and Warden cues, equipment/result sounds and scene-based ambience
- Persistent Settings mixer for master/effects/ambience volume, mute and weapon-sound preview; safe browser audio fallback and gesture unlock
- Persistent Low/Balanced/High renderer quality with live pixel-ratio/shadow application; controller invert-Y preference; last-known-good save backups and damaged/unsupported save recovery with original-source export
- Stage 21 performance improvements to AI perception/target selection and Zombies startup/HUD work; read-only rolling diagnostics are available through `window.operationZeroDiagnostics.getPerformanceSnapshot()` after loading. Real-device performance benchmarks remain an external Stage 22 release gate.
- Automated verification: `npm run verify` runs repository-wide JavaScript syntax checks and the complete Node test suite under Node.js 20; `.github/workflows/verify.yml` runs on pushes, pull requests and manual dispatch.
- Solo Free-For-All against four computer-controlled rivals, including rival-vs-rival combat, hit detection, health, respawns, score, match clock, results and profile statistics
- Solo Team Deathmatch: player plus two BLUE AI teammates versus three RED AI opponents, with team-aware targeting, friendly-fire prevention, team scoring, respawns, results and saved team statistics
- Solo Domination, Hardpoint, Kill Confirmed and King of the Hill: 3v3 team matches with capture/hold scoring, hardpoint rotation, visible dog tags, AI objective routing, objective HUD, match results and saved statistics
- Solo Search and Destroy: alternating 3v3 attack/defend rounds, one life per operator per round, two plant sites, hold-to-plant/defuse, bomb countdown and first-to-four round wins
- Solo Gun Game: five AI rivals, eight weapon tiers, player/AI advancement on eliminations, final melee tier, timer fallback and saved statistics
- `map-system.js` supplies ten original multiplayer maps selectable from PLAY, plus the preserved Training Compound: Dustline Outpost, Floodgate, Blacksite 09, Iron Foundry, North Overpass, Redstone Quarry, Grey Harbor, Skyline Relay, Coldwatch Observatory and Echo Scrapyard. Each has its own procedural arena layout, cover, landmarks, collision, spawns, AI patrols and objective/site coordinates.

## Release preparation
Stage 23 adds a manually triggered release-candidate packaging workflow and a release-readiness checklist. A source ZIP artifact can be generated from a `release-candidate/**` branch or `v*` tag after CI passes; this workflow does not create a public GitHub release or deploy the Worker. Stage 22 GPU, physical-controller, accessibility and real-device checks remain explicit release gates. See `RELEASE_READINESS.md` and `MASTER_ROADMAP.md`.

## Verification
JavaScript syntax compilation and source integration checks passed for Stages 8–20. Stage 17 mock-Three model tests verified both operator teams, all five Zombie archetypes, mesh/headshot identifiers, animated gait, per-character material ownership and procedural texture creation; static checks verified visual-system integration, non-colliding map detail, ACES/sRGB/soft-shadow settings and HUD contrast. Stage 11 map-data tests verified ten unique multiplayer arenas, eleven selectable environments including Training, unobstructed spawn/objective/site positions and grid-route reachability. Stage 15 isolated archetype and boss-controller tests verified Runner/Brute/Screamer/Warden wave selection, stat scaling, three Warden phases, telegraph timing, shockwave hit/miss resolution and save compatibility. Stage 14 isolated economy tests verified points rewards, weapon/ammo/route purchases, duplicate purchase prevention, insufficient-funds behavior, barricade damage/repair and saved progression counters. Stage 13 isolated wave tests verified Wave 1 spawning and clearing, Wave 2 scaling, simultaneous hostile cap and wave-system completion. Stage 12 isolated tests verified v1/v2 save migration, preserved profile progress, three loadout profiles, active selection, primary/secondary switching, Quick Hands reload timing and reserve restoration. Isolated tests passed for team targeting, Stage 9 objective rules, Stage 10 round/plant/defuse/timeout/elimination rules, Gun Game progression, weapon selection and save migration. Stage 18 mock-Web-Audio tests passed for all 31 presets and eight weapon profiles, volume clamping/persistence, mute/unmute and ambience transitions; static checks covered UI, weapon, movement, AI, Zombies, Warden, equipment and results integration. Actual browser audio output, gameplay balance, physical-controller and end-to-end tests are deferred until Stage 22. Source review is not represented as runtime testing. See `PROJECT_STATUS.md`, `FFA_MODE.md`, `TEAM_DEATHMATCH.md`, `OBJECTIVE_MODES.md`, `ROUND_MODES.md`, `MAP_DATABASE.md`, `LOADOUTS_AND_EQUIPMENT.md`, `ZOMBIES_BASE.md`, `ZOMBIE_PROGRESSION.md`, `ZOMBIE_SPECIALS.md`, `PLAYER_PROGRESSION.md`, `VISUAL_UPGRADES.md`, `AUDIO_SYSTEM.md`, `sound_direction.md`, `GAME_MODE_STATUS.md` and `TEST_RESULTS.md`.

## Static hosting
No framework build command is configured. Serve the repository root with `index.html` as the entry page. Do not treat a source ZIP or passing Node tests as proof of browser gameplay or production deployment. No external music file is required; Stage 18 supplies original synthesized ambience and sound effects. Recorded dialogue and licensed audio assets are not included.


Latest release candidate `2.1.0-rc.2` passed GitHub Actions run [50432115275](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50432115275) with 63/63 tests. Its downloaded 75-file source ZIP passed integrity checks. This is not yet a public release or a verified production deployment.


## Accessibility checkpoint
See `ACCESSIBILITY_STATUS.md` for implemented preferences and explicit limitations. Color-vision matrices are visual approximations; no authored music tracks or voiced dialogue are included, and screen-reader/device QA remains open.


Stage 57 adds accessible progress-bar semantics and live progress values to player/boss health and training progress, with explicit textual Blue/Red score identity. See `ACCESSIBILITY_STATUS.md` for current scope and limitations.


Stage 58 adds reusable modal focus entry, containment, Escape handling and focus restoration for the game's major modal screens. Full screen-reader/device QA remains external.


Stage 59 improves accessible menu selection semantics, panel focus order, dynamic control naming, keyboard/controller operation, range adjustments and reduced-motion-aware scrolling. Stage 60 will extend accessibility into gameplay and training.


Stage 60 extends accessible controls and status feedback into gameplay and training. Keyboard/Xbox prompts update when the active input device changes, disconnect/reconnect events are announced, lost input is cleared, and accessible text/contrast/motion settings apply to live overlays.


Game Information includes a local release-diagnostics panel. These checks report browser capabilities and distinguish automated probes from physical-device and screen-reader review; they do not constitute release certification.

### Release-candidate integrity
Release packaging binds the generated source manifest to the checked-out commit, rejects unsafe ZIP entries, verifies every tracked source file byte-for-byte against its manifest, and records the archive SHA-256 and source identity. Deployment provenance and physical-device gates remain separate and are never inferred from a successful package build.


### Current development checkpoint
Stages 143–152 add commit-bound source manifests, safe ZIP-entry checks, full tracked-file archive coverage, extracted per-file SHA-256/size verification, and archive checksum metadata. The latest automated run passed 589/589 tests. Browser QA and release-candidate packaging are still awaiting their final workflow results. No production deployment is performed by release packaging.


### Verified release candidate
Stages 143–152 produced a verified release-candidate artifact (GitHub Actions artifact ID 17333987581, run 50548569338). Automated verification passed 589/589 tests, browser QA passed 32 local and 31 live Worker checks, and the 207-file source inventory plus ZIP contents/checksums were validated. This is not a public release; hardware, assistive-technology and deployment-source provenance gates remain open.


### Verified release candidate
Stages 143–152 include objective-mode gameplay input/scoring hardening and source-bound release archive validation. Automated verification passed 594/594 tests, browser QA passed 32 local and 31 live Worker checks, and the 209-file source inventory plus ZIP contents/checksums were validated. Verified GitHub Actions artifact ID 17334012830 (run 50549105222). This is not a public release; hardware, assistive-technology and deployment-source provenance gates remain open.


### Objective-mode integrity update — Stages 153–162
The objective engine now validates custom map zones, bounds timers and tag storage, locks score updates at match completion, advances the match clock and Hardpoint rotation through invalid player-position frames, emits a single final result event, and exposes immutable match-result records. The live HUD announces the final objective score. Verification of the final commit is pending.


Latest Stage 153–162 automated verification: **607/607 tests passed** (GitHub Actions run 50550019444). Browser QA remains queued; no production deployment has been made for this batch.


### Objective runtime integrity — Stages 163–172
Objective input validation now safely handles hostile numeric values and malformed agents; built-in and custom zone definitions are immutable; event payloads are immutable; listener failures are isolated and counted; reason strings are bounded; and post-finish objective updates are blocked. Kill Confirmed tag events now have deterministic confirmation-before-score ordering. Final verification of the latest expanded test suite is pending.


### Stages 163–172 verification
Automated verification passed **623/623 tests** (run 50550738790). Browser QA passed **32 local checks** and **31 live Worker checks** (run 50550738848); the 211-file source evidence audit passed. No production deployment was performed by this development pass.
