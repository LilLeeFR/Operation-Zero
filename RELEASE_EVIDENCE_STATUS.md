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
The Cloudflare API reported the Worker script `operation-zero` with a most recent deployment version number **670** and 100% traffic at the time of the Stage 133 inspection. Its deployment record did not contain a Git commit SHA annotation. This establishes the active version and traffic split, but does **not** establish which GitHub commit produced the deployed assets. The prior checkpoint's version 655 observation was stale by this inspection.

No deployment was changed by these stages. Existing deployment versions and routing were left untouched.

## Remaining release gates
GPU-backed browser testing, physical Xbox/controller vibration testing, assistive-technology testing, representative-device performance testing, save persistence on supported physical browsers, and source-to-deployment provenance remain open until evidence is supplied by the relevant environment.
