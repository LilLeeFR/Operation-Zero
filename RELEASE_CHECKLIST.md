# Release Checklist

## Current acceptance snapshot — Stage 482
- [x] Existing repository preserved; current source is on `main`.
- [x] 881/881 automated tests passed; zero failures and zero skips.
- [x] 53 local Chromium browser checks passed.
- [x] 52 live Cloudflare Worker browser checks passed.
- [x] Automated browser QA launched, paused, resumed and exited all nine planned modes.
- [x] No uncaught browser exceptions or failed same-origin asset requests.
- [x] Release evidence audit passed for 225 tracked source files.
- [x] Cloudflare GitHub Build succeeded from exact source commit `068619c7a99a22610b20b6cf2f060b0c8ca2b6f5`.
- [x] Worker deployment version 926 receives 100% traffic.
- [x] Game Code viewer and complete ZIP export remain covered by the browser suite.
- [ ] Full match-completion, progression and balance playthrough across every mode.
- [ ] Physical Xbox controller, reconnect, remapping and vibration.
- [ ] Screen-reader and assistive-technology review.
- [ ] Representative desktop/mobile GPU performance measurements.
- [ ] Full audio listening and device-mix review.
- [ ] Final save persistence/recovery review across supported browsers.
- [ ] Final release tag, downloadable archive review and release sign-off.


## Final release rule
Do not mark Operation Zero released until every applicable item is verified or explicitly documented as an accepted limitation. Automated tests, source review and simulated controller checks do not replace physical-device testing. The current project is not a final release.
