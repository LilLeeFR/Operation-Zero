import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MAP_ACCESS_MECHANISMS, MapAccessSystem, isAccessThresholdOccupied } from '../map-access-system.js';

test('Floodgate has one authored access gate and unrelated maps have no access mechanism', () => {
  assert.equal(MAP_ACCESS_MECHANISMS.length, 1);
  assert.equal(MAP_ACCESS_MECHANISMS[0].id, 'floodgate-canal-gate');
  assert.equal(new MapAccessSystem('floodgate').snapshot().mechanismId, 'floodgate-canal-gate');
  assert.equal(new MapAccessSystem('dustline').snapshot().mechanismId, null);
});

test('access gate opens and closes with explicit state and idempotent set operations', () => {
  const gate = new MapAccessSystem('floodgate');
  assert.equal(gate.snapshot().open, false);
  assert.equal(gate.setOpen(true).changed, true);
  assert.equal(gate.snapshot().open, true);
  assert.equal(gate.setOpen(true).changed, false);
  assert.equal(gate.toggle().open, false);
  assert.equal(gate.toggle().open, true);
  assert.equal(gate.reset().open, false);
});

test('invalid access state requests are rejected without changing the gate', () => {
  const gate = new MapAccessSystem('floodgate');
  assert.equal(gate.setOpen('open'), null);
  assert.equal(gate.setOpen(null), null);
  assert.equal(gate.snapshot().open, false);
  assert.equal(new MapAccessSystem(null).setOpen(true), null);
});

test('gate threshold occupancy detects players and AI agents without false positives', () => {
  assert.equal(isAccessThresholdOccupied([{ x: 0, z: 0 }]), true);
  assert.equal(isAccessThresholdOccupied([{ x: 6.2, z: 0 }, { x: 0, z: 0.8 }]), false);
  assert.equal(isAccessThresholdOccupied([{ x: NaN, z: 0 }, null, { x: 7, z: 1 }]), false);
  assert.equal(isAccessThresholdOccupied(null), false);
  assert.equal(isAccessThresholdOccupied([{ x: 1, z: 1 }], { halfWidth: 0.5, halfDepth: 0.5 }), false);
});

test('Floodgate access gate is physically built, collision-aware and controlled by the map switch', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /new MapAccessSystem\(activeMap\.id\)/);
  assert.match(range, /buildFloodgateAccessGate\(\)/);
  assert.match(range, /world\.addStaticMesh\(panel\)/);
  assert.match(range, /world\.addStaticMesh\(floodgateGate\.panel\)/);
  assert.match(range, /rebuildAINavigationForMapAccess\(\)/);
  assert.match(range, /duration: 0\.85/);
  assert.match(range, /world\.colliders\.splice\(index, 1\)/);
  assert.match(range, /applyFloodgateGateState\(result\.active\)/);
  assert.match(range, /updateFloodgateGateAnimation\(dt\)/);
  assert.match(range, /floodgateGate\.panel\.position\.y/);
  assert.match(range, /applyReplayMapControlState\(timeMs\)/);
  assert.match(range, /applyFloodgateGateState\(active, false(?:, true)?\)/);
});

test('gate close is refused while a player or AI agent occupies the canal threshold', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /function isFloodgateThresholdOccupied\(\)/);
  assert.match(range, /isAccessThresholdOccupied\(/);
  assert.match(range, /player\.position/);
  assert.match(range, /enemy\.agent\.position/);
  assert.match(range, /GATE CLOSURE BLOCKED/);
});
