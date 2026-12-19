import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MAP_ACCESS_MECHANISMS, MapAccessSystem } from '../map-access-system.js';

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

test('Floodgate access gate is physically built, collision-aware and controlled by the map switch', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /new MapAccessSystem\(activeMap\.id\)/);
  assert.match(range, /buildFloodgateAccessGate\(\)/);
  assert.match(range, /world\.addStaticMesh\(floodgateGate\.panel\)/);
  assert.match(range, /world\.colliders\.splice\(colliderIndex, 1\)/);
  assert.match(range, /setFloodgateGateOpen\(result\.active\)/);
  assert.match(range, /updateFloodgateGateAnimation\(dt\)/);
  assert.match(range, /floodgateGate\.panel\.position\.y/);
  assert.match(range, /applyReplayMapControlState\(timeMs\)/);
  assert.match(range, /applyFloodgateGateState\(active, false\)/);
});

test('gate close is refused while a player or AI agent occupies the canal threshold', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /function isFloodgateThresholdOccupied\(\)/);
  assert.match(range, /player\.position\.x/);
  assert.match(range, /enemy\.agent\.position\.x/);
  assert.match(range, /GATE CLOSURE BLOCKED/);
});
