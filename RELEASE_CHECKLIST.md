# Release Checklist

## Current acceptance snapshot — Stage 483
- [x] Existing repository preserved; current source is on `main`.
- [x] 886/886 automated tests passed; zero failures and zero skips.
- [x] All six operators resolve distinct first-person accents and role-based material palettes.
- [x] Saved operator selection is passed into the first-person view model.
- [x] 53 local Chromium browser checks passed.
- [x] 52 live Cloudflare Worker browser checks passed against Worker version 930.
- [x] Automated browser QA launched, paused, resumed and exited all nine planned modes.
- [x] No uncaught browser exceptions or failed same-origin asset requests.
- [x] Source-export manifest contains unique paths; release evidence audit passed for 226 tracked files.
- [x] Cloudflare GitHub Build succeeded from exact source commit `53787e4423ff82213234f34b9cf179a4f80557e8`.
- [x] Worker deployment version 930 receives 100% traffic.
- [ ] Full operator/NPC model visual-quality pass across maps and modes.
- [ ] Full match-completion, progression and balance playthrough across every mode.
- [ ] Physical Xbox controller, reconnect, remapping and vibration.
- [ ] Screen-reader and assistive-technology review.
- [ ] Representative desktop/mobile GPU performance measurements.
- [ ] Full audio listening and device-mix review.
- [ ] Final save persistence/recovery review across supported browsers.
- [ ] Final release tag, downloadable archive review and release sign-off.


## Final release rule
Do not mark Operation Zero released until every applicable item is verified or explicitly documented as an accepted limitation. Automated tests, source review and simulated controller checks do not replace physical-device testing. The current project is not a final release.
