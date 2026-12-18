# Sound Direction — Stage 18

## Overall mix
Operation Zero uses an original, procedural Web Audio sound palette rather than relying on missing external MP3/WAV files. The intended mix is restrained, tense and readable: clear action cues in front, subtle low-frequency environmental ambience behind them, and no continuous loud noise.

## Audio architecture
- `audio-system.js` exports one shared `AudioSystem` instance and a reusable class.
- The Web Audio context is created only after a user gesture (click or key press), respecting browser autoplay restrictions.
- Separate master, sound-effects and ambience gain stages are used.
- Settings persist independently in `localStorage`: master volume, effects volume, ambience volume and mute.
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
- The current build uses synthesized effects and ambient drones, not recorded firearm sounds, recorded footsteps, spoken character dialogue or a licensed soundtrack.
- The missing exported `assets/audio/menu-music.mp3` is no longer requested at startup; procedural ambience replaces the missing-file dependency.
- Actual browser speaker output, cross-browser audio behavior, perceived mix balance, headphone/desktop speaker quality and controller-only autoplay behavior remain deferred to Stage 22.
