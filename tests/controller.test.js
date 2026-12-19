import test from 'node:test';
import assert from 'node:assert/strict';
import { GamepadController, readGamepads } from '../controller.js';

test('Gamepad API reads connected devices without exposing sparse entries', () => {
  const first = { index: 0, connected: true };
  const second = { index: 2, connected: true };
  const pads = readGamepads({ getGamepads: () => [first, null, second] });
  assert.deepEqual(pads, [first, second]);
});

test('Gamepad API access failures return an empty poll result and remain recoverable', () => {
  let available = false;
  const source = {
    getGamepads() {
      if (!available) throw new DOMException('Document is not active.', 'InvalidStateError');
      return [{ index: 0, connected: true }];
    },
  };
  assert.deepEqual(readGamepads(source), []);
  available = true;
  assert.equal(readGamepads(source)[0].index, 0);
  assert.deepEqual(readGamepads(null), []);
});

test('controller polling refreshes a replacement device that reuses the same index', () => {
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const previousRaf = Object.getOwnPropertyDescriptor(globalThis, 'requestAnimationFrame');
  let currentPad = { index: 0, id: 'Xbox One Controller', connected: true, axes: [], buttons: [] };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [currentPad] } });
  Object.defineProperty(globalThis, 'requestAnimationFrame', { configurable: true, value: () => 1 });
  try {
    const controller = new GamepadController();
    controller.running = true;
    const connections = [];
    controller.on('connection', event => connections.push(event.id));
    controller.poll();
    assert.match(controller.getStatus(), /Xbox One Controller/);

    currentPad = { index: 0, id: 'Xbox Series Controller', connected: true, axes: [], buttons: [] };
    controller.poll();
    assert.match(controller.getStatus(), /Xbox Series Controller/);
    assert.deepEqual(connections, ['Xbox One Controller', 'Xbox Series Controller']);
    controller.running = false;
  } finally {
    if (previousNavigator) Object.defineProperty(globalThis, 'navigator', previousNavigator);
    else delete globalThis.navigator;
    if (previousRaf) Object.defineProperty(globalThis, 'requestAnimationFrame', previousRaf);
    else delete globalThis.requestAnimationFrame;
  }
});


test('controller normalizes malformed Gamepad button and axis data without throwing', () => {
  const controller = new GamepadController();
  assert.doesNotThrow(() => controller.readPad({ id: 'Sparse Pad', buttons: null, axes: null }));
  assert.equal(controller.getGameplayInput().moveX, 0);
  assert.equal(controller.getGameplayInput().lookY, 0);
  assert.doesNotThrow(() => controller.readPad({
    id: 'Malformed Values',
    buttons: [null, { value: Number.NaN, pressed: false }, { value: 2, pressed: false }],
    axes: [Number.NaN, Infinity, -4, 0.5],
  }));
  const input = controller.getGameplayInput();
  assert.ok(Number.isFinite(input.moveX));
  assert.ok(Number.isFinite(input.moveY));
  assert.ok(Number.isFinite(input.lookX));
  assert.ok(Number.isFinite(input.lookY));
  assert.ok(Math.abs(input.moveX) <= 1);
  assert.ok(Math.abs(input.moveY) <= 1);
  assert.ok(Math.abs(input.lookX) <= 2.5);
  assert.ok(Math.abs(input.lookY) <= 2.5);
});


test('stale disconnect event cannot detach a replacement controller on the same index', () => {
  const controller = new GamepadController();
  controller.gamepad = { index: 0, id: 'Replacement Xbox Controller', connected: true };
  const events = [];
  controller.on('connection', event => events.push(event));
  controller._onDisconnected({ gamepad: { index: 0, id: 'Previous Xbox Controller' } });
  assert.equal(controller.gamepad.id, 'Replacement Xbox Controller');
  assert.deepEqual(events, []);
  controller._onDisconnected({ gamepad: { index: 0, id: 'Replacement Xbox Controller' } });
  assert.equal(controller.gamepad, null);
  assert.deepEqual(events, [{ connected: false, id: 'Replacement Xbox Controller' }]);
});
