# Release Checklist

## Current acceptance snapshot — Stage 481
- [x] Existing repository preserved; current source is on `main`.
- [x] 869/869 automated tests passed; zero failures and zero skips.
- [x] 37 local Chromium browser checks passed.
- [x] 36 live Cloudflare Worker browser checks passed.
- [x] Release evidence audit passed for 219 tracked source files.
- [x] Game Code viewer loaded the source manifest and produced a real project ZIP during browser QA.
- [x] Cloudflare GitHub build succeeded from source commit `18ce2f4288f4ffa8e5b25a5052a193e45bf37abc`.
- [x] Latest Worker deployment version receives 100% traffic.
- [ ] Browser runtime QA for all nine planned game modes (current automated browser suite launches Training, FFA and Zombies).
- [ ] Physical Xbox controller, reconnect, remapping and vibration.
- [ ] Screen-reader and assistive-technology review.
- [ ] Representative desktop/mobile GPU performance measurements.
- [ ] Full audio listening and device-mix review.
- [ ] Final save persistence/recovery review across supported browsers.
- [ ] Final release tag, downloadable archive review and release sign-off.

## Final release rule
Do not mark Operation Zero released until every applicable item is verified or explicitly documented as an accepted limitation. Automated tests, source review and simulated controller checks do not replace physical-device testing. The current project is not a final release.
