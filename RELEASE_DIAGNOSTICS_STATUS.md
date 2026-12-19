# Local release diagnostics

## Purpose
The Game Information panel provides a non-destructive local browser capability report. It is a diagnostic aid, not certification and not a replacement for physical-device or assistive-technology review.

## Checks
- Secure-context state and viewport dimensions.
- WebGL context availability.
- Temporary local-storage write/read/remove round-trip; player save keys are not modified.
- Gamepad API availability, current connection detection and exposed haptic actuator capability.
- Operating-system reduced-motion and forced-colors preferences.
- Basic keyboard DOM availability.
- Web Audio API availability.
- Screen-reader review is explicitly manual because websites cannot reliably detect assistive-technology use.

## Interpretation
Passed means the capability probe succeeded in the current browser session. Attention means a probe failed or an API is unavailable. Manual identifies a check requiring real hardware or human review. A report with no automated failures can still be manual-review and must never be represented as release sign-off.

## Privacy
The report does not collect player identifiers, controller IDs, save contents, account information or device fingerprints. Storage probing uses a temporary namespaced key and attempts to remove it in a finally block. Results remain in the current page and are not transmitted.
