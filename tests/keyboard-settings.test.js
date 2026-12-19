import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_KEYBOARD_BINDINGS,
  KEYBOARD_ACTIONS,
  normalizeKeyboardBindings,
  loadKeyboardBindings,
  getKeyboardBindings,
  setKeyboardBinding,
  resetKeyboardBindings,
  beginKeyboardRemap,
  cancelKeyboardRemap,
  getKeyboardRemapping,
  formatKeyCode,
} from '../keyboard-settings.js';

function makeStorage(seed = {}) {
  const data = new Map(Object.entries(seed));
  return {
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, String(value)); },
  };
}

test('keyboard bindings provide the complete default gameplay layout', () => {
  assert.equal(DEFAULT_KEYBOARD_BINDINGS.forward, 'KeyW');
  assert.equal(DEFAULT_KEYBOARD_BINDINGS.backward, 'KeyS');
  assert.equal(DEFAULT_KEYBOARD_BINDINGS.jump, 'Space');
  assert.equal(Object.keys(KEYBOARD_ACTIONS).length, 13);
});

test('keyboard bindings load persisted values and normalize duplicate or malformed entries', () => {
  assert.equal(loadKeyboardBindings(makeStorage({ 'operation-zero-keyboard-settings': JSON.stringify({ forward: 'KeyI', backward: 'KeyI', jump: 12 }) })).forward, 'KeyI');
  const normalized = normalizeKeyboardBindings({ forward: 'KeyI', backward: 'KeyI' });
  assert.equal(normalized.forward, 'KeyI');
  assert.equal(normalized.backward, 'KeyS');
  const collisionWithDefault = normalizeKeyboardBindings({ forward: 'KeyS', backward: 'KeyS' });
  assert.equal(new Set(Object.values(collisionWithDefault)).size, 13);
  assert.equal(collisionWithDefault.backward, 'F13');
  assert.equal(loadKeyboardBindings({ getItem() { throw new Error('blocked'); } }).forward, 'KeyW');
});

test('keyboard remapping persists unique keys and rejects conflicts', () => {
  const storage = makeStorage();
  assert.equal(beginKeyboardRemap('forward'), true);
  const changed = setKeyboardBinding('forward', 'KeyI', storage);
  assert.equal(changed.ok, true);
  assert.equal(getKeyboardBindings().forward, 'KeyI');
  assert.equal(JSON.parse(storage.getItem('operation-zero-keyboard-settings')).forward, 'KeyI');
  assert.deepEqual(setKeyboardBinding('backward', 'KeyI', storage), { ok: false, reason: 'conflict', conflict: 'forward' });
  assert.equal(getKeyboardRemapping(), null);
});

test('keyboard remapping rejects invalid actions and can be cancelled or reset', () => {
  assert.equal(beginKeyboardRemap('not-an-action'), false);
  assert.equal(beginKeyboardRemap('jump'), true);
  assert.equal(getKeyboardRemapping(), 'jump');
  assert.equal(cancelKeyboardRemap(), 'jump');
  assert.equal(getKeyboardRemapping(), null);
  assert.equal(setKeyboardBinding('jump', '', makeStorage()).ok, false);
  assert.equal(resetKeyboardBindings(makeStorage()).jump, 'Space');
});

test('keyboard key labels are readable for common and letter keys', () => {
  assert.equal(formatKeyCode('Space'), 'SPACE');
  assert.equal(formatKeyCode('KeyW'), 'W');
  assert.equal(formatKeyCode('ArrowLeft'), 'LEFT ARROW');
});
