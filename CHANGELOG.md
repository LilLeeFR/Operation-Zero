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

**Browser acceptance:** local and live Worker browser QA is still running; no browser acceptance claim is made until that workflow completes.


## Stages 363–372 — replay exit reconciliation and actor lifecycle safety
- Centralized replay exit reasons and transient cleanup plans for user exit and cinematic completion/skip.
- Added playback-session validity checks and bounded frame-time delta validation.
- Added immutable, clamped timeline progress snapshots and integrated them with replay UI.
- Added ownership-safe single-actor and batch actor disposal that continues after individual disposal errors.
- Completed weather and environmental destruction cleanup when match-ending cinematics finish.
- Added regression tests for exit plans, actor disposal failures, timeline bounds and invalid playback state.
- Verification: 788 automated tests passed; 32 local and 31 live Worker browser checks passed; release evidence audit passed for 218 tracked source files.
- Source/test commit: [5ecabbcbe6d2571610223d217f3c90633897b877](https://github.com/LilLeeFR/Operation-Zero/commit/5ecabbcbe6d2571610223d217f3c90633897b877).

## Stages 353–362 — replay playback lifecycle and teardown
- Unified playback-session creation across replay viewer and match-ending cinematic flows.
- Added safe camera-mode and playback-speed normalization, validated timeline bounds, and consistent seek/restart interpolation resets.
- Made replay actor cleanup ownership-safe and reset audio cursor state on teardown.
- Guarded replay audio dispatch against invalid or backward intervals and bounded cinematic camera settings.
- Added regression and source-integration coverage.
- Verification: 779 automated tests passed; 32 local and 31 live Worker browser checks passed; release evidence audit passed for 218 tracked source files.
- Source/test commit: [98273a4ec24fe50c66e2599e6982d535285a49ca](https://github.com/LilLeeFR/Operation-Zero/commit/98273a4ec24fe50c66e2599e6982d535285a49ca).

## Stage 91 — cross-map connector lifecycle ✔
- Map rebuilds now safely release active connector adapters and AI external movement goals before replacing geometry.
- Added independent lift-state, unique replay-ID and connector reset regression coverage across Blacksite and Foundry.
- GitHub Actions [50538746866](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50538746866): 533/533 tests passed; syntax passed.

## Stage 90 — second authored vertical AI connector ✔
- Added Foundry Maintenance Lift with map-specific physical geometry, upper landing, moving collision and independent travel.
- Integrated Foundry lift with multi-level AI route registration, connector sequencing, occupancy safeguards, navigation updates and replay reconstruction.
- Preserved Blacksite lift behavior and flat-navigation fallback on maps without lifts.
- GitHub Actions [50538585641](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50538585641): syntax passed; 530/530 tests passed.

## Stage 89 — multi-connector AI traversal sequencing ✔
- Added adapter-based multi-hop AI connector execution, safe replanning, blocked-route recovery and lifecycle cleanup.
- Integrated Blacksite lift traversal through the sequencer while preserving existing lift safety and flat-navigation fallback.
- Added automated sequencer and live integration coverage. GitHub Actions [50538207946](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50538207946) passed 528/528 tests and syntax validation.

## Stage 88 — reusable multi-level AI navigation ✔
- Added a reusable connector graph for lifts, stairs, ramps and other authored level transitions, including multi-hop route planning and safe staging lookup.
- Integrated Blacksite's service lift with dynamic obstruction and replay synchronization while preserving flat navigation elsewhere.
- Added regression coverage and exported the new module, test and status document. GitHub Actions [50537982618](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50537982618) passed 521/521 automated tests and syntax validation.

## Stage 73 — original soundtrack and licensed audio integration ✔

- Committed original 32-bar menu, combat and Zombies compositions as editable MIDI sources and rendered looping MP3 assets, with MIT license notice and manifest SHA-256/duration/size metadata.
- Integrated scene-aware looping playback, separate music volume routing, pause attenuation, smooth crossfades, gesture-based autoplay unlock, mute handling and explicit player teardown.
- Updated audio settings copy and added the full soundtrack, source MIDI, license, manifest, renderer and integration test to the project export manifest.
- Added regression tests for asset integrity, licensing/build provenance, scene routing, loop/crossfade/cleanup, weather ambience, cinematic stingers and saved audio preferences. GitHub Actions run [50526821376](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50526821376) passed Node.js 20 syntax validation and 418/418 automated tests. Actual browser/device playback and mix evaluation remain external QA.

## Stage 72 — career archive analytics and performance trends

- Added a validated analytics layer combining saved lifetime profile counters with the latest 20 validated completed-match records. Incomplete exits are excluded from completed-match analytics.
- Added standard-match lifetime totals, win/loss/draw consistency checks, win rate, K/D, accuracy, headshot rate, career XP and headshot totals; invalid or zero denominators display N/A.
- Added per-mode wins/losses/draws, match totals, eliminations, deaths, XP, win rate, K/D and average XP from retained match history.
- Added recent form and the five newest completed-match trends, including actual outcomes and replay links only when the saved replay still exists.
- Added compact elimination and XP charts with exact-value accessible tables, a mode filter across table rows and chart columns, and saved Zombies lifetime bests for wave, survival, eliminations and points.
- GitHub Actions run [50525195921](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50525195921) passed Node.js 20 syntax validation and 412/412 automated tests.

## Stage 71 — persistent match history and career archive

- Added bounded, validated completed-match records for all nine modes, including map, timestamps, outcome, final score, kills, deaths, XP and optional saved replay reference.
- Zombies records include the Quarantine Yard map ID, modifier, wave and survival time; completion guards prevent duplicate entries.
- Incomplete exits remain in their separate profile counter and never appear as completed wins/losses or award completion XP/replay records.
- Save migration and write normalization enforce a 20-record history cap and remove stale replay references after replay deletion/cleanup.
- Added a searchable, mode-filterable Match History menu with per-record details, accessible statuses, empty states and guarded replay opening.
- GitHub Actions run `50524311642` passed Node.js 20 syntax validation and 395/395 tests.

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

## Stage 22 verification update
- Added controller/audio settings regression tests covering persistence, bounds, remapping, dead-zone behavior, listener cleanup and missing-browser-audio fallback.
- Corrected a test-only signed-zero assertion after the first expanded run; GitHub Actions run 50420931723 passed all 22 tests and repository-wide syntax validation on commit 27a45838d6da8e3a3b0bd5612f728f178c3e34bd.

## Stage 22 verification update
- Added focused DOM-reference and weapon-catalog integrity tests; The earlier 16-test source suite passed in GitHub Actions run 50420661582 on commit 17a7fdbb9e29881770994f9d1f26ad559d1f811a.
- Recorded outstanding release blockers: 45-weapon target not met, operator selection unavailable, and GAME CODE all-source text export exists with clipboard and .txt fallback; individual-file viewing/copy and ZIP packaging remain unimplemented. Browser/controller/device/live-host QA remains outstanding.

## 2.1.0 — Stage 22 verification infrastructure
- Added Node.js 20 syntax and core-integrity test commands.
- Added automated checks for save recovery/migration, graphics settings, XP progression, map catalog structure, source manifest, HTML IDs and relative imports.
- Added GitHub Actions verification workflow; Node.js 20 syntax and all 14 core-integrity tests passed in run 50420210238.
- Updated in-game version/stage prompts and corrected the unavailable operator customization notice.

## 2.1.0 — Stage 21 Performance
- Reduced AI line-of-sight allocations with scalar AABB intersection and reusable agent vectors.
- Reused one combat target-candidate list per update and added squared-distance filtering.
- Consolidated Zombies startup navigation rebuilding and throttled HUD DOM refresh while preserving frame-updated simulation.
- Added read-only rolling frame/update/render-submission diagnostics and Three.js draw-call/triangle/geometry/texture counters.
- Added `PERFORMANCE_REPORT.md`; real browser/GPU/device benchmarks remain deferred to Stage 22.

## 2.0.0 — Stage 20 Saving and Settings
- Added last-known-good save backups, malformed/unsupported save preservation, automatic backup restoration and downloadable recovery source.
- Kept save schema v3 and legacy migration while normalizing malformed nested collections and reporting failed storage writes.
- Added persistent Low/Balanced/High renderer quality with live pixel-ratio and shadow-map application.
- Added persistent controller inverted vertical look; retained existing audio and controller settings.
- Added `SETTINGS_AND_SAVES.md`; browser/GPU/controller QA remains deferred to Stage 22.

## 1.9.0 — Stage 19 HUD and Interface
- Added contextual mode identity and a bounded combat event feed.
- Added priority announcements for deployment, Zombie waves, special hostiles and Warden events.
- Improved responsive HUD styling, reduced-motion support, keyboard focus visibility and targeted screen-reader announcements.
- Updated menu version/stage information and corrected outdated AI status text.
- Source and isolated UI tests passed; browser/accessibility/controller QA remains deferred to Stage 22.

## 1.8.0 — Stage 18 Audio
- Added `audio-system.js`, a shared browser-native Web Audio engine with gesture-based unlock, AudioContext/WebKit fallback, safe silent degradation and no external audio-file dependency.
- Added 31 original synthesized sound presets and eight weapon-specific firing tones.
- Integrated menu navigation, firing, empty magazine, reload, weapon switching, footsteps, sprint cadence, jump, landing, AI fire/hit, player damage and elimination cues.
- Added Zombie growl/contact, Runner surge, Brute impact, Screamer pulse, Warden arrival/phase/warning/shockwave/defeat, wave start/clear, equipment, purchase, barricade and match-result audio.
- Added smoothed procedural ambience for menu, combat, Zombies and paused scenes, with stereo panning for opponent fire/damage cues.
- Added persistent Master Volume, Sound Effects, Environment Ambience and Mute controls plus a weapon-sound preview in Settings.
- Replaced the missing optional menu MP3 lookup with local synthesized ambience; no audio download is needed.
- Added `AUDIO_SYSTEM.md` and updated `sound_direction.md`.
- V8 syntax and mocked-Web-Audio tests passed for all 31 presets, all eight weapon profiles, settings persistence/clamping, mute/unmute and scene transitions. Browser speaker output and autoplay behavior remain deferred to Stage 22.

## 1.7.0 — Stage 17 Graphics and Realism
- Added detailed procedural multiplayer operator models with helmets/visors, layered armor, team identifiers, load-bearing equipment, segmented limbs, boots and a fictional energy-rifle prop.
- Added richer regular and special Zombie models with layered clothing, torso straps, segmented limbs and preserved Runner/Brute/Screamer/Warden silhouettes.
- Added speed-aware limb gait animation for AI operators and Zombies; stationary and stunned characters settle.
- Added subtle procedural concrete, metal and fabric textures, industrial arena trim, support ribs, lamp housings and emissive fixtures across all multiplayer maps and Quarantine Yard.
- Upgraded renderer color handling to ACES filmic tone mapping, sRGB output and soft PCF shadows; tuned directional shadow bias/camera range.
- Improved gameplay status/position HUD contrast.
- Added explicit per-character material ownership and disposal to avoid material accumulation during respawns.
- Added `visual-system.js` and `VISUAL_UPGRADES.md`.
- Isolated model-construction and gait tests passed; JavaScript syntax and static integration checks passed. Browser rendering, GPU performance, collision playthrough, controller hardware and live-host verification remain deferred to Stage 22.

## 1.6.0 — Stage 16 Player Progression
- Added shared cumulative XP progression across multiplayer modes and Zombies.
- Added derived player levels from 1 to 50, with a rising XP curve and carryover when one match crosses multiple levels.
- Added eight operator ranks: Recruit, Field Operative, Specialist, Veteran, Elite, Vanguard, Commander and Apex.
- Added weapon milestone unlocks: VECTOR PULSE at Level 3, BREAKER SHOT at Level 5 and SENTINEL RAIL at Level 8.
- Added Gunsmith milestone unlocks: Flux Optic at Level 2, Expanded Cell at Level 4, Pulse Capacitor at Level 6 and Quick-Cycle Module at Level 7.
- Added rank milestone achievements from Level 5 through Level 50.
- Locked weapons and attachments are filtered from Gunsmith/loadout selection and rejected by save actions; starter equipment and existing customized configurations are preserved.
- Player Profile now displays rank, level, XP progress, upcoming unlocks, unlocked arsenal, Gunsmith options and achievements.
- Match results now report XP earned, resulting rank/level, level-up status and newly earned rewards.
- Save schema remains v3; old XP and existing saved loadouts/builds are preserved.
- Added `progression-system.js` and `PLAYER_PROGRESSION.md`.
- Isolated progression, migration, unlock and integration tests passed. Browser UI, localStorage, controller and live-host verification remain deferred to Stage 22.

## 1.5.0 — Stage 15 Special Zombies and Warden Boss
- Added Runner from Wave 3: lower durability, faster pursuit and periodic speed surges.
- Added Brute from Wave 4: high durability, slower movement, stronger impact and armored silhouette.
- Added Screamer from Wave 6: visible support pulse that increases nearby hostile movement speed temporarily.
- Added THE WARDEN as the final scheduled spawn every fifth wave, beginning in Wave 5.
- Added three health-driven boss phases with increasing pursuit speed and phase-specific shockwave radius/damage.
- Added visible ground warning ring and HUD telegraph before Warden shockwaves; attacks can be evaded by moving outside the displayed radius.
- Added Warden health/phase panel, special-hostile alerts, bonus point rewards, additional XP and lifetime profile counters for special kills/boss defeats.
- Save schema v3 remains compatible; new profile counters default to zero for older saves.
- Added `zombie-specials.js` and `ZOMBIE_SPECIALS.md`.
- Isolated archetype, boss phase, telegraph, hit/miss, wave regression and save tests passed. Browser gameplay, actual AI behavior, boss balance, controller hardware, live deployment and performance remain deferred to Stage 22.

## 1.4.0 — Stage 14 Zombies Progression
- Added run-scoped points economy: 750 starting points, 100 per elimination, +25 headshot bonus and 200 + 25 per cleared wave.
- Added physical wall-buy stations for VECTOR PULSE (900), BREAKER SHOT (1,100), LONGWATCH DMR (1,400) and SENTINEL RAIL (1,800). Purchases change the active run's primary weapon and can be bought once per station each run.
- Added 450-point ammo resupply to refill both primary and secondary weapons.
- Added CENTRAL ACCESS and RESEARCH WING optional route gates (1,200 / 1,800 points) with collider removal and live A* navigation rebuild.
- Added three four-board physical barricades. Hostiles can damage barricades while the operator is nearby; each board can be repaired for 100 points. Board meshes and collision boxes update on damage/repair.
- Added keyboard E and controller X contextual interactions, points balance and nearby station/gate/barricade prompts.
- Added run economy to Zombies results and lifetime profile counters for points earned, wall buys, route unlocks and barricade repairs. Save schema v3 remains compatible.
- Added `zombie-progression.js` and `ZOMBIE_PROGRESSION.md`.
- Isolated economy and save-counter tests passed; browser gameplay, physical controller, rendered collision, live-host and performance QA remain deferred to Stage 22.

## 1.3.0 — Stage 13 Zombies Foundation
- Added a dedicated Quarantine Yard survival arena with containment lanes, barricades, quarantine cells, central containment core and alarm lighting.
- Added `zombie-system.js` with escalating endless waves, timed intermissions, spawn pacing, active-hostile caps and wave-scaled enemy health, speed and damage.
- Added original non-graphic zombie models and AI pursuit using the existing navigation grid, including pursuit around blocked sight lines.
- Added player weapon damage/head-hit logic, hostile health bars, eliminations, contact damage and survival-run end flow.
- Added Zombies-specific Recon Pulse, Signal Disruptor, Arc Charge and Pulse Mine effects.
- Added a dedicated wave/survival HUD, Zombies deployment option, results/rematch flow and persistent eliminations, highest wave, matches and deaths.
- Added `ZOMBIES_BASE.md`; preserved save schema v3 with backward-compatible statistics defaults.
- Isolated wave-state tests and source integration checks passed; browser, controller, balance, live-host and performance QA remain deferred to Stage 22.

## 1.2.0 — Stage 12 Loadouts, Equipment and Perks
- Added three saved Alpha/Bravo/Charlie loadouts with primary/secondary weapons, tactical/lethal equipment and three perk slots.
- Added WEAPONS panel loadout editor with automatic saving, active-profile selection and controller-compatible focus.
- Added primary/secondary weapon switching while preserving Gun Game's independent tier ladder.
- Added Recon Pulse, Signal Disruptor, Arc Charge and Pulse Mine with life-based charges and respawn/round replenishment.
- Added Mobility, Fortified, Quick Hands and Scavenger with gameplay effects.
- Added keyboard G/F and controller LB/RB actions; retained Y/Q weapon switching and remapping.
- Upgraded save schema to v3 with backward-compatible v1/v2 migration and Gunsmith integration.
- Added `loadout-system.js` and `LOADOUTS_AND_EQUIPMENT.md`. Source and isolated tests passed; browser/controller runtime QA remains deferred to Stage 22.

## 1.1.0 — Stage 11 Map Development
- Added ten original multiplayer arenas: Dustline Outpost, Floodgate, Blacksite 09, Iron Foundry, North Overpass, Redstone Quarry, Grey Harbor, Skyline Relay, Coldwatch Observatory and Echo Scrapyard; preserved Training Compound as a separate environment.
- Added map selection to PLAY with controller navigation, map-specific collision, cover, landmarks, spawns and AI patrol routes.
- Integrated per-map Search and Destroy sites and Domination, Hardpoint and King of the Hill objective locations.
- Added map rebuild cleanup and clear-ground placement for objective/site points.
- Added `map-system.js` and `MAP_DATABASE.md`. Source/data verification passed; browser/controller runtime verification remains deferred to Stage 22.

## 1.0.0 — Stage 10 Search and Destroy + Gun Game
- Added round-based Search and Destroy with alternating attacker/defender sides, one-life rounds, two plant sites, hold-to-plant/defuse, bomb countdown, elimination and round-timer outcomes, and first-to-four match victory.
- Added AI objective routing and planted-site response, round transitions, round score HUD, results and persistent mode statistics.
- Added Gun Game with eight distinct fictional weapon profiles, five AI rivals, elimination-based tier advancement, AI progression, final-tier melee, tier lockout, timed fallback and results.
- Extended save migration and player profile counters; added both modes to the PLAY menu.
- Added `round-modes.js` and `ROUND_MODES.md`. Isolated rule tests passed; browser and controller runtime verification remains deferred to Stage 22.

## 0.9.0 — Stage 9 Objective Modes
- Added Domination, Hardpoint, Kill Confirmed and King of the Hill deployments.
- Added solo 3v3 BLUE-vs-RED matches, objective-specific scoring, timers, capture/hold rules, rotating hardpoint and visible collectible/deniable tags.
- Added AI patrol routing toward objectives and tags, 3D objective markers, objective HUD, results/rematch and persistent objective match statistics.
- Added objective mode and game-mode status documentation. Browser runtime verification remains deferred to Stage 22.

# Changelog

## 0.8.0 — Stage 8 Team Deathmatch
- Added Team Deathmatch deployment alongside Training and Free-For-All.
- Added a 3v3 local match with two BLUE AI teammates and three RED opponents.
- Added team-aware AI target selection, same-team target exclusion and player friendly-fire protection.
- Added team-colored character identifiers, BLUE/RED scoring, player/AI kill attribution, respawns and 30-point/four-minute/draw match rules.
- Added team HUD, results, same-mode rematch, controller navigation and saved team match/win/loss/draw statistics.
- Added Player Profile team stats and `TEAM_DEATHMATCH.md`. Browser runtime verification is deferred to Stage 22.

## 0.7.0 — Stage 7 Free-For-All
- Added Training and Free-For-All deployment selection.
- Integrated four AI rivals with patrol, perception, target selection, rival-vs-rival engagements, health and respawns.
- Added obstruction-aware player hit detection, fictional weapon damage, player health and respawns.
- Added four-minute/20-elimination match rules, FFA HUD, results, rematch and profile stat persistence.
- Added backward-compatible death statistic and `FFA_MODE.md`. Browser runtime verification is deferred to Stage 22.

## 0.6.0 — Stage 6 AI architecture
- Added modular AI state, perception, A* navigation and agent management.
- Added LOS occlusion, patrol/investigate/engage/disabled states, bounded investigation, target resolver, lifecycle events and snapshots.


## 2.1.0 — Stage 23 release preparation
- Added release-readiness documentation and a CI-gated source archive workflow.
- No public release, version bump or production deployment is included in this preparation checkpoint.

- Added regression coverage for release workflow CI gating, artifact retention, non-deployment behavior and documented release blockers. Stage 23 CI passed 63/63 tests.

- Built and inspected the `2.1.0-rc.1` source candidate archive through GitHub Actions; both ZIP layers passed integrity checks and the source archive contains 75 files.

## Unreleased — Stage 24 Zombies records

- Added persistent per-run Zombies match records with wave, kills, survival time, points earned/spent, purchases, route unlocks, barricade repairs, special eliminations, and boss defeats.
- Added personal-best tracking for kills, survival time, points earned, and highest wave; the match results screen now displays the best kill and survival records.
- Bounded local match history to the latest 20 runs and added regression coverage.


## Unreleased — Stage 56 accessibility
- Added persistent color-vision filters, high-contrast UI/focus, scalable interface and subtitle text, subtitle background/contrast controls, reduced UI motion and reduced first-person look sensitivity.
- Added independent master, effects, environment, music and dialogue audio channels and corresponding settings.
- Added accessibility regression coverage and `ACCESSIBILITY_STATUS.md`; documented color-filter approximation and missing authored music/dialogue content.


## Unreleased — Stage 57 accessible HUD
- Added semantic progress bars and live numeric progress values to player/boss health and training progress.
- Made Blue/Red team identity explicit in objective score text and added automated accessibility regression checks.


## Unreleased — Stage 58 accessible dialogs
- Added reusable modal focus entry, Tab/Shift+Tab containment, Escape close/cancel actions and focus restoration across major modal overlays.
- Added regression tests for dialog focus behavior and modal semantics.


## Unreleased — Stage 59 accessible navigation
- Added accessible selected-menu state, fallback labels for dynamic controls and filtered panel focus order.
- Improved keyboard/controller navigation, radio/checkbox/range activation and reduced-motion-aware scrolling.


## Unreleased — Stage 60 gameplay accessibility
- Added dynamic keyboard/Xbox gameplay and training control prompts, live status announcements and safer controller disconnect/reconnect handling.
- Applied accessible text scaling, high contrast and reduced-motion preferences to gameplay/training/replay overlays.

## Unreleased — Stage 92 AI connector traversal validation

- Added full Foundry AI lift round-trip regression coverage and corrected upper landing geometry to align the platform exit.
- Fixed AI lift coordinator completion cleanup to restore patrol state and release all traversal ownership/navigation references.
- Verified with GitHub Actions: 534/534 automated tests passed.

## Unreleased — Stage 93 connector route lifecycle

- Sequencer now releases live agent, graph and adapter references after route completion, including same-level routes.
- Added map-specific adapter isolation and connector-free map fallback regression coverage.
- GitHub Actions passed syntax validation and 535/535 automated tests.

## Unreleased — Stage 94 connector graph hardening

- Tightened connector definition and update validation; malformed IDs, costs, points and flags are rejected without mutating graph state.
- Graph revision now reflects travel-cost, direction and connector-kind changes, ensuring traversal plans re-evaluate when routing behavior changes.
- Added immutability and mutation regression coverage. CI passed 538/538 automated tests.

## Unreleased — Stage 95 connector recovery diagnostics

- Added explicit blocked reasons for connector adapter failures, blocked results, invalid statuses and unavailable routes.
- Added safe replan/recovery coverage for blocked physical connectors, preserving actor ownership and avoiding unsafe adapter detachment.
- GitHub Actions passed syntax validation and 540/540 automated tests.

## Unreleased — Stage 96 lift clearance and rider support

- Added shared lift shaft occupancy and platform support checks. Occupancy includes a safety margin; rider carry requires actual support on the platform surface.
- Added Blacksite/Foundry landing alignment, overlap and height regression tests.
- GitHub Actions passed syntax validation and 543/543 automated tests.

## Unreleased — Stage 97 lift replay event integrity

- Lift replay now filters events by connector ID and validated payloads, then applies events in stable chronological order, even when the source array is out of order.
- Added reverse-seek, malformed event and cross-lift isolation tests.
- GitHub Actions passed syntax validation and 545/545 automated tests.

## Unreleased — Stage 98 lift collider and navigation synchronization

- Centralized platform transform and dynamic collider refresh with validated ordering and invalid-position rejection.
- Live and replay lift updates now share the same collider synchronization path.
- Added both-map navigation-clearance and synchronization tests. CI passed 548/548 tests.

## Unreleased — Stage 99 lift state resilience

- Lift updates now accept only explicit boolean occupancy blocking and safely ignore malformed options/delta values.
- Added reset recovery coverage from bottom, mid-travel, top, blocked and replay-restored states for both authored lifts.
- GitHub Actions passed syntax validation and 550/550 automated tests.

## Unreleased — Stage 100 connector lifecycle integration

- Centralized sequencer/coordinator reset across map rebuild, match reset and actor removal.
- Actor removal releases AI traversal state without abruptly resetting a physical lift that may still be occupied; map/match reset safely resets the lift and collider.
- GitHub Actions passed syntax validation and 550/550 automated tests.

## Unreleased — Stage 101 upper landing clearance correction

- AI agents in approach-upper and upper-dwell states now wait at the upper landing when shaft occupancy interrupts traversal instead of being sent to the lower call point.
- Added upper-state staging regression coverage. CI passed 550/550 automated tests.

## Unreleased — Stage 102 coordinator startup atomicity

- AI lift startup now validates finite actor coordinates and successful external-goal assignment before acquiring coordinator ownership.
- Failed startup leaves coordinator and actor movement state unchanged.
- GitHub Actions passed syntax validation and 551/551 automated tests.

## Stages 113–122 — Runtime and verification hardening
- Hardened responsive renderer sizing, frame timing and pixel ratio; added WebGL recovery, hidden-tab suspension, reduced-motion handling and cleanup.
- Hardened malformed Gamepad input and stale controller disconnect handling.
- Expanded local and live production browser QA to 31 passing checks each; retained failure screenshots and audited project export coverage.


## Stages 123–132 — Local release diagnostics
- Added a non-destructive browser capability report to Game Information, covering WebGL, viewport, storage, Gamepad API, haptic exposure, accessibility preferences, keyboard and Web Audio API.
- Added explicit manual-review markers for physical controller/vibration and screen-reader validation; diagnostic output cannot claim release certification.
- Added automated and browser QA coverage and included diagnostics source/tests/docs in GAME CODE export.
\n\n## Unreleased — Stages 133–142\n- Added strict release evidence validation for Worker traffic, source commit provenance, local and production browser QA, artifact manifests, checksums and manual release gates.\n- Added a source manifest and archive checksum audit to the release-candidate workflow.\n- Recorded Cloudflare version 670 as the latest observed 100%-traffic Worker version; source Git SHA provenance remains unknown.\n

## Unreleased — Stages 173–182 ✔
- Objective modes continue processing valid AI participants during temporary missing player-position frames, including Domination capture, Hardpoint/King of the Hill scoring and Kill Confirmed tag collection.
- Player and AI coordinates are isolated in per-update snapshots; malformed participant/state accessors and hostile collections are contained.
- Participant processing accepts up to 64 unique AI records per update with a bounded scan; duplicate IDs do not consume unique participant capacity.
- GitHub Actions [50551732900](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50551732900): syntax passed; 633/633 tests passed.
- Browser QA [50551733001](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50551733001): 32 local checks and 31 live Worker checks passed; 211-file source evidence audit passed.
- No Cloudflare production deployment was performed.


## Stages 373–382 — replay environment restoration (verified)
- Replay weather now restores deterministic initial map state before the first recorded event and after backward seeks, resolves equal-time events by stable sequence, and scopes lightning to valid events for the active map.
- Replay rendering no longer falls back to advancing live weather simulation.
- Map lighting baselines are captured and restored when seeking before the first recorded lighting event; equal-time lighting events resolve deterministically.
- Replay weather frame snapshots are immutable and baseline reset clears transition scheduling state.
- Added regression coverage for replay weather and lighting restoration, event ordering, lightning validation and range integration.
- Automated verification: 797 passed, 0 failed, 0 skipped (run 50567560559).
- Browser QA for the latest source commit remains pending (run 50567560500); no production deployment was performed.


## Stages 383–392 — indexed replay environment and startup hardening
- Split weather state, lighting state and lightning events into dedicated immutable replay index buckets.
- Added binary-search reconstruction for weather and lighting state timelines and bounded lightning flash windows.
- Made resolved lighting frames immutable and integrated the separate event streams into replay rendering.
- Added large replay timeline regression tests for 12k weather/lighting states and 3k/2k lightning events.
- Fixed Escape navigation from focused native menu controls.
- Added explicit application boot readiness diagnostics and a browser acceptance assertion for successful gameplay range initialization.
- Fixed the startup temporal-dead-zone bug in lighting baseline capture.
- Verification: **804 automated tests passed**; **33 local** and **32 live Worker** browser checks passed; release evidence audit passed for **218 tracked source files**.
- No production deployment was performed.


## Stages 393–402 — indexed replay performance and deterministic seeks
- Added immutable per-entity replay event indexes for controls, destructible props, lifts and Relay terminal events.
- Added safe per-entity stream lookup and shared upper-bound binary search.
- Removed per-frame filter/map/sort allocations from indexed lift replay; cached lift motion checkpoints for repeatable forward and reverse seeks.
- Reconstructed destructible props from latest per-prop absolute state snapshots instead of replaying every earlier event on every frame.
- Optimized Relay terminal replay to resolve the latest start/completion pair from its indexed event stream.
- Added cached Harbor crane transition checkpoints and binary-search map-control reconstruction.
- Added regression tests for immutable indexes, map isolation, event caps, stable ordering, reverse seeking and checkpoint reuse.
- Verification: **813 automated tests passed**, **33 local browser checks** and **32 live Worker checks** passed; no uncaught browser exceptions or failed local asset requests; evidence audit passed for **218 tracked source files**.
- Source commit: [9ce548b9e46b29cfe4d1bdd4cb77ab20979bd500](https://github.com/LilLeeFR/Operation-Zero/commit/9ce548b9e46b29cfe4d1bdd4cb77ab20979bd500).
- Automated run: [50569812950](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50569812950). Browser run: [50569812851](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50569812851).
- No production deployment was performed.


## Stages 403–412 — accessible modal focus and replay-viewer correction
- Fixed replay viewer visibility: hidden by default, shown only when explicitly opened, with responsive scroll-safe panel styling.
- Expanded accessible modal focus candidates and excluded disabled, hidden, inert, aria-hidden and negative-tabindex controls.
- Validated preferred initial focus and added programmatic focus containment.
- Added nested modal focus handoff and restoration, plus symmetric focusin listener cleanup.
- Added regression tests for hidden descendants, invalid initial focus, focus escape, nested dialog restoration and modal visibility.
- Verification: **823 automated tests passed**, **33 local browser checks** and **32 live Worker checks** passed; no uncaught browser exceptions or failed local asset requests; evidence audit passed for **218 tracked source files**.
- Source commit: [7dc6067b8969ed53e541b8f9369e3069da492f62](https://github.com/LilLeeFR/Operation-Zero/commit/7dc6067b8969ed53e541b8f9369e3069da492f62).
- Automated run: [50570500586](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50570500586). Browser run: [50570500566](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50570500566).
- No production deployment was performed.


## Stages 413–422 — device lifecycle, motion preferences and platform accessibility
- Neutralized gamepad inputs across page visibility transitions and prevented hidden-page polling from processing or repeatedly emitting input resets.
- Reset gamepad button-edge/navigation history on resume and made visibility listener lifecycle idempotent.
- Integrated operating-system reduced-motion preference into live first-person camera sensitivity.
- Added viewport-fit=cover, safe-area-aware UI/HUD spacing, dynamic viewport height and 44px coarse-pointer controls.
- Added forced-colors support for UI controls, HUDs, reticle and keyboard focus.
- Added controller, motion preference, mobile layout and forced-colors regression coverage plus Playwright forced-colors acceptance.
- Verification: **834 automated tests passed**, **34 local browser checks** and **33 live Worker checks** passed; no uncaught browser exceptions or failed local asset requests; evidence audit passed for **218 tracked source files**.
- Source implementation: [12392f924608dc2d667e69b608bb6a756fa896ac](https://github.com/LilLeeFR/Operation-Zero/commit/12392f924608dc2d667e69b608bb6a756fa896ac). Main-branch evidence audit: [b6645c6c3e1ef838d640b05a6e9f298289477882](https://github.com/LilLeeFR/Operation-Zero/commit/b6645c6c3e1ef838d640b05a6e9f298289477882).
- Automated run: [50571441694](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50571441694). Browser run: [50571441666](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50571441666). Browser artifact: [17343218470](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50571441666/artifacts/17343218470).
- No production deployment was performed as part of this batch.


## Stage 422 follow-up — checkpoint consistency and legacy Safari support
- Added a legacy MediaQueryList listener fallback for Safari implementations exposing `addListener/removeListener`, with tests for notification and cleanup.
- Tightened release-evidence validation so only an exact, explicitly allow-listed skipped check may be tolerated; unapproved skips and altered reasons remain failures.
- Fixed stale GAME INFORMATION checkpoint metadata so the live game reports Stage 422 complete and Stage 423 next; added a regression test that cross-checks the runtime checkpoint against PROJECT_STATUS.md.
- Verification [50571750573](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50571750573) passed **835 tests, 0 failures, 0 skipped**. Browser QA [50571750606](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50571750606) passed **34 local** and **33 live Worker** checks. Evidence artifact: [17343349202](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50571750606/artifacts/17343349202).
- Latest observed Cloudflare Worker version 863 receives 100% traffic, but its metadata does not identify a source Git SHA. No production deployment was initiated by this development batch; provenance remains unverified.


## Stages 423–432 — game landmarks, modal isolation and accessible input feedback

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

**Automated acceptance:** [GitHub Actions verification 50572439080](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50572439080) passed **842/842 tests**, zero failures and zero skips.

**Browser acceptance:** [Browser QA 50572438998](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50572438998) passed **35 local Chromium checks** and **34 live Cloudflare Worker checks**. The Axe audit now explicitly rejects region-landmark violations; main menu and settings accessibility audits passed. Browser checks covered desktop/tablet/phone layouts, forced-colors, WebGL restoration, keyboard navigation, simulated Xbox input, menu/settings persistence and Training/FFA/Zombies launch, pause, resume and exit. No uncaught browser exceptions or failed same-origin asset requests were recorded.

**Release evidence:** source manifest audit passed for **218 tracked files**. Evidence artifact: [17343099692](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50572438998/artifacts/17343099692).

**Cloudflare:** Worker version **870** is receiving **100%** of traffic. The deployed version metadata still does not expose a verifiable source Git SHA; live browser QA confirms runtime compatibility but does not establish exact source-to-deployment provenance.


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


## Stage 481 — acceptance and renderer precision
- Fixed the overflow-safe renderer average so standard finite inputs retain conventional sum/count precision.
- Updated checkpoint regression assertions to match the current Stage 480 implementation and Stage 481 acceptance state.
- Added sparse extreme-value regression coverage for average and even-sized median behavior.
- Verification: 869/869 tests; browser QA: 37 local and 36 live checks; 219-file release evidence audit passed.
