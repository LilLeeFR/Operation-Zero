import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MapGateSystem } from '../map-gate-system.js';

test('only Floodgate exposes the authored service gate', () => {
  const gate = new MapGateSystem('floodgate');
  const other = new MapGateSystem('dustline');
  assert.equal(gate.snapshot().gateId, 'floodgate-service-gate');
  assert.equal(gate.snapshot().colliderActive, true);
  assert.equal(other.snapshot().gateId, null);
  assert.equal(other.setOpen(true), false);
  assert.equal(other.update(0.1).available, false);
});

test('gate opens smoothly and removes its collision only after sufficient clearance', () => {
  const gate = new MapGateSystem('floodgate');
  assert.equal(gate.setOpen(true), true);
  const first = gate.update(0.1);
  assert.ok(first.progress > 0 && first.progress < 0.3);
  assert.equal(first.colliderActive, true);
  for (let i = 0; i < 20; i++) gate.update(0.1);
  assert.equal(gate.snapshot().progress, 1);
  assert.equal(gate.snapshot().colliderActive, false);
  assert.equal(gate.update(0.1).open, true);
});

test('gate closing restores collision before the moving panel reaches the closed position', () => {
  const gate = new MapGateSystem('floodgate');
  gate.setOpen(true);
  for (let i = 0; i < 20; i++) gate.update(0.1);
  gate.setOpen(false);
  let state = gate.update(0.1);
  assert.ok(state.progress < 1 && state.progress > gate.openThreshold);
  assert.equal(state.colliderActive, false);
  for (let i = 0; i < 4; i++) state = gate.update(0.1);
  assert.equal(state.colliderActive, false);
  assert.ok(state.progress > gate.closeThreshold);
  state = gate.update(0.1);
  assert.equal(state.colliderActive, true);
  assert.ok(state.progress <= gate.closeThreshold);
  for (let i = 0; i < 20; i++) state = gate.update(0.1);
  assert.equal(state.progress, 0);
  assert.equal(state.colliderActive, true);
});

test('gate input, delta and reset behavior remain bounded and deterministic', () => {
  const gate = new MapGateSystem('floodgate');
  gate.setOpen(true);
  gate.update(1e9);
  assert.ok(gate.snapshot().progress <= 0.18);
  gate.update(NaN);
  gate.update(Infinity);
  assert.equal(gate.snapshot().progress, 0.18);
  const reset = gate.reset();
  assert.equal(reset.progress, 0);
  assert.equal(reset.targetOpen, false);
  assert.equal(reset.colliderActive, true);
});

test('live map gate is integrated with the Floodgate switch, collision list and replay events', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /new MapGateSystem\(activeMap\.id\)/);
  assert.match(range, /function buildMapGate\(\)/);
  assert.match(range, /mapGateSystem\.setOpen\(result\.active\)/);
  assert.match(range, /world\.addStaticMesh\(gateMesh\)/);
  assert.match(range, /gateState\.colliderChanged/);
  assert.match(range, /new AINavigationGrid\(world\.colliders\)/);
  assert.match(range, /mapGateSystem\.update\(dt\)/);
  assert.match(range, /mapGateSystem\.setOpen\(active\)/);
});
