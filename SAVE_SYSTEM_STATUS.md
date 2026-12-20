# Save System Status

## Current architecture
- Primary implementation: `saves.js`; settings are handled by `settings-system.js` and related settings modules.
- Save format: schema version 3, with migration paths from versions 1 and 2.
- Persistence is browser-local through `localStorage`; it is not cloud-synchronized and does not currently require D1 or Durable Objects.
- The system validates saved data, preserves malformed or unsupported source data for recovery, and maintains a last-known-good backup.
- Recovery states distinguish normal, restored backup, preserved source/new profile, unavailable storage, and failed writes.

## Saved systems
Profile and career statistics, unlocks, loadouts, cosmetics, achievements, settings, accessibility/controller preferences, match history, replay metadata/data, training completion and Zombies progression are integrated with the save model where supported.

## Reliability safeguards
- Invalid or future schema data is not silently interpreted as the current schema.
- A failed write does not report success or overwrite the primary save.
- A valid backup can restore a malformed primary save while preserving the original input.
- Reset removes stale backup/recovery copies only after a successful new-profile write.
- Storage availability and quota errors are surfaced through save status and recovery UI.

## Verification and limitations
Automated tests cover schema migration, malformed data preservation, backup recovery, storage unavailable behavior, failed writes and persistence integration. Stage 481 acceptance passed 869/869 tests. Cross-browser persistence, long-session storage pressure and actual device/browser recovery still require external verification. Browser-local saves do not follow the player between devices.
