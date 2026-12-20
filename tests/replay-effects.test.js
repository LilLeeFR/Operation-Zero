import test from 'node:test';
import assert from 'node:assert/strict';
import { getReplayDebrisParticles } from '../replay-effects.js';

test('replay debris derives stable positions and rotations from absolute event time', () => {
  const events = [{ timeMs: 1000, type: 'environment-destroyed', data: { id: 'crate-a', type: 'crate', position: { x: 2, y: 1, z: -3 } } }];
  const first = getReplayDebrisParticles(events, 1500);
  const second = getReplayDebrisParticles(events, 1500);
  assert.deepEqual(first, second);
  assert.equal(first.length, 9);
  assert.ok(first[1].x !== 2);
  assert.equal(first[0].rotationX, 1.5);
  assert.equal(getReplayDebrisParticles(events, 1000).length, 9);
});

test('replay debris expires at each particle lifetime and disappears before destruction', () => {
  const events = [{ timeMs: 100, type: 'environment-destroyed', data: { id: 'glass-a', type: 'glass', position: { x: 0, y: 0, z: 0 } } }];
  assert.equal(getReplayDebrisParticles(events, 99).length, 0);
  assert.equal(getReplayDebrisParticles(events, 2500).length, 0);
});

test('replay debris uses registered prop position for older event records without position payloads', () => {
  const events = [{ timeMs: 0, type: 'environment-destroyed', data: { id: 'old-prop', type: 'light' } }];
  const particles = getReplayDebrisParticles(events, 500, id => id === 'old-prop' ? { x: 4, y: 2, z: 8 } : null);
  assert.equal(particles.length, 7);
  assert.equal(particles[0].x, 4);
  assert.equal(particles[0].z, 8.55);
});

test('replay debris ignores malformed events and caps active particles', () => {
  const events = [
    { timeMs: NaN, type: 'environment-destroyed', data: { id: 'bad', type: 'crate' } },
    { timeMs: 0, type: 'environment-destroyed', data: { id: 'no-position', type: 'crate' } },
    ...Array.from({ length: 8 }, (_, i) => ({ timeMs: 100, type: 'environment-destroyed', data: { id: 'crate-' + i, type: 'barrier', position: { x: i, y: 1, z: 0 } } })),
  ];
  assert.equal(getReplayDebrisParticles(events, 200).length, 40);
  assert.deepEqual(getReplayDebrisParticles(null, 200), []);
});
