# Sound Direction — Stages 18 and 73

## Overall mix
Operation Zero combines an original procedural Web Audio effects palette with three original looping soundtrack compositions. The intended mix is restrained, tense and readable: clear action cues in front, music beneath gameplay, subtle environmental ambience behind it, and no continuous loud noise.

## Audio architecture
- `audio-system.js` exports one shared `AudioSystem` instance and a reusable class.
- The Web Audio context is created only after a user gesture (click or key press), respecting browser autoplay restrictions.
- Separate master, sound-effects, ambience, music and dialogue gain stages are used.
- Original menu, combat and Zombies MP3 loops are scene-routed and crossfaded; pause attenuates the active track.
- Settings persist independently in `localStorage`: master, effects, ambience, music and dialogue volume plus mute.
- Unsupported Web Audio, denied storage, suspended contexts and failed playback degrade silently; audio must never block game startup or gameplay.
- The engine creates a quiet procedural drone for menu, combat, Zombies and paused scenes. Scene changes crossfade ambience and slightly retune its low oscillators.
- One-shot sounds use short oscillator envelopes, filtered noise layers and optional stereo panning. No external audio files or network downloads are required.

## Sound coverage
- Menu navigation, selection and back actions.
- Weapon-specific firing profiles for all eight existing fictional weapons.
- Magazine empty, reload start/completion and weapon switching.
- Footsteps, sprint cadence, jumping and landing.
- AI operator fire, hits, player damage and eliminations, with left/right panning from opponent position.
- Zombie wave arrivals, low hostile ambience cues, melee contact, Runner surge, Brute impact and Screamer pulse.
- Warden arrival, phase changes, warning telegraph, shockwave impact and defeat.
- Tactical/lethal equipment pulses, weapon/ammo purchases, route unlocks, barricade attacks, wave clear and match results.

## Mix controls
The Settings panel exposes:
- Master Volume (0–100%)
- Sound Effects (0–100%)
- Environment Ambience (0–100%)
- Mute All Audio
- Preview Weapon Sound

All controls update immediately and persist across page reloads. The audio preview is generated locally.

## Creative and technical limits
- The build uses synthesized effects/ambient drones and original MIDI-derived soundtrack recordings. It does not include recorded firearm sounds, recorded footsteps or spoken character dialogue.
- Original soundtrack assets and attribution are listed in `ASSET_REGISTER.md`; the generated MP3 loops and MIDI sources are part of the project export manifest.
- Actual browser speaker output, cross-browser audio behavior, perceived mix balance, headphone/desktop speaker quality and controller-only autoplay behavior remain deferred to Stage 22.


## Stage 73 — original score
- Main menu: restrained atmospheric D-minor theme at 90 BPM.
- Standard combat: driving F-minor orchestral/electronic loop at 128 BPM.
- Zombies: slow C-minor choir, strings and bell score at 84 BPM.
- All three are original 32-bar arrangements, rendered with the MIT-licensed FluidR3 GM SoundFont. The source MIDI, license notice and checksums are committed.
- Scene changes crossfade; pause reduces the active music level; mute and the independent music slider control the soundtrack. Playback waits for a user gesture.
- Recorded dialogue remains out of scope until licensed voice recordings are supplied.
