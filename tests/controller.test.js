import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeGamepadAxis, normalizeGamepadButtonValue, normalizeControllerDeadZone, selectConnectedGamepad, GamepadController, readGamepads } from '../controller.js';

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


test('gamepad axis and analog button values are clamped and finite', () => {
  assert.equal(normalizeGamepadAxis(2), 1);
  assert.equal(normalizeGamepadAxis(-2), -1);
  assert.equal(normalizeGamepadAxis(Number.NaN), 0);
  assert.equal(normalizeGamepadAxis(Infinity), 0);
  assert.equal(normalizeGamepadAxis(Symbol('bad')), 0);
  assert.equal(normalizeGamepadButtonValue({ value: 2 }), 1);
  assert.equal(normalizeGamepadButtonValue({ value: -1 }), 0);
  assert.equal(normalizeGamepadButtonValue({ value: Number.NaN, pressed: true }), 1);
  assert.equal(normalizeGamepadButtonValue(null), 0);
  assert.equal(normalizeGamepadButtonValue({ value: Symbol('bad'), pressed: true }), 1);
  assert.equal(normalizeGamepadButtonValue({ get value() { throw new Error('invalid'); } }), 0);
});

test('controller dead-zone values stay finite and within the supported range', () => {
  assert.equal(normalizeControllerDeadZone(0.2), 0.2);
  assert.equal(normalizeControllerDeadZone(-1), 0.05);
  assert.equal(normalizeControllerDeadZone(1), 0.4);
  assert.equal(normalizeControllerDeadZone(Number.NaN), 0.16);
  assert.equal(normalizeControllerDeadZone(Symbol('bad')), 0.16);
});

test('connected gamepad selection preserves identity and safely falls back', () => {
  const first = { index: 0, id: 'First', connected: true };
  const selected = { index: 2, id: 'Selected', connected: true };
  assert.equal(selectConnectedGamepad([first, null, selected], selected), selected);
  assert.equal(selectConnectedGamepad([first, null, selected], { index: 2, id: 'Old' }), first);
  assert.equal(selectConnectedGamepad([null, { index: 1, connected: false }]), null);
});

test('controller polling matches sparse Gamepad indexes instead of filtered-array positions', () => {
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const previousRaf = Object.getOwnPropertyDescriptor(globalThis, 'requestAnimationFrame');
  const first = { index: 0, id: 'First Controller', connected: true, axes: [], buttons: [] };
  const selected = { index: 2, id: 'Selected Controller', connected: true, axes: [], buttons: [] };
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { getGamepads: () => [first, null, selected] },
  });
  Object.defineProperty(globalThis, 'requestAnimationFrame', { configurable: true, value: () => 1 });
  try {
    const controller = new GamepadController();
    controller.running = true;
    controller.gamepad = selected;
    controller.poll();
    assert.equal(controller.gamepad, selected);
    assert.match(controller.getStatus(), /Selected Controller/);
    controller.running = false;
  } finally {
    if (previousNavigator) Object.defineProperty(globalThis, 'navigator', previousNavigator);
    else delete globalThis.navigator;
    if (previousRaf) Object.defineProperty(globalThis, 'requestAnimationFrame', previousRaf);
    else delete globalThis.requestAnimationFrame;
  }
});

test('controller replacement clears stale held buttons and navigation edges before reading the new pad', () => {
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const previousRaf = Object.getOwnPropertyDescriptor(globalThis, 'requestAnimationFrame');
  let currentPad = { index: 0, id: 'Old Pad', connected: true, axes: [], buttons: [{ pressed: true, value: 1 }] };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [currentPad] } });
  Object.defineProperty(globalThis, 'requestAnimationFrame', { configurable: true, value: () => 1 });
  try {
    const controller = new GamepadController();
    controller.running = true;
    controller.poll();
    assert.equal(controller.getGameplayInput().pressed.jump, true);
    currentPad = { index: 0, id: 'New Pad', connected: true, axes: [], buttons: [{ pressed: true, value: 1 }] };
    controller.poll();
    assert.equal(controller.getGameplayInput().pressed.jump, true);
    assert.equal(controller.getStatus().includes('New Pad'), true);
    controller.running = false;
  } finally {
    if (previousNavigator) Object.defineProperty(globalThis, 'navigator', previousNavigator); else delete globalThis.navigator;
    if (previousRaf) Object.defineProperty(globalThis, 'requestAnimationFrame', previousRaf); else delete globalThis.requestAnimationFrame;
  }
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

test('controller clears held inputs and pending navigation when the document becomes hidden', () => {
  const controller = new GamepadController();
  controller.gamepad = { index: 0, id: 'Visibility Test Pad', connected: true };
  controller.state = {
    ...controller.emptyState(),
    connected: true,
    id: 'Visibility Test Pad',
    moveX: 0.8,
    moveY: -0.7,
    actions: { ...controller.emptyState().actions, fire: true },
    pressed: { ...controller.emptyState().pressed, fire: true },
  };
  controller.previousButtons = [true, false];
  controller.lastNav = { x: 1, y: -1, at: 500 };
  let reset;
  controller.on('inputreset', event => { reset = event; });
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { hidden: true } });
  try {
    controller._onVisibilityChange();
    const input = controller.getGameplayInput();
    assert.equal(input.moveX, 0);
    assert.equal(input.moveY, 0);
    assert.equal(input.actions.fire, false);
    assert.equal(input.pressed.fire, false);
    assert.deepEqual(controller.previousButtons, []);
    assert.deepEqual(controller.lastNav, { x: 0, y: 0, at: 0 });
    assert.equal(controller.connected, true);
    assert.deepEqual(reset, { reason: 'hidden' });
  } finally {
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument);
    else delete globalThis.document;
  }
});

test('controller visibility resume resets button edges to prevent synthetic presses', () => {
  const controller = new GamepadController();
  controller.previousButtons = [true, true];
  controller.lastNav = { x: 1, y: 1, at: 700 };
  const events = [];
  controller.on('inputreset', event => events.push(event));
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { hidden: false } });
  try {
    controller._onVisibilityChange();
    assert.deepEqual(controller.previousButtons, []);
    assert.deepEqual(controller.lastNav, { x: 0, y: 0, at: 0 });
    assert.deepEqual(events, [{ reason: 'visible' }]);
  } finally {
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument);
    else delete globalThis.document;
  }
});

test('controller does not process gamepad input while the page is hidden', () => {
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const previousRaf = Object.getOwnPropertyDescriptor(globalThis, 'requestAnimationFrame');
  const pad = {
    index: 0, id: 'Hidden Page Pad', connected: true, axes: [1, 0, 0, 0],
    buttons: [{ pressed: true, value: 1 }],
  };
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { hidden: true } });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [pad] } });
  Object.defineProperty(globalThis, 'requestAnimationFrame', { configurable: true, value: () => 1 });
  try {
    const controller = new GamepadController();
    controller.running = true;
    controller.gamepad = pad;
    controller.poll();
    assert.equal(controller.getGameplayInput().moveX, 0);
    assert.equal(controller.getGameplayInput().actions.fire, false);
    assert.equal(controller.connected, true);
    controller.running = false;
  } finally {
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument); else delete globalThis.document;
    if (previousNavigator) Object.defineProperty(globalThis, 'navigator', previousNavigator); else delete globalThis.navigator;
    if (previousRaf) Object.defineProperty(globalThis, 'requestAnimationFrame', previousRaf); else delete globalThis.requestAnimationFrame;
  }
});

test('controller start and stop install and remove exactly one visibility listener', () => {
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const previousRaf = Object.getOwnPropertyDescriptor(globalThis, 'requestAnimationFrame');
  const previousCancel = Object.getOwnPropertyDescriptor(globalThis, 'cancelAnimationFrame');
  const previousAdd = Object.getOwnPropertyDescriptor(globalThis, 'addEventListener');
  const previousRemove = Object.getOwnPropertyDescriptor(globalThis, 'removeEventListener');
  const listeners = new Map();
  const documentListeners = new Map();
  const documentRef = {
    hidden: false,
    addEventListener(name, callback) { documentListeners.set(name, callback); },
    removeEventListener(name, callback) { if (documentListeners.get(name) === callback) documentListeners.delete(name); },
  };
  Object.defineProperty(globalThis, 'document', { configurable: true, value: documentRef });
  Object.defineProperty(globalThis, 'addEventListener', { configurable: true, value: (name, callback) => listeners.set(name, callback) });
  Object.defineProperty(globalThis, 'removeEventListener', { configurable: true, value: (name, callback) => { if (listeners.get(name) === callback) listeners.delete(name); } });
  Object.defineProperty(globalThis, 'requestAnimationFrame', { configurable: true, value: () => 1 });
  Object.defineProperty(globalThis, 'cancelAnimationFrame', { configurable: true, value: () => {} });
  try {
    const controller = new GamepadController();
    controller.start();
    controller.start();
    assert.equal(documentListeners.get('visibilitychange'), controller._onVisibilityChange);
    controller.stop();
    controller.stop();
    assert.equal(documentListeners.has('visibilitychange'), false);
    assert.equal(listeners.size, 0);
  } finally {
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument); else delete globalThis.document;
    if (previousRaf) Object.defineProperty(globalThis, 'requestAnimationFrame', previousRaf); else delete globalThis.requestAnimationFrame;
    if (previousCancel) Object.defineProperty(globalThis, 'cancelAnimationFrame', previousCancel); else delete globalThis.cancelAnimationFrame;
    if (previousAdd) Object.defineProperty(globalThis, 'addEventListener', previousAdd); else delete globalThis.addEventListener;
    if (previousRemove) Object.defineProperty(globalThis, 'removeEventListener', previousRemove); else delete globalThis.removeEventListener;
  }
});

test('hidden controller polling emits only one reset when inputs have already been neutralized', () => {
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const previousRaf = Object.getOwnPropertyDescriptor(globalThis, 'requestAnimationFrame');
  const pad = { index: 0, id: 'Hidden Poll Pad', connected: true, axes: [0, 0, 0, 0], buttons: [{ pressed: false, value: 0 }] };
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { hidden: true } });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [pad] } });
  Object.defineProperty(globalThis, 'requestAnimationFrame', { configurable: true, value: () => 1 });
  try {
    const controller = new GamepadController();
    controller.running = true;
    controller.gamepad = pad;
    controller.state = { ...controller.emptyState(), connected: true, moveX: 1 };
    controller.previousButtons = [true];
    let resets = 0;
    controller.on('inputreset', () => resets++);
    controller.poll();
    controller.poll();
    assert.equal(resets, 1);
    assert.equal(controller.getGameplayInput().moveX, 0);
    controller.running = false;
  } finally {
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument); else delete globalThis.document;
    if (previousNavigator) Object.defineProperty(globalThis, 'navigator', previousNavigator); else delete globalThis.navigator;
    if (previousRaf) Object.defineProperty(globalThis, 'requestAnimationFrame', previousRaf); else delete globalThis.requestAnimationFrame;
  }
});


test('controller rumble normalizes intensity and duration and skips no-op requests', async () => {
  const controller = new GamepadController();
  const calls = [];
  controller.gamepad = { id: 'Test Controller', vibrationActuator: {
    async playEffect(type, options) { calls.push({ type, options }); },
  } };
  assert.equal(await controller.rumble(0, 120), false);
  assert.equal(await controller.rumble(0.5, 0), false);
  assert.equal(await controller.rumble(2, 1500), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].type, 'dual-rumble');
  assert.equal(calls[0].options.duration, 1000);
  assert.equal(calls[0].options.strongMagnitude, 1);
  assert.equal(calls[0].options.weakMagnitude, 0.65);
  assert.equal(await controller.rumble(Number.NaN, Number.NaN), true);
  assert.equal(calls[1].options.duration, 120);
  assert.equal(calls[1].options.strongMagnitude, 0.5);
});


test('controller listener failures do not prevent later subscribers or stop polling flow', () => {
  const controller = new GamepadController();
  const calls = [];
  const originalError = console.error;
  console.error = () => {};
  try {
    controller.on('sample', () => { calls.push('first'); throw new Error('listener failure'); });
    controller.on('sample', () => calls.push('second'));
    assert.doesNotThrow(() => controller.emit('sample', { value: 1 }));
    assert.deepEqual(calls, ['first', 'second']);
  } finally {
    console.error = originalError;
  }
});

test('controller subscriptions reject invalid callbacks and remove empty listener sets idempotently', () => {
  const controller = new GamepadController();
  assert.doesNotThrow(() => controller.on('invalid', null)());
  let calls = 0;
  const unsubscribe = controller.on('sample', () => { calls++; });
  controller.emit('sample');
  unsubscribe();
  unsubscribe();
  controller.emit('sample');
  assert.equal(calls, 1);
  assert.equal(controller.listeners.has('sample'), false);
});

test('controller remapping ignores unsupported button indexes above the standard range', () => {
  const controller = new GamepadController();
  controller.beginRemap('fire');
  const buttons = Array.from({ length: 34 }, () => ({ pressed: false, value: 0 }));
  buttons[33] = { pressed: true, value: 1 };
  controller.readPad({ id: 'Extended Controller', buttons, axes: [] });
  assert.equal(controller.remappingAction, 'fire');
  assert.equal(controller.settings.mapping.fire, 7);
  buttons[33] = { pressed: false, value: 0 };
  buttons[4] = { pressed: true, value: 1 };
  controller.readPad({ id: 'Extended Controller', buttons, axes: [] });
  assert.equal(controller.remappingAction, null);
  assert.equal(controller.settings.mapping.fire, 4);
});

test('controller ignores malformed connection events and duplicate disconnects', () => {
  const controller = new GamepadController();
  const events = [];
  controller.on('connection', event => events.push(event));
  assert.doesNotThrow(() => controller._onConnected({ gamepad: null }));
  assert.doesNotThrow(() => controller._onConnected({ gamepad: { index: -1, id: 'Invalid' } }));
  assert.doesNotThrow(() => controller._onDisconnected({ gamepad: { index: 0, id: 'Unknown' } }));
  assert.equal(controller.connected, false);
  controller._onConnected({ gamepad: { index: 0, id: 'Valid Pad', connected: true } });
  controller._onDisconnected({ gamepad: { index: 0, id: 'Valid Pad' } });
  controller._onDisconnected({ gamepad: { index: 0, id: 'Valid Pad' } });
  assert.deepEqual(events, [
    { connected: true, id: 'Valid Pad' },
    { connected: false, id: 'Valid Pad' },
  ]);
});

test('unknown controller settings are ignored without persistence or notifications', () => {
  const controller = new GamepadController();
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const calls = [];
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { setItem(...args) { calls.push(args); } } });
  let notifications = 0;
  controller.on('settings', () => { notifications++; });
  try {
    const before = controller.getSettings();
    const after = controller.setSetting('unsupportedSetting', true);
    assert.deepEqual(after, before);
    assert.deepEqual(calls, []);
    assert.equal(notifications, 0);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});

test('controller stop is idempotent and emits one neutralization event', () => {
  const previousRaf = Object.getOwnPropertyDescriptor(globalThis, 'requestAnimationFrame');
  const previousCancel = Object.getOwnPropertyDescriptor(globalThis, 'cancelAnimationFrame');
  const previousAdd = Object.getOwnPropertyDescriptor(globalThis, 'addEventListener');
  const previousRemove = Object.getOwnPropertyDescriptor(globalThis, 'removeEventListener');
  Object.defineProperty(globalThis, 'addEventListener', { configurable: true, value: () => {} });
  Object.defineProperty(globalThis, 'removeEventListener', { configurable: true, value: () => {} });
  Object.defineProperty(globalThis, 'requestAnimationFrame', { configurable: true, value: () => 7 });
  Object.defineProperty(globalThis, 'cancelAnimationFrame', { configurable: true, value: () => {} });
  try {
    const controller = new GamepadController();
    const reasons = [];
    controller.on('inputreset', event => reasons.push(event.reason));
    controller.start();
    controller.stop();
    controller.stop();
    assert.deepEqual(reasons, ['stopped']);
    assert.equal(controller.running, false);
    assert.equal(controller.frameId, 0);
  } finally {
    if (previousRaf) Object.defineProperty(globalThis, 'requestAnimationFrame', previousRaf); else delete globalThis.requestAnimationFrame;
    if (previousCancel) Object.defineProperty(globalThis, 'cancelAnimationFrame', previousCancel); else delete globalThis.cancelAnimationFrame;
    if (previousAdd) Object.defineProperty(globalThis, 'addEventListener', previousAdd); else delete globalThis.addEventListener;
    if (previousRemove) Object.defineProperty(globalThis, 'removeEventListener', previousRemove); else delete globalThis.removeEventListener;
  }
});


test('valid controller setting updates return the normalized persisted snapshot', () => {
  const controller = new GamepadController();
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const saved = [];
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { setItem(key, value) { saved.push({ key, value: JSON.parse(value) }); } },
  });
  try {
    const result = controller.setSetting('sensitivity', 99);
    assert.equal(result.sensitivity, 2.5);
    assert.equal(saved.length, 1);
    assert.equal(saved[0].key, 'operation-zero-controller-settings');
    assert.equal(saved[0].value.sensitivity, 2.5);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});


test('controller event logging failures cannot interrupt later subscribers', () => {
  const controller = new GamepadController();
  const originalError = console.error;
  const calls = [];
  console.error = () => { throw new Error('logger unavailable'); };
  try {
    controller.on('guarded', () => { throw new Error('listener unavailable'); });
    controller.on('guarded', () => calls.push('continued'));
    assert.doesNotThrow(() => controller.emit('guarded'));
    assert.deepEqual(calls, ['continued']);
  } finally {
    console.error = originalError;
  }
});

test('controller setting updates safely normalize hostile numeric values', () => {
  const controller = new GamepadController();
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { setItem() {} } });
  try {
    assert.equal(controller.setSetting('deadZone', Symbol('bad')).deadZone, 0.16);
    assert.equal(controller.setSetting('sensitivity', Symbol('bad')).sensitivity, 1);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});

test('controller rumble safely rejects hostile values and throwing actuator accessors', async () => {
  const controller = new GamepadController();
  controller.gamepad = { get vibrationActuator() { throw new Error('actuator unavailable'); } };
  assert.equal(await controller.rumble(), false);
  controller.gamepad = { vibrationActuator: { async playEffect() { throw new Error('not supported'); } } };
  assert.equal(await controller.rumble(Symbol('bad'), Symbol('bad')), false);
});
