import test from 'node:test';
import assert from 'node:assert/strict';
import { isFiniteObjectiveVector, normalizeEliminationTag, normalizeObjectiveAgents, normalizeObjectiveScore } from '../objective-validation.js';

const vector = (x, y, z) => ({ x, y, z, distanceTo: () => 1 });

test('Kill Confirmed elimination tags accept only valid teams and finite coordinates', () => {
  assert.deepEqual(normalizeEliminationTag('blue', { x: 1, z: 3 }), { team: 'blue', position: { x: 1, y: 0.08, z: 3 } });
  assert.equal(normalizeEliminationTag('red', { x: 1, y: 2, z: 3 }).team, 'red');
  assert.equal(normalizeEliminationTag('green', { x: 1, y: 2, z: 3 }), null);
  assert.equal(normalizeEliminationTag('blue', { x: NaN, y: 2, z: 3 }), null);
  assert.equal(normalizeEliminationTag('blue', { x: 1, y: Infinity, z: 3 }), null);
  assert.equal(normalizeEliminationTag('blue', null), null);
});

test('objective scoring rejects NaN, infinity, zero and negative point awards', () => {
  assert.equal(normalizeObjectiveScore(10, 2, 30), 12);
  assert.equal(normalizeObjectiveScore(10, 0, 30), null);
  assert.equal(normalizeObjectiveScore(10, -2, 30), null);
  assert.equal(normalizeObjectiveScore(10, NaN, 30), null);
  assert.equal(normalizeObjectiveScore(10, Infinity, 30), null);
});

test('objective score awards are capped at the configured score limit', () => {
  assert.equal(normalizeObjectiveScore(29, 5, 30), 30);
  assert.equal(normalizeObjectiveScore(30, 1, 30), 30);
});

test('objective participant filtering excludes malformed teams and positions', () => {
  const valid = { team: 'blue', position: vector(1, 2, 3) };
  const invalidTeam = { team: 'green', position: vector(1, 2, 3) };
  const invalidPosition = { team: 'red', position: { x: 1, y: NaN, z: 3, distanceTo: () => 1 } };
  const normalized = normalizeObjectiveAgents([valid, invalidTeam, invalidPosition, null]);
  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].id, 'agent-0');
  assert.equal(normalized[0].team, 'blue');
  assert.deepEqual({ x: normalized[0].position.x, y: normalized[0].position.y, z: normalized[0].position.z }, { x: 1, y: 2, z: 3 });
  assert.notEqual(normalized[0], valid);
  assert.equal(Object.isFrozen(normalized[0]), true);
  assert.deepEqual(normalizeObjectiveAgents(null), []);
});

test('objective vector guard requires a finite Three.js-compatible position', () => {
  assert.equal(isFiniteObjectiveVector(vector(0, 0, 0)), true);
  assert.equal(isFiniteObjectiveVector({ x: 0, y: 0, z: 0 }), false);
  assert.equal(isFiniteObjectiveVector(vector(0, NaN, 0)), false);
});
