const STORAGE_KEY = 'operation-zero-audio-settings';
const DEFAULT_SETTINGS = Object.freeze({ master: 0.8, effects: 0.85, ambience: 0.55, music: 0.7, dialogue: 1, muted: false });
const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, Number(value) || 0));

const SOUND_BANK = {
  'ui-move': { frequency: 520, end: 760, duration: .045, gain: .022, wave: 'sine' },
  'ui-select': { frequency: 680, end: 980, duration: .095, gain: .04, wave: 'sine', noise: .04 },
  'ui-back': { frequency: 390, end: 245, duration: .085, gain: .032, wave: 'triangle' },
  'weapon-fire': { frequency: 112, end: 42, duration: .145, gain: .15, wave: 'sawtooth', noise: .62 },
  'reload-start': { frequency: 205, end: 145, duration: .13, gain: .055, wave: 'triangle', noise: .28 },
  'reload-complete': { frequency: 560, end: 880, duration: .11, gain: .045, wave: 'sine', noise: .12 },
  empty: { frequency: 170, end: 92, duration: .15, gain: .045, wave: 'square' },
  'weapon-switch': { frequency: 390, end: 640, duration: .075, gain: .035, wave: 'triangle' },
  footstep: { frequency: 82, end: 48, duration: .075, gain: .06, wave: 'triangle', noise: .38 },
  jump: { frequency: 165, end: 285, duration: .13, gain: .045, wave: 'sine' },
  landing: { frequency: 95, end: 42, duration: .13, gain: .075, wave: 'triangle', noise: .5 },
  'enemy-fire': { frequency: 96, end: 48, duration: .13, gain: .085, wave: 'sawtooth', noise: .52 },
  'enemy-hit': { frequency: 290, end: 130, duration: .085, gain: .045, wave: 'triangle', noise: .16 },
  elimination: { frequency: 480, end: 225, duration: .15, gain: .045, wave: 'sine' },
  'player-damage': { frequency: 135, end: 58, duration: .19, gain: .085, wave: 'sawtooth', noise: .32 },
  'zombie-growl': { frequency: 74, end: 39, duration: .38, gain: .07, wave: 'sawtooth', noise: .62 },
  'zombie-attack': { frequency: 118, end: 54, duration: .18, gain: .08, wave: 'triangle', noise: .58 },
  'runner-surge': { frequency: 165, end: 390, duration: .2, gain: .055, wave: 'sawtooth', noise: .18 },
  'screamer-pulse': { frequency: 330, end: 1040, duration: .42, gain: .065, wave: 'sine', noise: .12 },
  'brute-impact': { frequency: 86, end: 36, duration: .24, gain: .09, wave: 'triangle', noise: .68 },
  'boss-spawn': { frequency: 48, end: 29, duration: .8, gain: .1, wave: 'sawtooth', noise: .4 },
  'boss-warning': { frequency: 68, end: 38, duration: .48, gain: .09, wave: 'sawtooth', noise: .22 },
  'boss-slam': { frequency: 56, end: 27, duration: .32, gain: .11, wave: 'triangle', noise: .78 },
  'phase-change': { frequency: 92, end: 250, duration: .48, gain: .075, wave: 'sawtooth', noise: .2 },
  'wave-start': { frequency: 210, end: 460, duration: .24, gain: .05, wave: 'sine' },
  'wave-clear': { frequency: 480, end: 820, duration: .32, gain: .05, wave: 'sine' },
  'equipment-pulse': { frequency: 300, end: 920, duration: .24, gain: .055, wave: 'sine', noise: .12 },
  'purchase-confirm': { frequency: 440, end: 760, duration: .16, gain: .045, wave: 'sine' },
  'barricade-hit': { frequency: 108, end: 62, duration: .11, gain: .05, wave: 'triangle', noise: .4 },
  'cinematic-transition': { frequency: 92, end: 520, duration: .72, gain: .052, wave: 'sine', noise: .08 },
  'victory-sting': { frequency: 390, end: 920, duration: .42, gain: .06, wave: 'sine' },
  'defeat-sting': { frequency: 220, end: 72, duration: .48, gain: .065, wave: 'triangle' },
  'rain-ambience': { frequency: 104, end: 62, duration: 2.8, gain: .025, wave: 'sawtooth', noise: .86 },
  'wind-ambience': { frequency: 58, end: 92, duration: 3.2, gain: .018, wave: 'sine', noise: .72 },
  'thunder-roll': { frequency: 62, end: 27, duration: 1.4, gain: .085, wave: 'triangle', noise: .92 },
  'prop-damaged': { frequency: 180, end: 105, duration: .12, gain: .035, wave: 'triangle', noise: .2 },
  'prop-break': { frequency: 96, end: 42, duration: .42, gain: .075, wave: 'sawtooth', noise: .82 },
  'glass-break': { frequency: 880, end: 240, duration: .38, gain: .055, wave: 'triangle', noise: .9 },
  'metal-break': { frequency: 260, end: 74, duration: .5, gain: .07, wave: 'square', noise: .58 },
};

export const AUDIO_CUE_CAPTIONS = Object.freeze({
  'wave-start': Object.freeze({ label: 'WAVE INCOMING', detail: 'A new hostile wave is approaching.' }),
  'wave-clear': Object.freeze({ label: 'WAVE CLEARED', detail: 'The current hostile wave has been cleared.' }),
  'boss-spawn': Object.freeze({ label: 'BOSS ALERT', detail: 'A boss hostile has entered the arena.' }),
  'boss-warning': Object.freeze({ label: 'BOSS ATTACK WARNING', detail: 'A powerful boss attack is imminent.' }),
  'boss-slam': Object.freeze({ label: 'BOSS IMPACT', detail: 'A heavy boss attack has landed.' }),
  'runner-surge': Object.freeze({ label: 'RUNNER SURGE', detail: 'A fast hostile is accelerating nearby.' }),
  'screamer-pulse': Object.freeze({ label: 'SCREAMER PULSE', detail: 'A pulse attack is building nearby.' }),
  'brute-impact': Object.freeze({ label: 'BRUTE IMPACT', detail: 'A heavy hostile has struck nearby.' }),
  'phase-change': Object.freeze({ label: 'BOSS PHASE CHANGE', detail: 'The boss has changed its attack phase.' }),
  'equipment-pulse': Object.freeze({ label: 'EQUIPMENT READY', detail: 'Special equipment is ready to use.' }),
  'purchase-confirm': Object.freeze({ label: 'PURCHASE CONFIRMED', detail: 'The selected item was purchased.' }),
  'cinematic-transition': Object.freeze({ label: 'MATCH CINEMATIC', detail: 'The final match sequence is playing.' }),
  'victory-sting': Object.freeze({ label: 'MATCH VICTORY', detail: 'The match ended in a victory.' }),
  'defeat-sting': Object.freeze({ label: 'MATCH DEFEAT', detail: 'The match ended in a defeat.' }),
  'prop-break': Object.freeze({ label: 'ENVIRONMENTAL OBJECT BROKEN', detail: 'A nearby environmental object has broken.' }),
  'glass-break': Object.freeze({ label: 'GLASS BREAK', detail: 'A nearby glass object has broken.' }),
  'metal-break': Object.freeze({ label: 'METAL BREAK', detail: 'A nearby metal object has broken.' }),
});

export const MUSIC_TRACKS = Object.freeze({ menu: './assets/audio/music/menu-theme.mp3', combat: './assets/audio/music/combat-theme.mp3', zombies: './assets/audio/music/zombies-theme.mp3' });

const WEAPON_TONES = {
  'arc-carbine': [118, 48],
  'ion-sidearm': [510, 190],
  'vanguard-burst': [165, 62],
  'vector-pulse': [235, 95],
  'breaker-shot': [78, 31],
  'longwatch-dmr': [285, 90],
  'sentinel-rail': [345, 75],
  'closeout-blade': [720, 240],
};

export class AudioSystem {
  constructor() {
    this.settings = this.readSettings();
    this.context = null;
    this.masterGain = null;
    this.effectsGain = null;
    this.ambienceGain = null;
    this.musicGain = null;
    this.musicFadeGain = null;
    this.dialogueGain = null;
    this.musicSource = null;
    this.musicPlayers = new Set();
    this.musicTrackScene = null;
    this.musicStatus = 'idle';
    this.lastMusicScene = 'menu';
    this.adaptiveMix = Object.freeze({ intensity: 0, weather: 'clear', precipitation: 0, wave: 0, boss: false });
    this.adaptiveTarget = 1;
    this.adaptiveAmbienceTarget = 1;
    this.ambientNodes = [];
    this.scene = 'off';
    this.unlocked = false;
    this.disposed = false;
    this.cueListeners = new Set();
    this.lastSaveSucceeded = false;
  }

  readSettings() {
    try {
      const stored = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) || 'null');
      return {
        master: clamp(stored?.master ?? DEFAULT_SETTINGS.master),
        effects: clamp(stored?.effects ?? DEFAULT_SETTINGS.effects),
        ambience: clamp(stored?.ambience ?? DEFAULT_SETTINGS.ambience),
        music: clamp(stored?.music ?? DEFAULT_SETTINGS.music),
        dialogue: clamp(stored?.dialogue ?? DEFAULT_SETTINGS.dialogue),
        muted: Boolean(stored?.muted ?? DEFAULT_SETTINGS.muted),
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  getSettings() {
    return { ...this.settings };
  }

  saveSettings() {
    this.lastSaveSucceeded = false;
    try {
      const storage = globalThis.localStorage;
      if (storage?.setItem) {
        storage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
        this.lastSaveSucceeded = true;
      }
    } catch {}
    this.applyVolumes();
    return this.getSettings();
  }

  getSaveStatus() {
    return this.lastSaveSucceeded;
  }

  setSetting(name, value) {
    if (name === 'master' || name === 'effects' || name === 'ambience' || name === 'music' || name === 'dialogue') {
      this.settings[name] = clamp(value);
    } else if (name === 'muted') {
      this.settings.muted = Boolean(value);
    } else {
      return this.getSettings();
    }
    return this.saveSettings();
  }

  unlock() {
    if (this.disposed) return false;
    try {
      const AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AudioContextClass) return false;
      if (!this.context) {
        this.context = new AudioContextClass();
        this.masterGain = this.context.createGain();
        this.effectsGain = this.context.createGain();
        this.ambienceGain = this.context.createGain();
        this.musicGain = this.context.createGain();
        this.musicFadeGain = this.context.createGain();
        this.dialogueGain = this.context.createGain();
        this.effectsGain.connect(this.masterGain);
        this.ambienceGain.connect(this.masterGain);
        this.musicGain.connect(this.musicFadeGain);
        this.musicFadeGain.connect(this.masterGain);
        this.dialogueGain.connect(this.masterGain);
        this.masterGain.connect(this.context.destination);
        this.applyVolumes();
        this.createAmbience();
      }
      const gestureScene = this.scene === 'paused' ? this.lastMusicScene : this.scene;
      if (!this.settings.muted && this.settings.music > 0 && MUSIC_TRACKS[gestureScene] && !this.musicSource) this.startMusicTrack(gestureScene, true);
      const resumed = this.context.state === 'suspended' ? this.context.resume() : Promise.resolve();
      resumed.then(() => {
        this.unlocked = true;
        this.applyScene();
      }).catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  applyVolumes() {
    if (!this.context || !this.masterGain) return;
    const now = this.context.currentTime;
    this.masterGain.gain.setTargetAtTime(this.settings.muted ? 0 : this.settings.master, now, .035);
    this.effectsGain.gain.setTargetAtTime(this.settings.effects, now, .035);
    this.musicGain?.gain.setTargetAtTime(this.settings.music, now, .035);
    this.dialogueGain?.gain.setTargetAtTime(this.settings.dialogue, now, .035);
    this.applyScene();
  }

  createAmbience() {
    const context = this.context;
    const low = context.createOscillator();
    const high = context.createOscillator();
    const lowGain = context.createGain();
    const highGain = context.createGain();
    const lowFilter = context.createBiquadFilter();
    const highFilter = context.createBiquadFilter();
    low.type = 'sine';
    low.frequency.value = 43;
    high.type = 'triangle';
    high.frequency.value = 57;
    lowFilter.type = 'lowpass';
    lowFilter.frequency.value = 120;
    highFilter.type = 'lowpass';
    highFilter.frequency.value = 190;
    lowGain.gain.value = .42;
    highGain.gain.value = .12;
    low.connect(lowFilter).connect(lowGain).connect(this.ambienceGain);
    high.connect(highFilter).connect(highGain).connect(this.ambienceGain);
    low.start();
    high.start();
    this.ambientNodes.push(low, high);
  }

  setScene(scene) {
    this.scene = ['menu', 'combat', 'zombies', 'paused'].includes(scene) ? scene : 'off';
    if (this.scene !== 'paused' && this.scene !== 'off') this.lastMusicScene = this.scene;
    this.applyScene();
  }

  applyScene() {
    if (!this.context || !this.ambienceGain) return;
    const factors = { menu: .16, combat: .1, zombies: .18, paused: .035, off: 0 };
    const target = this.unlocked && !this.settings.muted ? this.settings.ambience * factors[this.scene] * this.adaptiveAmbienceTarget : 0;
    this.ambienceGain.gain.setTargetAtTime(target, this.context.currentTime, .5);
    const low = this.ambientNodes[0];
    const high = this.ambientNodes[1];
    if (low && high) {
      const base = this.scene === 'zombies' ? 37 : this.scene === 'combat' ? 49 : 43;
      low.frequency.setTargetAtTime(base, this.context.currentTime, .8);
      high.frequency.setTargetAtTime(base * (this.scene === 'zombies' ? 1.31 : 1.33), this.context.currentTime, .8);
    }
    this.applyMusicScene();
  }

  setAdaptiveState({ intensity = 0, weather = 'clear', precipitation = 0, wave = 0, boss = false } = {}) {
    const safeWeather = ['clear', 'clouds', 'rain', 'heavy-rain', 'fog', 'thunderstorm', 'snow'].includes(weather) ? weather : 'clear';
    this.adaptiveMix = Object.freeze({ intensity: clamp(intensity, 0, 1), weather: safeWeather, precipitation: clamp(precipitation, 0, 1), wave: Number.isFinite(Number(wave)) ? Math.min(100000, Math.max(0, Math.floor(Number(wave)))) : 0, boss: Boolean(boss) });
    const weatherLift = safeWeather === 'thunderstorm' ? .09 : safeWeather === 'heavy-rain' ? .055 : safeWeather === 'rain' || safeWeather === 'snow' ? .025 : 0;
    const waveLift = this.scene === 'zombies' ? Math.min(.18, this.adaptiveMix.wave * .012) : 0;
    const intensityLift = this.adaptiveMix.intensity * .16;
    const bossLift = this.adaptiveMix.boss ? .12 : 0;
    this.adaptiveTarget = clamp(1 + weatherLift + waveLift + intensityLift + bossLift, 1, 1.45);
    const precipitationLift = this.adaptiveMix.precipitation * .18;
    const ambienceWeatherLift = safeWeather === 'thunderstorm' ? .1 : safeWeather === 'heavy-rain' ? .07 : safeWeather === 'fog' ? .035 : 0;
    const ambienceWaveLift = this.scene === 'zombies' ? Math.min(.12, this.adaptiveMix.wave * .008) : 0;
    this.adaptiveAmbienceTarget = clamp(1 + precipitationLift + ambienceWeatherLift + this.adaptiveMix.intensity * .12 + ambienceWaveLift + (this.adaptiveMix.boss ? .08 : 0), .85, 1.35);
    this.applyScene();
    return this.getAdaptiveState();
  }

  getAdaptiveState() { return { ...this.adaptiveMix, target: this.adaptiveTarget, ambienceTarget: this.adaptiveAmbienceTarget }; }

  applyMusicScene() {
    if (!this.context || !this.musicFadeGain) return;
    const scene = this.scene === 'paused' ? this.lastMusicScene : this.scene;
    const available = Boolean(MUSIC_TRACKS[scene]);
    const audible = this.unlocked && available && !this.settings.muted && this.settings.music > 0;
    const target = audible ? (this.scene === 'paused' ? .28 : this.adaptiveTarget) : 0;
    this.musicFadeGain.gain.setTargetAtTime(target, this.context.currentTime, .38);
    if (this.scene === 'off') {
      this.stopMusicTrack();
      return;
    }
    if (audible && (!this.musicSource || this.musicTrackScene !== scene || this.musicSource.audio.paused)) {
      this.startMusicTrack(scene);
    }
  }

  startMusicTrack(scene, allowLocked = false) {
    if (!MUSIC_TRACKS[scene] || !this.context || !this.musicGain || (!this.unlocked && !allowLocked)) return false;
    if (this.musicSource && this.musicTrackScene === scene && !this.musicSource.stopping) {
      if (this.musicSource.audio.paused) {
        try {
          const retry = this.musicSource.audio.play();
          retry?.then?.(() => { this.musicStatus = 'playing'; }).catch?.(() => { this.musicStatus = 'blocked'; });
        } catch { this.musicStatus = 'blocked'; }
      }
      return true;
    }
    const AudioClass = globalThis.Audio;
    if (typeof AudioClass !== 'function') {
      this.musicStatus = 'unavailable';
      return false;
    }
    const previous = this.musicSource;
    try {
      const url = new URL(MUSIC_TRACKS[scene], import.meta.url).href;
      const audio = new AudioClass(url);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 1;
      audio.playsInline = true;
      const sourceNode = this.context.createMediaElementSource(audio);
      const gain = this.context.createGain();
      const now = this.context.currentTime;
      gain.gain.setValueAtTime(0, now);
      sourceNode.connect(gain).connect(this.musicGain);
      const player = { audio, sourceNode, gain, scene, cleanupTimer: null, stopping: false };
      this.musicPlayers.add(player);
      this.musicSource = player;
      this.musicTrackScene = scene;
      this.musicStatus = 'loading';
      audio.addEventListener?.('error', () => {
        if (this.musicSource === player) {
          this.musicSource = null;
          this.musicTrackScene = null;
          this.musicStatus = 'failed';
        }
        this.fadeMusicPlayer(player, .05);
      }, { once: true });
      let playback;
      try { playback = audio.play(); } catch { playback = Promise.reject(new Error('Playback blocked')); }
      if (playback && typeof playback.then === 'function') {
        playback.then(() => {
          if (this.musicSource === player) this.musicStatus = 'playing';
        }).catch(() => {
          if (this.musicSource === player) this.musicStatus = 'blocked';
        });
      } else this.musicStatus = 'playing';
      gain.gain.linearRampToValueAtTime(1, now + 1.6);
      if (previous && previous !== player) this.fadeMusicPlayer(previous, 1.6);
      return true;
    } catch {
      this.musicStatus = 'failed';
      return false;
    }
  }

  fadeMusicPlayer(player, seconds = 1.6) {
    if (!player || player.stopping) return;
    player.stopping = true;
    const now = this.context?.currentTime || 0;
    try {
      player.gain.gain.cancelScheduledValues(now);
      player.gain.gain.setValueAtTime(player.gain.gain.value, now);
      player.gain.gain.linearRampToValueAtTime(0, now + seconds);
    } catch {}
    player.cleanupTimer = setTimeout(() => {
      try { player.audio.pause(); } catch {}
      try { player.audio.removeAttribute?.('src'); player.audio.load?.(); } catch {}
      try { player.sourceNode.disconnect(); } catch {}
      try { player.gain.disconnect(); } catch {}
      this.musicPlayers.delete(player);
    }, Math.ceil(seconds * 1000) + 80);
  }

  stopMusicTrack() {
    if (!this.musicSource) return;
    const player = this.musicSource;
    this.musicSource = null;
    this.musicTrackScene = null;
    this.musicStatus = 'stopping';
    this.fadeMusicPlayer(player, 1.6);
  }

  getMusicStatus() {
    return { scene: this.musicTrackScene, status: this.musicStatus, activePlayers: this.musicPlayers.size };
  }

  onCue(listener) {
    if (typeof listener !== 'function') return () => {};
    this.cueListeners.add(listener);
    return () => this.cueListeners.delete(listener);
  }

  emitCue(cue) {
    for (const listener of this.cueListeners) {
      try { listener({ ...cue }); } catch {}
    }
  }

  play(name, options = {}) {
    const caption = AUDIO_CUE_CAPTIONS[name];
    if (caption) this.emitCue({ id: name, ...caption });
    if (!this.context || !this.unlocked || this.settings.muted || (options.channel !== 'music' && options.channel !== 'dialogue' && this.settings.effects <= 0)) return false;
    const context = this.context;
    const preset = SOUND_BANK[name];
    if (!preset) return false;
    try {
      const now = context.currentTime;
      const intensity = clamp(options.intensity ?? 1, .15, 1.5);
      const weaponTone = name === 'weapon-fire' && WEAPON_TONES[options.weaponId];
      const frequency = weaponTone?.[0] ?? preset.frequency;
      const endFrequency = weaponTone?.[1] ?? preset.end;
      const duration = preset.duration;
      const pan = Math.max(-1, Math.min(1, Number(options.pan) || 0));
      const output = context.createGain();
      const channel = options.channel === 'music' ? this.musicGain : options.channel === 'dialogue' ? this.dialogueGain : this.effectsGain;
      if (!channel) return false;
      const panner = context.createStereoPanner ? context.createStereoPanner() : null;
      const envelope = context.createGain();
      output.gain.value = 1;
      envelope.gain.setValueAtTime(0.0001, now);
      envelope.gain.exponentialRampToValueAtTime(Math.max(.0001, preset.gain * intensity), now + .008);
      envelope.gain.exponentialRampToValueAtTime(.0001, now + duration);
      output.connect(envelope);
      if (panner) {
        panner.pan.value = pan;
        envelope.connect(panner).connect(channel);
      } else envelope.connect(channel);

      const oscillator = context.createOscillator();
      const toneFilter = context.createBiquadFilter();
      oscillator.type = preset.wave || 'sine';
      oscillator.frequency.setValueAtTime(Math.max(1, frequency), now);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), now + duration);
      toneFilter.type = 'lowpass';
      toneFilter.frequency.value = name.includes('ui-') ? 2600 : 1500;
      oscillator.connect(toneFilter).connect(output);
      oscillator.start(now);
      oscillator.stop(now + duration + .015);

      if (preset.noise) {
        const length = Math.max(1, Math.floor(context.sampleRate * duration));
        const buffer = context.createBuffer(1, length, context.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
        const source = context.createBufferSource();
        const filter = context.createBiquadFilter();
        const noiseGain = context.createGain();
        source.buffer = buffer;
        filter.type = name.includes('zombie') || name.includes('boss') ? 'lowpass' : 'bandpass';
        filter.frequency.value = name.includes('zombie') || name.includes('boss') ? 520 : 1150;
        noiseGain.gain.value = preset.noise * intensity;
        source.connect(filter).connect(noiseGain).connect(output);
        source.start(now);
        source.stop(now + duration);
      }
      return true;
    } catch {
      return false;
    }
  }

  dispose() {
    this.disposed = true;
    for (const player of this.musicPlayers) {
      if (player.cleanupTimer) clearTimeout(player.cleanupTimer);
      try { player.audio.pause(); } catch {}
      try { player.audio.removeAttribute?.('src'); player.audio.load?.(); } catch {}
      try { player.sourceNode.disconnect(); } catch {}
      try { player.gain.disconnect(); } catch {}
    }
    this.musicPlayers.clear();
    this.musicSource = null;
    this.musicTrackScene = null;
    for (const node of this.ambientNodes) {
      try { node.stop(); } catch {}
    }
    this.ambientNodes.length = 0;
    try { this.context?.close(); } catch {}
    this.unlocked = false;
  }
}

export const audioSystem = new AudioSystem();
