# Saving and Settings — Stage 20

## Persistent storage boundaries

OPERATION ZERO keeps independent browser-local preferences and player progression so a settings change cannot rewrite the player's profile.

| Storage key | Purpose |
|---|---|
| `operation-zero-save` | Player profile, XP, unlocks, achievements, weapon builds and loadouts (schema v3) |
| `operation-zero-save-backup` | Last supported valid profile snapshot, updated before a valid save is replaced |
| `operation-zero-save-recovery` | First preserved unrecognized or damaged raw profile source; never silently overwritten |
| `operation-zero-audio-settings` | Master, effects, ambience and mute preferences |
| `operation-zero-controller-settings` | Button mappings, look sensitivity, dead zone, vibration and inverted vertical look |
| `operation-zero-graphics-settings` | Render quality preset |

## Save protection and recovery

- A valid player save is backed up before the next valid save replaces it.
- A malformed, incomplete or unsupported schema is preserved separately before the game creates a safe profile or restores a valid backup.
- If the primary profile is damaged and a supported backup exists, the last valid backup is restored automatically.
- If no supported backup exists, the original raw source is retained and a fresh profile is created; the Settings panel offers a download of the preserved original data.
- A storage write failure returns a failure result and does not claim that progress was saved.
- Save schema remains v3. Existing v1/v2 migrations and progression normalization remain in place.
- Browser storage is local to the current browser profile/device; this is not cloud synchronization.

## Settings

### Graphics
- Low: pixel ratio capped at 1 and renderer shadows disabled.
- Balanced: pixel ratio capped at 1.35 and shadows enabled.
- High: pixel ratio capped at 1.75 and shadows enabled.
- Pixel ratio is additionally capped by the device's reported pixel ratio. Changing quality applies immediately to the shared Three.js renderer and persists independently.

### Audio
- Existing master, effects, ambience and mute preferences remain separately stored and applied by the Web Audio mixer.

### Controller
- Existing button mapping, sensitivity, dead zone and vibration preferences remain persistent.
- Inverted vertical look is optional, stored with controller preferences and applied to the right-stick vertical axis.

## Verification boundaries

Source-level and isolated storage/controller/renderer tests passed for Stage 20. Actual browser quota behavior, private-browsing restrictions, physical controller operation, visual quality on real GPUs, and cross-browser persistence still require Stage 22. No cloud-save behavior is claimed.

## Explicit browser/platform limitations

- Browser JavaScript cannot switch the user's operating-system display mode or force a monitor resolution; the game responds to browser viewport resizing instead.
- Keyboard key rebinding, AI difficulty selection and custom HUD scale are implemented and persisted. Graphics preferences include quality and weather controls. Accessibility preferences are separately stored and applied; see `ACCESSIBILITY_STATUS.md`.


## Stage 56 — Accessibility preferences
- Accessibility settings persist in `operation-zero-accessibility-settings` and normalize safely on load.
- Available controls: standard/protanopia/deuteranopia/tritanopia 3D-view filters, high-contrast UI, text scale, subtitle scale/background/contrast, reduced interface motion, reduced camera-look sensitivity and reduced screen-shake preference.
- Reduced camera motion updates the existing first-person mouse and controller look sensitivity while a match is active.
- Full screen-reader/WCAG and device testing remains external; color-vision filters are visual approximations.


## Stage 69 — recovery health and reset safety
- Settings status distinguishes a successful save write, a valid save loaded from browser storage, unavailable storage and failed writes.
- Corrupt/unsupported source data is preserved separately and its export action reports a request/failure without claiming a download completed.
- Reset replaces the active profile only when the new profile can be written; after a successful write it removes the previous backup and preserved recovery copy so a later recovery cannot unexpectedly restore pre-reset progression. If cleanup fails, the UI reports an incomplete reset cleanup rather than claiming full success.
- Verification: [GitHub Actions run 50523042267](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50523042267), 365/365 automated tests passed. Browser quota and cross-browser storage persistence still require Stage 22 runtime QA.
