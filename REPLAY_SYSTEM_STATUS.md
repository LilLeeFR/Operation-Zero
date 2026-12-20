## Stages 363–372 — replay exit reconciliation and actor lifecycle safety

- **363:** introduced a normalized replay exit plan that distinguishes user exit, cinematic completion, cinematic skip and session replacement.
- **364:** added a single playback-validity guard requiring a usable replay record, non-empty samples, finite playback time and an owned actor map.
- **365:** centralized render-delta validation, rejecting duplicate, backward, non-finite and excessively large intervals before movement estimation.
- **366:** added a bounded, immutable playback-progress snapshot for timeline UI, including clamped elapsed time, start/end bounds, normalized fraction and completion state.
- **367:** added single-actor removal that relinquishes map ownership before attempting model disposal and reports disposal failure without retaining stale ownership.
- **368:** added batch actor disposal that drains the actor map first and continues disposing remaining models when one disposal callback throws.
- **369:** integrated batch disposal into replay teardown and single-actor removal into timeline actor reconciliation.
- **370:** completed match-ending cinematic cleanup by releasing weather visuals and environmental destruction state before presenting final results.
- **371:** guarded replay rendering and playback updates against invalid session state and routed movement estimation through the shared render-delta resolver.
- **372:** synchronized timeline rendering with the validated progress snapshot and added unit, source-integration and regression coverage for exit paths, disposal failure, progress bounds and frame validity.

Implementation and test commit: [5ecabbcbe6d2571610223d217f3c90633897b877](https://github.com/LilLeeFR/Operation-Zero/commit/5ecabbcbe6d2571610223d217f3c90633897b877).

Verification: [GitHub Actions 50567123463](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50567123463) — **788 passed, 0 failed, 0 skipped**. Browser QA: [50567123491](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50567123491) — **32 local and 31 live Worker checks passed**, with no uncaught browser exceptions or failed local asset requests. Release evidence audit passed for 218 tracked source files.

## Stages 353–362 — replay playback lifecycle and teardown hardening

- **353:** introduced one validated playback-session constructor shared by normal replay viewing and match-ending cinematics.
- **354:** normalized camera perspective values against the supported first-person, chase, tactical and cinematic modes, with safe fallback behavior.
- **355:** centralized playback-speed validation and bounded values to the supported safe range.
- **356:** added a validated replay timeline-bounds resolver that derives the start and end from saved replay metadata and samples.
- **357:** centralized seeking and restart reset behavior, clamping the requested time and clearing render-time and actor-position interpolation history.
- **358:** added an atomic actor-ownership transfer helper so teardown empties the replay actor collection before model disposal begins.
- **359:** reset the replay audio cursor on both active and already-cleared teardown paths, preventing stale cursor state from leaking into later playback.
- **360:** guarded replay audio dispatch so only finite, non-negative, strictly forward time intervals can emit recorded cues.
- **361:** bounded cinematic camera distance and height and normalized orbit direction at playback-session creation.
- **362:** integrated the shared lifecycle helpers into normal playback, cinematic startup, seeking, restart, audio dispatch and teardown; added unit and source-integration regression tests.

Source and regression-test commit: [98273a4ec24fe50c66e2599e6982d535285a49ca](https://github.com/LilLeeFR/Operation-Zero/commit/98273a4ec24fe50c66e2599e6982d535285a49ca).

Verification: [GitHub Actions 50566712684](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50566712684) — **779 passed, 0 failed, 0 skipped**. Browser QA: [50566712659](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50566712659) — **32 local and 31 live Worker checks passed**; no uncaught browser exceptions or failed local asset requests. Release evidence audit passed for 218 tracked source files.

## Stages 343–352 — replay event-index isolation and hardening

- **343:** indexed events are immutable snapshots rather than references to mutable source objects.
- **344:** nested event payload objects and arrays are copied and frozen within the replay payload bounds.
- **345:** later mutations to recorder/history source objects cannot silently alter indexed playback data.
- **346:** event type names are trimmed and canonicalized before subsystem routing.
- **347:** missing or invalid sequence numbers receive deterministic source-order fallbacks.
- **348:** map-scoped events are filtered against the replay's recorded map before subsystem dispatch.
- **349:** events beyond the recorded match duration are excluded from playback indexes.
- **350:** oversized inputs are bounded to the configured replay event retention limit before indexing.
- **351:** malformed events and invalid optional index configuration are handled safely.
- **352:** normal replay playback and match-ending cinematics both use the scoped immutable index; regression tests cover snapshot isolation, nested immutability, map/duration filtering, bounds, ordering and malformed inputs.
- Source commit: [91b46eeca1965c4a5018ce0900867bce110c4ca4](https://github.com/LilLeeFR/Operation-Zero/commit/91b46eeca1965c4a5018ce0900867bce110c4ca4).

# Replay System Status

## Stage 69 storage and accessibility hardening

- Replay storage usage is reported as an estimate in KiB, calculated from UTF-8 serialized bytes. The same byte convention is used for replay normalization, storage-budget preview and match storage.
- Retention and storage budget controls retain their consequence descriptions. Pinned records remain protected; pin/unpin no longer triggers silent deletion of other recordings and instead directs the player to preview cleanup.
- Manual cleanup displays the exact count and approximate space to be freed, then requires confirmation before deleting unpinned recordings. Cancel returns focus to the cleanup control; completion moves focus to the result status.
- Single replay deletion and clear-all continue to require confirmation, with pinned and unpinned consequences stated.
- Stage 69 verification: GitHub Actions run [50523042267](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50523042267), 365/365 automated tests passed. Browser storage quota behavior and assistive-technology interaction remain external QA.

## Current implementation

Stage 49 adds replay capture and persistence to supported match modes and Zombies.

- Capture starts with each supported match and is discarded when the player exits before match completion.
- Samples are collected at approximately 3 Hz and store compact actor transforms and state identifiers for the player and AI/Zombies.
- Each frame is capped at 12 actors. A rolling 450-frame window retains approximately the most recent 150 seconds of sampled movement.
- Events include match start/end, actor spawns, shots, eliminations, objective updates, Search and Destroy round results, Zombies wave starts and player-down events.
- Replay metadata stores mode, map, start time, duration, sample interval, timeline offset, truncation status and match result.
- Saved records are validated and normalized. Corrupted/unsupported entries are dropped, and save migration adds the replay history field without resetting existing progress.
- Storage is bounded to four recent replay records and approximately 850 KB total. Older records are removed first when the storage budget is exceeded.

## Data and integration

- Recorder and validation: replay-system.js
- Match lifecycle and actor/event capture: range.js
- Save migration and persistence: saves.js
- Automated coverage: tests/replay-system.test.js

The recorder advances from game update deltas and stops sampling while the match simulation is paused. Saved replays are exposed through the main-menu Replay Library and 3D playback viewer, with timeline seeking, playback speed, camera perspectives, replay management and cinematic integration.

## Verification

Latest verification for stages 343–352: GitHub Actions [50566204921](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50566204921) passed syntax validation and **770/770 automated tests**. Browser QA [50566204850](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50566204850) passed **32 local and 31 live Worker checks**; release evidence audit passed for 218 tracked source files. This does not establish physical-device controller behavior, complete assistive-technology validation or representative-device performance.

## Stage 50 playback and management

- Added a Replay Library in the main menu that lists saved records with mode, map, duration, event/sample counts, result and recorded kill/death totals.
- Added a 3D reconstruction viewer that interpolates saved actor transforms and uses the existing procedural operator/zombie models. It supports first-person, chase and tactical-overview camera perspectives.
- Added pause/resume, restart, timeline seek, 0.5× / 1× / 2× / 4× speed, event timeline, match summary, keyboard/Xbox controls, replay deletion and clear-all controls.
- Zombies replay reveals the Annex sectors, secrets and terminal structures so recorded positions can be reconstructed across the expanded environment.
- Replay-only models are disposed when playback exits. Empty or malformed records are rejected before playback.

GitHub Actions run [50445085803](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50445085803) passed Node.js 20 syntax validation and 188/188 automated tests.

Actual GPU/browser playback quality, physical-controller behavior and measured playback performance have not yet been verified.

## Stage 51 retention and cleanup controls

- Added persistent replay settings for retention count (1 / 2 / 4), storage budget (256 / 512 / 850 KB) and automatic cleanup.
- Added per-record pin/unpin controls. Pinned records are protected from automatic and manual cleanup; if protected records exceed the budget, the system reports the condition rather than deleting them.
- Added cleanup preview with removal count, estimated bytes freed and projected remaining records. Applying cleanup is a separate explicit action.
- Added storage report, delete-one and clear-all actions. Replay deletion and cleanup operate only on replay history and do not alter career statistics or match history.
- New replay saves automatically remove oldest eligible unpinned records when automatic cleanup is enabled. With automatic cleanup disabled, over-limit additions are rejected until the player applies cleanup.

GitHub Actions run [50445605962](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50445605962) passed Node.js 20 syntax validation and 199/199 automated tests.

## Stage 52 cinematic match endings

- Standard modes and Zombies can use the final recorded match segment for a short skippable ending sequence.
- Cinematics reconstruct saved actor transforms and existing character animations, with an orbiting camera treatment. Titles and camera distance/height vary by mode; Zombies has a distinct containment presentation.
- Match results and progression are saved before the cinematic starts. Skip or natural completion reveals the existing results screen; missing replay samples fall back directly to results.
- Keyboard and Xbox skip controls are connected. Audio scene transitions use the existing audio system.

GitHub Actions run [50445981228](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50445981228) passed Node.js 20 syntax validation and 207/207 automated tests.


## Stage 71 — match-history replay integrity
- Completed match history stores a replay ID only when the replay was actually retained. Save normalization clears references to replay records that are later deleted or evicted by retention cleanup.
- Match History rechecks the saved replay library before opening a referenced replay and displays an unavailable state instead of presenting a broken link.
- Verification: [GitHub Actions run 50524385750](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50524385750), 395/395 automated tests passed.


## Stage 76 — elimination attribution in replay events
- Standard combat elimination events now include a bounded attribution object: credited actor, qualifying assists, per-actor damage/hit/headshot totals, weapon identity and total recent damage.
- Replay payload sanitization now preserves nested JSON structures with bounded depth, object/array lengths, key/string lengths and finite numeric values. Empty or unsupported values are still discarded; this allows assist/contribution details to survive save normalization without accepting unbounded payloads.
- The replay recorder regression suite checks nested assist and contribution fields survive normalization and that empty nested values are dropped. Full match playback and browser rendering remain Stage 22 runtime QA.


## Stages 233–242 — replay timeline integrity and actor lifecycle

- Stage 233: replay sample timestamps are normalized to the supported duration window before playback.
- Stage 234: out-of-order replay samples are sorted and duplicate timestamps resolve deterministically to the last supplied frame.
- Stage 235: replay events are chronologically sorted, bounded, and clamped to the normalized replay duration so map-state reconstruction and event presentation process a consistent timeline.
- Stage 236: imported actor frames scan a bounded candidate window and continue past malformed actors instead of allowing invalid leading entries to consume the visible actor cap.
- Stage 237: duplicate actor IDs within one frame collapse to one actor, with the last valid actor snapshot winning.
- Stage 238: added a binary-search replay frame resolver to avoid scanning the full sample timeline on every playback frame.
- Stage 239: added reusable actor interpolation with shortest-path yaw rotation and finite timeline clamping.
- Stage 240: actor spawn/despawn visibility changes now occur at recorded frame boundaries rather than appearing early or lingering through an entire interpolation interval.
- Stage 241: playback disposes and removes replay-only 3D models as soon as those actors leave the current recorded frame, bounding live model resources to actors visible in the current frame.
- Stage 242: added regression coverage for timeline ordering, duplicate timestamps and actor IDs, duration consistency, position/rotation interpolation, spawn/despawn boundaries, and playback model disposal. Verification: [GitHub Actions 50561042197](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50561042197) passed syntax validation and 690/690 automated tests. Browser QA [50561042167](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50561042167) passed 32 local and 31 live Worker checks; 214 tracked source files audited. Artifact [17338439924](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50561042167/artifacts/17338439924). No production deployment was performed.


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


## Stages 373–382 — deterministic replay environment restoration (completed and verified)
- **373 — Weather baseline restoration:** replay seeking before the first recorded weather event now resets to the map's deterministic initial clear state and original weather settings instead of retaining a later weather state.
- **374 — Stable weather event ordering:** equal-timestamp weather-state events resolve by stable sequence, with input order used only as the fallback sequence.
- **375 — Map-scoped lightning:** replay lightning is restricted to the active map and rejects negative/future timestamps; flashes remain limited to their recorded short event window.
- **376 — No live weather fallback:** replay visuals no longer advance the live weather simulation when no earlier recorded state exists; they resolve the deterministic replay baseline instead.
- **377 — Map lighting baseline capture:** each map captures its initial validated lighting snapshot after map-specific atmosphere and sun setup.
- **378 — Lighting baseline seek restoration:** replay seeks before the first lighting event restore the captured map baseline, preventing later lighting from leaking backwards across the timeline.
- **379 — Stable lighting event ordering:** equal-timestamp lighting snapshots resolve by stable event sequence.
- **380 — Lighting lightning validation:** lighting replay rejects negative and future lightning timestamps and keeps flashes map-scoped.
- **381 — Immutable replay weather frames:** replay weather state snapshots are frozen; baseline reset also clears transition scheduling sequence and next-change time.
- **382 — Regression coverage:** expanded weather, lighting and range integration tests for baseline restoration, backward seeking, tie ordering, lightning isolation, invalid timestamps, immutable snapshots and the absence of live simulation fallback.

Implementation commits: [8072d35](https://github.com/LilLeeFR/Operation-Zero/commit/8072d350b05306eb5b420139040c02392965771c), [9496910](https://github.com/LilLeeFR/Operation-Zero/commit/9496910699f454196a36e9260273d9d0dc4bb9a8), [cfd04e7](https://github.com/LilLeeFR/Operation-Zero/commit/cfd04e715a4bcb09176bf0558f52bad71719901e), [66aa9e7](https://github.com/LilLeeFR/Operation-Zero/commit/66aa9e7e3aced68b571862b82ef5d82d7f21af58), [a6f48bb](https://github.com/LilLeeFR/Operation-Zero/commit/a6f48bbf8b5403ef36809e72308c93aa18c1c101), [85d7229](https://github.com/LilLeeFR/Operation-Zero/commit/85d722951532ed5a7f129f398770ffb1c0d6025c).

**Automated acceptance:** [GitHub Actions run 50567560559](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50567560559) passed **797 tests, 0 failures, 0 skipped**. **Browser acceptance remains pending** on run 50567560500; no browser result is claimed for this source commit. No production deployment was performed.


## Stages 373–382 — replay environment restoration (completed and verified)
- **373:** weather replay resets to its deterministic initial clear baseline when seeking before the first recorded weather event.
- **374:** equal-time weather-state events resolve by stable sequence.
- **375:** replay lightning is restricted to the active map and rejects negative/future timestamps.
- **376:** replay rendering no longer advances the live weather simulation as a fallback.
- **377:** each map captures its initial validated lighting baseline after map-specific atmosphere setup.
- **378:** replay seeks before the first lighting event restore the captured map baseline.
- **379:** equal-time lighting snapshots resolve by stable sequence.
- **380:** lighting replay validates map-scoped lightning and event timestamps.
- **381:** replay weather frames are immutable; baseline reset clears transition scheduling state.
- **382:** added weather, lighting and range regression coverage for backward seeks, baseline restoration, event ordering and lightning validation.

## Stages 383–392 — indexed replay environment and startup acceptance (completed and verified)
- **383:** separated weather-state, lighting-state and lightning events into distinct immutable replay index buckets.
- **384:** routed lightning into a dedicated chronological bucket instead of mixing it into weather and lighting state streams.
- **385:** weather replay uses an upper-bound binary search to find the latest valid state at or before the requested time.
- **386:** weather replay uses a bounded binary-search window for lightning flashes rather than scanning all weather events.
- **387:** lighting replay uses binary search for the latest valid map-specific lighting snapshot.
- **388:** lighting replay resolves the lightning window through the dedicated indexed lightning bucket.
- **389:** resolved lighting frames are immutable snapshots.
- **390:** integrated the separate typed event streams into live replay rendering while retaining deterministic baseline fallback and direct resolver compatibility.
- **391:** added large-timeline regression tests with 12,000 weather states, 3,000 weather lightning events, 12,000 lighting states and 2,000 lightning events.
- **392:** fixed Escape navigation when native menu controls have focus; added explicit boot readiness diagnostics; fixed a temporal-dead-zone startup failure by capturing lighting baseline map identity from the already initialized active map.

Source commits: [7a7ae77](https://github.com/LilLeeFR/Operation-Zero/commit/7a7ae775c30954c83c42073b5a8d43514ae2b8ae), [eb93036](https://github.com/LilLeeFR/Operation-Zero/commit/eb930369f16dfeb9c4150235c8871d0fdfa4cb9a), [50a8bea](https://github.com/LilLeeFR/Operation-Zero/commit/50a8beabfcc65940a352ad79c4cc73c898e6ab2a), [fe08601](https://github.com/LilLeeFR/Operation-Zero/commit/fe08601b131361a368a9dc6ed0e10bcd967f8551), [687021f](https://github.com/LilLeeFR/Operation-Zero/commit/687021ff54d01960b4c2048b262dc960d75316bb).

**Acceptance:** automated verification [50568584169](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50568584169) passed **804 tests, 0 failures, 0 skipped**. Browser QA [50568584096](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50568584096) passed **33 local checks** and **32 live Worker checks**. No uncaught browser exceptions or failed local asset requests. Release evidence audit passed for **218 tracked source files**. No production deployment was performed.


## Stages 393–402 — indexed map replay and deterministic seek caching (completed and verified)
- **393:** added immutable per-entity event streams for environment controls, destructible environment props, map lifts and Relay terminal events; exposed a shared upper-bound binary-search helper and safe stream lookup.
- **394:** routed map-lift reconstruction through its prefiltered per-lift stream, preserving stable event order and exact motion timing while avoiding per-frame filter/map/sort allocations.
- **395:** routed environmental damage through per-prop indexed streams and reconstructed each prop from its latest absolute state snapshot at or before the seek time; backward seeking resets to the correct earlier snapshot.
- **396:** optimized Relay terminal reconstruction to find the latest relevant start/completion event by binary search and reverse lookup.
- **397:** routed Harbor crane replay through the crane-specific control stream and added immutable transition checkpoints for deterministic forward/backward seeking.
- **398:** changed map-control replay to resolve the latest per-control event with binary search rather than scanning its full history each frame.
- **399:** added cached lift motion checkpoints built once per immutable event stream and lift speed; subsequent seeks binary-search the checkpoint timeline and integrate only the final segment.
- **400:** added regression coverage for per-entity index immutability, map isolation, retained event bounds, same-time ordering, backward seeks and cached checkpoint reuse.
- **401:** ran full Chromium browser acceptance locally and against the live Cloudflare Worker, including gameplay launch, menu navigation, settings, WebGL and controller checks.
- **402:** completed final syntax, core-integrity, automated and browser verification; updated release evidence and project tracking. No production deployment was performed.

Source implementation and regression commits culminate in [9ce548b9e46b29cfe4d1bdd4cb77ab20979bd500](https://github.com/LilLeeFR/Operation-Zero/commit/9ce548b9e46b29cfe4d1bdd4cb77ab20979bd500).

**Acceptance:** automated verification [50569812950](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50569812950) passed **813 tests, 0 failures, 0 skipped**. Browser QA [50569812851](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50569812851) passed **33 local checks** and **32 live Worker checks**. No uncaught browser exceptions or failed local asset requests; release evidence audit passed for **218 tracked source files**. Browser artifact: [17342508833](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50569812851/artifacts/17342508833).
