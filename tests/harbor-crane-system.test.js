import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { HarborCraneSystem } from '../harbor-crane-system.js';

test('only Harbor creates the interactive crane machinery system', () => {
  assert.equal(new HarborCraneSystem('harbor').snapshot().available, true);
  assert.equal(new HarborCraneSystem('foundry').snapshot().available, false);
  assert.equal(new HarborCraneSystem('training').setActive(true), false);
});

test('activating Harbor crane smoothly rotates the boom and lowers its cargo', () => {
  const crane = new HarborCraneSystem('harbor');
  assert.equal(crane.setActive(true), true);
  const first = crane.update(0.1);
  assert.ok(first.angle > 0 && first.angle < 0.72);
  assert.ok(first.loadDrop > 0 && first.loadDrop < 1.15);
  for (let i = 0; i < 120; i++) crane.update(0.1);
  const active = crane.snapshot();
  assert.equal(active.angle, 0.72);
  assert.equal(active.loadDrop, 1.15);
  assert.equal(active.active, true);
});

test('deactivation returns the crane boom and cargo to their home positions', () => {
  const crane = new HarborCraneSystem('harbor');
  crane.setActive(true);
  for (let i = 0; i < 120; i++) crane.update(0.1);
  crane.setActive(false);
  for (let i = 0; i < 120; i++) crane.update(0.1);
  assert.equal(crane.snapshot().angle, 0);
  assert.equal(crane.snapshot().loadDrop, 0);
  assert.equal(crane.snapshot().active, false);
});

test('crane motion clamps elapsed time, ignores invalid deltas and resets deterministically', () => {
  const crane = new HarborCraneSystem('harbor');
  crane.setActive(true);
  crane.update(1e9);
  assert.ok(crane.snapshot().angle < 0.3);
  crane.update(NaN);
  crane.update(Infinity);
  assert.ok(Number.isFinite(crane.snapshot().angle));
  assert.ok(Number.isFinite(crane.snapshot().loadDrop));
  const reset = crane.reset();
  assert.equal(reset.angle, 0);
  assert.equal(reset.loadDrop, 0);
  assert.equal(reset.active, false);
});

test('Harbor switch drives crane motion and replay seeking restores its active state', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const controls = fs.readFileSync(new URL('../map-control-system.js', import.meta.url), 'utf8');
  assert.match(range, /new HarborCraneSystem\(activeMap\.id\)/);
  assert.match(controls, /HARBOR CRANE CONTROL/);
  assert.match(controls, /Swing the crane boom and lower the suspended cargo load/);
  assert.match(range, /function buildHarborCrane\(\)/);
  assert.match(range, /function updateHarborCrane\(dt\)/);
  assert.match(range, /harborCraneSystem\?\.setActive\(result\.active\)/);
  assert.match(range, /harborCraneSystem\?\.setActive\(active\)/);
  assert.match(range, /harborCraneSystem\?\.reset\(\)/);
  assert.match(range, /updateHarborCrane\(dt\)/);
  assert.match(range, /addMapObject\(cranePivot\)/);
  assert.doesNotMatch(range.slice(range.indexOf('function buildHarborCrane'), range.indexOf('function buildMapAccessMechanism')), /world\.addStaticMesh/);
});
