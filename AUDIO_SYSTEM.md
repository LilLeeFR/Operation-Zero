# Audio System — Stages 18, 56 and 73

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
- A separate music bus routes original menu, standard-combat and Zombies MP3 loops through a smoothed scene fade and per-track crossfade.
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

The sound palette uses short envelopes, oscillator pitch sweeps, filtered noise and modest gain levels. It is intentionally stylized and original rather than a claim of recorded or photorealistic sound recordings. No recorded character dialogue is included. The original Operation Zero soundtrack is now included under the MIT license; source and attribution are documented in `ASSET_REGISTER.md`.

### Controls and persistence
A separate `operation-zero-audio-settings` localStorage record stores:
- `master`: 0–1
- `effects`: 0–1
- `ambience`: 0–1
- `dialogue`: 0–1
- `muted`: boolean

The music channel is independently adjustable and persisted alongside the effects and ambience settings.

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


## Stage 73 — Original soundtrack integration
- `assets/audio/music/menu-theme.mp3`: original 32-bar main-menu theme.
- `assets/audio/music/combat-theme.mp3`: original 32-bar standard-match score.
- `assets/audio/music/zombies-theme.mp3`: original 32-bar Zombies score.
- Each composition has an editable MIDI source in `assets/audio/source/` and an entry in `assets/audio/music/manifest.json` with duration, byte count and SHA-256.
- FluidR3 GM attribution and the MIT notice are included in `assets/audio/music/LICENSE.txt`; the SoundFont is used by the build renderer and is not shipped as a game dependency.
- `AudioSystem` starts tracks only after a trusted gesture, loops them, crossfades scene changes over 1.6 seconds, attenuates the active score while paused and releases old media elements after the fade. Mute and the separate music gain remain authoritative.
- Existing procedural rain, wind and thunder ambience plus victory/defeat stingers remain integrated. Recorded voice acting is not included.
- GitHub Actions run [50526821376](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50526821376) passed Node.js 20 syntax validation and 418/418 tests. Actual speaker/headphone mix and browser/device playback still require external listening QA.


## Stage 75 — Adaptive environmental ambience
- Environmental ambience now adapts to weather and precipitation, match intensity, Zombies wave pressure and boss state through the existing ambience gain bus.
- The adaptive target is clamped to 0.85–1.35 and applied through the existing 0.5-second gain smoothing; scene levels, independent ambience volume and mute/unlock behavior remain authoritative.
- Wave input is normalized to a finite integer between 0 and 100,000 before it affects the mix. Invalid values safely normalize to zero.
- Automated integration coverage includes calm/storm/wave/boss responses, reset behavior, invalid and extreme wave values, and ambience bus routing. GitHub Actions run [50529892470](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50529892470) passed 424/424 tests and Node.js 20 syntax validation. Real browser audio and physical listening remain unverified.
