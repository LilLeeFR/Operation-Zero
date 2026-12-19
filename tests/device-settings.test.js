import test from 'node:test';
import assert from 'node:assert/strict';
import { GamepadController } from '../controller.js';
import { AudioSystem } from '../audio-system.js';

function makeStorage(seed = {}) {
  const data = new Map(Object.entries(seed));
  return {
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, String(value)); },
    removeItem(key) { data.delete(key); },
  };
}

test('controller settings clamp values and persist preferences', () => {
  globalThis.localStorage = makeStorage();
  const controller = new GamepadController();
  controller.setSetting('deadZone', 0.9);
  controller.setSetting('sensitivity', 0.1);
  controller.setSetting('invertY', true);
  controller.setSetting('vibration', false);

  const settings = controller.getSettings();
  assert.equal(settings.deadZone, 0.4);
  assert.equal(settings.sensitivity, 0.35);
  assert.equal(settings.invertY, true);
  assert.equal(settings.vibration, false);

  const saved = JSON.parse(globalThis.localStorage.getItem('operation-zero-controller-settings'));
  assert.equal(saved.deadZone, 0.4);
  assert.equal(saved.sensitivity, 0.35);
  assert.equal(saved.invertY, true);
});

test('controller remapping accepts a supported action and emits completion', () => {
  globalThis.localStorage = makeStorage();
  const controller = new GamepadController();
  const events = [];
  controller.on('remapped', event => events.push(event));

  assert.equal(controller.beginRemap('jump'), true);
  assert.equal(controller.beginRemap('not-a-controller-action'), false);
  const buttons = Array.from({ length: 16 }, (_, index) => ({
    pressed: index === 1,
    value: index === 1 ? 1 : 0,
  }));
  controller.readPad({ id: 'Test Pad', buttons, axes: [0, 0, 0, 0] });

  assert.equal(controller.getSettings().mapping.jump, 1);
  assert.deepEqual(events, [{ action: 'jump', index: 1 }]);
});

test('controller produces neutral movement inside the configured dead zone', () => {
  globalThis.localStorage = makeStorage();
  const controller = new GamepadController();
  controller.readPad({
    id: 'Test Pad',
    buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
    axes: [0.05, -0.04, 0.03, -0.02],
  });
  const input = controller.getGameplayInput();
  assert.equal(input.moveX, 0);
  assert.ok(Math.abs(input.moveY) < Number.EPSILON);
  assert.equal(input.lookX, 0);
  assert.ok(Math.abs(input.lookY) < Number.EPSILON);
});

test('controller input subscriptions can be removed', () => {
  globalThis.localStorage = makeStorage();
  const controller = new GamepadController();
  let calls = 0;
  const unsubscribe = controller.on('inputsource', () => calls++);
  controller.setInputSource('controller');
  unsubscribe();
  controller.setInputSource('keyboard');
  assert.equal(calls, 1);
});

test('audio settings clamp and persist volume preferences', () => {
  globalThis.localStorage = makeStorage();
  const audio = new AudioSystem();
  audio.setSetting('master', 1.7);
  audio.setSetting('effects', -0.5);
  audio.setSetting('ambience', 0.42);
  audio.setSetting('muted', true);

  assert.deepEqual(audio.getSettings(), {
    master: 1,
    effects: 0,
    ambience: 0.42,
    music: 0.7,
    dialogue: 1,
    muted: true,
  });
  const saved = JSON.parse(globalThis.localStorage.getItem('operation-zero-audio-settings'));
  assert.equal(saved.master, 1);
  assert.equal(saved.effects, 0);
  assert.equal(saved.ambience, 0.42);
  assert.equal(saved.music, 0.7);
  assert.equal(saved.dialogue, 1);
  assert.equal(saved.muted, true);
  audio.dispose();
});

test('audio system safely handles unavailable browser audio APIs', () => {
  const audio = new AudioSystem();
  assert.equal(audio.unlock(), false);
  assert.equal(audio.play('ui-select'), false);
  audio.dispose();
  assert.equal(audio.unlock(), false);
});
