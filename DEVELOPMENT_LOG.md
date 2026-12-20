## Stage 484 — block-forward AI operator models and six-roster integration

- Rebuilt the human AI operator model with a squared torso and helmet/head assembly, layered vest and armor, shoulder yoke, belt pouches, team/identity patches, backpack/radio detail, gloves and boots.
- Added articulated forearm and hand pivots under the existing arm rig; extended the shared animator with subtle gait/pose-driven wrist and forearm motion.
- Assigned the six existing operator roster identities deterministically across AI participants; role palettes drive sleeve/webbing/armor and each operator's accent drives insignia/trim.
- Preserved enemy IDs, head-hit tagging, team materials, existing AI spawn calls, weapon attachment and material/geometry disposal.
- Main implementation commit: [e204c53430fd8cf654278c13e12cfa8abbbc642a](https://github.com/LilLeeFR/Operation-Zero/commit/e204c53430fd8cf654278c13e12cfa8abbbc642a).
- Automated verification [50672624112](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50672624112): **889/889 tests passed**.
- Browser QA [50672624108](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50672624108): **53 local / 52 live checks passed**, including all nine planned modes; zero uncaught page errors and zero failed same-origin requests.
- Cloudflare Build `7a938008-890f-4f90-9f5a-538dd2f6ddee` succeeded from the same main commit; Worker version 932 now receives 100% traffic.
- Remaining art gap: procedural geometry still needs a final character-art review and does not replace authored high-resolution character assets.

## Stage 483 — operator-specific first-person kit

- Added a pure, safe visual-palette resolver for all six existing operator roster entries.
- Passed the persisted selected operator from the existing range startup path into the first-person Three.js view model.
- Applied role-based sleeve, fabric-panel and armor colors plus the operator's unique accent to seams and insignia.
- Recorded operator identity, role and accent on the arm rig for diagnostics without changing the save schema.
- Removed duplicate `PROJECT_FILES` entries from the source-export manifest discovered by the acceptance audit.
- Main implementation commit: [53787e4423ff82213234f34b9cf179a4f80557e8](https://github.com/LilLeeFR/Operation-Zero/commit/53787e4423ff82213234f34b9cf179a4f80557e8).
- Automated verification [50670417297](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50670417297): **886/886 tests passed**.
- Browser QA [50670417265](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50670417265): **53 local / 52 live checks passed**, including all nine planned modes; zero uncaught page errors and zero failed same-origin requests.
- Cloudflare Build `cf746459-461e-4d64-8def-9aa6f565fe62` succeeded from the same main commit; Worker version 930 now receives 100% traffic.
- Remaining art gap: palette integration does not by itself complete the high-detail operator/NPC model pass; Stage 484 covers that work.

## Stage 482 — articulated first-person operator presentation

- Replaced the basic static first-person arms with layered sleeve and forearm geometry, fabric panels, seam piping, an original unit patch, armor reinforcement and wrist cuffs.
- Added articulated glove hands with four two-segment fingers and an independently moving thumb on both hands.
- Added subtle forearm/hand/finger/thumb motion tied to movement sway, reload and recoil.
- Corrected the hand pivot to align with the forearm wrist; preserved the existing weapon view model, weapon profiles, aiming, recoil, reload, switching and cleanup lifecycle.
- Main implementation commit: [068619c7a99a22610b20b6cf2f060b0c8ca2b6f5](https://github.com/LilLeeFR/Operation-Zero/commit/068619c7a99a22610b20b6cf2f060b0c8ca2b6f5).
- Automated verification [50668514489](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50668514489): **881/881 tests passed**.
- Browser QA [50668514503](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50668514503): **53 local / 52 live checks passed**, including all nine planned modes; zero uncaught page errors and zero failed same-origin requests.
- Cloudflare Build `9a4dd0fe-660d-4e60-b411-ca7ddf9562f0` succeeded from the same main commit; Worker version 926 now receives 100% traffic.
- Remaining art gap: this is an original procedural stylized rig, not an artist-authored photorealistic human mesh or motion-captured character asset.

## Stages 443–452 — live renderer and controller lifecycle hardening

- **443:** made the renderer follow live operating-system reduced-motion preference changes while the game remains open; menu camera and ember animation now react without a reload.
- **444:** added modern MediaQueryList and legacy Safari listener support with idempotent cleanup when the renderer is disposed.
- **445:** made renderer teardown idempotent so repeated disposal cannot release the WebGL renderer twice.
- **446:** guarded the animation loop and public renderer view/quality operations after disposal.
- **447:** disposed menu-owned geometries and materials and cleared the owned menu scene, without taking ownership of gameplay scenes.
- **448:** isolated exceptions thrown by controller event subscribers so remaining listeners still receive events and polling continues.
- **449:** validated event subscription callbacks and made unsubscribe idempotent while removing empty listener sets.
- **450:** limited controller remapping to supported standard Gamepad button indexes 0–31.
- **451:** rejected malformed connection/disconnection payloads and prevented duplicate or stale disconnect notifications.
- **452:** ignored unknown controller settings without persisting data or emitting misleading settings events.

**Automated acceptance:** [GitHub Actions verification 50580499942](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50580499942) passed **853/853 tests**, with zero failures and zero skips.

**Browser acceptance:** [Browser QA 50580499887](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50580499887) passed **37 local Chromium checks** and **36 live Cloudflare Worker checks**. Both runs verified that the renderer follows reduced-motion preference changes in both directions. WebGL startup/restoration, responsive viewports, forced-colors, Axe menu/settings audits, keyboard/controller simulation and Training/FFA/Zombies gameplay flows also passed. No uncaught browser exceptions or failed same-origin asset requests were recorded.

**Release evidence:** audit passed for **219 tracked source files**. Browser QA artifact: [17347014523](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50580499887/artifacts/17347014523).

**Cloudflare:** Worker version **882** receives **100%** traffic and passed the live browser suite. Its metadata does not expose a source Git SHA; exact source-to-deployment provenance remains unverified.


## Stages 433–442 — finite-safe and accessible gameplay HUD

- **433:** introduced a shared HUD accessibility utility module so progress, clock and ammunition displays use consistent formatting.
- **434:** normalized progress values to finite, rounded percentages bounded to 0–100; visual bar width and assistive-technology values now derive from the same normalized number.
- **435:** connected the FFA/player-condition bar to the shared progress updater and kept its visible percentage synchronized with the accessible value.
- **436:** connected the Zombies operator-condition bar to the same bounded updater, preventing malformed health values from producing invalid HUD widths or ARIA values.
- **437:** guarded Archive Warden health calculations against invalid or non-positive maximum health before updating its progress display.
- **438:** routed training lesson progress through the shared updater, keeping the lesson bar and its accessible description synchronized even when lesson progress is missing or malformed.
- **439:** centralized match countdown formatting with finite and negative-value protection while preserving the existing round-up countdown behavior.
- **440:** centralized Zombies elapsed-time formatting while preserving its existing round-down behavior.
- **441:** hardened weapon ammunition counts and added explicit accessible labels for the equipped weapon, magazine/reserve counts and reload status; rapid ammunition changes remain non-live to avoid excessive screen-reader announcements.
- **442:** added unit, integration and regression coverage for progress normalization, progressbar ARIA synchronization, invalid clocks, ammunition formatting and live HUD wiring.

**Automated acceptance:** GitHub Actions verification [50579704266](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50579704266) passed **845/845 tests**, with zero failures and zero skips.

**Implementation commits:** [c6c66a8fe0c12ad0958195f87d359edab29d1666](https://github.com/LilLeeFR/Operation-Zero/commit/c6c66a8fe0c12ad0958195f87d359edab29d1666), [4a98bfe4dfec19029d236bdfb2a91a946e5816e6](https://github.com/LilLeeFR/Operation-Zero/commit/4a98bfe4dfec19029d236bdfb2a91a946e5816e6), and [6b7dc45ebd44f37e016c2f08d37a1c1188900f72](https://github.com/LilLeeFR/Operation-Zero/commit/6b7dc45ebd44f37e016c2f08d37a1c1188900f72).

**Browser acceptance:** Browser QA [50579963313](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50579963313) passed **35 local Chromium checks** and **34 live Cloudflare Worker checks**. Coverage included WebGL startup/restoration, desktop/tablet/phone layouts, forced-colors, keyboard navigation, simulated Xbox input, menu/settings persistence, and Training/FFA/Zombies launch, pause, resume and exit. No uncaught browser exceptions or failed same-origin asset requests were recorded.


## 2026-12-20 — Stages 363–372 replay exit reconciliation and actor lifecycle safety
- Stage 363: introduced normalized exit plans for user exits, cinematic completion, cinematic skip and replacement.
- Stage 364: added a shared replay-session validity guard for render/update entry points.
- Stage 365: centralized render-time delta validation to avoid invalid movement estimates after seeks, reverse time and frame stalls.
- Stage 366: added immutable, clamped playback progress snapshots and connected the timeline UI to them.
- Stage 367: added single-actor removal that deletes ownership before invoking disposal.
- Stage 368: added batch disposal that empties actor ownership first and continues after individual disposal failures.
- Stage 369: integrated batch actor disposal into replay teardown and single actor removal into timeline reconciliation.
- Stage 370: cleaned weather visuals and environmental destruction after match-ending cinematics.
- Stage 371: guarded playback rendering and update loops against invalid state.
- Stage 372: expanded replay unit and viewer integration regression coverage and aligned existing assertions with the shared disposal lifecycle.
- Implementation/test commit: [5ecabbcbe6d2571610223d217f3c90633897b877](https://github.com/LilLeeFR/Operation-Zero/commit/5ecabbcbe6d2571610223d217f3c90633897b877).
- Verification [50567123463](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50567123463): **788 passed, 0 failed, 0 skipped**.
- Browser QA [50567123491](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50567123491): **32 local and 31 live Worker checks passed**; no uncaught browser exceptions or failed local asset requests.
- Release evidence audit passed for 218 tracked source files. No production deployment was performed; live Worker browser checks do not prove deployment provenance.
- Physical controller/vibration, representative-device performance and full assistive-technology validation remain open release gates.

## 2026-12-20 — Stages 353–362 replay playback lifecycle and teardown hardening
- Stage 353: added a shared validated replay playback-session constructor for both the Replay Library viewer and match-ending cinematics.
- Stage 354: normalized camera perspective selection and safe fallbacks for first-person, chase, tactical and cinematic modes.
- Stage 355: centralized playback-speed validation with lower and upper bounds.
- Stage 356: added replay timeline-bound resolution using saved offset, duration and sample data.
- Stage 357: centralized seek/restart state reset and invalidated actor interpolation history after repositioning.
- Stage 358: added atomic replay actor ownership transfer to prevent stale collection references during teardown.
- Stage 359: reset replay audio cursor state when closing active and inactive sessions.
- Stage 360: prevented replay audio dispatch for non-finite, negative or non-forward time intervals.
- Stage 361: bounded cinematic camera distance and height and constrained orbit direction.
- Stage 362: integrated the helpers across viewer and cinematic startup, seeking, restart, audio and teardown; expanded lifecycle regression tests.
- Source/test commit: [98273a4ec24fe50c66e2599e6982d535285a49ca](https://github.com/LilLeeFR/Operation-Zero/commit/98273a4ec24fe50c66e2599e6982d535285a49ca).
- Verification [50566712684](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50566712684): **779 passed, 0 failed, 0 skipped**.
- Browser QA [50566712659](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50566712659): **32 local and 31 live Worker checks passed**; no uncaught browser exceptions or failed local asset requests.
- Release evidence audit passed for 218 tracked source files. No production deployment was performed; live Worker browser checks do not prove deployment provenance.
- Physical controller/vibration, representative-device performance and full assistive-technology validation remain open release gates.

## 2026-12-20 — Stages 343–352 replay event-index isolation and hardening
- Stage 343: replaced mutable event references in replay subsystem indexes with immutable event snapshots.
- Stage 344: copied and deeply froze nested replay event payloads within the established payload size/depth bounds.
- Stage 345: proved indexed events remain unchanged when caller-owned event objects and nested arrays/objects are mutated after indexing.
- Stage 346: canonicalized event type names before routing to audio, environment, lift, lighting, relay and weather streams.
- Stage 347: preserved deterministic ordering with source-index fallback when sequence metadata is missing or invalid.
- Stage 348: filtered map-tagged events that do not belong to the replay's selected map.
- Stage 349: excluded events whose timestamps exceed the recorded replay duration.
- Stage 350: bounded index construction to the configured replay event retention limit.
- Stage 351: rejected malformed event records and made invalid optional index configuration safe.
- Stage 352: wired both replay playback and match-ending cinematics to the scoped immutable index and added regression coverage for the full contract.
- Source commit: [91b46eeca1965c4a5018ce0900867bce110c4ca4](https://github.com/LilLeeFR/Operation-Zero/commit/91b46eeca1965c4a5018ce0900867bce110c4ca4).
- Automated verification: [50566204921](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50566204921) — syntax passed; **770/770 automated tests passed**.
- Browser QA: [50566204850](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50566204850) — **32 local and 31 live Worker checks passed**, with no uncaught browser exceptions or failed local asset requests.
- Release evidence audit passed across **218 tracked source files**; QA artifact 17341322371.
- No production deployment was performed. The live Worker checks are compatibility evidence, not source-to-deployment provenance.
- Physical controller/vibration, representative-device performance and complete assistive-technology validation remain open external release gates.

## 2026-12-19 — Stages 193–202 objective HUD and terminal-result integration
- Stage 193: changed Domination HUD ownership labels to use the active map's normalized objective-zone definitions instead of the built-in default zone list.
- Stage 194: centralized objective score and timer formatting in reusable, finite-safe HUD helpers.
- Stage 195: added map-aware zone-status formatting with explicit BLUE, RED and NEUTRAL ownership labels.
- Stage 196: stopped Kill Confirmed tag collection immediately when a confirmed tag reaches the score limit.
- Stage 197: added regression coverage proving tags after the terminal score are not consumed and no extra confirmation events are emitted.
- Stage 198: added the objective finish reason (SCORE LIMIT or TIME LIMIT) to the final match score summary and match-history score label.
- Stage 199: used the objective engine's immutable final result snapshot for the match result display.
- Stage 200: added objective result immutability, elapsed-time and terminal-event idempotency regression coverage.
- Stage 201: updated accessible HUD assertions to verify the shared score and active-map zone formatters; local and live Worker browser smoke suites passed.
- Stage 202: synchronized the objective integrity status, development log, test results, project status and development checkpoint.
- Verification [50553152491](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50553152491): syntax passed and 647/647 automated tests passed.
- Browser QA [50553152445](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50553152445): 32 local and 31 live Worker checks passed; 213 tracked source files audited. Artifact 17336286280.
- No Cloudflare deployment was performed. Existing accessibility and physical-device release gates remain open.

## 2026-12-19 — Stages 183–192 objective state and timing integrity
- Stage 183: isolated player-position and AI-collection state accessors so failure in one field does not discard the other valid field.
- Stage 184: captured each AI participant team accessor once, preventing mutable getters from producing inconsistent participant snapshots.
- Stage 185: added a regression proving a throwing player-position getter does not suppress valid AI objective scoring.
- Stage 186: added a regression proving a throwing AI collection getter does not suppress valid player objective scoring.
- Stage 187: verified independent field handling when state contains hostile accessors.
- Stage 188: verified participant team snapshots use one stable accessor read and remain immutable.
- Stage 189: preserved objective clock elapsed time across slow frames, with a five-second safety cap for suspended tabs.
- Stage 190: split objective simulation into bounded 100 ms steps to keep capture and rotation behavior stable after a frame hitch.
- Stage 191: carried hardpoint rotation overshoot forward instead of silently adding time to the next rotation.
- Stage 192: passed syntax validation, all 640 automated tests, local and live Worker browser QA, and the source-manifest audit; synchronized the checkpoint and status documents.
- Verification [50552305359](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50552305359): syntax passed and 640/640 automated tests passed.
- Browser QA [50552305352](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50552305352): 32 local and 31 live Worker checks passed; zero skipped/failed checks, page errors or failed same-origin requests.
- Source manifest validated 211 tracked files; project export enumerated 209 files. Artifact 17335287590.
- No Cloudflare deployment was performed. Axe landmark findings and physical-device/accessibility release gates remain open.

## Stage 91 — cross-map connector lifecycle
- Updated map rebuilding to reset the active AIConnectorTraversalSequencer adapter, restore the previous AI participant's state and external movement goal, and reset the outgoing lift before old geometry/colliders are cleared.
- Added cross-map state-isolation and replay-ID tests for Blacksite and Foundry, plus integration assertions for cleanup ordering.
- GitHub Actions [50538746866](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50538746866) passed JavaScript syntax validation and 533/533 automated tests.

## Stage 90 — second authored vertical AI connector
- Added Foundry Maintenance Lift to the existing map-specific lift definitions. It has independent geometry, platform height, travel speed and upper landing; the original Blacksite definition remains unchanged.
- Reused the live Three.js map builder for the shaft, landing, platform, call panels, status light and moving collider.
- The Foundry lift registers with the active map's multi-level graph and runs through the AI connector sequencer and lift coordinator. Existing occupancy protection, navigation updates and reset behavior are retained.
- Added Foundry-specific travel, navigation, replay and integration regressions. GitHub Actions [50538585641](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50538585641) passed syntax validation and 530/530 automated tests.

## Stage 89 — multi-connector AI traversal sequencing
- Added `AIConnectorTraversalSequencer` to execute multi-hop connector routes through physical adapters. The sequencer validates route coverage, advances connector steps in order, tracks the current level and owns adapter reset/replanning lifecycle.
- Replanning is restricted to adapter-approved safe staging points. Blocked routes can be retried after graph availability changes without detaching an actor from a moving connector.
- Integrated the sequencer with the Blacksite lift coordinator and preserved lift collision, occupancy, rider carry and replay event behavior. Maps without connectors retain flat A* navigation.
- Verification: GitHub Actions [50538207946](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50538207946) passed syntax validation and 528/528 tests.

## Stage 88 — reusable multi-level AI navigation
- Added `multi-level-navigation.js` with validated connector definitions, directed and bidirectional graph edges, multi-hop shortest-travel-time routing, level-aware staging lookup, dynamic blocked/disabled state and graph revision tracking.
- Integrated the graph with the existing Blacksite service lift. AI assignment checks route availability and staging before the physical lift coordinator starts; live obstruction and replay seeking synchronize connector state.
- Preserved flat A* navigation on maps without authored connectors and added the new source/test/status document to the project export manifest.
- Verification: GitHub Actions [50537982618](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50537982618) passed Node.js syntax validation and 521/521 tests. Browser runtime remains Stage 22.

## Stage 84 — interactive Harbor and Foundry machinery
- Added the Harbor cargo crane: a mast, pivoting boom, cable and suspended cargo load. The Harbor switch smoothly swings the boom and lowers the cargo; deactivation returns it home.
- Added the Foundry three-blade exhaust rotor, driven by the Foundry switch. Both machinery systems are map-owned visual objects, avoid world collision/navigation changes, reset between matches and record switch events.
- Replay seeking reconstructs Harbor boom/load interpolation from activation/deactivation intervals and restores the Foundry rotor angle from the active interval. Replay rendering consumes recorded snapshots rather than advancing the same motion twice.
- Automated coverage includes system availability, deterministic start/stop, bounded/invalid frame deltas, reset, replay reconstruction, switch integration and no-collider visual integration.
- Verification: GitHub Actions [50534453571](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50534453571) passed Node.js 20 syntax validation and 485/485 tests. Rendered appearance, clipping, physical controller and device performance remain Stage 22 QA.

## Stage 80 — persistent multiplayer map intel discovery
- Added ten authored map-specific intel records and 3D terminal consoles across Dustline, Floodgate, Blacksite, Foundry, Overpass, Quarry, Harbor, Relay, Scrapyard and Observatory. Console visuals participate in map cleanup and are excluded from the Zombies Blacksite variant.
- Added range-limited contextual prompts and keyboard/controller interaction. The recovery flow validates the record, writes the profile save first, and only then marks the live system collected. If persistence fails, the record remains available and a warning is announced.
- Added save migration and normalization for `profile.mapIntelFound`, plus a Player Profile archive showing all ten sealed/recovered files and full narrative text for recovered records. Added the dependency-free map discovery module, archive UI, documentation and tests to the project export manifest.
- Automated coverage includes all ten maps, unique records, proximity bounds, duplicate/invalid input, one-time collection, save migration, write-before-collect behavior, controller/keyboard integration, Zombies exclusion and archive rendering.
- Verification: GitHub Actions [50532080157](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50532080157) passed Node.js 20 syntax validation and 459/459 automated tests. Rendered console placement, physical controller use and browser restart persistence remain Stage 22.

## Stage 79 — character animation and operator presentation
- Reworked the shared character animation controller with smoothed gait start/stop, bounded frame deltas, idle breathing and subtle head movement. Added blended idle, moving, alert, engage and stunned pose targets with smoothed torso lean, arm raise and head tilt.
- Attached head pivots to operator and Zombies animation rigs. Wired state-derived poses into live AI opponents and Zombies; replay actors restore the recorded actor state to choose the appropriate presentation pose.
- Extracted animation math into dependency-free `character-animation.js` and re-exported it from `visual-system.js`, keeping existing consumers compatible while enabling Node-based regression tests without Three.js.
- Added tests for gait blending, stop-to-idle, opposing limb phases, breathing, pose transitions, invalid input and live/replay integration. Added the module, test and `CHARACTER_DESIGN.md` to the project export manifest.
- Verification: GitHub Actions [50531530060](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50531530060) passed Node.js 20 syntax validation and 447/447 automated tests. Real browser/GPU animation inspection remains Stage 22.

## Stage 78 — weapon-specific first-person presentation
- Added `weapon-visual-profiles.js`, a deterministic profile generator for the complete 45-weapon catalog. Seven family silhouettes have bounded dimensions, while stable per-ID seeds create individual dimensions, barrel scales, shell/accent colors and detail variations.
- Integrated profile-specific recoil and movement bob into the existing first-person viewmodel. Existing firing, aiming, reload, switching, visibility and cleanup paths remain in place.
- Wired saved Gunsmith build state into the viewmodel. Flux optic, expanded cell and pulse/quick-cycle modules add corresponding visual details; profile signatures prevent unnecessary rebuilds and trigger rebuilds when the weapon or attachment configuration changes.
- Added regression tests covering all 45 unique signatures/material identities, all seven classes, attachment-driven profile changes and existing viewmodel lifecycle/animation hooks. Added the profile module to the project export manifest.
- Verification: GitHub Actions [50531224878](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50531224878) passed Node.js 20 syntax validation and 439/439 automated tests. Browser/GPU visual quality and device performance remain unverified under Stage 22.

## Stage 77 — coordinated AI objective behavior

- Added a dependency-free, deterministic AI objective coordinator with team-aware assignment, bounded objective/agent counts, distance scoring, load balancing and retention hysteresis.
- Integrated balanced Domination zone assignments, active Hardpoint/King of the Hill objective routing and Kill Confirmed tag collection. Opponents ignore tags dropped by their own team. Agent snapshots expose objective ID and lead/support role.
- Objective routes use a single active waypoint and preserve each agent's original patrol route for restoration when the objective disappears. The coordinator is separated from Three.js runtime code so its rules can be exercised in Node-based CI.
- Added regression coverage for deterministic balancing, team separation, friendly-tag exclusion, retention, invalid inputs, route restoration integration and role state. The new module and test are included in the project export manifest.
- Verification: GitHub Actions [50530974468](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50530974468) passed Node.js 20 syntax validation and 437/437 automated tests. Browser-rendered AI movement and physical-device gameplay remain Stage 22 runtime QA.

## Stage 76 — multi-event combat attribution

- Added a bounded per-target damage ledger that retains actor, damage, hit/headshot counts, latest weapon and recency. Recent contributions expire after 12 seconds; each target is limited to eight contributors and elimination resolution consumes its ledger once.
- Integrated player weapon damage, AI damage and player area-equipment damage. Elimination replay events now retain killer/assist attribution and contribution totals; qualifying assists (20+ damage) are announced in the live combat feed. Existing health, scoring, mode progression and elimination ownership remain unchanged.
- Added regression coverage for aggregation, headshots, weapon identity, assist thresholds, expiry, malformed/self damage, bounded contributor state, reset and source integration. The new module and test are included in the project export manifest.
- Verification: GitHub Actions run [50530559959](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50530559959) passed Node.js 20 syntax validation and 431/431 automated tests. Browser-rendered combat/replay playback and physical-device checks remain Stage 22 runtime QA.

## Stage 72 — career archive analytics and performance trends

- Added `career-analytics.js` to combine validated completed match history with saved lifetime profile counters. Lifetime dashboard values include matches, wins/losses/draws, K/D, accuracy, headshots and XP; mode breakdowns are explicitly limited to the latest 20 retained records.
- Per-mode tables report W/L/D, eliminations, deaths, XP, win rate, K/D and average XP. Recent form and five-match elimination/XP charts are backed by an exact-value accessible table; mode filters update both chart bars and table rows.
- Zombies run totals and best wave/kills/survival/points use persistent career records with validated history fallback. Recent trend rows link to replays only when those replay IDs remain retained. Incomplete exits remain separate from completed statistics.
- Zero denominators and inconsistent legacy counters produce N/A rather than invented or impossible rates. GitHub Actions run `50525195921` passed Node.js 20 syntax validation and 412/412 tests.

## Stage 71 — persistent match history and career archive

- Added `match-history.js` with validated record normalization, duplicate-ID handling, a 20-record cap and replay-reference validation. Save migration normalizes match history after replay history so deleted/expired replay IDs are cleared.
- Standard completed modes and Zombies write one actual match record with mode, map, start/end timestamps, outcome, score, eliminations, deaths and earned XP. Zombies adds modifier, wave and survival time; the actual Quarantine Yard map ID is used. Replay ID is stored only when `storeMatchReplay` succeeds.
- Added an accessible Match History menu with mode/search filters, detailed cards, empty and no-filter-result states, separate incomplete-exit count, and a guarded open-replay action that rechecks retention.
- Incomplete exits are not recorded as completed matches. Automated verification: GitHub Actions run `50524385750`, Node.js 20 syntax validation and 395/395 tests passed.

## Stage 71 — persistent match history and career archive

- Added bounded, validated completed-match records for all nine modes, including map, timestamps, outcome, final score, kills, deaths, XP and optional saved replay reference.
- Zombies records include the Quarantine Yard map ID, modifier, wave and survival time; completion guards prevent duplicate entries.
- Incomplete exits remain in their separate profile counter and never appear as completed wins/losses or award completion XP/replay records.
- Save migration and write normalization enforce a 20-record history cap and remove stale replay references after replay deletion/cleanup.
- Added a searchable, mode-filterable Match History menu with per-record details, accessible statuses, empty states and guarded replay opening.
- GitHub Actions run `50524311642` passed Node.js 20 syntax validation and 395/395 tests.

## Stage 70 — accessible match results and cinematic flow

- Standard and Zombies results now present concise atomic live summaries and separate structured details for final outcome, score, combat/survival statistics, progression, save state and replay state.
- Result outcomes distinguish victory, defeat, draw and incomplete match exits. Abandoning an active match records an incomplete exit separately and does not award a completed match, win/loss, completion XP or replay.
- Cinematic skip has a clear accessible name, supports keyboard and Xbox input, announces the skip through a separate polite status, and returns focus to the results actions. Result details are not frame-updated live regions.
- GitHub Actions run `50523666450` passed Node.js 20 syntax validation and 379/379 tests.

## Stage 69 — accessible save recovery and replay storage

- Save status distinguishes successful writes, valid existing saves, unavailable browser storage and failed writes; recovery status remains visible through a polite live status region.
- Preserved original save export reports a download request or failure, without claiming the browser completed a download. Reset describes the full destructive scope and clears stale backup/recovery copies only after the new profile is successfully saved.
- Replay storage uses UTF-8 byte accounting and consistent KiB budgets across normalization, storage reporting, cleanup preview and match storage. The library labels storage usage as estimated.
- Replay cleanup requires a consequence-labelled confirmation and restores focus on cancel/complete. Pin/unpin previews possible cleanup instead of silently deleting other recordings. Single replay deletion and clear-all retain explicit confirmation.
- GitHub Actions run `50523042267` passed Node.js 20 syntax validation and 365/365 tests.

## Stage 69 — accessible save recovery and replay storage

- Added truthful save persistence status for successful writes, unavailable storage, failed writes and invalid data; loading with unavailable storage now resets stale success status.
- Save recovery status exposes the current recovery/persistence state. Export reports a request or failure and does not claim the browser completed the download.
- Replay storage estimates and pinned counts are explicitly labelled. Pinning, retention, storage budget and cleanup preview actions announce their effects.
- Cleanup, individual replay deletion, clear-all and profile reset use consequence-labelled confirmations. Cancel, confirm and settings actions restore useful focus.
- GitHub Actions run `50523042267` passed Node.js 20 syntax validation and 365/365 automated tests.

## Stage 68 — accessible audio, subtitles and sound cues

- Added a reusable audio cue caption catalog for important wave, boss, special-hostile, equipment, purchase, environmental destruction and match-end sounds.
- Audio cue captions are emitted even when muted or when browser audio is unavailable, respect saved subtitle size/contrast/background preferences and are rate-limited for repeated identical cues.
- Caption subscriptions and timers are cleaned up when returning to the menu.
- Audio volume/mute and subtitle/accessibility settings now report whether local persistence succeeded; objective-critical visual event announcements remain independent of audio.
- The settings UI continues to disclose that authored music and voiced dialogue are not yet included.
- GitHub Actions run `50522134936` passed Node.js 20 syntax validation and 347/347 tests.

## Stage 67 — accessible objective and route discovery feedback

- Objective HUD is a named region with labelled score, state and timer; continuously changing score/time values are non-live to avoid repetitive announcements.
- Zombies countdown phase is non-live while boss phase transitions use a polite status region.
- Existing event announcements cover objective captures/neutralizations, Kill Confirmed tag confirms/denials, Hardpoint rotations, round outcomes, Gun Game tier advancement and sector unlocks.
- Added five regression tests. GitHub Actions run `50521407872` passed Node.js 20 syntax validation and 336/336 automated tests.

## Stage 66 — accessible training and map discovery interfaces

- Deployment map selector describes the selected map name and authored description in a polite status region.
- Training lesson completion count and station guidance are announced; the lesson progressbar exposes numeric and text progress.
- Newly unlocked Zombies sectors and recovered hidden intel are announced as meaningful discovery events.
- Added five regression tests. GitHub Actions run `50520906870` passed Node.js 20 syntax validation and 321/321 automated tests.

## Stage 65 — accessible challenges, achievements and unlock tracking

- Player progression exposes a human-readable XP value; upcoming rewards are a named list with explicit level prerequisites and an all-earned empty state.
- Standard achievements distinguish locked from automatically awarded rewards and expose level-based progress values.
- Zombies run challenges now show descriptions, explicit in-progress/completed states and bounded progress bars. The challenge list is not a live region, avoiding repeated announcements; completion still uses the existing priority-aware event feed.
- Zombies career milestones expose every lifetime requirement and a bottleneck progress percentage. Annex campaign chapters show previous-chapter locks, automatic XP award status and both overall and per-requirement progress.
- Added progression, milestone, challenge and campaign-state regression coverage. GitHub Actions run `50520434568` passed Node.js 20 syntax validation and 311/311 tests.

## Stage 65 — accessible challenges, achievements and unlock tracking

- Player profile lists every progression achievement with explicit locked/unlocked status and a level-based progress bar.
- Zombies run challenges are a semantic list; each challenge has a labelled progressbar with numeric and text values.
- Challenge HUD updates only when challenge data changes, avoiding repeated DOM replacement each frame. Challenge completion is announced through the existing accessible event status.
- Added five regression tests. GitHub Actions run `50520384637` passed Node.js 20 syntax validation and 309/309 automated tests.

## Stage 64 — accessible operator, cosmetics and collection navigation

- Operator roster is now a semantic list with an explicitly controlled region; operator cards expose listitem and pressed state semantics.
- Role filters expose pressed state, hide nonmatching cards and announce the number of visible operators plus the selected operator.
- Annex cosmetic rewards are all displayed with explicit locked/unlocked state, collection progress status and accessible list semantics.
- Career milestone empty states are outside list containers.
- Added five regression tests. GitHub Actions run `50519872042` passed Node.js 20 syntax validation and 292/292 automated tests.

## Stage 63 — accessible player profile and progression dashboards

- Player profile now exposes named selected-operator, progression, upcoming-reward and unlocked-collection regions.
- Career statistics use a captioned table with row headers, so each value is announced with its statistic label.
- Zombies Career personal bests, modifier records, recent runs, milestones, campaign cosmetics and story chapters have explicit region/list/listitem semantics.
- Empty-state content is kept outside semantic lists, preventing empty messages from being announced as list entries.
- Added five regression tests. GitHub Actions run `50519540745` passed Node.js 20 syntax validation and 287/287 automated tests.

## Stage 62 — accessible match results, replay and settings feedback

- Replay event history remains available visually without a live-region announcement on every playback frame. A dedicated polite status announces newly reached recorded events once.
- Replay timeline exposes a readable position value while paused/seeking and automatically pauses when focused, avoiding continuous screen-reader value changes during playback.
- Match and Zombies result summaries use the existing polite status region. Replay viewer retains labelled modal semantics and the shared focus manager's focus restoration.
- Audio, graphics, controller and accessibility settings provide concise confirmation after committed changes; range controls do not toast on every input event.
- Added nine regression tests. GitHub Actions run `50519231809` passed Node.js 20 syntax validation and 282/282 automated tests.

## Stage 61 — accessible in-game objective and event feedback

- CombatFeed now queues concurrent accessible announcements instead of replacing the current message, preventing objective/wave/boss events occurring close together from silently overwriting one another.
- Identical current or queued announcements are deduplicated. The pending queue is bounded to four items; when full, lower-priority entries are evicted before higher-priority success/warning messages.
- Announcement content continues to be inserted with `textContent`, and `clear()` cancels the current announcement and the queue.
- Added eight regression tests for ordering, deduplication, bounded priority-aware eviction, text safety, reset cleanup and mode-specific event/result announcements.
- Verification: GitHub Actions run `50518532987` passed Node.js 20 syntax validation and 270/270 automated tests in the initial Stage 61 run; the expanded suite is included in the Stage 62 280/280 verification run.

## Stage 60 — gameplay accessibility and input consistency

- Gameplay control prompts are now a polite live status region and refresh when the active input source changes.
- Controller disconnect/reconnect is announced during an active match. A disconnect clears held axes/buttons, resets controller state, cancels active remapping and returns input-source prompts to keyboard/mouse.
- Training lesson title, instruction, progress and station prompt update through a change-only text helper; the station prompt is a polite status region to avoid repeated announcements on each HUD refresh.
- Nearby Zombies interaction instructions have an accessible label but remain outside live announcements because their progress text can change frequently; significant warnings continue through the dedicated status region.
- Added five regression tests. GitHub Actions run `50518257219` passed Node.js 20 syntax validation and 265/265 automated tests.

## Stage 59 — accessible menu and keyboard/controller navigation

- Main menu and panel focus order filters disabled, hidden, inert, aria-hidden and non-rendered controls, and always keeps the Back action reachable.
- Dynamically generated panel controls receive a fallback accessible name when they have no explicit ARIA name or associated label.
- Keyboard arrow navigation no longer steals caret movement from text inputs and textareas. Tab/Shift+Tab and Escape/Backspace continue to provide predictable panel traversal and return behavior.
- Xbox navigation can activate radio and checkbox controls and adjust focused range controls. Range values clamp to configured minimum/maximum and dispatch both input and change events.
- Consistent visible focus indicators are applied to native panel controls. Focus scrolling honors the saved reduced-motion setting.
- Automated regression tests cover focus filtering, accessible names, keyboard text editing, range adjustment, controller activation and navigation prompts. GitHub Actions run `50518003483` passed Node.js 20 syntax validation and 260/260 automated tests. Physical controller and assistive-technology verification remains part of external device QA.

## Stage 52 — cinematic match endings and result presentation
- Added a short, skippable match-ending cinematic driven by the final recorded match samples rather than fabricated actor movement.
- Reconstructs existing operator/Zombies models and animations, with orbiting camera movement and mode-specific titles/camera treatments.
- Match results and progression are saved before the cinematic. Skip and natural completion reveal the existing results screen; no replay sample falls back directly to results.
- Added keyboard/Xbox skip controls and audio scene transitions. Replay save failure is shown in the result summary while the in-memory recording can still drive the cinematic.
- Added regression tests for mode-specific presentation, replay timing, camera movement, save ordering, skip controls, audio and fallback behavior.
- GitHub Actions run `50445981228` passed Node.js 20 syntax validation and all 207 tests (207 passed, 0 failed).

## Stage 51 — replay retention, cleanup and integrity controls
- Added persistent replay settings for 1 / 2 / 4 retained records, 256 / 512 / 850 KB storage budgets and automatic cleanup enable/disable.
- Added pinned replay protection, oldest-first cleanup, cleanup preview with estimated bytes freed, explicit apply, storage reporting, delete-one and clear-all controls.
- Automatic cleanup respects pinned records; if protected records exceed storage limits, new records are rejected instead of silently deleting pinned data. Manual-cleanup mode also rejects over-limit additions until cleanup is applied.
- Added tests for settings normalization, retention, pinned protection, cleanup previews, storage-budget cleanup, automatic/manual save behavior, and career-stat preservation.
- GitHub Actions run `50445605962` passed Node.js 20 syntax validation and all 199 tests (199 passed, 0 failed).

## Stage 50 — replay playback, review and management
- Added a main-menu Replay Library with saved match summaries, playback actions, per-record deletion, clear-all and storage usage display.
- Added 3D replay reconstruction using saved actor transforms, interpolation, procedural operator/zombie models and first-person, chase and tactical-overview camera perspectives.
- Added pause/resume, restart, timeline seek, 0.5×–4× speed, recorded event timeline, match summary and keyboard/Xbox playback controls.
- Revealed route-gated Zombies Annex environment structures during replay and added cleanup of replay-only actor resources on exit.
- Added regression coverage for Replay Library actions, viewer markup, transform interpolation, camera modes, playback controls, deletion and main-to-range integration.
- GitHub Actions run `50445085803` passed Node.js 20 syntax validation and all 188 tests (188 passed, 0 failed). Actual GPU/browser playback and physical-controller verification remain external QA.

## Stage 49 — match replay capture and saved replay records
- Added a bounded recorder for standard match modes and Zombies, starting with match lifecycle and capturing compact player/AI/Zombies transforms and state snapshots at approximately 3 Hz.
- Captured event timeline includes actor spawns, shots, eliminations, objective changes, round results, Zombies wave starts, player-down events and match start/end.
- Added versioned replay records with mode/map/timing/result metadata, 12-actor frame cap, rolling 450-frame sample window, 600-event cap, four saved records and an approximately 850 KB storage budget.
- Added save migration and normalization for replay history, including invalid/corrupt record rejection and oldest-first cleanup; aborted matches discard partial captures.
- Added replay recorder unit/integration tests and project export manifest coverage. Playback/review UI is explicitly left for Stage 50.
- GitHub Actions run `50444399746` passed Node.js 20 syntax validation and all 182 tests (182 passed, 0 failed). Actual playback rendering and measured frame-time impact remain unverified.

## Stage 48 — in-world Annex campaign archive and objective tracking
- Added a physical, route-gated Records Annex campaign archive terminal using the existing Annex terminal structure, with a dedicated beacon and chapter-state lighting.
- Added a read-only archive dialog backed by saved campaign progression: chapter tabs, locked/ready/complete states, lifetime objective progress, reward XP and recovered story intel.
- Connected keyboard interaction (E), Xbox interaction (X), D-pad chapter navigation, A selection and B/Escape/close-button exit. The modal traps keyboard focus and suspends match simulation while open.
- Added export-manifest registration and regression tests for route gating, terminal visibility, archive content, controller/keyboard wiring, simulation pause and focus containment.
- GitHub Actions run `50443757115` passed Node.js 20 syntax validation and all 174 tests (174 passed, 0 failed). Actual rendered GPU/browser interaction and physical controller use remain unverified external QA.

## Stage 47 — persistent Zombies Annex campaign chapters and narrative intel
- Connected the four existing campaign chapter definitions to the actual Zombies match-recording path; lifetime totals now include recovered secrets and sectors opened as well as the existing Annex activity counters.
- Added ordered, one-time chapter completion and story-intel unlocks across matches. Chapter rewards grant 600 / 1,000 / 1,500 / 2,200 progression XP through the existing match-finish progression path.
- Normalized duplicate and unknown chapter/intel IDs to protect saved profile state.
- Added the Zombies Career campaign timeline with objective progress, chapter status and recovered story intel; saved run details now identify chapters unlocked in that run.
- Added regression coverage for all four chapter thresholds, sequential prerequisites, cross-run progression, one-time rewards, malformed legacy collections and career UI integration.
- GitHub Actions run `50443386772` passed Node.js 20 syntax validation and all 169 tests (169 passed, 0 failed). Browser/GPU, physical-controller, assistive-technology, device-performance and production-deployment checks remain external release gates.

## Stage 22 — 45 weapon platforms, operator identities and source export
- Expanded the fictional weapon catalog to 45 unique profiles: 43 primary and 2 secondary. Five starter platforms plus 40 level-based rewards unlock the full catalog by Level 50.
- Added six original operator identities with persistent selection, accessible menu cards, Player Profile summary and combat HUD identity.
- Added the GAME CODE source browser, selected-file preview/copy/download, complete text export and dependency-free ZIP export.
- GitHub Actions run `50429237500` passed: Node.js 20 syntax validation and 43/43 tests.
- Published Worker smoke test verified 59 manifest paths at the time. Current manifest is 62 entries; three later-added paths are not separately browser-fetched. Worker version 188 is deployed at 100% traffic.
- Simulated Xbox controller navigation passed. Physical hardware, GPU gameplay, full screen-reader behavior and real-device performance remain open.

## Stage 22 — 45 weapon platforms, operator identities and source export
- Expanded the fictional weapon catalog from 8 to 45 unique profiles: 43 primary and 2 secondary platforms. Added 37 progression unlocks at Levels 9–45; the five starter weapons and 40 rewards cover all 45 profiles by Level 50.
- Reused one loaded save snapshot while initializing all weapon builds to avoid reparsing localStorage for each catalog entry.
- Added six original selectable operator identities with persistent selection, accessible menu cards, Player Profile identity summary and combat HUD label.
- Added tests for catalog uniqueness, loadout coverage, Level 50 unlock completeness, operator persistence and menu/profile/HUD integration.
- GitHub Actions run `50429101385` passed Node.js 20 syntax validation and all 43 tests.
- Stage 22 remains open for GPU-enabled gameplay, physical controller, assistive-technology and real-device checks.

## Stage 22 — Xbox controller simulation
- Used Playwright to inject a standard-layout simulated Xbox Wireless Controller through `navigator.getGamepads()`.
- Verified controller detection/status, A menu activation, D-pad navigation to WEAPONS, A panel activation and B back navigation.
- No page-level JavaScript errors. Physical USB/Bluetooth hardware and vibration are still untested.

## Stage 22 — Live GAME CODE browser test
- Cloudflare Playwright against the published Worker confirmed the app reaches READY, the main menu opens on Enter, and GAME CODE opens.
- All 59 paths in `PROJECT_FILES` returned HTTP 200. The panel loaded `index.html` into the preview and exposed all six expected controls in focus order.
- No page-level JavaScript errors were reported. The remote browser explicitly disables WebGL; Three.js could not create a context, so 3D gameplay could not be validated in that environment.
- Accessibility-tree response was root-only; physical controller and real-device checks remain open.

## Stage 22 — Published Worker smoke check
- Retrieved the deployed Worker page through Cloudflare Browser Rendering: HTTP 200, title `Operation Zero`, generated menu list present with GAME CODE.
- Queried the deployed Worker settings and deployment history: workers.dev is enabled and a 100% deployment record exists for version 174.
- Accessibility-tree output contained only the root web-area node; do not treat it as a full accessibility audit. Screenshot bytes were returned but could not be visually inspected.

## Stage 22 — Source browser and project ZIP export verified
- Added a manifest-backed source browser in GAME CODE with a read-only preview, selected-file copy and download, complete text export, and a dependency-free ZIP download.
- Added tests for ZIP archive records, CRC-32, UTF-8 paths, unsafe/duplicate path rejection, sequential source loading and HTTP failure handling. Added a source-browser regression for keyboard Tab focus and controller activation of the file selector.
- GitHub Actions run `50427991902` passed on commit `26a3f0e4a7db46728edef4e58d4b7c79db134ec6`: Node.js 20 syntax validation and 39/39 tests passed.
- Stage 22 remains open for browser, accessibility, physical-controller, deployment and real-device performance checks.

## Stage 22 — Source browser and project ZIP export (CI pending)
- Implemented a source browser in GAME CODE with a manifest-backed file picker and read-only preview.
- Added selected-file copy/download, preserved complete text export, and a dependency-free ZIP archive writer with UTF-8 paths and CRC-32.
- Added automated coverage for archive contents, checksum, unsafe paths, duplicate paths, and source-loader failures. CI is pending.

## Stage 22 — Current-stage information regression passed
- Corrected the stale Stage 21 label in the in-game Information panel.
- Added a regression test for the Stage 22 label and outstanding-QA disclosure. A regex escaping error in the initial test version was fixed.
- GitHub Actions run 50424121265 passed on commit `fa61ed32390c9dd59b71daa1708133bbcaf36ea7`; all 35 automated tests and Node.js 20 syntax validation passed.

## Stage 22 — In-game status label correction
- The Information panel still displayed Stage 21 after the project had moved into Stage 22. Updated it to show Stage 22 verification and clearly state that automated checks do not replace browser, controller or gameplay QA.
- Added a regression test to prevent the stale stage label from returning. CI result is pending.

## Stage 22 — Notification UI regression verification
- Added a small fake-DOM test harness for notification feed lifecycle and safe text rendering.
- The first CI attempt exposed an incorrect test assumption about bounded feed eviction; corrected the assertion to match the implementation, then verified the latest run.
- GitHub Actions run 50423887737 passed on commit `43f434728ba17a26418dcd306ff64c28f1251b4d`, with 34/34 tests passing and syntax validation successful.
- No browser, screen-reader, physical controller, live-host or device performance result is claimed.

## Stage 22 — Graphics settings and source-export regression follow-up
- Added five isolated graphics-settings tests for default normalization, malformed/inaccessible storage, listener snapshot isolation and unsubscribe behavior, unsupported setting rejection, renderer pixel-ratio caps and shadow toggling.
- Added the new test to the COPY ALL GAME CODE manifest and strengthened the release audit so it fails if the graphics-settings test is omitted from the export.
- GitHub Actions run 50423615308 passed on commit `dd087c73ddcb0dd58ed1ab6ab7bee59b4da508e1`; Node.js 20 syntax validation and all automated tests passed at that commit.
- Refreshed the checkpoint to record the verified result and the remaining browser/device/deployment limitations.
- Browser gameplay, physical controller, Cloudflare live deployment and real-device performance remain unverified. Stage 22 remains open.

## Stage 22 — Verification infrastructure and source QA (in progress)
- Added a focused release-audit test for actual menu/combat DOM lookups and uniqueness of the current weapon catalog; this closes a weakness in the earlier broad selector check by directly matching literal `$()` references against HTML and generated templates.
- Added controller/audio regression coverage for settings persistence and bounds, action remapping, dead-zone input, listener cleanup, and missing-browser-audio fallback.
- Initial expanded CI exposed a signed-zero comparison in the dead-zone test, not a controller defect; corrected the assertion to compare magnitude.
- GitHub Actions run 50420931723 passed on commit `27a45838d6da8e3a3b0bd5612f728f178c3e34bd`; Node.js syntax validation and all 22 tests passed.
- Audited the visible release requirements against source: the weapon catalog currently has eight entries, operator customization is unavailable, and the GAME CODE menu entry provides a manifest-driven COPY ALL GAME CODE text export with clipboard support and a .txt download fallback; individual-file viewing/copy controls and ZIP packaging remain absent. Keyboard rebinding, AI difficulty selection and custom HUD scale are also not implemented.
- Added tests for backup recovery from a malformed primary save, storage write failures preserving the primary, and blocked browser storage. Added a GAME CODE export wiring test and included workflow/test files in the project export manifest.
- GitHub Actions run 50421204459 passed syntax validation and all 26 automated tests on commit a41fc206f3e0f08e6930ba00ca1a7ce08a442c78.
- The Cloudflare Worker URL could not be inspected with available web access. No browser play, physical controller, accessibility, browser-storage, GPU or live deployment result is claimed.
- Reviewed the current repository root, project checkpoint, source manifest, HTML entry points, save/recovery module, graphics settings, progression module, map catalog, controller event loop and performance diagnostics.
- Confirmed the root repository has no previous package manifest or test runner. Added a minimal Node.js 20 package configuration without changing the browser's native-module loading model.
- Added a core-integrity suite for save recovery/migration, graphics settings, XP progression, map catalog shape, source manifest existence, HTML ID uniqueness and relative import resolution.
- Added a GitHub Actions workflow for syntax and core-integrity checks. GitHub Actions run 50420210238 completed successfully on commit ee26d410e7d6f1e8996e09434e37c7e1a809dd4f. The repository-wide syntax check and all 14 core-integrity tests passed.
- Updated visible stage labels to Stage 22 and removed the stale Stage 17 arrival notice from the operator customization panel; the panel now states the feature is not available in this build.
- No browser automation, gamepad hardware, GPU profiler or accessible live Cloudflare response was available. Browser play, actual controller behavior, cross-browser storage, accessibility, deployment and real-device performance remain unverified.

## Next verification work
The automated GitHub Actions run is recorded and passing. Complete browser-based smoke tests and device verification before declaring Stage 22 complete. User playtesting remains deferred until the final handoff.

## Stage 21 — Performance (source integration complete; real-device benchmarks deferred)
- Optimized AI perception by removing temporary vectors from segment/AABB obstacle tests and reusing per-agent scratch vectors for sight and movement calculations.
- Changed AI target range filtering to squared-distance comparisons and build the candidate list once per combat update instead of once per agent.
- Consolidated Zombies startup barricade restoration into a single navigation-grid rebuild after all colliders are restored.
- Throttled Zombies HUD DOM refresh to 0.12-second intervals without throttling AI, combat, boss telegraphs or simulation updates.
- Added a 180-sample rolling diagnostic API for frame/update/render-submission CPU timings and Three.js draw calls, triangles, geometry and texture counts. Browser access: `window.operationZeroDiagnostics.getPerformanceSnapshot()`.
- Added `PERFORMANCE_REPORT.md` with measurement limits and Stage 22 benchmark protocol. No FPS, GPU timing or device-memory improvement is claimed because no browser/device runtime was available.

## Next task
Stage 22 — Full browser/controller/gameplay verification. Run the complete mode and regression matrix, capture real device performance and fix verified issues without asking the user to test before the final stage.

## Stage 20 — Saving and settings (source integration and isolated tests complete; browser QA deferred)
- `saves.js` now retains a last-known-good supported save before replacement, preserves malformed/unsupported source data separately, restores a valid backup automatically when the primary save is damaged, and exposes preserved raw data for download in Settings.
- Kept save schema v3 and the v1/v2 migration behavior. Nested unlock, attachment, achievement and loadout collections are normalized to safe shapes. Failed storage writes return false; backup writes are best-effort.
- Added `settings-system.js` and persistent Low/Balanced/High graphics presets. Renderer pixel ratio is capped by device pixel ratio; Low disables renderer shadows while Balanced/High enable them. Settings apply at startup and immediately when changed.
- Added persistent invert-Y controller preference; existing mapping, sensitivity, dead zone, vibration and audio mixer settings continue to use their separate storage keys.
- Added `SETTINGS_AND_SAVES.md` and updated checkpoint source manifest.
- Isolated tests passed for fresh and existing profiles, repeated writes, malformed JSON recovery, unknown schema preservation, v2 migration, graphics preset normalization and renderer effects, and normal/inverted controller look. Real browser quota/private-mode, GPU and physical gamepad tests remain Stage 22 work.

## Next task
Stage 21 — Performance.

## Stage 19 — HUD and interface (source integration and isolated UI tests complete; browser QA deferred)
- Added `ui-system.js` with a bounded four-entry combat feed and a high-priority announcement region. Runtime text is rendered with `textContent`; event tone values are allow-listed and each entry expires through the game update loop.
- Added contextual mode identity for Training, Free-for-All, Team Deathmatch, Domination, Hardpoint, Kill Confirmed, King of the Hill, Search and Destroy, Gun Game and Zombies.
- Integrated player and AI elimination feed entries, special-Zombie detection, Warden breach/defeat and wave start/clear announcements.
- Added responsive feed/announcement layouts, reduced-motion support, improved focus-visible treatment and a targeted polite live region. Changed the frequently refreshed gameplay HUD container to `aria-live=off` to avoid repetitive screen-reader announcements.
- Refreshed version/stage labels and corrected stale game-information text.
- V8 syntax and isolated DOM-stub tests passed for entry limits, text-only rendering, tone validation, expiration, announcement lifecycle and cleanup. Static HTML IDs and integration references passed. Browser layout, assistive technology, gamepad navigation and live deployment remain unverified until Stage 22.

## Next task
Stage 20 — Saving and settings.

# Operation Zero Development Log

## Stage 3 — Controller implementation (source review complete; runtime verification deferred)
- Added Gamepad API detection, controller navigation, Xbox-compatible action map, remapping and persistent preferences.
- Corrected polling-detected disconnect fallback to reset active input source to keyboard/mouse.

## Stage 4 — Weapon architecture (source review complete; runtime verification deferred)
- Added standalone fictional weapon catalog/state architecture, magazine/reserve state, cooldown, reload, aim, switching, snapshots and events.
- Integrated mouse/controller fire and aim, keyboard/controller reload and switching, and weapon/ammo HUD.

## Stage 5 — Gunsmith (source review complete; runtime verification deferred)
- Added per-platform saved fictional builds, three configuration slots, effect descriptions, stat previews and equip action.
- Added save schema v1-to-v2 migration; WeaponSystem applies saved capacity, firing interval, reload timing and aim view.

## Stage 6 — AI architecture (source review complete; runtime verification deferred)
- Added binary-heap A* navigation grid from static AABB colliders, LOS/FOV perception, patrol/investigate/engage/disabled state machine, per-agent target resolver, agent lifecycle events and snapshots.
- Added reusable team-aware visible-opponent selection helper and `AI_ARCHITECTURE.md` integration contract.

## Stage 7 — Free-For-All (source integration and syntax review complete; runtime verification deferred)
- Added Training/FFA deployment selection and passed selected mode through main menu into the range.
- Spawned four distinct low-poly AI rivals with patrols, per-agent targeting, line-of-sight/FOV checks and rival-vs-rival/player engagements.
- Added obstruction-aware player raycast, fictional weapon damage, rival health, elimination/respawn, player health/death/respawn, four-minute/20-elimination rules, HUD, results, rematch and profile persistence.
- Added `FFA_MODE.md`.

## Stage 8 — Team Deathmatch (source integration and focused helper checks complete; runtime verification deferred)
- Added Team Deathmatch deployment selection and a 3v3 roster (player + two BLUE AI teammates versus three RED AI opponents).
- Added explicit AI team IDs and reusable visible-opponent selection that filters same-team candidates; BLUE AI will not target the player or BLUE teammates.
- Added team-colored shoulder/beacon identifiers and player-side friendly-fire prevention.
- Added team score credit for player eliminations, AI eliminations and player deaths; 30-point cap and four-minute time limit with draw support.
- Reused AI health, attack, elimination, respawn and player protection systems.
- Added BLUE/RED scoreboard labels and colors, team result text, same-mode rematch, controller-compatible result flow and team-specific saved profile counters.
- Updated the Player Profile with team match/win/loss/draw statistics and documented `TEAM_DEATHMATCH.md`.
- Parsed changed JavaScript modules and checked static DOM IDs. Focused target-selector tests verified same-team filtering, visibility filtering, no-target handling and preserved FFA target selection. No browser or controller test was run.

## Stage 10 — Search and Destroy + Gun Game (source integration and isolated rules tests complete; runtime verification deferred)
- Added `round-modes.js` with deterministic round rules and Gun Game progression.
- Added Search and Destroy: solo 3v3, alternating attack/defend sides, one life per operator per round, two marked plant sites, sustained plant/defuse interactions, bomb countdown/detonation, defender timeouts, elimination round wins and first-to-four match victory.
- Added AI routing to assigned sites and retargeting to the planted objective; surviving operators carry the round until the next round reset.
- Added Gun Game: five independent AI rivals, eight distinct weapon profiles, elimination-based advancement for human and AI operators, final-tier victory, timed fallback and a reusable final melee tier.
- Extended the existing weapon system with direct tier selection and added persistent Search and Destroy / Gun Game match statistics without resetting existing saves.
- Added both modes to PLAY, updated player profile statistics, and added `ROUND_MODES.md`.
- Focused rules tests passed for plant, detonation, alternating roles, defuse, round timeout, last-team elimination and Gun Game tier completion. Browser/controller/live-host/performance tests remain deferred to Stage 22.


## Stage 11 — Map development (source/data integration complete; browser verification deferred)
- Added `map-system.js` with ten original multiplayer arenas plus the preserved Training Compound: Dustline Outpost, Floodgate, Blacksite 09, Iron Foundry, North Overpass, Redstone Quarry, Grey Harbor, Skyline Relay, Coldwatch Observatory and Echo Scrapyard.
- Each arena has its own ground/fog palette, cover layout, landmark structures, collision bounds, player spawn, AI spawn roster and patrol routes.
- Added map selection to PLAY. The selected map is passed to the range alongside the game mode and is controller-adjustable through the existing panel navigation.
- The range now rebuilds only map-owned geometry and collision bounds when changing maps, preserving the shared player, weapon, AI and match systems.
- Search and Destroy plant sites and Domination/Hardpoint/King of the Hill objective positions are map-specific. Clear-ground resolution prevents these markers from being authored directly inside blocking cover.
- Added `MAP_DATABASE.md` and updated the project source manifest.
- Source/data checks passed for ten unique multiplayer maps, eleven selectable environments including Training, unique names, map-specific objective/site data, unobstructed and separated deployment positions, open objective/site centers and grid reachability from the player spawn to every objective/site.
- Runtime rendering, actual collision, AI pathfinding, controller-only map selection, match balance, live hosting and performance remain deferred to Stage 22.

## Stage 12 — Loadouts, equipment and perks (source integration complete; browser verification deferred)
- Added `loadout-system.js` with three persistent profiles (Alpha, Bravo and Charlie), each containing primary and secondary weapon slots, tactical and lethal equipment and three distinct perk slots.
- Added the loadout editor to the WEAPONS panel. Profile selection, field editing, automatic saving and explicit active-loadout selection are wired through the existing focusable controls.
- Updated WeaponSystem to toggle between the active primary and secondary weapons. Quick Hands affects configured reload duration; Scavenger restores reserve ammunition on credited eliminations.
- Preserved the separate Gun Game weapon ladder and explicitly forces its first tier at match start, regardless of the selected custom loadout.
- Integrated Recon Pulse (six-second rival markers), Signal Disruptor (4.5-second nearby rival firing interruption), Arc Charge (short-range area damage) and Pulse Mine (proximity-triggered area damage).
- Added one tactical and one lethal charge per life, replenished at respawn and each Search and Destroy round. Added transient pulse visuals and cleanup.
- Mobility increases the actual first-person walk/sprint speed by 10%; Fortified reduces incoming rival damage by 20%; Quick Hands reduces reload duration by 20%; Scavenger restores up to eight reserve rounds on credited eliminations.
- Added keyboard G/F and Xbox-compatible LB/RB actions; Y/Q continues primary/secondary switching. Controller action remapping already includes tactical and lethal.
- Upgraded save schema to v3 with version 1/2 migration while preserving existing profile progress, weapon builds and legacy equipped weapon. Gunsmith equipping now updates the corresponding active primary or secondary slot.
- Added `LOADOUTS_AND_EQUIPMENT.md` and updated the source manifest.
- Isolated checks passed for schema migration, profile preservation, all three loadout records, active profile selection, primary/secondary switching, Quick Hands reload timing and reserve restoration. Browser rendering, hardware input, balance and actual browser storage remain deferred to Stage 22.

## Stage 22 loadout/equipment verification backlog
Verify Alpha/Bravo/Charlie editing and persistence in a browser; check all six primary and two secondary selections; test weapon switching, ammo state and Gunsmith interactions; exercise each tactical/lethal item, charge reset and mine cleanup; measure all four perk effects; verify controller remapping and LB/RB/Y actions; re-test Gun Game tier locking and Search and Destroy round resets.

## Next task
Stage 13 — Zombies base.

## Stage 13 — Zombies base (source integration complete; browser verification deferred)
- Added `zombie-system.js` as an independent wave-state module. Wave 1 contains six hostiles; each later wave adds two. Waves pause for an eight-second intermission, use a bounded simultaneous-hostile count and scale hostile health, speed and contact damage.
- Added the dedicated Quarantine Yard arena with sealed containment lanes, reinforced barricades, quarantine cells, a central containment core and alarm lighting. Leaving Zombies rebuilds the selected multiplayer map.
- Added original stylized, non-graphic zombie character models with hostile health bars and a recon marker.
- Reused the existing A* navigation system for pursuit. Zombies use the player's current position as a moving patrol destination so they continue navigating even when obstacles interrupt direct line of sight.
- Added weapon raycast damage and head-hit bonus for Zombies, elimination handling and wave accounting.
- Added contact-damage survival loop with a short shared hit grace period to avoid multiple enemies applying damage in the same frame.
- Integrated Recon Pulse, nearby Signal Disruptor stun, Arc Charge area damage and Pulse Mine proximity damage against Zombies.
- Added dedicated Zombies HUD (wave, remaining hostiles, eliminations, elapsed time, operator condition and phase/intermission).
- Player defeat ends the run and saves cumulative Zombies eliminations, highest wave, Zombies matches, Zombies deaths and earned XP. Results expose rematch and return-to-menu actions.
- Added Zombies to PLAY, Zombie statistics to Player Profile and schema-v3-compatible defaults for the new counters.
- Added `ZOMBIES_BASE.md` and updated the source manifest.

## Stage 13 isolated verification
- V8 syntax checks passed for `range.js`, `menu.js`, `zombie-system.js`, `ai-system.js`, `saves.js`, `main.js` and `checkpoint.js`.
- Wave helper tests passed for six Wave 1 spawns, Wave 1 clear after all six eliminations, eight hostiles in Wave 2, Wave 2 health/speed/damage scaling, six-hostile simultaneous cap and end-state transition.
- Static checks passed for Zombies deployment selection, dedicated arena creation, dynamic AI pursuit, weapon hit handling, wave update/kill registration, player defeat/result flow, saved counters, dedicated HUD and tactical equipment integration.
- Static HTML ID uniqueness and range DOM references passed.
- No browser runtime, actual AI navigation, collision, physical controller, browser save persistence, match balance, live-host or performance test was run. These remain deferred to Stage 22.

## Stage 22 Zombies verification backlog
Verify arena geometry and player spawn clearance; actual AI pathfinding around each quarantine structure; wave spawn pacing and caps; weapon raycast/head-hit damage; contact attack cooldown and defeat flow; wave intermission UI; Recon Pulse/Signal Disruptor/Arc Charge/Pulse Mine; rematch and map restoration; saved Zombie statistics; keyboard/controller input; performance with the maximum active hostile count.

## Next task
Stage 14 — Zombie progression.

## Stage 14 — Zombies progression (source integration complete; browser verification deferred)
- Added `zombie-progression.js` with run-scoped currency, purchases, route unlock state and barricade board state.
- Points economy: 750 starting points; 100 points per hostile elimination; +25 headshot bonus; wave-clear bonus 200 + 25 per wave.
- Added four physical weapon stations: VECTOR PULSE (900), BREAKER SHOT (1,100), LONGWATCH DMR (1,400) and SENTINEL RAIL (1,800). A wall-buy changes the run's primary weapon while preserving the selected secondary and active perks; each station is a one-time purchase per run.
- Added the 450-point ammo station. Purchase restores both current run primary and secondary weapon magazines/reserves to their configured starting capacity.
- Added two optional central route gates: CENTRAL ACCESS (1,200) and RESEARCH WING (1,800). Each gate has a physical mesh and Box3 collider. Purchase removes both; the active A* navigation grid is rebuilt and agents' cached goals invalidated. Side lanes remain open so route unlocks are useful shortcuts rather than mandatory wave locks.
- Added WEST WINDOW, EAST WINDOW and SOUTH WINDOW barricades with four physical plank boards each. Zombie agents can damage boards while the player defends within the window area. Each board costs 100 points to repair. Board meshes and their collision boxes are removed/recreated as damage and repairs occur; AI navigation is refreshed.
- Added contextual E keyboard and X controller interactions near stations, route gates and barricades. Controller X is interpreted as interact only when an interaction is available; elsewhere it remains reload.
- Added points balance and nearest-interaction/cost prompt to the Zombies HUD. Run results now include points earned/spent, weapon purchases, routes and repairs.
- Added lifetime profile counters for points earned, weapons purchased, route gates unlocked and barricades repaired. Save schema remains v3; missing counters default safely for existing profiles.
- Added `ZOMBIE_PROGRESSION.md` and updated checkpoint manifest.

## Stage 14 isolated verification
- V8 syntax checks passed for `range.js`, `zombie-progression.js`, `zombie-system.js`, `ai-system.js`, `saves.js`, `menu.js`, `main.js` and `checkpoint.js`.
- Isolated economy tests passed for starting balance, elimination/headshot/wave rewards, wall-buy purchase and duplicate prevention, ammo purchase, route purchase and duplicate prevention, insufficient funds, barricade repair cap, hostile damage and subsequent repair.
- Save compatibility test loaded an existing schema-v3 profile without the new counters, added progression totals and wrote it back while preserving level and XP.
- Static integration checks passed for weapon-system loadout update, primary/secondary ammo refill, physical route collider removal, A* rebuild, physical barricade collider refresh, E/X interactions, points HUD, result summary and Player Profile counters.
- Static HTML ID uniqueness and range DOM references passed.
- No browser runtime, actual player/barricade collision, AI gate routing, hostile barricade attacks, physical controller, browser localStorage, economy balance, live-host or performance test was run. These remain deferred to Stage 22.

## Stage 22 Zombies progression verification backlog
Verify wall-buy and ammo station proximity/purchase, active weapon swap and refill, point awards, route gate collision/removal and AI path recalculation, barricade collision/damage/repair, E/X contextual interaction and reload fallback, HUD prompt visibility, saved lifetime totals and rematch resets.

## Next task
Stage 15 — Special zombies and bosses.

## Stage 15 — Special Zombies and Warden boss (source integration complete; browser verification deferred)
- Added `zombie-specials.js` with deterministic wave-slot archetype selection, wave-scaled stat multipliers and a reusable Warden phase/telegraph controller.
- Runner appears from Wave 3 in selected later spawn slots: 72% health, 148% speed (capped), 82% contact damage, periodic 1.15-second speed surge and +75-point special reward.
- Brute appears from Wave 4 in selected spawn slots: 235% health, 66% speed, 170% contact damage, stronger impact cadence, larger armored model and +150-point reward.
- Screamer appears from Wave 6 in selected spawn slots: 135% health, 88% speed, 90% contact damage; every 8.5 seconds it pulses nearby hostiles within 12 metres, granting +20% movement speed for 3.2 seconds. Distinct illuminated core and visible pulse ring communicate the support role. +125-point reward.
- Special enemies occupy existing wave slots and preserve the Stage 13 spawn count, intermission, active cap, AI navigation and wave accounting. They reuse the existing A* agent, weapon raycast, head-hit damage, equipment and barricade interactions.
- Added THE WARDEN to the final scheduled spawn slot of every fifth wave, beginning at Wave 5. First appearance has 960 health and grants +1,000 bonus points.
- Warden has three health-driven phases: Pursuit above 66%, Overload at/below 66%, Critical at/below 33%. Movement speed increases by phase; each phase changes shockwave warning time, radius and damage.
- Added a boss ground ring with timed warning, matching HUD warning text, and shockwave damage only when the operator remains within the indicated radius at impact. Fortified applies its existing damage reduction. Warning ring size updates with phase transitions.
- Added dedicated Warden health/phase panel, special-hostile status messages, bonus score and XP, and saved lifetime special-kill/boss-defeat profile counters. Results include run totals.
- Save schema remains v3; old profiles receive zero defaults for `zombieSpecialKills` and `zombieBossesDefeated`.
- Added `ZOMBIE_SPECIALS.md` and included the module/docs in the checkpoint export manifest.

## Stage 15 isolated verification
- V8 syntax checks passed for `range.js`, `zombie-specials.js`, `zombie-system.js`, `zombie-progression.js`, `saves.js`, `menu.js`, `main.js` and `checkpoint.js`.
- Isolated archetype tests passed for baseline Wave 1 infected, Wave 3 Runner, Wave 4 Brute, Wave 6 Screamer and Wave 5 final-slot Warden selection, including expected stat multipliers and 960-health first boss.
- Warden controller tests passed for initial warning, warning duration, shockwave hit inside radius, miss outside radius, phase transitions at 66% and 33%, and phase-dependent attack data.
- Existing Wave 1 six-spawn/clear and Wave 2 eight-spawn escalation regression passed.
- Save migration test loaded an existing schema-v3 profile without new special/boss counters, defaulted both to zero, saved updated totals and preserved existing level/XP.
- Static integration checks passed for special spawn profile use, runner surge, brute impact, Screamer support pulse, Warden controller/phase/slam logic, boss HUD, special bonus points, lifetime profile stats, result summary, and HTML ID/range references.
- No browser runtime, actual enemy AI movement, rendered warning visibility, boss health-bar behavior, damage balance, controller hardware, browser localStorage, live-host or performance test was run. These remain deferred to Stage 22.

## Stage 22 special enemy/boss verification backlog
Verify special spawn frequency and alive-cap behavior, Runner surges, Brute damage/cadence, Screamer aura radius and duration, Warden spawn every fifth wave, boss health bar and phase thresholds, warning ring alignment and readability, shockwave evasion and damage, rewards, saved counters, rematch reset and performance with multiple special agents active.

## Next task
Stage 16 — Player progression.

## Stage 16 — Player progression (source integration complete; browser verification deferred)
- Added `progression-system.js` as a pure, reusable XP/rank/unlock controller.
- Cumulative XP is canonical. Player level is derived from XP, capped at Level 50; each next-level requirement is 500 + (current level − 1) × 250 XP. XP carryover supports multiple levels per completed match.
- Rank ladder: Recruit (1), Field Operative (5), Specialist (10), Veteran (15), Elite (20), Vanguard (30), Commander (40), Apex (50).
- Preserved standard multiplayer XP awards: victory = 100 per player elimination + 250; defeat = 75 per player elimination; draw = 75 per player elimination + 50.
- Preserved Zombies XP awards: 20 per hostile eliminated + 50 per highest wave reached + 40 per special eliminated + 300 per Warden defeated.
- Starter weapons are ARC CARBINE, ION SIDEARM, VANGUARD BURST, LONGWATCH DMR and CLOSEOUT BLADE. The existing Alpha/Bravo/Charlie loadouts remain valid.
- Unlock milestones: Level 2 Flux Optic; Level 3 VECTOR PULSE; Level 4 Expanded Cell; Level 5 BREAKER SHOT and Field Operative achievement; Level 6 Pulse Capacitor; Level 7 Quick-Cycle Module; Level 8 SENTINEL RAIL; achievements at Levels 10/15/20/30/40/50.
- Gunsmith and loadout selectors filter locked weapons/options; equip/configuration actions reject locked selections. Standard options remain available at all levels.
- Existing equipped weapons, loadout weapons and attachments already used in saved builds are retained as unlocked during normalization so existing players do not lose access to their saved configurations.
- Player Profile includes rank, level, XP progress, XP remaining, upcoming reward milestones, unlocked arsenal, unlocked Gunsmith options and achievements.
- Standard and Zombies match results display XP earned, resulting level/rank, level-up state and newly unlocked reward names.
- Save schema remains v3; existing cumulative XP, combat statistics, loadouts, weapon builds and achievements are preserved.
- Added `PLAYER_PROGRESSION.md` and checkpoint manifest entry.

## Stage 16 isolated verification
- V8 syntax parsing passed for `progression-system.js`, `range.js`, `menu.js`, `gunsmith.js`, `loadout-system.js`, `saves.js`, `main.js` and `checkpoint.js`.
- XP threshold tests passed at the beginning/boundary of Levels 1–5, and rank derivation passed for all eight rank milestones.
- Fresh-profile unlock tests passed for Flux Optic (2), Vector Pulse (3), Expanded Cell (4), Breaker Shot + Field Operative achievement (5), Pulse Capacitor (6), Quick-Cycle Module (7), Sentinel Rail (8), Specialist achievement (10) and all later rank achievements through Apex (50).
- Multi-level awards and XP carryover passed; Level 50 cap/max-rank behavior passed; duplicate rewards are not re-awarded.
- Legacy profile normalization preserved previously equipped weapons, all saved Alpha/Bravo/Charlie weapons and attachments already present in Gunsmith builds.
- Save migration tests passed for v1/v2/v3 profile shapes, initialized missing inventory arrays and preserved existing XP, level-related profile fields and save schema v3.
- Isolated action checks passed for rejecting locked weapon equips, locked loadout assignments and locked Gunsmith options, then accepting each after its reward level is reached.
- Static integration checks passed for standard multiplayer and Zombies XP formulas, reward application, result summaries, rank/XP profile display, upcoming rewards, arsenal filtering, attachment filtering and checkpoint export manifest.
- No browser runtime, visual profile layout, actual browser localStorage, controller navigation, gameplay XP balance, live-host deployment or performance test was run. These remain deferred to Stage 22.

## Stage 22 progression verification backlog
Verify first-match and repeated-match XP awards, old-save XP-to-level normalization, every unlock boundary, rank changes, multi-level result reporting, persistence after reload, Gunsmith/loadout locked states, profile progress bar accessibility, controller focus and reset-save behavior.

## Next task
Stage 17 — Graphics and realism.

## Stage 17 — Graphics and realism (source integration complete; browser/GPU verification deferred)
- Added `visual-system.js` with reusable procedural Three.js operator/Zombie models, speed-aware gait animation and procedural material texture generation.
- Multiplayer operators now have layered armor and chest rig, shoulder team markings, backpack, helmet/visor, segmented limbs, knee protection, boots and a fictional compact energy-rifle visual.
- Head meshes retain `userData.isHead`; every model mesh retains its enemy ID so the existing raycast/headshot system can continue to identify targets.
- Zombie models now use layered cloth, torso straps, segmented arms/legs and archetype-specific materials while retaining distinct Runner, Brute, Screamer and Warden visual cues.
- AI operator and Zombie update loops now animate opposing arm/leg swing from movement speed; stunned/stationary characters settle.
- Existing concrete, dark concrete, olive, steel and sandbag materials now use procedural surface maps with grain, panel seams and subtle wear.
- Added decorative trim bands, support ribs, light housings and emissive panels to every multiplayer arena and Quarantine Yard. All decoration is visual-only and is not added to collision or A* navigation.
- Renderer now uses ACES filmic tone mapping, sRGB output and soft PCF shadows. Directional shadow bias/camera bounds are tuned to reduce artifacts without increasing shadow-map resolution.
- HUD status and position text receives a dark translucent backing and stronger contrast.
- Added per-character material ownership tracking; enemy cleanup disposes owned materials and geometry on removal/respawn.
- Added `VISUAL_UPGRADES.md`; checkpoint manifest includes `visual-system.js` and the new document.

## Stage 17 isolated verification
- V8 syntax parsing passed for `visual-system.js`, `range.js`, `scene.js`, `main.js`, `menu.js`, `saves.js` and `checkpoint.js`.
- Mock-Three construction checks passed for both operator teams and all five Zombie model variants (regular, Runner, Brute, Screamer and Warden).
- Every operator mesh retained its enemy ID; headshot meshes retained `userData.isHead`; 35 visible operator meshes were generated in the isolated model test.
- All five Zombie variants generated their segmented limb structures and retained enemy/head identifiers.
- Gait test confirmed opposing limb pivots change with movement and settle at zero movement.
- Per-character material ownership test passed: operator materials and Zombie-specific materials are returned for cleanup.
- Static integration checks passed for model-builder imports, animated operator/Zombie updates, existing health bars/recon markers/Warden telegraph, map-specific geometry rebuild, non-colliding decoration, procedural texture assignments, renderer tone mapping/sRGB/soft shadows, tuned directional shadow settings and checkpoint manifest.
- Static HTML ID uniqueness and literal range DOM references were rechecked.
- No browser rendering, GPU frame-time, visual inspection, collision playthrough, actual controller, browser storage, live-host or performance benchmark was run. These remain deferred to Stage 22.

## Stage 22 visual verification backlog
Inspect all operator silhouettes/team colors and Zombie archetypes in motion; verify headshot hitboxes and weapon raycast visibility; inspect every arena and Quarantine Yard for trim/fixture placement; check texture color balance, shadow artifacts, HUD legibility on bright/dark backgrounds, browser GPU usage, frame time and material cleanup through repeated respawns.

## Next task
Stage 19 — UI polish.

## Stage 18 — Audio (source integration complete; browser audio verification deferred)
- Added `audio-system.js`, exporting a shared AudioSystem and class. The engine lazily creates AudioContext after a pointer/keyboard gesture, supports `webkitAudioContext`, and silently degrades if Web Audio is unavailable or browser resume is refused.
- Added separate master/effects/ambience gain stages and a synthesized low-level ambience bed. Scene changes crossfade between menu, combat, Zombies and paused mixes.
- Added 31 procedural one-shot presets using oscillator envelopes, pitch sweeps and filtered noise; eight distinct fictional weapon firing profiles are supported.
- Integrated UI move/select/back; firing/empty/reload/switch; footsteps/sprint cadence/jump/landing; AI fire/hit/player damage/elimination; Zombie growl/contact, Runner, Brute and Screamer cues; Warden arrival/phase/warning/shockwave/defeat; wave start/clear; tactical/lethal pulses; purchases; barricade impact; pause/resume and match results.
- Added stereo panning to opponent fire/hit/damage cues based on opponent position.
- Added Settings controls for Master Volume, Sound Effects, Environment Ambience, Mute All Audio and Preview Weapon Sound. Values clamp to 0–1 and persist separately under `operation-zero-audio-settings`, leaving save schema v3 untouched.
- Removed the optional missing MP3 HEAD request from startup; no external audio assets or network download are needed.
- Updated `sound_direction.md`; added `AUDIO_SYSTEM.md`; checkpoint manifest includes `audio-system.js` and the audio documentation.

## Stage 18 isolated verification
- V8 syntax parsing passed for `audio-system.js`, `main.js`, `menu.js`, `range.js`, `scene.js`, `saves.js` and `checkpoint.js`.
- Mock-Web-Audio test constructed the engine, unlocked a suspended context, created ambient oscillators, and successfully invoked all 31 sound presets. A no-AudioContext fallback test confirmed unlock/play safely return false without throwing.
- All eight weapon-specific fire profiles returned successful playback.
- Settings tests passed for default values, clamping above 100%, persistence of master/effects/ambience values, mute blocking playback, unmute restoring playback and scene changes.
- Static integration checks passed for pointer/keyboard gesture unlock, removal of missing MP3 fetch, mixer controls and event bindings, menu navigation sounds, weapon/reload/empty/switch cues, grounded footstep/jump/landing logic, AI fire/hit/damage, Zombie/Warden/wave cues, equipment/purchase/barricade cues, pause/result cues and menu/combat/Zombies/paused ambience routing.
- No actual browser speaker output, cross-browser autoplay-policy test, headphone/desktop speaker balance, long-session stability, physical controller or live-host test was run. These remain deferred to Stage 22.

## Stage 22 audio verification backlog
Test first-gesture unlock in supported desktop browsers; verify Safari/WebKit behavior; compare mute and all three volume controls; check weapon profiles at all weapon fire rates; listen to footstep cadence during walking/sprinting/jump/landing; inspect panning and mix balance; test Zombie/Runner/Brute/Screamer/Warden cues, repeated waves, pause/resume and return-to-menu; check for clipping, excessive low-frequency output, audio-node buildup and long-session stability.

## Next task
Stage 19 — UI polish.


## Stage 22 continuation — configurable HUD scale
- Added a persistent 80–120% HUD scale control to Settings. The value is applied live and normalized before storage/application.
- Expanded graphics-settings regression coverage. An initial test run exposed stale expectations and a duplicate import; these were corrected in follow-up commits.
- Final CI run 50429615423 passed on e14899211fc18b20019be0d0d511a0767d0ef07e: 44 tests passed, zero failed; Node.js 20 syntax validation passed.
- Cloudflare deployment API reports version c2c75843-15c8-4c59-ba13-42f8668880a1 at 100% traffic. This is deployment metadata, not proof that the current latest source commit is the exact deployed bundle.

- Added a release-audit regression test that validates all 62 manifest paths are unique and exist in the repository. Updated the Information panel's verification wording to distinguish automated/source checks from live-browser and hardware QA.

- Manifest-audit regression run initially caught one stale test assertion for the Information panel. Updated the expected text; follow-up CI run 50429844787 passed all 45 tests and Node.js 20 syntax validation.
- Attempted a fresh live Worker HTML smoke check through Browser Rendering. Cloudflare returned HTTP 429 and explicitly requested a 78,594-second wait before another attempt; no retry was made.

## Stage 22 — AI difficulty selection
- Added a persisted Easy/Normal/Hard selector in Settings.
- Wired the saved setting into AISystem creation for match opponents. Difficulty changes movement speed, sight distance and decision interval; Zombies remain at Normal base settings so their designed wave/special scaling is preserved.
- Added a dedicated AI settings module and five Node tests. Updated GAME CODE manifest and release audit to expect 64 unique existing files.

- Added source integration guards for the AI difficulty selector, all three AISystem creation/reset paths and Zombie exclusion. Clarified that the selector applies to all computer-controlled match agents.

- AI difficulty integration test run 50430110859 passed all 51 automated tests with Node.js 20 syntax validation. Updated the in-game Information panel so it no longer claims difficulty selection is unfinished.

- Latest docs/feature CI run 50430194737 passed 51 tests, zero failures, and Node.js 20 syntax validation. Cloudflare deployment metadata reports Worker version 200 at 100% traffic; the API does not expose its source commit hash.

## Stage 22 — keyboard remapping
- Added keyboard-settings.js with defaults, normalization, persistence, readable labels, conflict prevention and reset/cancel behavior.
- Added Settings remap buttons and capture-phase key assignment so menu navigation does not also trigger while assigning.
- Wired saved keys into first-person movement, jump, sprint/crouch, reload, weapon switch, interaction, tactical/lethal equipment and pause.
- Added tests and updated the GAME CODE export manifest.

- Follow-up correction: release audit now expects the actual 66-file manifest and checks the player's pause-key event against the saved pause binding. Initial CI found these two test expectation mismatches; rerun required.

- Follow-up source review caught that the range/player is initialized before the user can open Settings. Added a binding refresh at every match entry and a source regression assertion. CI run 50430588248 passed 57 tests, zero failures.

## Stage 22 — first-person weapon view model
- Added weapon-viewmodel.js, a camera-attached procedural 3D weapon model with class-based geometry and per-weapon rebuilds.
- Integrated firing, reload and switch events, plus aim/movement/reload state for recoil and motion animation.
- Added hide/show lifecycle and geometry/material cleanup. Added focused tests and updated the GAME CODE manifest.

- Replaced the initial Three.js-importing weapon-viewmodel unit tests with dependency-free source tests after CI confirmed the repository's Node test environment does not install runtime Three.js. Updated the in-game verification count and manifest count; final CI run 50430873623 passed 62/62 tests.

- Source review identified that a camera child is not rendered when the camera is outside the scene graph. Added `scene.add(camera)` and a regression assertion. Follow-up CI run 50431030607 passed 62/62 tests.

- Hardened Settings so keyboard and controller remapping are mutually exclusive; starting one cancels the other and Back cancels either pending assignment. Added a source regression assertion.

- Follow-up regression run 50431199738 passed 62 tests, zero failures, and Node.js 20 syntax validation after adding keyboard/controller remap mutual-exclusion assertions.

## Stage 24 — Persistent Zombies run records

Implemented in the game code: completed Zombies matches now append a detailed local record, update personal best kills/survival time/points/highest wave, and display the personal-best kill and survival figures on the match result screen. The save keeps at most 20 recent runs. Added regression tests for record creation, non-regression of personal bests, bounded history, and invalid save rejection. Automated verification is pending for commit `ded63affd56fc5acb434b8de9708241e65403394`.


## Stage 39 — Zombies Annex operation board and tactical mission variants
- Added a physical Records Annex operation board that becomes available after the Archive Warden is defeated.
- Added four selectable variants: Standard Containment, Rapid Response, High Pressure and Containment Hold. Variant multipliers change the existing kill/hold/upgrade mission targets and point rewards; the system continues to use the existing sequential and elite mission rotation.
- Added an accessible full-screen board with keyboard, mouse and Xbox controller navigation. Gameplay simulation pauses while the board is open.
- Saved per-variant completed mission totals in match history, match-modifier career records and lifetime Zombies career totals; surfaced variant counts in Zombies Career.
- Corrected elite-cycle accounting so cycle totals increment only when the elite rotation is completed.
- GitHub Actions run 50441220554 passed Node.js 20 syntax validation and 128/128 tests (0 failed).


## Stage 40 — Zombies Annex multi-phase operation chains and escalating objectives
- Added the repeatable Containment Recovery Sequence with three live phases: install both Annex security upgrades, complete a recovery contract, and eliminate the required number of Annex hostiles.
- Phase rewards and a completion bonus are awarded through the existing Zombies points economy. The operation board starts and displays chain progress; existing gameplay events advance the chain.
- Repeat operations scale the hostile sweep target and reward values while keeping the permanent two-upgrade requirement achievable.
- Added match, modifier-career and lifetime tracking for chains started/completed, points earned and variant completion counts; surfaced the records in Zombies Career.
- GitHub Actions run 50441499657 passed Node.js 20 syntax validation and 132/132 tests (0 failed).


## Stage 41 — Zombies Annex containment surge events and dynamic arena hazards
- Added recurring Annex containment surges gated behind Archive Warden defeat and the wave-eight threshold.
- Implemented six-second warning, eighteen-second active hazard and twelve-second cooldown phases, recurring every three waves after the first event.
- Added a marked vent zone with live warning/active visual states, seven exposure damage every 3.5 seconds while the player remains in the zone, and a temporary 15% hostile movement-speed increase during active surges.
- Surviving a surge awards 1,000 points through the existing Zombies economy. Surge completions, exposure damage and points persist in match/modifier/lifetime career records and appear in Zombies Career.
- GitHub Actions run 50441746367 passed Node.js 20 syntax validation and 137/137 tests (0 failed).


## Stage 42 — Zombies Annex event-specific enemy formations and reward modifiers
- Added Surge Response and Operation Sweep formation profiles triggered by active containment surges and operation-chain transitions into the hostile-sweep phase.
- Added a 2.5-second warning telegraph before reinforcement spawns. The director prevents overlapping formations and tracks active formation members through elimination.
- Applied bounded health, movement-speed and damage scaling plus formation-specific kill reward multipliers using existing Zombie archetypes and AI systems.
- Persisted formations triggered/cleared, formation hostiles eliminated and bonus points in match history, modifier career records and lifetime Zombies career totals; displayed them in Zombies Career.
- GitHub Actions run 50442029756 passed Node.js 20 syntax validation and 142/142 tests (0 failed).


## Stage 43 — Zombies Annex dynamic wave director and adaptive objective challenges
- Added a stateful wave director that reacts to containment surge state, operation-chain sweep phase and cleared Annex formations.
- Adjusted real ZombieWaveSystem spawn interval, concurrent alive limit and pending hostile count, with bounded pressure/reward profiles.
- Added adaptive Annex elimination challenges, completion rewards and expired-challenge accounting; challenge progress is driven by actual Annex hostile eliminations.
- Persisted adaptive event counts, extra hostiles, challenge completions/expirations and reward points in match history, modifier career records and lifetime Zombies career totals.
- GitHub Actions run 50442314548 passed Node.js 20 syntax validation and 148/148 tests (0 failed).


## Stage 44 — Zombies Annex operation-specific events and reward contracts
- Added three replayable event contracts tied to live Annex systems: Vent Stabilization, Operation Sweep and Adaptive Containment.
- Contract progress starts from an acceptance-time baseline; earlier match progress cannot satisfy a newly accepted contract. Only one contract can be active at a time.
- Contract completion awards points once, supports repeat acceptance with scaled rewards, and records acceptance/completion/points/per-contract totals in match, modifier and lifetime career records.
- Added operation-board contract selection and live contract progress/status in the Zombies HUD and Zombies Career.
- GitHub Actions run 50442523335 passed Node.js 20 syntax validation and 154/154 tests (0 failed).


## Stage 45 — Zombies Annex tactical operations and linked mission rewards
- Added Containment Command, Archive Purge and Full Annex Recovery tactical operation packages combining event contracts, operation chains, containment surges, adaptive challenges and formation clears.
- Tactical operation acceptance captures an event-counter baseline, so previous progress cannot satisfy a new package. Only one package can be active at a time.
- Added once-only completion rewards and a 12% reward scale for each subsequent accepted operation; repeat runs require fresh objective progress.
- Persisted starts, completions, points and per-package totals in match history, modifier career records and lifetime Zombies career totals; surfaced progress in the operation board and Zombies Career.
- GitHub Actions run 50442708800 passed Node.js 20 syntax validation and 159/159 tests (0 failed).


## Stage 46 — Zombies Annex campaign milestones and long-term operation rewards
- Added four lifetime Annex milestones: Annex Commander, Vent Warden, Annex Strategist and Quarantine Legend.
- Milestones award 800–3,000 progression XP and one-time cosmetic-only profile collection rewards (command patch, vent warden emblem, strategist crest and quarantine legend banner).
- Connected milestone XP to existing match-finish progression; added duplicate-unlock protection and career milestone/cosmetic collection UI.
- Added save defaults and migration validation for lifetime Zombies career totals, milestone records and the Annex campaign cosmetic collection.
- GitHub Actions run 50443020912 passed Node.js 20 syntax validation and 165/165 tests (0 failed).


## Stage 56 — Advanced accessibility settings and application
- Added persistent standard/protanopia/deuteranopia/tritanopia color-vision filters for the 3D canvas and high-contrast interface/focus styling.
- Added scalable interface text, subtitle scale/background/contrast controls, reduced UI motion, reduced camera-look sensitivity for mouse and controller, and a reduced-screen-shake preference.
- Added independent master/effects/environment/music/dialogue audio channel preferences and routing support; no authored music tracks or voiced dialogue are included in this build.
- Connected settings to the menu, cinematic subtitle presentation, first-person player controls and audio system. Added `ACCESSIBILITY_STATUS.md` and regression coverage for normalization, persistence, application and routing.
- Color-vision filters are visual approximations. No camera-shake effect currently exists; screen-reader, WCAG, color-vision user and device QA remain external.
- GitHub Actions run 50516908714 passed Node.js 20 syntax validation and 239/239 tests (0 failed).


## Stage 57 — Color-independent HUD and accessible interaction coverage
- Added named progressbar semantics and live aria-valuenow/aria-valuetext updates for FFA player condition, Zombies operator condition, Archive Warden condition and training lesson progress.
- Added explicit Blue/Red textual team score identity and tested existing named status regions/live announcements.
- Added `tests/accessible-hud.test.js` and included it in the complete project export manifest.
- GitHub Actions run 50517239259 passed Node.js 20 syntax validation and 244/244 tests (0 failed). Screen-reader/device verification remains external.


## Stage 58 — Accessible modal navigation and focus management
- Added reusable `AccessibleDialogFocus` with MutationObserver-based modal visibility tracking, initial focus, Tab/Shift+Tab containment, Escape action dispatch, focus restoration and duplicate-install protection.
- Applied modal semantics and explicit Escape actions to training completion, Zombies operation board and campaign archive, match results, pause, confirmation, match-ending cinematic and replay viewer.
- Added keyboard focus manager tests and release manifest coverage.
- GitHub Actions run 50517534908 passed Node.js 20 syntax validation and 249/249 tests (0 failed). Screen-reader/device QA remains external.


## Stage 59 — Accessible menu and keyboard/controller navigation
- Added aria-current state to selected main-menu destinations and fallback accessible names for dynamically generated panel controls.
- Improved focus traversal to exclude disabled, hidden, inert and non-rendered controls; kept the Back action in the focus order.
- Keyboard arrow navigation preserves text editing, range adjustments clamp and dispatch input/change, and Xbox A activates radio/checkbox/range controls while B returns.
- Focus scrolling respects both the in-game reduced-motion setting and the operating-system prefers-reduced-motion setting.
- Added accessible menu navigation regression coverage. GitHub Actions run 50518027796 passed Node.js 20 syntax validation and 260/260 tests (0 failed).


## Stage 60 — Gameplay accessibility and input consistency
- Expanded gameplay prompts with keyboard/Xbox movement, sprint, jump, crouch, fire, aim, reload/interact, weapon switch, equipment and pause controls; training guide updates with the active input source.
- Added polite live status for gameplay controls, training lesson/station changes and Zombies wave phase. Nearby Zombies interaction instructions are labelled but kept out of the live region to avoid repetitive announcements.
- Verified controller disconnect/reconnect announcements, stale-input clearing and remap cancellation; retained polling recovery when the browser misses a disconnect event.
- Applied accessibility text scaling and high-contrast styling to gameplay, training, results and replay overlays. GitHub Actions run 50518257219 passed Node.js 20 syntax validation and 265/265 tests (0 failed).


## Stage 80 — persistent multiplayer map intel discovery
- Added ten original story-intel records and physical console props, one in each multiplayer arena. Each console uses the existing E / Xbox X interaction and a proximity prompt; it is omitted from Training and Zombies.
- Added validated, deduplicated profile persistence. The console only changes to recovered state after the save write succeeds; failures preserve the opportunity to retry. The Player Profile now displays an accessible archive of recovered story text and sealed records.
- Added regression tests for map coverage, unique records, clear-of-cover placement, proximity and one-time collection, safe save normalization, durable-write ordering, Zombies exclusion, HUD prompt and profile archive integration.
- Verification: GitHub Actions [50532080157](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50532080157) passed Node.js 20 syntax validation and 459/459 automated tests. Browser rendering and physical-device interaction remain Stage 22 QA.



## Stage 81 — interactive map control circuits
- Implemented ten map-specific physical switch consoles, one per multiplayer map, with distinct authored colors and local three-lamp circuits. Each switch changes the lever, indicator, lamp emissive state and point-light output.
- Integrated the shared contextual E/X proximity prompt, keyboard/controller interaction path, replay event recording, replay-seek restoration and match-reset behavior.
- Corrected Floodgate and Quarry lamp placements to clear authored cover. Removed mutation of the shared environment-lamp material from switch activation/reset so unrelated map fixtures remain unchanged.
- Automated verification: GitHub Actions [50533120249](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50533120249) passed Node.js 20 syntax validation and 466/466 tests. Rendered lighting and hardware interaction remain unverified until Stage 22.


## Stage 82 — Floodgate retracting access gate
- Added a vertically retracting steel access gate across the Floodgate canal and connected it to the existing local switch console and signal-light circuit.
- The panel moves with eased 0.85-second animation. The real world collider is removed when the gate opens and restored before the panel completes closing; AI navigation is rebuilt after collision changes.
- Added a threshold-occupancy guard for the player and AI agents. An occupied threshold blocks closure, restores the switch to its active state and announces the reason. Match reset and replay seeking restore the gate state consistently.
- Verification: GitHub Actions [50533516048](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50533516048) passed Node.js 20 syntax validation and 472/472 automated tests. Rendered browser traversal and physical-device checks remain Stage 22 QA.


## Stage 83 — Blacksite powered security shutter
- Extended the map access mechanism system with a second map-specific access door: a vertically retracting security shutter at the south entrance of Blacksite's central laboratory. Its existing switch controls both the shutter and lab status lights.
- Replaced the former solid-box lab landmark with collidable side/rear walls and roof and a real front doorway opening. The shutter's closed collider blocks the doorway; raising the panel removes the collider and rebuilds AI navigation.
- Applied per-mechanism threshold occupancy bounds so the player or an AI agent cannot be trapped by closing the shutter. The same mechanism state is reset between matches and reconstructed when replay seeking crosses recorded switch events.
- Verification: GitHub Actions [50533990432](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50533990432) passed Node.js 20 syntax validation and 472/472 automated tests. Rendered browser traversal and physical-device checks remain Stage 22 QA.


## Stage 84 — interactive Harbor and Foundry machinery
- Added a live Harbor crane system with a smoothly swinging boom and a suspended cargo load that lowers/raises when its map switch is activated.
- Added a three-blade Foundry exhaust rotor mounted on the furnace tower. Its switch starts/stops the rotor and changes its local status lighting.
- Integrated both systems with the existing map switch, match reset and replay events. Replay seeking reconstructs Harbor boom/cargo interpolation across activation and deactivation events and reconstructs Foundry rotor angle from activation time. Replay-frame updates use snapshots to prevent double-advancing animations.
- Verification: GitHub Actions [50534453571](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50534453571) passed Node.js 20 syntax validation and 485/485 automated tests. Rendered browser behavior and physical-device checks remain Stage 22 QA.


## Stage 85 — functional Relay communications terminal
- Implemented a collidable 3D Relay terminal pedestal with a readable CanvasTexture display, status light and contextual keyboard/controller interaction.
- Added a one-time match-local transmission lifecycle with visible progress and standby/transmitting/completed display states, accessible announcements and interface audio. The operation resets between matches and does not write save data.
- Recorded terminal start/completion events and added replay-seek reconstruction for idle, in-progress and completed states. Map-owned screen textures are disposed during map cleanup.
- Verification: GitHub Actions [50535008809](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50535008809) passed Node.js 20 syntax validation and 493/493 automated tests. Rendered display legibility and physical-device checks remain Stage 22 QA.


## Stage 86 — Blacksite service lift
- Added a physically collidable service platform in the Blacksite laboratory, with a lower landing, rooftop landing and roof opening aligned to the rooftop landing.
- Added contextual E/X call controls, bounded platform travel, grounded-player ride support and dynamic world-collider updates. The lift pauses safely if a player is in the shaft but not riding or any AI agent occupies the lift footprint.
- AI navigation obstruction state is refreshed when the platform crosses the actor-clearance threshold. Match reset returns the platform to the lower landing.
- Replay records target changes and blocked/unblocked transitions; seeking reconstructs the platform position while preserving pauses rather than inventing uninterrupted travel.
- Verification: GitHub Actions [50535938971](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50535938971) passed Node.js 20 syntax validation and 504/504 automated tests. Rendered boarding/traversal and physical-device checks remain Stage 22 QA.

## Stage 92 — map-specific AI connector traversal validation (complete)

- Added a deterministic Foundry AI lift round-trip covering lower staging, boarding, ascending, upper landing, dwell/wait, return boarding, descending and lower-floor exit.
- Corrected the Foundry upper landing so its edge meets the lift platform exit without overlapping the platform's arrival zone.
- Fixed a coordinator lifecycle leak: after a safe lower exit, the AI's previous patrol state is restored and the coordinator releases agent/rider ownership, navigation and saved-state references.
- Added regression assertions for complete ownership/reference cleanup.
- Verification: GitHub Actions [50539026956](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50539026956) passed JavaScript syntax validation and **534/534 automated tests**. Earlier failed runs exposed and helped fix the landing and ownership issues; they are superseded by this successful run.
- Browser-rendered lift traversal, physical-device operation and replay playback remain Stage 22 runtime checks.


## Stage 93 — connector route completion and map isolation (complete)

- The traversal sequencer now releases its live agent, graph and adapter references after a route completes, including same-level zero-step routes, while retaining the completed route snapshot and final level information.
- Added regression checks for completion cleanup and for map-specific Blacksite/Foundry connector selection. Each map graph selects only its own lift adapter even when the other map's adapter is present; maps with no connector cannot start traversal.
- Verification: GitHub Actions [50539267393](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50539267393) passed JavaScript syntax validation and **535/535 automated tests**.
- Browser-rendered traversal, replay playback and physical-device checks remain Stage 22 runtime verification.


## Stage 94 — connector graph validation and mutation hardening (complete)

- Connector definitions now reject overlong identifiers, non-numeric travel costs, malformed endpoint coordinates and non-boolean direction/enabled/blocked flags rather than silently coercing them.
- Graph updates reject array patches and invalid field types without changing graph state or revision.
- Route revision tracking now includes travel time, direction and connector kind as well as endpoints, points and availability, so route-cost/direction changes reliably invalidate traversal plans.
- Added tests for malformed registration/update, immutable connector/endpoint records, route-cost changes, one-way conversion and revision behavior.
- Verification: GitHub Actions [50539432437](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50539432437) passed JavaScript syntax validation and **538/538 automated tests**.
- Browser/device/replay runtime checks remain Stage 22 verification.


## Stage 95 — connector obstruction recovery and adapter failure diagnostics (complete)

- The traversal sequencer now exposes explicit blocked reasons for unavailable adapters, failed adapter starts, blocked adapters, invalid adapter results and unavailable routes.
- Adapter results are validated against the supported active/complete/blocked states; malformed results no longer silently leave an AI route marked as traversing.
- Added safe-replanning recovery coverage: a connector cannot be detached while unsafe, a blocked route is reset once at a safe staging point, the actor remains owned while no route exists, and the adapter restarts after the connector becomes available.
- Added retry coverage for failed adapter starts and invalid adapter result recovery.
- Verification: GitHub Actions [50539617990](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50539617990) passed syntax validation and **540/540 automated tests**; implementation run [50539594435](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50539594435) also passed.
- Browser-rendered traversal, replay playback and physical-device checks remain Stage 22 runtime verification.


## Stage 96 — physical lift geometry and rider clearance validation (complete)

- Added shared footprint helpers for lift-shaft occupancy and actual platform support.
- Shaft occupancy now includes a small safety margin so nearby players/AI block unsafe lift movement instead of being missed at the platform edge.
- A player is carried only when grounded and actually supported within the platform's inset surface; standing just outside the platform but inside the shaft safety margin blocks movement instead of being treated as a rider.
- Both authored lifts now have geometry regression checks confirming the upper landing edge meets the platform edge, lateral overlap is maintained and landing height matches the upper travel height.
- Verification: GitHub Actions [50539776657](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50539776657) passed syntax validation and **543/543 automated tests**.
- Rendered collision and live player/AI lift traversal remain Stage 22 runtime checks.


## Stage 97 — replay reconstruction and connector event isolation (complete)

- Lift replay reconstruction now filters events by the active map lift's unique connector ID, valid event type, finite nonnegative timestamp and valid payload.
- Relevant events are processed in chronological order with stable ordering for equal timestamps, so out-of-order replay arrays no longer cause later valid events to be skipped.
- Malformed block flags and unrelated lift IDs are ignored rather than coerced into state changes.
- Added deterministic Foundry replay tests for out-of-order target/block events, reverse seeking, malformed payloads and cross-lift event isolation.
- Verification: implementation run [50539910628](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50539910628) passed 543/543; full regression run [50539922650](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50539922650) passed syntax validation and **545/545 automated tests**.
- Rendered replay playback remains Stage 22 runtime verification.


## Stage 98 — lift navigation and dynamic collider synchronization (complete)

- Centralized lift platform/collider synchronization in a validated helper that updates the platform transform before refreshing its dynamic world collider and rejects invalid vertical positions.
- Live lift motion and replay reconstruction now share the same synchronization path, preventing replay or normal updates from leaving stale collision bounds.
- Added tests for transform-before-bounds update ordering, invalid position rejection, shared live/replay integration and navigation-clearance transitions in both Blacksite and Foundry.
- Verification: GitHub Actions [50540196965](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50540196965) passed syntax validation and **548/548 automated tests**.
- Rendered collision behavior, replay scrubbing and physical-device traversal remain Stage 22 runtime checks.


## Stage 99 — lift reset and invalid-state resilience (complete)

- Lift update options are safely normalized: only an explicit boolean blocked: true pauses travel; malformed options do not throw or accidentally block the platform.
- Invalid, non-finite, negative and non-numeric delta values do not move the platform or corrupt its finite position.
- Added reset coverage from lower landing, mid-travel, upper landing, blocked travel and replay-restored blocked state for both Blacksite and Foundry.
- Reset restores the canonical lower landing, clears target/blocked state and restores the expected navigation obstruction state.
- Verification: GitHub Actions [50540334643](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50540334643) passed syntax validation and **550/550 automated tests**.
- Physical browser behavior remains Stage 22 runtime verification.


## Stage 100 — multi-map connector lifecycle integration (complete)

- Centralized connector sequencer/coordinator cleanup in one shared lifecycle helper.
- Map rebuild and match/map-control reset now release the active adapter and restore the prior AI state before resetting the physical lift; reset can also synchronize the platform collider back to its lower position.
- If an AI actor disappears during traversal, connector ownership is released without forcibly teleporting/resetting the physical lift while another actor may still be riding or occupying the shaft.
- Added regression checks for cleanup ordering and all three lifecycle entry points: map rebuild, match reset and actor removal.
- Verification: GitHub Actions [50540484685](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50540484685) passed syntax validation and **550/550 automated tests**.
- Live browser transition testing remains Stage 22 runtime QA.


## Stage 101 — AI lift traversal edge-case regression coverage (complete)

- Corrected upper-level clearance staging so AI agents in approach-upper, upper-dwell, wait-upper and approach-upper-platform states remain at the upper landing when the shaft is occupied.
- Previously, a clearance interruption during approach/dwell could redirect the AI to the lower call point even though it was on the upper level.
- Added regression coverage for every upper-level state while preserving lower-level staging behavior.
- Verification: GitHub Actions [50540617440](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50540617440) passed syntax validation and **550/550 automated tests**.
- Rendered AI movement and physical-device behavior remain Stage 22 runtime QA.


## Stage 102 — coordinator startup atomicity and final connector validation (complete)

- AI lift coordinator startup now validates finite actor coordinates before attempting to assign a route.
- Startup now requires successful external-goal assignment before changing coordinator ownership/state, so a rejected goal cannot leave a partially initialized coordinator or clear the actor's existing movement state.
- Added tests for invalid actor coordinates, rejected external-goal assignment and unchanged coordinator/actor state after failure.
- Verification: GitHub Actions [50540762067](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50540762067) passed syntax validation and **551/551 automated tests**.
- Browser-rendered lift traversal, replay playback, physical controller operation and production deployment remain unverified.



## Stages 103–112 — completed implementation batch
- 103: AI lift coordinator now catches and retries navigation-goal assignment exceptions; added Blacksite and Foundry full round-trip integration tests.
- 104: invalid negative lift replay timestamps are rejected without mutation; local and live Worker browser QA is integrated into CI.
- 105: primary save writes are read back before success is reported; corrupt primary saves restore the last valid backup while preserving the corrupt source.
- 106: menu arrow/Enter navigation prevents unwanted browser defaults; added keyboard-only browser checks.
- 107: same-index replacement controllers are detected and reported; simulated Xbox B/D-pad navigation is tested.
- 108: Game Information displays deployment verification status; release candidate workflow requires live Worker browser QA.
- 109: release audit verifies new project-manifest files and production QA packaging requirements.
- 110: Gamepad API access is guarded against transient browser exceptions; reconnect recovery is tested.
- 111: Settings displays an explicit warning when save write verification fails.
- 112: connector adapter frame deltas are normalized to finite 0–0.1 second steps.
- Verification: [50543906069](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50543906069), 563/563 tests passed. Browser QA [50543906011](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50543906011), 25 local and 25 production checks passed.


## Stages 113–122 — renderer, controller and release-QA hardening
- 113: renderer now sizes from the game container with safe viewport fallbacks and bounded pixel ratio/frame delta helpers.
- 114: WebGL context loss pauses drawing; restoration refreshes viewport and resumes. Renderer disposal removes listeners, disconnects ResizeObserver and disposes Three.js resources.
- 115: hidden documents skip simulation and rendering work.
- 116: menu idle movement respects prefers-reduced-motion; runtime status is exposed through read-only diagnostics.
- 117: malformed Gamepad button/axis arrays, null slots, non-finite values and out-of-range axes are normalized to safe input.
- 118: stale disconnect events cannot detach a replacement controller with the same index but a different ID.
- 119: browser QA now covers desktop/tablet/phone portrait/landscape, reduced-motion detection and WebGL context loss/restoration.
- 120: failed browser QA saves a screenshot and both local/production workflows retain failure screenshots as artifacts.
- 121: renderer runtime source, tests and status document are included in the source export manifest and release audit.
- 122: documented renderer lifecycle and controller resilience contracts.


## 2026-12-19 — Stages 123–132: local release diagnostics
- Stage 123: structured browser release-diagnostic records.
- Stage 124: WebGL capability detection and temporary canvas cleanup.
- Stage 125: temporary storage round-trip with cleanup and error handling.
- Stage 126: Gamepad API, live connection and haptic capability reporting without controller identifiers.
- Stage 127: reduced-motion, forced-colors and keyboard reporting; screen-reader review remains manual.
- Stage 128: viewport and device-pixel-ratio reporting.
- Stage 129: Web Audio API availability reporting without claiming audible output verification.
- Stage 130: overall status classification and report formatting.
- Stage 131: Game Information RUN LOCAL DIAGNOSTICS integration.
- Stage 132: unit/browser QA, source-export manifest and documentation.
\n\n## Stages 133–142 — release evidence and provenance\n- Inspected Cloudflare Worker deployments and versions through the account API. The latest observed deployment routed 100% traffic to Worker version 681; metadata did not expose a source Git SHA. No production deployment was changed.\n- Added reusable validators for Worker traffic splits, Git SHA provenance, browser QA reports, source manifests, SHA-256 checksum records and manual release gates.\n- Added a release evidence builder and CI audit script that hashes tracked source files, validates both browser QA reports, and verifies the ZIP checksum.\n- Integrated strict audit execution into release-candidate packaging and included source/evidence artifacts. Verification: run 50547314800 passed 587/587 tests; run 50547314845 passed 32 local and 31 live browser checks and hashed 207 tracked source files.\n
\n\n## Stages 143–152 — source-bound release candidate integrity\n- Stage 143: source manifests now require a valid full Git SHA matching the checked-out commit and schema version.\n- Stage 144: archive entry validation rejects unsafe paths, traversal, duplicate names and symbolic links.\n- Stage 145: every tracked source path is required to exist in the release archive.\n- Stage 146: archive members are individually re-read and compared against the source manifest's byte size and SHA-256.\n- Stage 147: archive checksum is verified against the exact archive filename and independently computed SHA-256.\n- Stage 148: archive verification evidence records source commit, archive digest, size, entry count and source-file count.\n- Stage 149: release metadata reports exact archive digest and source identity while retaining unknown deployment provenance.\n- Stage 150: release packaging excludes nested Git metadata, dependencies, environment files, secrets and credentials.\n- Stage 151: regression tests cover malformed source identities, traversal, duplicate entries, missing paths and symlink entries.\n- Stage 152: CI and browser QA verification plus the actual release-candidate packaging workflow are the final acceptance gates for this batch.\n

## 2026-12-19 — Stages 143–152 final verification
- Source manifests bind to the full checked-out Git SHA and schema version.
- ZIP audit rejects unsafe paths, traversal, duplicates and symbolic links; harmless root-relative prefixes are normalized safely.
- Every tracked source file is required in the archive and its extracted byte length and SHA-256 are compared with the source manifest.
- Archive checksum, exact filename, source identity and archive evidence are recorded in candidate metadata.
- Packaging excludes Git metadata, dependencies, environment files, secrets and credential paths.
- Verification run 50548558142 passed 589/589 tests. Browser QA run 50548558152 passed 32 local and 31 live Worker checks and audited 207 tracked files.
- Release-candidate run 50548569338 passed ZIP integrity and archive SHA-256 verification and uploaded artifact 17333987581 (5,551,929 bytes).
- Cloudflare Worker version 691 was observed at 100% traffic and passed live browser QA; deployment metadata did not expose source SHA. Physical hardware/accessibility gates and source provenance remain open. No production deployment was performed.


## 2026-12-19 — Stages 143–152 final verification
- Stage 143: Hardened existing objective-mode gameplay. Kill Confirmed elimination tags reject invalid teams/coordinates; objective scoring rejects non-finite and non-positive awards, caps at the score limit and emits the actual awarded amount; malformed player and AI positions are excluded from objective updates. Added pure validation helpers and regression tests.
- Stages 144–152: Bound source manifests to the checked-out Git SHA; rejected unsafe/duplicate/traversal/symlink ZIP entries; required all tracked files in the archive; verified every extracted file's byte size and SHA-256; verified archive checksum; recorded source/archive identity; excluded Git metadata, dependencies, environment files, secrets and credentials.
- Verification run 50549019548 passed 594/594 tests. Browser QA run 50549019629 passed 32 local and 31 live Worker checks and audited 209 tracked files.
- Release-candidate run 50549105222 passed ZIP integrity and archive SHA-256 verification and uploaded artifact 17334012830 (5,523,361 bytes).
- Cloudflare Worker version 694 was observed at 100% traffic and passed live browser QA; deployment metadata did not expose source SHA. Physical hardware/accessibility gates and source provenance remain open. No production deployment was performed.


## 2026-12-19 — Stages 153–162 objective-mode gameplay integrity
- Validated custom objective-zone data and safely fell back to built-in map geometry on malformed entries.
- Bounded objective match duration and Hardpoint rotation; rejected throwing, non-finite and invalid numeric configuration.
- Capped dropped Kill Confirmed tags at 64 to prevent unbounded retained match objects.
- Locked scoring and tag creation once a score limit is reached; completion emits one final result event.
- Kept the objective match clock moving even when a player position is temporarily invalid; Hardpoint rotation continues on its own schedule.
- Added a winner/finish reason snapshot, immutable completed-result API and player-facing final score announcement.
- Added `tests/objective-mode-integrity.test.js`; final verification is pending the latest GitHub Actions workflow.
- No Cloudflare deployment was performed.


## Final verification update — Stages 153–162
- GitHub Actions run 50550019444 passed syntax validation and 607/607 automated tests (zero failures).
- Browser QA run 50550019415 remains queued behind an older in-progress browser job; no browser pass is claimed.
- The test-only Three.js import failure was resolved by removing the renderer dependency from the objective-mode simulation vectors. The final timer/result boundary test was corrected and included in the passing 607-test run.


## 2026-12-19 — Stages 163–172 objective runtime integrity
- Added guarded numeric normalization for elimination tags, scores, durations and zone limits, including Symbols and throwing property accessors.
- Hardened agent filtering against malformed records and getter exceptions.
- Made objective update accept null state without throwing.
- Deep-froze built-in and custom objective definitions; active-zone access now returns a defensive copy.
- Routed objective events through immutable payload dispatch; callback failures no longer escape into the gameplay loop and are counted in snapshots.
- Bounded event reason strings; prevented post-finish zone updates and Hardpoint rotations.
- Corrected Kill Confirmed event order so tag confirmation precedes score and match-completion events.
- Added focused tests in `tests/objective-mode-integrity.test.js`.
- No Cloudflare production deployment was performed.


## Final verification — Stages 163–172
- GitHub Actions [50550738790](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50550738790): syntax validation passed; 623/623 automated tests passed.
- Browser QA [50550738848](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50550738848): 32 local-source checks and 31 live Worker checks passed.
- Release evidence audit passed for 211 tracked source files.
- Browser QA artifact 17334729110 uploaded (18,593 bytes).
- No Cloudflare deployment was performed by this development pass. Observed active Worker version 710 is at 100% traffic; source SHA provenance remains unavailable.


## 2026-12-19 — Stages 173–182 objective AI participant integrity
- Stage 173: normalized AI participants into immutable, finite-coordinate snapshots with stable bounded IDs.
- Stage 174: allowed objective updates to process valid AI participants when the player position is temporarily missing or invalid.
- Stage 175: added regression tests for AI-only King of the Hill, Domination capture and Kill Confirmed tag confirmation.
- Stage 176: corrected participant-cap behavior so duplicate IDs do not consume unique participant slots.
- Stage 177: bounded participant scanning to four times the unique participant cap and safely skipped sparse or malformed records.
- Stage 178: added coordinate coercion and non-finite coordinate rejection tests.
- Stage 179: contained throwing state and participant accessors without interrupting the objective match clock.
- Stage 180: copied AI and player coordinates so objective calculations do not depend on later mutation of external game objects.
- Stage 181: passed automated syntax and test workflow plus local and live-browser QA.
- Stage 182: synchronized objective status, project status, development log, test results and the live checkpoint.
- Automated verification run 50551732900 passed syntax validation and npm test.
- Browser QA run 50551733001 passed 32 local checks and 31 live Worker checks; zero skipped/failed checks, zero page errors and zero failed same-origin requests.
- Source manifest audit validated 211 tracked files. QA artifact 17334469962 (18,602 bytes).
- No Cloudflare deployment was performed. Source-to-Worker provenance remains unknown; manual physical-device and assistive-technology checks remain open.


## 2026-12-19 — Stages 203–212 objective AI and round-state integration
- Stage 203: safely normalized AI objective coordinator configuration, including Symbol/invalid numeric inputs and out-of-range settings.
- Stage 204: isolated hostile getters and malformed objective/agent records so one invalid participant cannot interrupt assignment.
- Stage 205: deduplicated objective IDs and AI participant IDs before calculating assignments.
- Stage 206: excluded same-team Kill Confirmed tags and applied objective-retention bonuses only to eligible targets.
- Stage 207: bounded objective and agent processing and retained deterministic assignment ordering.
- Stage 208: rejected non-finite vertical target coordinates and reset stale AI navigation paths when objective assignments change.
- Stage 209: gave objective-support agents stable flank approach positions around control points instead of stacking at the lead position.
- Stage 210: kept support agents on exact Kill Confirmed tag positions so the approach offset cannot prevent collection.
- Stage 211: centralized objective target construction in `buildObjectiveTargets` and connected the shared builder to the live `range.js` update loop. Hardpoint and King of the Hill assignments now use the current active zone; Kill Confirmed assignments are built from valid live tags.
- Stage 212: added regression coverage for hostile accessors, duplicate IDs, eligible-target retention, bounded scans, vertical-coordinate validation, support positioning and active-zone refresh.
- GitHub Actions verification [50554318353](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50554318353): syntax validation passed; **658/658 automated tests passed**, zero failures or skips.
- Browser QA [50554318336](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50554318336): **32/32 local checks** and **31/31 live Worker checks** passed; no uncaught browser exceptions or failed local asset requests.
- Release evidence audit passed for **213 tracked source files**. Browser QA artifact: [17336552223](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50554318336/artifacts/17336552223).
- No Cloudflare production deployment was performed; source-to-Worker provenance remains unknown.


## 2026-12-19 — Stages 213–222 objective match lifecycle and respawn hardening
- Stage 213: audited player, AI, respawn and terminal match lifecycle transitions. Found that opponent elimination could schedule a respawn after Gun Game had already completed the match.
- Stage 214: added `clearObjectiveTagMeshes()`, safely disposing geometry and either single or array materials before clearing the tag mesh registry.
- Stage 215: reused the shared tag cleanup during combat startup, Zombies mode transitions and menu return, eliminating duplicated cleanup loops.
- Stage 216: terminal match completion now clears delayed enemy respawn timers and pending player shots.
- Stage 217: terminal cleanup also resets held fire/reload/switch/equipment input flags before stopping the player.
- Stage 218: centralized opponent respawn scheduling in `scheduleEnemyRespawn`; inactive, completed and Search & Destroy round-based matches reject respawn requests.
- Stage 219: respawn delay input is finite-validated, capped at 30 seconds and duplicate pending timers are rejected.
- Stage 220: Gun Game progression only registers an eliminated opponent when its respawn request is accepted.
- Stage 221: objective tag visuals are cleared and objective marker group visibility is disabled when a match ends.
- Stage 222: added lifecycle regression tests covering cleanup reuse, terminal idempotency, new match health/score reset, Search & Destroy round reset and guarded respawn scheduling.
- GitHub Actions verification [50554877258](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50554877258): syntax validation passed; **669/669 automated tests passed**, zero failures.
- Browser QA [50554877324](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50554877324): **32/32 local checks** and **31/31 live Worker checks** passed; no uncaught browser exceptions or failed local asset requests.
- Release evidence audit passed for **214 tracked source files**. Browser QA artifact: [17335609951](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50554877324/artifacts/17335609951).
- No Cloudflare production deployment was performed; source-to-Worker provenance remains unknown.


## 2026-12-19 — Stages 223–232 objective restart, cleanup and replay finalization
- Stage 223: reviewed objective-mode restart, incomplete-exit, result-screen and replay transitions; identified incomplete exits retaining live combat actors and objective markers.
- Stage 224: introduced `clearObjectiveMarkers()`, which disposes marker geometry and both single and array materials, clears marker references and resets active-target/visibility state.
- Stage 225: centralized combat actor teardown in `clearCombatRuntimeActors()`, including pending respawn timers, queued shots, held input flags, AI disposal and enemy model disposal.
- Stage 226: reused shared actor teardown at combat match startup, normal match completion and incomplete exits.
- Stage 227: reused the same teardown before Zombies startup creates its new AI system, avoiding duplicate cleanup paths.
- Stage 228: completed-match cleanup now disposes objective marker resources rather than only hiding the marker group.
- Stage 229: replay recorder finalization accepts a terminal actor snapshot and writes the last state before the match result is sealed.
- Stage 230: connected normal combat match completion to pass its final player/opponent actor snapshot before live actors are disposed.
- Stage 231: connected Zombies match completion to capture the final player/hostile snapshot; final frames remain bounded by replay frame and actor limits and very short matches still produce a usable final frame.
- Stage 232: terminal actor snapshots replace same-timestamp samples instead of creating duplicate timeline times, and malformed leading actors are filtered before the terminal actor cap is applied.
- GitHub Actions verification [50555658500](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50555658500): syntax validation passed; **684/684 automated tests passed**, zero failures and zero skipped tests.
- Browser QA [50555658513](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50555658513): **32/32 local checks** and **31/31 live Worker checks** passed; no uncaught browser exceptions or failed local asset requests.
- Release evidence audit passed for **214 tracked source files**. Browser QA artifact: [17337665060](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50555658513/artifacts/17337665060).
- No Cloudflare production deployment was performed; source-to-Worker provenance remains unknown.


## 2026-12-19 — Stages 233–242: replay timeline integrity and actor lifecycle

Audited the existing Replay Library playback path and fixed replay records that could provide non-chronological samples or events. Replay normalization now sorts samples and events, resolves duplicate sample timestamps deterministically, bounds timestamps to the supported duration, and deduplicates actor IDs while scanning a bounded candidate window. Added a binary-search frame resolver and a reusable actor interpolation path with shortest-angle yaw interpolation and explicit frame-boundary actor appearance/disappearance. Integrated interpolation into the live Three.js replay viewer and dispose/remove replay actor models when they are no longer present in the active frame, preventing departed actors from accumulating hidden GPU resources. Added automated regression coverage in `tests/replay-system.test.js` and `tests/replay-viewer.test.js`. GitHub Actions verification [50561042197](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50561042197) passed syntax validation and 690/690 automated tests. Browser QA [50561042167](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50561042167) passed 32 local and 31 live Worker checks; no uncaught browser exceptions or failed local asset requests. Release evidence audit passed for 214 tracked source files; artifact [17338439924](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50561042167/artifacts/17338439924). No production Cloudflare deployment was performed.


## 2026-12-19 — Stages 243–252: replay camera fallback and actor-state isolation

- Stage 243: audited the replay renderer camera-target fallback and identified undeclared `ids`, `leftActors` and `rightActors` references when a replay frame did not contain the player actor.
- Stage 244: added the reusable `getReplayCameraTarget` resolver to the replay system.
- Stage 245: connected the live Three.js replay renderer to the shared camera-target resolver.
- Stage 246: made the resolver prefer the recorded player actor regardless of actor ordering.
- Stage 247: added a deterministic first-valid-actor fallback for playerless replay frames.
- Stage 248: made empty and malformed actor snapshots return no camera target safely.
- Stage 249: validated camera position coordinates and defaulted missing yaw/pitch values.
- Stage 250: added unit coverage for player priority, non-player fallback, empty/malformed snapshots and orientation defaults.
- Stage 251: added live-viewer integration regression coverage to prevent the undeclared-variable fallback from returning.
- Stage 252: synchronized project status, roadmap, development log and test results. GitHub Actions verification [50561648129](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50561648129) passed syntax validation and **695/695 automated tests**. Browser QA [50561648145](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50561648145) was still running at checkpoint time; no browser pass or deployment is claimed.


## Stages 253–262 — replay scene and map lifecycle isolation

- Stage 253: audited replay scene selection against the canonical map registry.
- Stage 254: added a pure replay scene resolver that distinguishes Zombies from standard multiplayer map playback.
- Stage 255: restricted standard replay playback to registered map IDs instead of silently allowing unknown IDs to fall through to the training map.
- Stage 256: preserved the dedicated Zombies arena route independently of standard map selection.
- Stage 257: moved replay scene validation ahead of menu teardown so invalid records cannot disrupt the current view.
- Stage 258: connected replay playback to the canonical `MAPS` registry.
- Stage 259: routed validated standard replays to their exact recorded map ID.
- Stage 260: recorded a stable scene key in replay playback state for lifecycle identity and diagnostics.
- Stage 261: added unit coverage for Zombies routing, valid/unknown map IDs, and malformed scene descriptors.
- Stage 262: added viewer integration regression coverage for preflight validation, map routing, Zombies routing, and canonical registry wiring. CI/browser QA for this batch is pending; no deployment is claimed.


## Stages 263–272 — deterministic replay environmental reconstruction

- Stage 263: audited the replay event timeline against environmental destruction and existing map-control reconstruction.
- Stage 264: added timestamp-based environmental damage restoration to the environmental damage system.
- Stage 265: added bounded health and damage-stage validation while rebuilding state from the beginning of the event timeline.
- Stage 266: made backward seeking restore the correct earlier damage state instead of retaining future destruction.
- Stage 267: recorded non-terminal environmental damage events with exact health and damage-stage values.
- Stage 268: retained explicit destruction events for compatibility with older replay records.
- Stage 269: rebuilt destructible props when a replay scene is loaded so playback starts from a clean map baseline.
- Stage 270: wired every replay render/seek to restore prop visibility, material damage, and collider presence from recorded events.
- Stage 271: cleared transient debris during timeline reconstruction and refreshed AI navigation only when collision membership changes.
- Stage 272: added unit and viewer integration regression coverage for damage, destruction, rewind, malformed events, clamping, and collision restoration. Automated Verification passed: 712/712 automated tests; browser QA passed 32 local and 31 live Worker checks; no uncaught browser exceptions or failed local asset requests; release evidence audit passed for 214 tracked source files.


## Stages 273–282 — deterministic replay weather and atmosphere

- Stage 273: audited the live weather lifecycle, map-specific profiles, recorder timing, and replay frame update path.
- Stage 274: added validated weather replay snapshots containing the active map, current/target weather, transition origin/duration, elapsed time, intensity, and enabled state.
- Stage 275: recorded initial match weather state and subsequent weather transitions in the existing replay event stream.
- Stage 276: reconstructed weather transitions from the latest valid map-matched event at the requested replay timestamp, including backward seeks.
- Stage 277: recorded lightning occurrences and reproduced their short visual flash window without replaying thunder audio.
- Stage 278: validated replay weather types against each map's allowed weather profile and ignored malformed or cross-map events.
- Stage 279: made precipitation particle positions derive from replay time so seeking produces stable rain/snow placement.
- Stage 280: made cloud drift derive from replay time rather than accumulating frame delta during playback.
- Stage 281: suppressed live weather scheduling, live ambience, and user graphics-setting overrides while replaying recorded weather.
- Stage 282: added weather-system and replay-viewer regression tests for transition timing, rewind, invalid events, map isolation, lightning, and replay audio isolation. CI/browser verification pending.


## Stages 283–292 — deterministic replay lighting and map atmosphere

- Stage 283: audited the scene-lighting lifecycle, map-specific environment setup, weather baselines, and replay frame/seek path; identified and corrected the missing replay-frame weather update integration.
- Stage 284: added validated lighting snapshots for scene background, fog color/density, directional sun color/intensity/position, ambient lighting, and hemisphere sky/ground lighting.
- Stage 285: recorded the complete map-specific lighting baseline into the existing match replay event stream at match start.
- Stage 286: added timestamp-aware, map-isolated replay lighting resolution that selects the latest valid lighting snapshot at the requested replay time.
- Stage 287: restored the captured background, fog baseline, sun, ambient light, and hemisphere light before applying the replay's weather modifiers.
- Stage 288: connected weather and atmosphere reconstruction directly to every replay render/seek frame, rather than relying on the live gameplay update loop.
- Stage 289: synchronized short lightning flashes with their recorded weather-lightning events while keeping replay free of thunder playback.
- Stage 290: made lighting and weather reconstruction seek-safe by deriving state from recorded timestamps rather than accumulating live frame deltas.
- Stage 291: reset stale weather fog and restore default sun/ambient/hemisphere baselines between map builds, preventing previous-map lighting from leaking into the next scene.
- Stage 292: added regression coverage for lighting validation, map isolation, lightning windows, full light restoration, replay-frame integration, and map-transition baseline resets.

**Acceptance:** 719 automated tests passed; browser QA passed 32 local checks and 31 live Worker checks; no uncaught browser exceptions or failed local asset requests; release evidence audit passed for 216 tracked source files. No new production deployment was performed.


## Stages 293–302 — deterministic replay environmental effects and ambient audio

- Stage 293: added a seek-aware replay event cursor with validated audio cue payloads and cached, time-ordered event indexing.
- Stage 294: extended destruction events to preserve the exact world-space origin of each destroyed prop, while retaining a fallback for older replay records.
- Stage 295: implemented deterministic debris trajectories from absolute event time, including velocity, gravity, rotation, type-specific particle counts, and per-particle lifetime.
- Stage 296: reconstructed transient environmental debris directly from replay timestamps during playback and timeline seeking.
- Stage 297: pooled/reused active replay debris meshes between frames and disposed expired or removed effects to avoid repeated geometry/material allocation.
- Stage 298: recorded environmental audio cues for weather ambience, wind, thunder, prop damage/breakage, and map-control interactions in the existing replay event stream.
- Stage 299: replayed recorded environmental cues during forward playback at their original timeline positions.
- Stage 300: reset the audio event cursor on seek and restart so scrubbing is silent, skipped cues are not burst-played, and previously consumed cues are not duplicated.
- Stage 301: prevented live debris integration and live weather ambience from competing with replay reconstruction; replay scene exit clears transient debris resources.
- Stage 302: added regression tests for cue validation, event cursor ordering/rewind, debris determinism, lifetime boundaries, legacy-record fallback, particle caps, mesh lifecycle integration, and replay viewer audio wiring.

**Acceptance:** 727 automated tests passed; browser QA passed 32 local checks and 31 live Worker checks; no uncaught browser exceptions or failed local asset requests; release evidence audit passed for 218 tracked source files. No new production deployment was performed.


## Stages 303–312 — replay event integrity and cross-system synchronization

- **303 — Event normalization:** added a dedicated replay-event normalizer that canonicalizes event names, sorts events by timestamp with stable ordering for same-time events, and clamps timestamps to the replay duration.
- **304 — Malformed event rejection:** rejects non-finite event timestamps, malformed event objects, and event names outside the safe lowercase alphanumeric/hyphen format.
- **305 — Bounded event retention:** caps normalized event history at the configured replay event limit and marks the replay as truncated when event data is dropped.
- **306 — Recorder truncation reporting:** tracks event-history truncation separately from frame truncation and exposes it in recorder snapshots and replay metadata.
- **307 — Cursor cache invalidation:** refreshes the replay event cursor's sorted cache when the source event list grows in place.
- **308 — Canonical audio cues:** normalizes recorded audio cue identifiers to lowercase while retaining bounded intensity and stereo pan values.
- **309 — Playback interval synchronization:** aligns the replay audio cursor with the current forward playback interval and plays only valid cues within that interval.
- **310 — Destruction-event de-duplication:** prevents duplicate destruction records for one object from creating repeated debris fields; the first recorded destruction remains authoritative.
- **311 — Debris input validation:** rejects empty object IDs, bounds identifiers, validates saved/fallback positions, and safely maps unknown debris types to the standard crate effect.
- **312 — Regression coverage:** added tests for event ordering and validation, retention and truncation metadata, in-place cursor updates, canonical audio cue names, forward interval playback, duplicate destruction, and malformed debris identifiers/types.

**Acceptance:** automated verification passed **736 tests with 0 failures**. Browser QA passed **32 local checks** and **31 live Cloudflare Worker checks**. No uncaught browser exceptions or failed local asset requests. Release evidence audit passed for **218 tracked source files**. No new production deployment was performed.


## Stages 313–322 — replay integrity and deterministic timeline reconciliation

- **313 — Canonical replay checksum:** added a deterministic FNV-1a 32-bit checksum over the normalized match payload (metadata, samples, events, truncation flags, and result). This is an accidental-corruption check, not a cryptographic authenticity signature.
- **314 — Tamper/corruption detection:** replay normalization now rejects records whose supplied checksum does not match their normalized match data, preventing corrupted records from being accepted into the Replay Library or playback path.
- **315 — Legacy compatibility:** existing version-one replay records without a checksum remain loadable; normalization upgrades them by attaching a checksum rather than requiring destructive migration.
- **316 — Stable event identity:** normalized events receive deterministic event IDs and sequence numbers so same-timestamp events preserve their original order.
- **317 — Idempotent normalization:** stable sequence and event identity metadata survive repeated normalization, including out-of-order source events, without changing the checksum.
- **318 — Timestamp integrity:** negative or non-finite event timestamps are rejected; valid timestamps beyond the replay duration are bounded to the replay timeline.
- **319 — Map isolation:** events explicitly scoped to a different map are excluded from the replay's normalized event timeline.
- **320 — Actor coordinate validation:** replay actor snapshots with missing, non-numeric, or non-finite world coordinates are rejected instead of being fabricated at the world origin.
- **321 — Timeline bounds:** normalized replay records expose exact first and last sample timestamps as timelineStartMs and timelineEndMs.
- **322 — Regression coverage:** added coverage for checksum creation and mismatch rejection, legacy compatibility, metadata exclusion, deterministic event IDs, repeated normalization, negative timestamps, cross-map contamination, invalid actor coordinates, and timeline bounds.

**Acceptance:** automated verification passed **745 tests with 0 failures**. Browser QA passed **32 local checks** and **31 live Cloudflare Worker checks**. No uncaught browser exceptions or failed local asset requests. Release evidence audit passed for **218 tracked source files**. No new production deployment was performed.


## Stages 323–332 — replay timeline and lifecycle hardening

- **323 — Strict replay frame timestamps:** replay frames with negative or non-finite timestamps are rejected instead of silently being clamped to time zero.
- **324 — Bounded recorder sampling at match-duration limits:** recorder updates no longer append duplicate samples after the configured maximum duration has been reached.
- **325 — Short-match finalization:** a match that ends before its first sampling interval still produces a valid terminal replay record, including an explicit empty actor frame when no final actor snapshot is supplied.
- **326 — Unique stable event identities:** duplicate caller-supplied event IDs are resolved deterministically, preserving distinct same-time events.
- **327 — In-place cursor cache invalidation:** the replay event cursor detects mutations to cached event timestamps, types, and sequence fields even when the event array and event objects retain their identities.
- **328 — Canonical cursor event types:** cursor type names are trimmed and lowercased, matching normalized replay event naming.
- **329 — Replay-history duplicate-ID reconciliation:** when duplicate replay IDs occur in a saved history, the latest valid normalized record wins instead of leaving ambiguous duplicates.
- **330 — Centralized replay time resolution:** added a single bounded time resolver that handles missing records, invalid seek values, timeline offsets, and duration limits.
- **331 — Playback integration:** replay seeking and frame rendering now share the validated time resolver; the event announcement key includes stable event identity so separate events at the same timestamp/type remain distinguishable.
- **332 — Regression coverage:** added automated tests for invalid sample times, capped recorder sampling, short-match finalization, duplicate event IDs, in-place cursor mutations, cursor type normalization, duplicate history IDs, time clamping, same-time sequence ordering, and viewer integration.

**Acceptance:** automated verification passed **755 tests with 0 failures**. Browser QA passed **32 local checks** and **31 live Cloudflare Worker checks**. No uncaught browser exceptions or failed local asset requests. Release evidence audit passed for **218 tracked source files**. No new production deployment was performed.


## Stages 333–342 — deterministic playback clock, actor motion, and viewer accessibility

- **333 — Guarded playback clock:** added a pure replay-time advancement helper that rejects invalid elapsed-time deltas rather than allowing NaN or negative values to poison playback state.
- **334 — Playback speed normalization:** playback speed is bounded to the supported 0.25×–4× range, with a safe 1× fallback for invalid values.
- **335 — Timeline-end clamping:** each playback step resolves against the validated replay duration and reports completion at the exact timeline end.
- **336 — Forward-only audio dispatch:** replay audio events are dispatched only when the validated playback step advances by a positive amount; seeking remains silent.
- **337 — Actual actor velocity reconstruction:** actor animation speed is calculated from displacement over actual elapsed render time rather than assuming the configured replay sample interval is the render interval.
- **338 — Seek motion-history reset:** seeking clears actor motion baselines and the previous render timestamp so timeline jumps do not produce false movement bursts.
- **339 — Bounded event-feed lookup:** added a binary-search event-window helper, replacing a full event-array filter on every replay render.
- **340 — Accessible timeline bounds:** the replay slider now publishes minimum, maximum, and current values to assistive technology.
- **341 — Live timeline status:** timeline value text accurately announces both paused and playing states, and its displayed value is clamped to the replay's valid timeline range.
- **342 — Regression and integration coverage:** added tests for invalid clock deltas, speed and duration clamping, event-window boundaries, movement-speed calculations, seeking behavior, audio dispatch, and accessible slider updates.

**Acceptance:** automated verification passed **760 tests with 0 failures**. Browser QA passed **32 local checks** and **31 live Cloudflare Worker checks**. No uncaught browser exceptions or failed local asset requests. Release evidence audit passed for **218 tracked source files**. Browser QA evidence artifact uploaded. No new production deployment was performed.


## Stages 343–352 — indexed, isolated, immutable replay subsystem state

- **343 — Per-playback event indexing:** build one typed replay event index when a normal replay or match-end cinematic starts, rather than making every subsystem repeatedly scan the full event history.
- **344 — Canonical deterministic stream ordering:** split audio, control, debris, environmental damage, lift, lighting, relay, and weather events into dedicated streams, canonicalize event type names, and preserve stable timestamp/sequence order.
- **345 — Immutable event snapshots:** copy and freeze indexed event records and bounded payload snapshots so subsystem reconstruction cannot accidentally mutate saved replay data.
- **346 — Map and duration isolation:** constrain each index to the replay's recorded map and duration, preventing cross-map or out-of-timeline event contamination.
- **347 — Bounded and defensive indexing:** limit index input to the supported replay event budget and reject malformed, non-finite, negative-time, and invalid configuration inputs.
- **348 — Map-system integration:** route dedicated control, harbor-crane, relay-terminal, lift, and environmental-damage streams to their respective reconstruction systems.
- **349 — Atmosphere and transient integration:** route weather/lightning, lighting, debris, and audio streams to their dedicated replay reconstruction and playback paths.
- **350 — Efficient audio cursor advancement:** use a binary-search lower bound to begin consuming at the next event after the current cursor, avoiding repeated scans over earlier audio cues.
- **351 — Immutable index containers:** freeze each subsystem bucket and the index object itself, preventing accidental mutation of the shared event routing structure.
- **352 — Regression and cross-system acceptance:** add coverage for stable ordering, canonical types, payload immutability, map/duration filtering, oversized/malformed input, subsystem routing, and cursor boundaries.

**Acceptance:** automated verification passed **770 tests with 0 failures**. Browser QA passed **32 local checks** and **31 live Cloudflare Worker checks**. No uncaught browser exceptions or failed local asset requests. Release evidence audit passed for **218 tracked source files**. Browser QA evidence artifact uploaded. No new production deployment was performed.


## 2026-12-19 — Stages 373–382 completed replay environment restoration
- Implemented deterministic weather baseline restoration before the first weather event and after backward seeks.
- Made equal-timestamp weather and lighting state selection deterministic using event sequence.
- Scoped replay lightning to the active map and rejected negative/future lightning timestamps.
- Removed the live weather simulation fallback from replay rendering.
- Captured map-specific lighting baselines and restored them when seeking before the first recorded lighting event.
- Froze replay weather frame snapshots and reset baseline transition scheduling state.
- Added weather, lighting and range integration regression coverage.
- Source implementation commits: 8072d350b05306eb5b420139040c02392965771c; 9496910699f454196a36e9260273d9d0dc4bb9a8; cfd04e715a4bcb09176bf0558f52bad71719901e; 66aa9e7e3aced68b571862b82ef5d82d7f21af58; a6f48bbf8b5403ef36809e72308c93aa18c1c101; 85d722951532ed5a7f129f398770ffb1c0d6025c.
- Automated verification: 797 passed, 0 failed, 0 skipped — run 50567560559.
- Browser QA initially uncovered a menu Escape issue and a startup temporal-dead-zone error in map lighting baseline capture; both were fixed and covered by regression tests.
- Final automated verification: 804 passed, 0 failed, 0 skipped — run 50568584169.
- Final browser QA: 33 local checks and 32 live Worker checks passed — run 50568584096. No uncaught browser exceptions or failed local asset requests; release evidence audit passed for 218 tracked files.
- No production deployment was performed.


## 2026-12-20 — Stages 383–392 indexed replay environment and startup acceptance
- Split weather-state, lighting-state and lightning events into separate immutable replay index streams.
- Replaced full-history weather and lighting replay state lookups with upper-bound binary search; bounded lightning lookups to the 120 ms flash window.
- Froze resolved lighting replay frames and integrated the dedicated lightning index into replay rendering.
- Added large-timeline tests covering 12,000 weather states, 3,000 lightning events, 12,000 lighting states and 2,000 lighting events.
- Browser QA exposed Escape failing to leave a menu panel when a native select held focus; moved Escape handling to capture phase so it is handled before native controls consume it.
- Added explicit boot readiness diagnostics and browser assertions. This exposed a startup failure where lighting baseline capture referenced activeMode before initialization; changed baseline map identity to the already-initialized activeMap.id and added a regression test.
- Source commit: 687021ff54d01960b4c2048b262dc960d75316bb.
- Automated verification: 804 passed, 0 failed, 0 skipped — run 50568584169.
- Browser QA: 33 local and 32 live Worker checks passed — run 50568584096. Release evidence audit passed for 218 tracked source files. No uncaught browser exceptions or failed local asset requests.
- No production deployment was performed; production deployment provenance remains unverified.


## 2026-12-20 — Stages 393–402 indexed map replay and deterministic seek caching
- Stage 393: extended the immutable replay event index with per-entity streams for controls, destructible environment props, map lifts and Relay terminal events; added safe stream lookup and a shared upper-bound binary-search helper.
- Stage 394: changed map-lift replay to consume its prefiltered indexed stream, eliminating repeated per-frame event filtering and sorting while preserving ordered movement integration.
- Stage 395: changed destructible-prop replay to resolve the latest absolute per-prop health/destruction snapshot with binary search; this preserves backward seek correctness and avoids replaying every prior damage event on every frame.
- Stage 396: changed Relay terminal replay to binary-search the timeline and reverse-resolve the most recent start/completion pair.
- Stage 397: routed Harbor crane state through its per-control event stream and cached immutable motion checkpoints, reused on repeated and reverse seeks.
- Stage 398: changed map-control state reconstruction to binary-search the latest event for the active control instead of scanning the full control history each frame.
- Stage 399: added cached immutable lift motion checkpoints keyed by the frozen event stream and lift speed; replay seeks binary-search checkpoints and integrate only the final segment.
- Stage 400: added tests for per-entity index isolation, immutable buckets, bounded event retention, stable order, cached checkpoint reuse and backward-seek equivalence.
- Stage 401: completed browser acceptance against local Chromium and the live Cloudflare Worker. Local suite passed 33 checks; live Worker suite passed 32 checks.
- Stage 402: completed final syntax/core-integrity checks and automated regression suite; updated project status, replay status, master roadmap, test results, development log and changelog.
- Source implementation and regression work culminated in [9ce548b9e46b29cfe4d1bdd4cb77ab20979bd500](https://github.com/LilLeeFR/Operation-Zero/commit/9ce548b9e46b29cfe4d1bdd4cb77ab20979bd500).
- Automated verification [50569812950](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50569812950): **813 passed, 0 failed, 0 skipped**.
- Browser QA [50569812851](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50569812851): **33 local** and **32 live Worker** checks passed; no uncaught browser exceptions or failed local asset requests; release evidence audit passed for 218 tracked source files.
- Browser QA artifact: [17342508833](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50569812851/artifacts/17342508833).
- No production deployment was performed; latest source deployment provenance remains unverified.


## 2026-12-20 — Stages 403–412 accessible modal focus and replay-viewer correction
- Stage 403: fixed the replay review overlay's missing hidden-by-default CSS and added a visible-only modal presentation with responsive, scroll-safe panel styling. Browser QA caught this existing issue when the focus guard correctly prevented focus from escaping the modal.
- Stage 404: expanded the focusable selector to cover links, embedded content, contenteditable controls, media controls, summary elements and explicit tabindex controls.
- Stage 405: filtered disabled elements and descendants of hidden, inert or aria-hidden containers from dialog focus candidates.
- Stage 406: excluded negative-tabindex controls and rejected invalid or inaccessible preferred initial-focus targets.
- Stage 407: added a focusin containment guard for programmatic focus changes, including attempts to focus inaccessible descendants.
- Stage 408: added nested-modal focus restoration to the exact opener in the parent dialog, with fallback when the saved target is no longer usable.
- Stage 409: added symmetrical focusin listener installation and cleanup while preserving idempotent setup/disposal.
- Stage 410: added regression tests for all new focus filtering, focus containment, nested restoration and replay-viewer visibility cases.
- Stage 411: automated verification [50570500586](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50570500586) passed **823 tests, 0 failures, 0 skipped**.
- Stage 412: browser QA [50570500566](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50570500566) passed **33 local** and **32 live Worker** checks; no uncaught browser exceptions or failed local asset requests; evidence audit passed for **218 tracked source files**.
- Source commit: [7dc6067b8969ed53e541b8f9369e3069da492f62](https://github.com/LilLeeFR/Operation-Zero/commit/7dc6067b8969ed53e541b8f9369e3069da492f62). Browser artifact: [17343167741](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50570500566/artifacts/17343167741).
- No production deployment was performed; production deployment provenance remains unverified.


## 2026-12-20 — Stages 413–422 device lifecycle, motion preferences and platform accessibility
- Stages 413–416: neutralized gamepad movement/look/actions on page hide; prevented hidden-page polling from processing input; preserved connection status; reset button-edge and navigation history on resume to prevent synthetic button presses; added idempotent visibility listener lifecycle and regression tests for hidden state, resume, repeated polling and start/stop cleanup.
- Stage 417: added a live prefers-reduced-motion media-query observer and effective camera-motion resolver. The player now lowers look sensitivity when either the user setting or OS preference requests reduced camera motion, and responds to OS preference changes without restarting a match.
- Stage 418: enabled viewport-fit=cover; added safe-area-aware screen, footer, toast and HUD spacing; added 100dvh support and 44px coarse-pointer targets for menu, panel, pause, confirmation and controller remap controls.
- Stage 419: added forced-colors mode styling for native control colors, HUD overlays, reticle and keyboard focus.
- Stage 420: added regression tests for controller visibility lifecycle, hidden polling de-duplication, OS reduced-motion behavior, listener cleanup, mobile safe areas, dynamic viewport and touch target sizes, and forced-colors tokens.
- Stage 421: extended Playwright acceptance to emulate forced-colors mode and verify native color adaptation. The suite also covers responsive viewports, controller simulation and Training/FFA/Zombies gameplay flows.
- Stage 422: automated verification [50571441694](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50571441694) passed **834 tests, 0 failures, 0 skipped**. Browser QA [50571441666](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50571441666) passed **34 local** and **33 live Worker** checks; no uncaught browser exceptions or failed local asset requests; evidence audit passed for **218 tracked source files**.
- Source implementation: [12392f924608dc2d667e69b608bb6a756fa896ac](https://github.com/LilLeeFR/Operation-Zero/commit/12392f924608dc2d667e69b608bb6a756fa896ac). Latest main-branch evidence audit commit: [b6645c6c3e1ef838d640b05a6e9f298289477882](https://github.com/LilLeeFR/Operation-Zero/commit/b6645c6c3e1ef838d640b05a6e9f298289477882). Browser artifact: [17343218470](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50571441666/artifacts/17343218470).
- No production deployment was performed as part of this batch.


## Stage 422 follow-up — checkpoint consistency and legacy Safari support
- Added a legacy MediaQueryList listener fallback for Safari implementations exposing `addListener/removeListener`, with tests for notification and cleanup.
- Tightened release-evidence validation so only an exact, explicitly allow-listed skipped check may be tolerated; unapproved skips and altered reasons remain failures.
- Fixed stale GAME INFORMATION checkpoint metadata so the live game reports Stage 422 complete and Stage 423 next; added a regression test that cross-checks the runtime checkpoint against PROJECT_STATUS.md.
- Verification [50571750573](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50571750573) passed **835 tests, 0 failures, 0 skipped**. Browser QA [50571750606](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50571750606) passed **34 local** and **33 live Worker** checks. Evidence artifact: [17343349202](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50571750606/artifacts/17343349202).
- Latest observed Cloudflare Worker version 863 receives 100% traffic, but its metadata does not identify a source Git SHA. No production deployment was initiated by this development batch; provenance remains unverified.


## 2026-12-20 — Stages 423–432 game landmarks and accessible input feedback
- Stage 423: added a single named main landmark for the Operation Zero menu, HUD, gameplay and overlays.
- Stage 424: exposed the WebGL game world as a separately named 3D game-world region.
- Stage 425: made content outside the active modal inert and aria-hidden along the ancestor path so keyboard and assistive-technology navigation stays inside the active dialog.
- Stage 426: preserved pre-existing inert and aria-hidden attributes instead of overwriting the page's original accessibility state.
- Stage 427: restored exact background isolation state when a dialog closes or the dialog focus manager is disposed; added regression tests.
- Stage 428: ordered queued combat announcements by urgency while preserving arrival order within each priority and retaining bounded queue behavior.
- Stage 429: applied prefers-reduced-motion across the game interface to suppress motion-heavy animations, transitions and smooth scrolling.
- Stage 430: added consistent high-visibility focus rings to keyboard-operable controls, including dynamically rendered settings and menu controls.
- Stage 431: normalized controller rumble intensity and duration, clamped supported ranges and skipped zero-intensity or zero-duration no-op requests.
- Stage 432: made Axe's region-landmark audit a blocking browser acceptance check and verified main/game-world landmarks and live modal isolation on both local Chromium and the live Cloudflare Worker.
- Automated verification [50572439080](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50572439080): **842/842 passed**, no failures or skips.
- Browser QA [50572438998](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50572438998): **35 local and 34 live Worker checks passed**; strict Axe region-landmark check passed.
- Release evidence audit passed for 218 tracked source files. Artifact [17343099692](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50572438998/artifacts/17343099692).
- Cloudflare Worker version 870 receives 100% traffic; version metadata has no source Git SHA.


## Stages 453–461 — renderer preference, controller identity and lifecycle fixes (implementation only; acceptance pending)

- **453:** fixed a reduced-motion regression: the live preference is stored as a Boolean, so menu animation now evaluates that Boolean directly instead of incorrectly reading a nonexistent `.matches` property. Added a pure policy helper and regression coverage for both preference states.
- **454:** fixed sparse Gamepad index selection by matching the current device's stable `index` and compatible ID against actual Gamepad records rather than indexing a filtered array by the original browser index. Added a sparse-array regression test.
- **455:** made controller `stop()` idempotent; repeated stop calls no longer cancel/remove listeners repeatedly or emit duplicate neutralization events. Added regression coverage.
- **456:** isolated gameplay frame-update callback exceptions so a faulty update does not abort the renderer callback; the first consecutive failure is logged and successful updates clear the warning latch. Added helper tests for throwing callbacks and throwing error reporters.
- **457:** made valid controller setting updates return the normalized settings snapshot after persistence; added a test for clamping and the saved payload.
- **458:** made graphics-quality updates return an explicit success value while retaining the existing disposed-renderer rejection.
- **459:** remove the renderer canvas from its parent during teardown after disposing renderer-owned resources, preventing orphaned canvases on scene recreation. Added source regression coverage.
- **460:** ignore queued resize callbacks after renderer disposal, avoiding calls into a disposed WebGL renderer.
- **461:** ignore queued WebGL context-loss/restoration callbacks after disposal. Added regression assertions for both callback guards.

Implementation and regression-test changes are committed on `main`; latest commit: [fcdfa75cb019c2e2279bd632931e44e4cf324113](https://github.com/LilLeeFR/Operation-Zero/commit/fcdfa75cb019c2e2279bd632931e44e4cf324113).

**Verification limitation:** GitHub Actions runs have not appeared for the new commits. The local environment cannot resolve GitHub to clone the repository, and the available GitHub connection exposes workflow-run reads but no workflow-dispatch action. Therefore the newly added tests and syntax checks have not been executed in this session. The prior 853-test / 37-local / 36-live baseline belongs to the previous commit and must not be presented as verification of these changes. No Cloudflare deployment was performed.

## Stage 462 — acceptance and checkpoint reconciliation (blocked)

- Source and test changes were reviewed through GitHub file reads and commit diffs.
- Automated verification [50661488357](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50661488357) passed **858/858 tests, 0 failed, 0 skipped**. Browser QA [50661488506](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50661488506) is queued for rerun after an initial cancellation caused by concurrent commits.
- Physical Xbox controller/vibration, screen-reader, representative-device performance and exact Cloudflare source provenance remain external release gates.
- **Stage 462 is not complete.** Current next action: run the verification and browser QA workflows for commit `fcdfa75cb019c2e2279bd632931e44e4cf324113`, repair any failures, then update the verified test totals and checkpoint.


## Stages 462–471 — renderer diagnostics and controller input hardening

- **462:** completed acceptance for stages 453–461. GitHub Actions verification [50661488357](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50661488357) passed 858/858 tests; browser QA [50661488506](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50661488506) passed 37 local and 36 live checks; the 219-file release evidence audit passed.
- **463:** normalize renderer frame-time samples to finite, non-negative durations before storing diagnostics.
- **464:** add deterministic average, minimum, median, p95 and maximum timing summaries without mutating the bounded sample buffer.
- **465:** normalize renderer draw-call, triangle, geometry and texture counters to finite non-negative integers.
- **466:** connect normalized summaries and counters to the live renderer performance snapshot.
- **467:** centralize finite, clamped Gamepad axis normalization.
- **468:** centralize analog Gamepad button normalization, including malformed values and pressed-state fallback.
- **469:** centralize connected-controller selection while preserving current device identity and safe fallback behavior.
- **470:** clear stale button-edge and navigation state when a replacement controller takes over an existing Gamepad index.
- **471:** final automated syntax/test verification and local/live Chromium browser QA for stages 463–470; both workflows passed: 864/864 automated tests, 37 local Chromium checks, 36 live Worker checks, and the 219-file release evidence audit. Browser QA artifact: [17380707383](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50662120543/artifacts/17380707383).

The implementation and regression tests are committed on main. Stage 462 is complete. Stage 471 passed automated and local/live browser acceptance. External physical Xbox/vibration, screen-reader/assistive-technology, representative-device/GPU performance and exact Cloudflare source-to-deployment provenance gates remain open; no Cloudflare deployment is claimed.


## Stages 472–480 — renderer and controller malformed-input hardening

- **472:** made renderer numeric conversion safe for values that cannot be coerced to numbers, including Symbols, without allowing malformed layout/timing inputs to throw.
- **473:** made performance summaries materialize sparse sample buffers so holes are counted as invalid zero-duration samples rather than silently corrupting the mean.
- **474:** replaced overflow-prone total-then-divide averaging with incremental averaging for very large finite frame-time samples.
- **475:** corrected p50 to use the conventional median, averaging the two middle values for even-sized sample sets.
- **476:** applied safe finite-number conversion to Gamepad axes and analog button values, including throwing accessors.
- **477:** centralized finite, bounded controller dead-zone normalization and used it for persisted settings and live setting changes.
- **478:** isolated controller subscriber failures even when the console error reporter itself throws.
- **479:** moved vibration actuator access and request normalization inside the guarded rumble operation so unsupported/hostile accessors fail safely.
- **480:** added regression tests for sparse and extreme renderer samples, hostile numeric coercion, dead-zone bounds, event error-reporting failures and vibration failures.

**Acceptance:** pending Stage 481. The previous accepted baseline remains 864/864 automated tests and 37 local / 36 live browser checks from Stage 471; those figures do not yet verify stages 472–480. No Cloudflare deployment was performed.


## Stage 481 — acceptance pending

- The implementation and regression tests for stages 472–480 are committed on `main`; the latest checkpoint records Stage 481 as the next task.
- GitHub Actions verification and browser QA have not started for these commits. The available GitHub integration exposes workflow-run reads and reruns but no workflow-dispatch operation; the commit and PR status endpoints currently return no checks.
- Pull request [#1](https://github.com/LilLeeFR/Operation-Zero/pull/1) contains an additional sparse/extreme sample regression and is open. It has not been merged or accepted.
- Do not reuse the Stage 471 baseline as evidence for this batch. No Cloudflare deployment was performed.


## Stage 481 — renderer/controller acceptance completed
- Fixed renderer performance average precision with scaled summation, retaining overflow safety for very large finite samples.
- Updated the checkpoint integrity regression so it validates Stage 480 implementation and Stage 481 acceptance accurately.
- Integrated the sparse/extreme sample regression from PR #1 into the main branch.
- Automated verification: [50664522101](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50664522101) — **869/869 passed, 0 failed, 0 skipped**.
- Browser QA: [50664522128](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50664522128) — **37 local Chromium and 36 live Worker checks passed**; no uncaught browser errors or failed same-origin asset requests.
- Release evidence audit: **219 tracked source files**; artifact [17381147866](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50664522128/artifacts/17381147866).
- Cloudflare Build integration: successful build from `18ce2f4288f4ffa8e5b25a5052a193e45bf37abc` on `main`; latest Worker version `bf31e423-7f8c-4f3a-8047-bf7867d88a0f` receives 100% traffic.
- PR #1's only additional test is now present on main and the PR is superseded.
