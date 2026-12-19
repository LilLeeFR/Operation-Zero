# Audio System — Stage 18

## Implementation
`audio-system.js` provides a shared browser-native Web Audio engine. It contains no external file dependencies and does not change the existing save schema.

### Startup and fallback
- AudioContext is lazy-created after a trusted pointer or keyboard gesture.
- `AudioContext` and Safari's `webkitAudioContext` are both supported.
- If Web Audio is unavailable or the browser refuses to resume it, all sound methods safely return without interrupting the game.
- Startup does not request the missing `assets/audio/menu-music.mp3` file or wait for an audio download.

### Signal routing
- Master gain controls all audio.
- Effects gain controls one-shot sound cues.
- Ambience gain controls the persistent low-level procedural sound bed.
- Optional stereo panning is applied to spatialized opponent sounds.
- The ambience scene changes among menu, combat, Zombies and paused states with smoothed gain/frequency transitions.

### Sound palette
The current engine contains **31 original synthesized one-shot presets**, plus eight weapon-specific firing frequency profiles.
- UI: move, select and back.
- Weapons: eight fictional weapon-specific firing tones, empty magazine, reload start/completion and weapon switch.
- Operator combat: AI fire, hit confirmation, player damage and elimination.
- Movement: walking/running footsteps, jump and landing.
- Zombies: wave start/clear, hostile growl, contact attack, Runner surge, Brute impact and Screamer pulse.
- Warden: arrival, phase change, attack warning, shockwave and defeat.
- Equipment/world: tactical pulse, lethal pulse, purchase confirmation and barricade impact.
- Results: victory and defeat stings.

The sound palette uses short envelopes, oscillator pitch sweeps, filtered noise and modest gain levels. It is intentionally stylized and original rather than a claim of recorded or photorealistic sound recordings. No recorded character dialogue or licensed soundtrack is included.

### Controls and persistence
A separate `operation-zero-audio-settings` localStorage record stores:
- `master`: 0–1
- `effects`: 0–1
- `ambience`: 0–1
- `muted`: boolean

The Settings panel updates each value immediately and includes a generated weapon-sound preview. These preferences do not alter profile progress, loadouts or save schema v3.

## Integration points
- `main.js`: gesture unlock and audio engine initialization.
- `menu.js`: menu navigation sounds, settings controls and mixer UI.
- `range.js`: weapon-system events, player movement, AI fire/hits, damage, equipment, purchases, Zombie archetypes, waves, Warden events, match results, ambience scene changes and pause/resume.
- `sound_direction.md`: creative direction and known audio limitations.

## Verification boundary
V8 syntax parsing, isolated mocked-Web-Audio tests, preset coverage, weapon-profile coverage, settings clamping/persistence, mute/unmute, scene transitions and static integration checks are source-tested. Actual browser audio output, browser autoplay policy across browsers, speaker/headphone balance, long-session stability and gameplay mix evaluation remain deferred to Stage 22.


## Stage 56 — Independent audio channels
- Added independent persisted `music` and `dialogue` gain settings and routing alongside existing master, effects and environment ambience channels.
- `audioSystem.play(name, { channel: 'music' | 'dialogue' })` routes supported sound-bank events through the corresponding independent gain node.
- The current build contains no authored music tracks or voiced dialogue; these controls prepare channel routing but do not create missing content.
