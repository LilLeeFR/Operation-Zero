# Operation Zero — Release Readiness

## Current release state
- Source version: 2.1.0 (no version bump or final release tag has been made).
- Stage: 23 — Release and deployment preparation.
- Latest verified baseline before this Stage 23 change: commit `b48220f5b19f2a07f866e08cd4179a04ea3760db`, GitHub Actions run [50431280093](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50431280093).
- Baseline CI: Node.js 20 syntax validation and 62 automated tests passed.
- No public GitHub Release has been created by this work.
- No new Cloudflare deployment is claimed.

## Release candidate packaging
The `.github/workflows/release-candidate.yml` workflow is manually triggerable and can also run for a `v*` tag. It first runs the same syntax and automated test suite as normal CI. Only after that succeeds does it create a ZIP of the repository source and upload it as a GitHub Actions artifact.

The workflow deliberately does not publish a GitHub Release, change DNS, or deploy the Cloudflare Worker. Those actions require an explicit final release decision after the release gates below are closed.

## Release gates — not yet satisfied
- [ ] GPU-enabled browser launch and full 3D gameplay smoke test.
- [ ] Physical Xbox controller connection, reconnection, remapping and vibration check.
- [ ] Screen-reader and keyboard-only accessibility review.
- [ ] Real-device performance and stability check on representative desktop and mobile hardware.
- [ ] Confirm the exact source commit intended for release matches the deployed Worker/site bundle.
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
