import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { AudioSystem, AUDIO_CUE_CAPTIONS } from '../audio-system.js';
import { setAccessibilitySetting, getAccessibilitySaveStatus, loadAccessibilitySettings } from '../settings-system.js';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('important gameplay audio cues have concise visual alternatives while routine effects stay uncaptained', () => {
  for (const id of ['wave-start', 'wave-clear', 'boss-spawn', 'boss-warning', 'boss-slam', 'runner-surge', 'screamer-pulse', 'brute-impact', 'phase-change', 'purchase-confirm', 'victory-sting', 'defeat-sting', 'prop-break']) {
    assert.ok(AUDIO_CUE_CAPTIONS[id]?.label, 'Missing caption label for ' + id);
    assert.ok(AUDIO_CUE_CAPTIONS[id]?.detail, 'Missing caption detail for ' + id);
  }
  assert.equal(AUDIO_CUE_CAPTIONS['weapon-fire'], undefined);
  assert.equal(AUDIO_CUE_CAPTIONS.footstep, undefined);
  assert.equal(AUDIO_CUE_CAPTIONS['enemy-fire'], undefined);
});

test('important cue captions emit even when audio is muted or the audio context is unavailable', () => {
  const audio = new AudioSystem();
  const events = [];
  const unsubscribe = audio.onCue(cue => events.push(cue));
  audio.settings.muted = true;
  assert.equal(audio.play('wave-start'), false);
  assert.equal(events.length, 1);
  assert.equal(events[0].label, 'WAVE INCOMING');
  assert.equal(events[0].id, 'wave-start');
  unsubscribe();
  audio.play('boss-warning');
  assert.equal(events.length, 1);
  audio.dispose();
});

test('audio cue subscriptions ignore invalid listeners and isolate listener exceptions', () => {
  const audio = new AudioSystem();
  assert.equal(typeof audio.onCue(null), 'function');
  const events = [];
  audio.onCue(() => { throw new Error('caption renderer failed'); });
  audio.onCue(cue => events.push(cue.id));
  audio.play('boss-spawn');
  assert.deepEqual(events, ['boss-spawn']);
  audio.dispose();
});

test('accessibility subtitle preferences persist and report whether local storage succeeded', () => {
  const data = new Map();
  const storage = { setItem: (key, value) => data.set(key, value), getItem: key => data.get(key) || null };
  setAccessibilitySetting('subtitleScale', 1.4, storage);
  assert.equal(getAccessibilitySaveStatus(), true);
  setAccessibilitySetting('subtitleBackground', false, storage);
  assert.equal(getAccessibilitySaveStatus(), true);
  const saved = loadAccessibilitySettings(storage);
  assert.equal(saved.subtitleScale, 1.4);
  assert.equal(saved.subtitleBackground, false);
  setAccessibilitySetting('subtitleScale', 1, storage);
  setAccessibilitySetting('subtitleBackground', true, storage);
});

test('failed subtitle preference persistence is reported rather than claimed as saved', () => {
  const storage = { setItem() { throw new Error('storage blocked'); }, getItem() { return null; } };
  setAccessibilitySetting('subtitleContrast', 'standard', storage);
  assert.equal(getAccessibilitySaveStatus(), false);
  setAccessibilitySetting('subtitleContrast', 'high', { setItem() {}, getItem() { return null; } });
});

test('audio and accessibility settings expose persistent polite save confirmations', () => {
  const menu = read('menu.js');
  assert.match(menu, /id="audio-settings-status" class="range-note" role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(menu, /id="accessibility-settings-status" class="range-note" role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(menu, /audioSystem\.getSaveStatus\(\)/);
  assert.match(menu, /getAccessibilitySaveStatus\(\)/);
  assert.match(menu, /VISUAL CUE CAPTIONS REMAIN AVAILABLE/);
});

test('important audio captions are a polite visual status surface with lifecycle cleanup in gameplay', () => {
  const html = read('index.html');
  const range = read('range.js');
  assert.match(html, /id="audio-cue-caption" class="audio-cue-caption" role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(range, /audioSystem\.onCue\(showAudioCueCaption\)/);
  assert.match(range, /function detachAudioCueCaptions\(\)/);
  assert.match(range, /detachAudioCueCaptions\(\);/);
  assert.match(range, /caption\.classList\.add\('visible'\)/);
  assert.match(range, /caption\.classList\.remove\('visible'\)/);
  assert.match(range, /now - lastAudioCueAt < 1200/);
});

test('subtitle scale, background and contrast apply to cinematic subtitles and audio cue captions', () => {
  const settings = read('settings-system.js');
  const css = read('styles.css');
  assert.match(settings, /subtitleScale: clamp/);
  assert.match(settings, /subtitleBackground: value\?\.subtitleBackground !== false/);
  assert.match(settings, /subtitleContrast: \['standard', 'high'\]/);
  assert.match(css, /#match-cinematic-subtitle[\s\S]*?var\(--oz-subtitle-scale/);
  assert.match(css, /\.audio-cue-caption[\s\S]*?var\(--oz-subtitle-scale/);
  assert.match(css, /html\[data-subtitle-contrast="high"\] \.audio-cue-caption/);
});

test('objective-critical event announcements remain visible independently of audio playback', () => {
  const ui = read('ui-system.js');
  const range = read('range.js');
  assert.match(ui, /announce\(title, detail = '', tone = 'neutral'/);
  assert.match(ui, /this\.announcement\.replaceChildren\(\)/);
  assert.match(range, /combatFeed\.announce\('OBJECTIVE PLANTED'/);
  assert.match(range, /combatFeed\.announce\('HIDDEN INTEL RECOVERED'/);
});

test('settings accurately disclose integrated original music and the absence of recorded dialogue', () => {
  const menu = read('menu.js');
  assert.match(menu, /Original looping menu, standard-match and Zombies soundtracks crossfade between scenes/);
  assert.match(menu, /recorded voice acting is not included/);
  assert.match(menu, /DIALOGUE CHANNEL/);
});

test('audio volume and mute changes report actual local persistence success or failure', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    const writes = [];
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null, setItem: (key, value) => writes.push([key, value]) } });
    const audio = new AudioSystem();
    audio.setSetting('master', 0.45);
    assert.equal(audio.getSaveStatus(), true);
    audio.setSetting('muted', true);
    assert.equal(audio.getSaveStatus(), true);
    assert.equal(writes.length, 2);
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null, setItem() { throw new Error('blocked'); } } });
    audio.setSetting('master', 0.3);
    assert.equal(audio.getSaveStatus(), false);
    audio.dispose();
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});
