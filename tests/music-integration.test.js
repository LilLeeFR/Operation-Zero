import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { MUSIC_TRACKS, AudioSystem } from '../audio-system.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('each original soundtrack manifest entry resolves to a non-empty MP3 with the recorded SHA-256', () => {
  const manifest = JSON.parse(read('assets/audio/music/manifest.json'));
  assert.equal(manifest.license, 'MIT');
  assert.equal(manifest.tracks.length, 3);
  for (const track of manifest.tracks) {
    assert.equal(MUSIC_TRACKS[track.scene], './' + track.file.replace(/^assets\//, 'assets/'));
    const bytes = fs.readFileSync(new URL('../' + track.file, import.meta.url));
    assert.ok(bytes.length > 1024, track.file + ' must contain rendered audio');
    assert.equal(bytes.length, track.bytes, track.file + ' byte count must match manifest');
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), track.sha256, track.file + ' checksum must match manifest');
    assert.ok(track.durationSeconds >= 30, track.file + ' must be a full-length loop');
    assert.ok(track.bars >= 16);
  }
});

test('editable MIDI sources, attribution and reproducible renderer are included in the project', () => {
  const manifest = JSON.parse(read('assets/audio/music/manifest.json'));
  for (const track of manifest.tracks) {
    const midi = fs.readFileSync(new URL('../' + track.sourceMidi, import.meta.url));
    assert.equal(midi.subarray(0, 4).toString('ascii'), 'MThd');
  }
  assert.match(read('assets/audio/music/LICENSE.txt'), /Frank Wen/);
  assert.match(read('scripts/render_audio_assets.py'), /original Operation Zero soundtrack/i);
  assert.match(read('.github/workflows/render-audio-assets.yml'), /Render original menu, combat and Zombies music/);
});

test('scene-aware soundtrack routing, looping, crossfades and teardown are implemented', () => {
  const audio = read('audio-system.js');
  assert.match(audio, /audio\.loop = true/);
  assert.match(audio, /startMusicTrack\(scene\)/);
  assert.match(audio, /fadeMusicPlayer\(previous, 1\.6\)/);
  assert.match(audio, /setTargetAtTime\(target, this\.context\.currentTime, \.38\)/);
  assert.match(audio, /this\.scene === 'paused' \? this\.lastMusicScene : this\.scene/);
  assert.match(audio, /this\.settings\.muted/);
  assert.match(audio, /this\.musicPlayers\.clear\(\)/);
  assert.match(audio, /this\.musicSource = null/);
});

test('main menu and match scenes select their intended original music tracks', () => {
  const main = read('main.js');
  const range = read('range.js');
  assert.match(main, /audioSystem\.setScene\('menu'\)/);
  assert.match(range, /activeMode === 'zombies' \? 'zombies' : 'combat'/);
  assert.match(range, /\? 'zombies' : 'combat'/);
  assert.match(range, /audioSystem\.setScene\('paused'\)/);
  assert.match(range, /audioSystem\.play\('rain-ambience'/);
  assert.match(range, /audioSystem\.play\('wind-ambience'/);
  assert.match(range, /audioSystem\.play\('thunder-roll'/);
  assert.match(range, /audioSystem\.play\('victory-sting'/);
  assert.match(range, /audioSystem\.play\('defeat-sting'/);
  assert.match(range, /audioSystem\.setScene\('menu'\)/);
});

test('audio settings accurately disclose soundtrack availability and voice acting status', () => {
  const menu = read('menu.js');
  assert.match(menu, /Original looping menu, standard-match and Zombies soundtracks crossfade between scenes/);
  assert.match(menu, /recorded voice acting is not included/);
  assert.doesNotMatch(menu, /no authored music tracks or voiced dialogue are currently included/);
});

test('music channel preferences persist independently and mute state remains authoritative', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    const values = new Map();
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    }});
    const audio = new AudioSystem();
    audio.setSetting('music', 0.35);
    audio.setSetting('dialogue', 0.6);
    audio.setSetting('muted', true);
    const restored = new AudioSystem();
    assert.equal(restored.getSettings().music, 0.35);
    assert.equal(restored.getSettings().dialogue, 0.6);
    assert.equal(restored.getSettings().muted, true);
    audio.dispose();
    restored.dispose();
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});

test('adaptive mix state is bounded, deterministic and responds to weather, waves and boss phases', () => {
  const audio = new AudioSystem();
  audio.setScene('zombies');
  const baseline = audio.setAdaptiveState({ intensity: 0, weather: 'clear', precipitation: 0, wave: 0, boss: false });
  assert.equal(baseline.target, 1);
  const storm = audio.setAdaptiveState({ intensity: 1, weather: 'thunderstorm', precipitation: 1, wave: 12, boss: true });
  assert.equal(storm.target, 1.45);
  assert.equal(storm.weather, 'thunderstorm');
  assert.equal(storm.wave, 12);
  assert.equal(storm.boss, true);
  assert.deepEqual(audio.getAdaptiveState(), storm);
  const safe = audio.setAdaptiveState({ intensity: 99, weather: 'invalid-weather', precipitation: -4, wave: -2, boss: 0 });
  assert.equal(safe.intensity, 1);
  assert.equal(safe.weather, 'clear');
  assert.equal(safe.precipitation, 0);
  assert.equal(safe.wave, 0);
  assert.equal(safe.target, 1.16);
  audio.dispose();
});

test('adaptive mix updates only the music fade bus and preserves master, effects and user music settings', () => {
  const audio = read('audio-system.js');
  assert.match(audio, /this\.musicFadeGain\.gain\.setTargetAtTime\(target/);
  assert.match(audio, /setAdaptiveState\(/);
  assert.match(audio, /this\.musicGain\?\.gain\.setTargetAtTime\(this\.settings\.music/);
  assert.match(audio, /this\.masterGain\.gain\.setTargetAtTime\(this\.settings\.muted/);
  const range = read('range.js');
  assert.match(range, /audioSystem\.setAdaptiveState\(\{ intensity:/);
  assert.match(range, /weather: weather\.type/);
  assert.match(range, /wave: waveState\?\.wave/);
  assert.match(range, /waveState\?\.active \|\| 0\) \+ \(waveState\?\.pending \|\| 0/);
  assert.match(range, /boss: Boolean\(zombieSectorBossSpawned\)/);
});


test('music playback reports unsupported media-element environments without throwing', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'Audio');
  try {
    Object.defineProperty(globalThis, 'Audio', { configurable: true, value: undefined });
    const audio = new AudioSystem();
    audio.context = { currentTime: 0 };
    audio.musicGain = {};
    audio.unlocked = true;
    assert.equal(audio.startMusicTrack('menu'), false);
    assert.equal(audio.getMusicStatus().status, 'unavailable');
    audio.dispose();
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'Audio', descriptor);
    else delete globalThis.Audio;
  }
});

test('weather snapshots expose the exact weather and precipitation fields used by adaptive audio', () => {
  const weather = read('weather-system.js');
  assert.match(weather, /return \{ mapId: this\.mapId,[^}]*type,[^}]*precipitation/s);
  const range = read('range.js');
  assert.match(range, /weather: weather\.type/);
  assert.match(range, /precipitation: weather\.precipitation/);
});

test('adaptive environmental ambience responds smoothly to precipitation, intensity, Zombies waves and boss state', () => {
  const audio = new AudioSystem();
  audio.setScene('combat');
  const baseline = audio.setAdaptiveState({ intensity: 0, weather: 'clear', precipitation: 0, wave: 0, boss: false });
  assert.equal(baseline.ambienceTarget, 1);
  const storm = audio.setAdaptiveState({ intensity: 1, weather: 'thunderstorm', precipitation: 1, wave: 0, boss: false });
  assert.equal(storm.ambienceTarget, 1.35);
  audio.setScene('zombies');
  const wave = audio.setAdaptiveState({ intensity: .5, weather: 'rain', precipitation: .5, wave: 8, boss: true });
  assert.ok(wave.ambienceTarget > 1);
  assert.ok(wave.ambienceTarget <= 1.35);
  const calm = audio.setAdaptiveState({ intensity: 0, weather: 'clear', precipitation: 0, wave: 0, boss: false });
  assert.equal(calm.ambienceTarget, 1);
  const invalidWave = audio.setAdaptiveState({ intensity: 0, weather: 'clear', precipitation: 0, wave: Infinity, boss: false });
  assert.equal(invalidWave.wave, 0);
  assert.equal(Number.isFinite(invalidWave.wave), true);
  const excessiveWave = audio.setAdaptiveState({ intensity: 0, weather: 'clear', precipitation: 0, wave: 1e30, boss: false });
  assert.equal(excessiveWave.wave, 100000);
  assert.equal(Number.isFinite(excessiveWave.ambienceTarget), true);
  audio.dispose();
});

test('adaptive ambience is applied through the existing ambience bus without bypassing mute or scene levels', () => {
  const audio = read('audio-system.js');
  assert.match(audio, /this\.settings\.ambience \* factors\[this\.scene\] \* this\.adaptiveAmbienceTarget/);
  assert.match(audio, /this\.applyScene\(\);\s*return this\.getAdaptiveState\(\)/);
  assert.match(audio, /this\.ambienceGain\.gain\.setTargetAtTime\(target, this\.context\.currentTime, \.5\)/);
  assert.match(audio, /this\.unlocked && !this\.settings\.muted/);
});
