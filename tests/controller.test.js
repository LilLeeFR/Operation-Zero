import test from 'node:test';
import assert from 'node:assert/strict';
import { readGamepads } from '../controller.js';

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
