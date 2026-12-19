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
- Keyboard key rebinding, an AI difficulty selector and a custom HUD scale control are not yet implemented. Existing keyboard controls, AI behavior and HUD layout remain unchanged; these are not represented as completed settings.
