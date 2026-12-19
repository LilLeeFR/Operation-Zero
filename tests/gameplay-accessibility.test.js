import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GamepadController } from '../controller.js';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('controller disconnect clears held input, switches to keyboard and cancels active remapping', () => {
  const controller = new GamepadController();
  controller.gamepad = { index: 0, id: 'Test Xbox Controller' };
  controller.state = {
    connected: true, id: 'Test Xbox Controller', moveX: .8, moveY: -.7, lookX: .5, lookY: .4,
    actions: { fire: true }, pressed: { fire: true }, buttonValues: [1],
  };
  controller.setInputSource('controller');
  controller.beginRemap('jump');
  let remapEvent = null;
  controller.on('remapped', event => { remapEvent = event; });

  controller._onDisconnected({ gamepad: { index: 0, id: 'Test Xbox Controller' } });

  assert.equal(controller.connected, false);
  assert.equal(controller.inputSource, 'keyboard');
  assert.equal(controller.remappingAction, null);
  assert.deepEqual(controller.getGameplayInput(), {
    moveX: 0, moveY: 0, lookX: 0, lookY: 0,
    actions: Object.fromEntries(Object.keys(controller.state.actions).map(key => [key, false])),
    pressed: Object.fromEntries(Object.keys(controller.state.pressed).map(key => [key, false])),
  });
  assert.deepEqual(remapEvent, { action: 'jump', cancelled: true });
});

test('missed browser disconnect events are recovered by the controller polling path', () => {
  const controller = read('controller.js');
  assert.match(controller, /else if \(!pad && this\.gamepad\)/);
  assert.match(controller, /this\.state = this\.emptyState\(\);[\s\S]*?this\.previousButtons = \[\];[\s\S]*?this\.cancelRemap\(\);[\s\S]*?this\.setInputSource\('keyboard'\)/);
});

test('gameplay control prompts are announced when the active input source changes', () => {
  const html = read('index.html');
  const range = read('range.js');
  assert.match(html, /id="control-prompts"[^>]*role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(range, /function updatePrompts\(\)/);
  assert.match(range, /controller\.on\('connection', event =>/);
  assert.match(range, /controller\.on\('inputsource', updatePrompts\)/);
  assert.match(range, /CONTROLLER DISCONNECTED/);
  assert.match(range, /CONTROLLER CONNECTED/);
});

test('training station status announces only actual text changes and exposes progress semantics', () => {
  const html = read('index.html');
  const range = read('range.js');
  assert.match(html, /id="training-station-prompt"[^>]*role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(html, /role="progressbar" aria-label="Training lesson progress"/);
  assert.match(range, /function setTrainingStatusText\(id, value\)/);
  assert.match(range, /element\.textContent !== value/);
  assert.match(range, /setTrainingStatusText\('training-station-prompt'/);
});

test('Zombies interaction instructions remain labelled without repeatedly announcing live progress', () => {
  const html = read('index.html');
  assert.match(html, /id="zombies-interaction" aria-label="Nearby interaction instructions" aria-live="off"/);
  assert.match(html, /id="zombies-warning" role="status" aria-live="polite"/);
});
