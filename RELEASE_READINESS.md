# Operation Zero — Release Readiness

## Current release state
- Source version: 2.1.0 (no version bump or final release tag has been made).
- Development checkpoint: Stage 142 is the latest implemented source stage; Stage 143 is next. Stage 133–142 CI verification passed: 587/587 automated tests, 32 local browser checks, 31 live Worker checks and a 207-file source manifest audit. The latest browser run also verified the current Worker version 681. Stage 23 release preparation now validates QA reports, generates a SHA-256 source manifest and verifies the ZIP checksum, but final release sign-off remains blocked by external gates.
- Latest automated verification: GitHub Actions run [50547314800](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50547314800) passed Node.js 20 syntax validation and 587/587 automated tests.
- Latest browser QA: run [50546195352](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50546195352) passed 32 checks against local source and 31 checks against the live Cloudflare Worker.
- Cloudflare API inspection observed Worker version 681 receiving 100% traffic in the latest deployment record. Deployment metadata did not expose a source Git SHA, so exact source-to-production provenance remains unknown. Stages 133–142 did not alter deployment or traffic.
- No public GitHub Release has been created by this work.

## Release candidate packaging
The `.github/workflows/release-candidate.yml` workflow is manually triggerable and runs when a `release-candidate/**` branch or `v*` tag is pushed. It first runs the same syntax and automated test suite as normal CI. Only after that succeeds does it create a ZIP of the repository source and upload it as a GitHub Actions artifact.

The workflow now validates local and production browser reports, hashes tracked source files, verifies archive checksums and records open physical/manual gates. It deliberately does not publish a GitHub Release, change DNS, or deploy the Cloudflare Worker. Those actions require an explicit final release decision after the release gates below are closed.

## Release gates — not yet satisfied
- [ ] GPU-enabled browser launch and full 3D gameplay smoke test.
- [ ] Physical Xbox controller connection, reconnection, remapping and vibration check.
- [ ] Screen-reader and keyboard-only accessibility review.
- [ ] Real-device performance and stability check on representative desktop and mobile hardware.
- [x] Confirm the latest successful Cloudflare GitHub build is tied to source commit `18ce2f4288f4ffa8e5b25a5052a193e45bf37abc` and the latest Worker deployment receives 100% traffic.
- [ ] Verify all current GAME CODE manifest paths are served by the intended production host.
- [ ] Confirm save/settings persistence and recovery in supported browsers.
- [ ] Review final release notes, version/tag and downloadable source archive.

## Automated checks already available
```sh
npm run verify
```
This runs repository-wide JavaScript syntax validation and the Node.js test suite. Passing automated checks is necessary but does not replace the external release gates.

## Deployment safety
- Keep the existing live Worker deployment unchanged during release preparation.
- Do not claim the Cloudflare Worker matches a source SHA unless deployment metadata or a reproducible bundle comparison establishes that link.
- Do not create a final public release while any required release gate remains unchecked.
- If a release candidate is packaged, retain its source commit SHA and CI run URL with the artifact.

## Current known limitations
Cloudflare Browser Rendering previously returned HTTP 429 and instructed waiting 78,594 seconds before retry; no retry was made. Prior Browser Rendering sessions also had WebGL disabled, so they cannot establish real GPU gameplay. Physical hardware, full assistive-technology behavior and representative device performance have not been tested here.


## Latest source verification
GitHub Actions run 50544909126 passed: 570/570 automated tests and Node.js 20 syntax validation. Browser QA run 50544909175 passed 31 local and 31 live-Worker checks, including responsive viewports, reduced motion, WebGL recovery, menus/settings/gameplay and source export. Physical-device and provenance gates remain open.

GitHub Actions run 50443020912 passed: 165/165 automated tests and Node.js 20 syntax validation for the Stage 46 gameplay changes. Earlier release-candidate archives are historical artifacts, not final releases; no public release or production deployment is claimed.


## Candidate archive produced
- Candidate branch `release-candidate/2.1.0-rc.1` at `f9f56dce9b24bc401daa9905c0a248a3996011cf` passed workflow run [50431767738](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50431767738).
- Artifact `operation-zero-source-f9f56dce9b24bc401daa9905c0a248a3996011cf` was uploaded (222,997 bytes) and downloaded for inspection.
- Both the GitHub Actions artifact ZIP and the nested source ZIP passed integrity checks; source archive contains 75 files.
- The artifact is a release candidate only. All unchecked external gates above remain blockers to a final release.


## Latest candidate 2.1.0-rc.2
- Branch `release-candidate/2.1.0-rc.2`, commit `200768b301da637d222339712f37b8fd8e2d6c16`.
- Workflow [50432115275](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50432115275) passed: 63/63 tests, Node.js 20 syntax check, packaging and upload.
- Artifact `17286691507` downloaded and inspected; both ZIP layers passed integrity checks; source archive contains 75 files.
- Main verification [50431927936](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50431927936) also passed 63/63.
- No public release or Cloudflare deployment was performed. The repository does not contain Wrangler/Vite configuration or a build script, and Cloudflare deployment metadata does not identify the deployed source SHA. Reconstructing or overwriting the live Worker without its entrypoint/assets/bindings would be unsafe.


## Stage 56 accessibility status
- Persistent color-vision filter preferences, high-contrast UI, text/subtitle scaling, subtitle background/contrast, reduced UI motion and reduced live camera-look sensitivity are implemented.
- Independent audio channel controls and routing exist for music and dialogue, but authored content for those channels is not included.
- Color-vision filters are approximations, not validated corrections. No current camera-shake effect exists.
- Full WCAG/screen-reader, keyboard-only and representative device verification remain open; see `ACCESSIBILITY_STATUS.md`.


## Stage 57 HUD accessibility
- FFA, Zombies, Warden boss and training progress bars expose named progressbar semantics and live numeric values.
- Blue/Red team identity is explicitly present in score text; existing combat and Zombies announcements remain polite live regions.
- These source/automated checks do not establish full screen-reader usability or WCAG conformance.


## Stage 58 modal accessibility
- Major modal overlays are labelled as modal dialogs, move focus inside when opened, trap Tab/Shift+Tab, invoke a dialog-specific Escape action and restore focus after close.
- Keyboard focus behavior is automated-test covered; actual assistive-technology and physical-device behavior remains unverified.


## Stage 59 navigation accessibility
- Menu selection exposes aria-current; panel focus order excludes disabled, hidden, inert and non-rendered controls.
- Dynamic controls without labels receive readable fallback names. Keyboard arrows preserve text editing, and Xbox A/B navigation supports checkboxes, radios and range controls.
- Focus scrolling respects in-game and operating-system reduced-motion preferences. Keyboard/controller hardware verification remains external.


## Stage 60 gameplay accessibility
- Control prompts update for keyboard or Xbox controller, including sprint, jump, crouch and interaction.
- Controller disconnect/reconnect is announced; disconnect clears stale input and cancels remapping. Training prompts announce only changed lesson/status text; Zombies nearby-interaction instructions are labelled without repeated live announcements.
- Text scaling, high contrast and reduced-motion settings apply to live gameplay/training/replay overlays. Physical-device and screen-reader verification remain external.


## December 19, 2026 — Stages 103–112 and Stage 22/23 verification update
- Stages 103–112 were implemented in the existing game, including AI lift retry resilience, replay seek validation, save write read-back verification, keyboard navigation behavior, controller reconnect handling, Gamepad API failure recovery and connector frame-delta normalization.
- Automated verification: GitHub Actions [50543906069](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50543906069) passed Node.js syntax validation and 563/563 tests.
- Browser verification: [50543906011](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50543906011) passed 25 checks against the local repository and 25 checks against the live Cloudflare Worker. Coverage included Chromium WebGL via SwiftShader, all ten menu sections, source manifest/ZIP export, keyboard navigation, simulated Xbox A/B/D-pad input and disconnect, axe checks on menu/settings, settings persistence, and Training/FFA/Zombies launch/pause/resume/exit.
- The release-candidate workflow now repeats browser QA against the live Worker and packages separate local/production reports, a source ZIP, SHA-256 checksum and source/workflow metadata.
- Stage 22 is automated-browser verified, but not fully signed off: physical GPU/browser rendering, physical Xbox controller/reconnect/vibration, real screen-reader use, representative mobile/desktop performance and cross-browser persistence remain unverified.
- Stage 23 candidate packaging is implemented, but final release sign-off remains blocked until the outstanding Stage 22 hardware/accessibility checks and source-commit-to-Worker provenance are confirmed. No final public release has been created.


## December 19, 2026 — Stages 113–122 verification update
- Implemented responsive renderer sizing, safe viewport/pixel/frame normalization, WebGL context restoration, hidden-tab render suspension, reduced-motion menu behavior, controller malformed-input protection and stale disconnect isolation.
- Browser QA now sweeps desktop/tablet/phone orientations, checks reduced-motion state and forces WebGL context loss/restoration when supported. Failure screenshots are saved and uploaded with local and production reports.
- Automated verification [50544909126](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50544909126): 570/570 tests passed.
- Local and live Worker browser QA [50544909175](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50544909175): 31/31 checks passed in each environment.
- Cloudflare API reports Worker version 655 at 100% traffic, deployed at 2026-12-19T21:59:18Z. Version metadata does not expose a source Git SHA, so exact source-commit provenance remains unverified.
- Physical GPU/browser, real Xbox controller/reconnect/vibration, real screen-reader and representative-device checks remain outstanding. Stage 23 packaging is implemented; final public release and release sign-off remain outstanding.


## Stages 123–132 — local diagnostics
- Game Information now exposes RUN LOCAL DIAGNOSTICS. It reports browser WebGL, viewport, local storage, Gamepad API/haptic exposure, reduced-motion/forced-colors, keyboard and Web Audio API capabilities.
- Screen-reader review remains manual; the page does not infer assistive-technology use. Physical controller, vibration, GPU and cross-device persistence still require real-device verification.
- The diagnostic probe does not modify player save data and does not transmit collected data.


## Stage 143–152 release-candidate integrity
Implementation is complete in source. Automated verification passed 589/589 tests. Browser QA run 50547882123 was still running at the time of this checkpoint. Do not mark the release archive verified until the release-candidate workflow has actually generated the ZIP and its entry/content/checksum audit passed. Cloudflare source-SHA provenance and physical-device gates remain open.


## Final Stage 143–152 candidate verification
Verified candidate artifact ID 17333987581 was generated by workflow run 50548569338. It passed archive integrity and SHA-256 evidence checks. Automated tests passed 589/589 and browser QA passed 32 local plus 31 live Worker checks. Cloudflare source-SHA provenance and physical GPU/controller/accessibility/device gates remain open; no public release is claimed.


## Final Stage 143–152 candidate verification
Stage 143 gameplay hardening and Stages 144–152 release-integrity changes passed 594/594 automated tests. Browser QA passed 32 local and 31 live Worker checks; 209 tracked source files were audited. Verified candidate artifact ID 17334012830 was generated by workflow run 50549105222 and passed archive integrity and SHA-256 evidence checks. Cloudflare source-SHA provenance and physical GPU/controller/accessibility/device gates remain open; no public release is claimed.


## Stages 153–162 — objective-mode changes
Source changes and focused regression tests are committed. Do not treat this batch as verification-complete until the latest GitHub Actions syntax/test and browser QA runs pass. No production deployment was made. Existing hardware, accessibility and deployment provenance release gates remain open.


### Stages 153–162 verification update
Automated verification passed **607/607** in run 50550019444. Browser QA run 50550019415 remains queued behind an older in-progress browser job; production deployment was not attempted. Keep the browser QA gate open until that workflow passes.


## Stages 163–172 — objective-mode hardening
Source changes and regression tests are committed. The final expanded automated suite and browser QA must pass before the batch is considered verification-complete. No Cloudflare deployment was made. Hardware, assistive-technology, representative-device and deployment-provenance gates remain open.


## Stages 163–172 — verification outcome
The source batch passed 623/623 automated tests (run 50550738790), 32 local browser checks and 31 live Worker browser checks (run 50550738848), plus the 211-file source evidence audit. QA artifact 17334729110 was uploaded. No Cloudflare deployment was performed by this development pass. Current observed Worker version 710 has 100% traffic, but no Git SHA annotation; deployment provenance remains an open release gate.
