import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ACCESSIBILITY_SETTINGS, normalizeAccessibilitySettings, loadAccessibilitySettings, setAccessibilitySetting, getAccessibilitySettings, applyAccessibilitySettings } from '../settings-system.js';
import { AudioSystem } from '../audio-system.js';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

function fakeStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), values };
}

test('accessibility preferences normalize supported color filters, text scales and motion flags', () => {
  const value = normalizeAccessibilitySettings({
    colorVision: 'deuteranopia', highContrast: true, textScale: 1.35, subtitleScale: 1.5,
    subtitleBackground: false, subtitleContrast: 'standard', reducedMotion: true,
    reducedCameraMotion: true, reducedScreenShake: false,
  });
  assert.deepEqual(value, {
    colorVision: 'deuteranopia', highContrast: true, textScale: 1.35, subtitleScale: 1.5,
    subtitleBackground: false, subtitleContrast: 'standard', reducedMotion: true,
    reducedCameraMotion: true, reducedScreenShake: false,
  });
  assert.deepEqual(normalizeAccessibilitySettings({ colorVision: 'invalid', textScale: 99, subtitleScale: -4 }), {
    ...DEFAULT_ACCESSIBILITY_SETTINGS, textScale: 1.5, subtitleScale: .8,
  });
});

test('accessibility settings persist and load safely from browser storage', () => {
  const storage = fakeStorage();
  const result = setAccessibilitySetting('textScale', 1.25, storage);
  assert.equal(result.textScale, 1.25);
  const stored = JSON.parse(storage.getItem('operation-zero-accessibility-settings'));
  assert.equal(stored.textScale, 1.25);
  assert.equal(loadAccessibilitySettings(storage).textScale, 1.25);
  assert.equal(loadAccessibilitySettings({ getItem: () => '{broken' }).textScale, 1);
  setAccessibilitySetting('textScale', 1, storage);
});

test('accessibility settings apply stable document classes, data attributes and CSS variables', () => {
  const classes = new Set();
  const root = {
    dataset: {},
    style: { values: new Map(), setProperty(name, value) { this.values.set(name, value); } },
    classList: {
      toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); },
    },
  };
  assert.equal(applyAccessibilitySettings({
    colorVision: 'tritanopia', highContrast: true, textScale: 1.3, subtitleScale: 1.4,
    subtitleBackground: false, subtitleContrast: 'high', reducedMotion: true,
    reducedCameraMotion: true, reducedScreenShake: true,
  }, root), true);
  assert.equal(root.dataset.colorVision, 'tritanopia');
  assert.equal(root.dataset.subtitleContrast, 'high');
  assert.equal(root.style.values.get('--oz-text-scale'), '1.3');
  assert.equal(root.style.values.get('--oz-subtitle-scale'), '1.4');
  assert.equal(root.style.values.get('--oz-subtitle-background'), '0');
  assert.ok(classes.has('oz-high-contrast'));
  assert.ok(classes.has('oz-reduced-motion'));
  assert.ok(classes.has('oz-reduced-camera-motion'));
  assert.ok(classes.has('oz-reduced-screen-shake'));
});

test('audio mixer persists independent music and dialogue channel levels', () => {
  const audio = new AudioSystem();
  audio.setSetting('music', .25);
  audio.setSetting('dialogue', .9);
  assert.equal(audio.getSettings().music, .25);
  assert.equal(audio.getSettings().dialogue, .9);
  audio.dispose();
});

test('music and dialogue channel routing is separate from effects and environment ambience', () => {
  const audio = read('audio-system.js');
  assert.match(audio, /this\.musicGain = this\.context\.createGain\(\)/);
  assert.match(audio, /this\.dialogueGain = this\.context\.createGain\(\)/);
  assert.match(audio, /options\.channel === 'music' \? this\.musicGain/);
  assert.match(audio, /options\.channel === 'dialogue' \? this\.dialogueGain/);
  assert.match(audio, /this\.ambienceGain\.gain\.setTargetAtTime/);
});

test('settings UI exposes persisted color vision, subtitles, contrast and motion controls', () => {
  const menu = read('menu.js');
  const css = read('styles.css');
  const html = read('index.html');
  for (const id of ['access-color-vision', 'access-high-contrast', 'access-text-scale', 'access-subtitle-scale', 'access-subtitle-background', 'access-subtitle-contrast', 'access-reduced-motion', 'access-reduced-camera', 'access-reduced-shake']) {
    assert.ok(menu.includes(id), 'Missing accessibility control ' + id);
  }
  assert.match(menu, /setAccessibilitySetting\(name, value\)/);
  assert.match(menu, /audio-music/);
  assert.match(menu, /audio-dialogue/);
  assert.match(css, /#match-cinematic-subtitle/);
  assert.match(css, /oz-reduced-motion/);
  assert.match(css, /oz-reduced-screen-shake/);
  assert.match(html, /oz-protanopia/);
  assert.match(html, /oz-deuteranopia/);
  assert.match(html, /oz-tritanopia/);
});

test('reduced camera motion changes the live first-person mouse and controller look multiplier', () => {
  const player = read('rosie/roseblox.js');
  const range = read('range.js');
  assert.match(player, /this\.lookSensitivityMultiplier = clamp/);
  assert.match(player, /this\.mouseSensitivity \* this\.lookSensitivityMultiplier/);
  assert.match(player, /2\.25 \* step \* this\.lookSensitivityMultiplier/);
  assert.match(range, /getEffectiveReducedCameraMotion\(\)/);
  assert.match(range, /onAccessibilitySettingsChange\(applyReducedCameraMotion\)/);
  assert.match(range, /onSystemMotionPreferenceChange\(applyReducedCameraMotion\)/);
});

test('screen-shake reduction disables any marked interface shake animation', () => {
  const css = read('styles.css');
  assert.match(css, /oz-reduced-screen-shake \.oz-screen-shake/);
});

test('operating-system reduced-motion preference safely enables reduced camera motion', async () => {
  const { resolveReducedCameraMotion, getEffectiveReducedCameraMotion } = await import('../settings-system.js');
  assert.equal(resolveReducedCameraMotion(false, false), false);
  assert.equal(resolveReducedCameraMotion(true, false), true);
  assert.equal(resolveReducedCameraMotion(false, true), true);
  assert.equal(resolveReducedCameraMotion(true, true), true);
  assert.equal(typeof getEffectiveReducedCameraMotion(), 'boolean');
});

test('system motion preference watcher forwards live changes and removes its listener', async () => {
  const { watchSystemMotionPreference } = await import('../settings-system.js');
  let queryListener;
  const listeners = new Set();
  const mediaQuery = {
    addEventListener(name, callback) { if (name === 'change') { queryListener = callback; listeners.add(callback); } },
    removeEventListener(name, callback) { if (name === 'change') listeners.delete(callback); },
  };
  const notifications = [];
  const unsubscribe = watchSystemMotionPreference(mediaQuery, matches => notifications.push(matches));
  queryListener({ matches: true });
  queryListener({ matches: false });
  assert.deepEqual(notifications, [true, false]);
  unsubscribe();
  assert.equal(listeners.size, 0);
});

test('mobile layout accounts for safe-area insets and dynamic viewport height', () => {
  const css = read('styles.css');
  const html = read('index.html');
  assert.match(html, /viewport-fit=cover/);
  assert.match(css, /env\(safe-area-inset-top\)/);
  assert.match(css, /env\(safe-area-inset-bottom\)/);
  assert.match(css, /@supports\s*\(height:\s*100dvh\)/);
  assert.match(css, /@media\s*\(pointer:\s*coarse\)/);
  assert.match(css, /min-height:\s*44px/);
});

test('forced-colors mode retains native system colors and visible keyboard focus', () => {
  const css = read('styles.css');
  assert.match(css, /@media\s*\(forced-colors:\s*active\)/);
  assert.match(css, /forced-color-adjust:\s*auto/);
  assert.match(css, /color:\s*ButtonText/);
  assert.match(css, /background:\s*Canvas/);
  assert.match(css, /outline:\s*2px solid Highlight/);
  assert.match(css, /color:\s*CanvasText/);
});

test('system motion watcher supports legacy Safari media-query listeners and removes them', async () => {
  const { watchSystemMotionPreference } = await import('../settings-system.js');
  let listener;
  let removed = false;
  const mediaQuery = {
    addListener(callback) { listener = callback; },
    removeListener(callback) { removed = listener === callback; },
  };
  const values = [];
  const unsubscribe = watchSystemMotionPreference(mediaQuery, value => values.push(value));
  listener({ matches: true });
  listener({ matches: false });
  unsubscribe();
  assert.deepEqual(values, [true, false]);
  assert.equal(removed, true);
});

test('system motion watcher safely ignores unsupported media-query targets', async () => {
  const { watchSystemMotionPreference } = await import('../settings-system.js');
  let notifications = 0;
  const unsubscribe = watchSystemMotionPreference({}, () => notifications++);
  assert.doesNotThrow(() => unsubscribe());
  assert.equal(notifications, 0);
});
