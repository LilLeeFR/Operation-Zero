# Release evidence and provenance

## Scope
Stages 133–142 add strict, reusable release evidence checks. They do not deploy a Worker, publish a release, or certify physical hardware.

## Evidence rules
- Worker version traffic must contain unique version IDs, valid percentages, and total exactly 100%.
- A deployment is tied to a source commit only when deployment annotations expose a valid full Git SHA. Missing metadata is **unknown**, never assumed to match.
- Browser QA reports must contain checks and have no failed/skipped checks, page errors, failed same-origin requests, or target URL mismatch.
- Artifact manifests must use safe relative paths, unique entries, SHA-256 digests, valid optional sizes, and include every required path.
- Checksum records must contain a SHA-256 digest and the expected archive filename.
- Release gates distinguish passed, manual, and blocked. Manual checks never become passed automatically.

## Current Cloudflare observation
The Cloudflare API reported the Worker script `operation-zero` with a most recent deployment version number **686** and 100% traffic at the time of the Stage 133 inspection. Its deployment record did not contain a Git commit SHA annotation. This establishes the active version and traffic split, but does **not** establish which GitHub commit produced the deployed assets. The prior checkpoint's version 655 and subsequent version 670 observations were superseded by this latest inspection. Browser QA run 50548558152 and release-candidate run 50548569338 passed against the live Worker after version 691 became active.

No deployment was changed by these stages. Existing deployment versions and routing were left untouched.

## Remaining release gates
GPU-backed browser testing, physical Xbox/controller vibration testing, assistive-technology testing, representative-device performance testing, save persistence on supported physical browsers, and source-to-deployment provenance remain open until evidence is supplied by the relevant environment.

## Stage 133–142 implementation record
- Stage 133: queried Worker script, latest deployment and versions; observed version 670 at 100% traffic and no source SHA annotation. No deploy or rollback was performed.
- Stage 134: validate full Git commit SHAs and deployment traffic allocation.
- Stage 135: compare source SHA with deployment annotations; missing SHA returns unknown.
- Stage 136: reject incomplete browser reports, skipped checks, page errors, failed same-origin requests and URL mismatches.
- Stage 137: validate safe and unique source manifest paths, required files, SHA-256 and file sizes.
- Stage 138: validate SHA-256 checksum records and archive filenames.
- Stage 139: aggregate release gates without converting manual checks into automated passes.
- Stage 140: combine the evidence into one structured release report.
- Stage 141: generate a manifest from tracked source files and verify the final ZIP checksum in CI.
- Stage 142: run the audit after local and production browser QA in the browser-QA and release-candidate workflows.

## Verification state
The first CI run exposed two export-manifest test failures because generated evidence outputs were mistakenly listed as committed project files. Those generated outputs were removed from the in-game source manifest. A later audit exposed an overly broad `.git` path prefix check that incorrectly rejected `.github` workflow files; path validation was corrected and a regression test added. Final verification passed: 587/587 automated tests, 32 local browser checks, 31 live Worker checks and a 207-file source manifest audit. The release archive checksum path is integrated but still awaits an actual release-candidate workflow run.


## Stages 143–152 implementation record
- Stage 143: bind the generated source manifest to the exact checked-out full Git SHA and schema version.
- Stage 144: reject unsafe archive entry paths and symbolic links.
- Stage 145: require every tracked source file to be present in the ZIP.
- Stage 146: extract every tracked file from the archive and verify its exact byte size and SHA-256 against the source manifest.
- Stage 147: verify the archive checksum record against the archive's actual SHA-256 and exact filename.
- Stage 148: include source commit, archive digest, byte size, entry count and individually verified file count in archive evidence.
- Stage 149: include source/archive identity in release metadata without claiming Cloudflare provenance.
- Stage 150: exclude nested Git metadata, node_modules, environment files, secrets and credential directories from packaging.
- Stage 151: add regression coverage for invalid source identities, traversal, duplicate/missing paths and symbolic links.
- Stage 152: complete CI and actual release-candidate workflow verification before declaring the candidate packaged.

## Current verification
GitHub Actions run 50547882113 passed syntax validation and 589/589 automated tests. Browser QA run 50547882123 was still running when this checkpoint was written. The release-candidate ZIP integrity workflow has not yet been executed; no archive is claimed as verified.


## Final Stage 143–152 verification
- Automated tests: **589/589 passed**, run [50548558142](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50548558142).
- Browser QA: **32 local / 31 live** passed, run [50548558152](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50548558152).
- Evidence audit: 207 tracked source files hashed and validated.
- Release-candidate workflow [50548569338](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50548569338) passed. ZIP integrity, archive-entry safety, tracked-file coverage, per-file byte-size/SHA-256 checks and archive SHA-256 verification passed.
- Uploaded artifact ID **17333987581**, 5,551,929 bytes, GitHub artifact digest sha256:93f2d2a00abbaca195c6c498a3634eaea2c2e5524b864e943d6de0a2d749a315.
- Candidate source commit: fb5017710e672a97c45e68267bc5f6556be715fa.
- Cloudflare Worker version 691 was at 100% traffic; live QA passed after it became active. Deployment metadata did not expose a Git SHA. Provenance remains unknown.
- This is a verified release candidate, not a public release. Physical-device and assistive-technology gates remain open.


## Final Stage 143–152 verification
- Stage 143 objective-mode gameplay hardening rejects malformed Kill Confirmed tag input, invalid score awards and malformed participant positions; capped scoring emits only awarded points. Added validation helpers and regression tests.
- Stages 144–152 implement commit-bound source manifests, ZIP entry safety, complete tracked-file coverage, extracted per-file size/SHA-256 checks, archive checksum validation, source/archive metadata and safe packaging exclusions.
- Automated tests: **594/594 passed**, run [50549019548](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50549019548).
- Browser QA: **32 local / 31 live** passed, run [50549019629](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50549019629).
- Evidence audit: 209 tracked source files hashed and validated.
- Release-candidate workflow [50549105222](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50549105222) passed ZIP integrity, archive-entry safety, tracked-file coverage, per-file byte-size/SHA-256 checks and archive SHA-256 verification.
- Uploaded artifact ID **17334012830**, 5,523,361 bytes, artifact digest sha256:0b331b4091ac3343eefe6c034d99e50801fda6084053b88cfda104f7458ffa1a.
- Candidate source commit: 38bc4702ef9a39b0cf9c9046790cd513e239f128.
- Cloudflare Worker version 694 was at 100% traffic; live QA passed after it became active. Deployment metadata did not expose a Git SHA. Provenance remains unknown.
- This is a verified release candidate, not a public release. Physical-device and assistive-technology gates remain open.
