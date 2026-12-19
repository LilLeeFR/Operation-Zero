import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_GRAPHICS_SETTINGS,
  normalizeGraphicsSettings,
  loadGraphicsSettings,
  getGraphicsSettings,
  setGraphicsSetting,
  onGraphicsSettingsChange,
  applyGraphicsSettings,
  applyHudScale,
} from '../settings-system.js';

function makeStorage(seed = {}) {
  const data = new Map(Object.entries(seed));
  return {
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, String(value)); },
  };
}

test('graphics settings reject unknown quality values and return independent defaults', () => {
  assert.deepEqual(normalizeGraphicsSettings({ quality: 'ultra' }), { quality: 'high', hudScale: 1, weatherEffects: true, weatherIntensity: 1 });
  assert.deepEqual(normalizeGraphicsSettings(null), { quality: 'high', hudScale: 1, weatherEffects: true, weatherIntensity: 1 });
  assert.ok(Object.isFrozen(DEFAULT_GRAPHICS_SETTINGS));
  const first = getGraphicsSettings();
  first.quality = 'low';
  assert.equal(getGraphicsSettings().quality, 'high');
});

test('graphics settings recover safely from malformed or inaccessible storage', () => {
  assert.deepEqual(loadGraphicsSettings(makeStorage({
    'operation-zero-graphics-settings': '{bad-json',
  })), { quality: 'high', hudScale: 1, weatherEffects: true, weatherIntensity: 1 });
  assert.deepEqual(loadGraphicsSettings({
    getItem() { throw new Error('storage blocked'); },
  }), { quality: 'high', hudScale: 1, weatherEffects: true, weatherIntensity: 1 });
});

test('graphics setting changes notify subscribers with isolated snapshots', () => {
  const storage = makeStorage();
  const received = [];
  const unsubscribe = onGraphicsSettingsChange(settings => received.push(settings));
  try {
    const changed = setGraphicsSetting('quality', 'balanced', storage);
    assert.deepEqual(changed, { quality: 'balanced', hudScale: 1, weatherEffects: true, weatherIntensity: 1 });
    assert.deepEqual(received, [{ quality: 'balanced', hudScale: 1, weatherEffects: true, weatherIntensity: 1 }]);
    received[0].quality = 'low';
    assert.equal(getGraphicsSettings().quality, 'balanced');
    assert.deepEqual(JSON.parse(storage.getItem('operation-zero-graphics-settings')), { quality: 'balanced', hudScale: 1, weatherEffects: true, weatherIntensity: 1 });
  } finally {
    unsubscribe();
  }

  setGraphicsSetting('quality', 'low', storage);
  assert.equal(received.length, 1);
});

test('unknown graphics settings do not alter or persist current preferences', () => {
  const storage = makeStorage();
  const before = getGraphicsSettings();
  const after = setGraphicsSetting('brightness', 0.5, storage);
  assert.deepEqual(after, before);
  assert.equal(storage.getItem('operation-zero-graphics-settings'), null);
});

test('renderer quality respects device pixel ratio and handles absent renderer', () => {
  const previous = globalThis.devicePixelRatio;
  try {
    globalThis.devicePixelRatio = 1.25;
    const renderer = {
      pixelRatio: 0,
      shadowMap: { enabled: false },
      setPixelRatio(value) { this.pixelRatio = value; },
    };
    assert.equal(applyGraphicsSettings(renderer, { quality: 'high' }), true);
    assert.equal(renderer.pixelRatio, 1.25);
    assert.equal(renderer.shadowMap.enabled, true);
    assert.equal(applyGraphicsSettings(renderer, { quality: 'low', hudScale: 1 }), true);
    assert.equal(renderer.pixelRatio, 1);
    assert.equal(renderer.shadowMap.enabled, false);
    assert.equal(applyGraphicsSettings(null), false);
  } finally {
    if (previous === undefined) delete globalThis.devicePixelRatio;
    else globalThis.devicePixelRatio = previous;
  }
});

test('HUD scale is clamped, persisted and applied without changing renderer quality', () => {
  const storage = makeStorage();
  setGraphicsSetting('quality', 'high', storage);
  const root = { style: { values: {}, setProperty(name, value) { this.values[name] = value; } } };
  const changed = setGraphicsSetting('hudScale', 1.15, storage);
  assert.equal(changed.hudScale, 1.15);
  assert.equal(changed.quality, 'high');
  assert.equal(JSON.parse(storage.getItem('operation-zero-graphics-settings')).hudScale, 1.15);
  assert.equal(applyHudScale(changed.hudScale, root), true);
  assert.equal(root.style.values['--oz-hud-scale'], '1.15');
  assert.equal(setGraphicsSetting('hudScale', 4, storage).hudScale, 1.2);
  assert.equal(normalizeGraphicsSettings({ hudScale: 0.1 }).hudScale, 0.8);
  assert.equal(applyHudScale(1, null), false);
});
