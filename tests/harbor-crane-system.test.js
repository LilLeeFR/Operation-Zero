import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { HarborCraneSystem } from '../harbor-crane-system.js';
import { createReplayEventIndex, getReplayEventStream } from '../replay-system.js';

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

test('replay seeking reconstructs crane motion from recorded activation intervals', () => {
  const crane = new HarborCraneSystem('harbor');
  const events = [
    { type: 'environment-control', timeMs: 1000, data: { id: 'harbor-crane-markers', active: true } },
    { type: 'environment-control', timeMs: 4000, data: { id: 'harbor-crane-markers', active: false } },
  ];
  const active = crane.setReplayState(events, 2500);
  assert.equal(active.active, true);
  assert.ok(active.angle > 0 && active.loadDrop > 0);
  const returning = crane.setReplayState(events, 5000);
  assert.equal(returning.active, false);
  assert.ok(returning.angle < active.angle);
  assert.ok(returning.loadDrop < active.loadDrop);
  assert.equal(crane.setReplayState(null, 5000), false);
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

test('replay seeking reconstructs Harbor crane motion across activation and deactivation events', () => {
  const crane = new HarborCraneSystem('harbor');
  const events = [
    { timeMs: 0, type: 'environment-control', data: { id: 'harbor-crane-markers', active: true } },
    { timeMs: 2000, type: 'environment-control', data: { id: 'harbor-crane-markers', active: false } },
  ];
  const state = crane.setReplayState(events, 2500);
  const angleAtStop = 0.72 * (1 - Math.exp(-3.2 * 2));
  const loadAtStop = 1.15 * (1 - Math.exp(-2.8 * 2));
  assert.ok(Math.abs(state.angle - angleAtStop * Math.exp(-3.2 * 0.5)) < 1e-9);
  assert.ok(Math.abs(state.loadDrop - loadAtStop * Math.exp(-2.8 * 0.5)) < 1e-9);
  assert.equal(state.active, false);
  const repeated = crane.setReplayState(events, 2500);
  assert.deepEqual(repeated, state);
});

test('Harbor switch drives crane motion and replay seeking restores its active state', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const controls = fs.readFileSync(new URL('../map-control-system.js', import.meta.url), 'utf8');
  assert.match(range, /new HarborCraneSystem\(activeMap\.id\)/);
  assert.match(controls, /HARBOR CRANE CONTROL/);
  assert.match(controls, /Swing the crane boom and lower the suspended cargo load/);
  assert.match(range, /function buildHarborCrane\(\)/);
  assert.match(range, /function updateHarborCrane\(dt\)/);
  assert.match(range, /replayPlayback \? harborCraneSystem\?\.snapshot\(\) : harborCraneSystem\?\.update\(dt\)/);
  assert.match(range, /harborCraneSystem\?\.setActive\(result\.active\)/);
  assert.match(range, /harborCraneSystem\.setReplayState\(getReplayEventStream\(replayPlayback\.eventIndex, 'control', control\.id\), timeMs, control\.id, true\)/);
  assert.match(range, /updateHarborCrane\(0\)/);
  assert.match(range, /harborCraneSystem\?\.reset\(\)/);
  assert.match(range, /updateHarborCrane\(dt\)/);
  assert.match(range, /addMapObject\(cranePivot\)/);
  assert.doesNotMatch(range.slice(range.indexOf('function buildHarborCrane'), range.indexOf('function buildMapAccessMechanism')), /world\.addStaticMesh/);
});

test('indexed crane replay stream reconstructs control transitions and rejects negative time', () => {
  const crane = new HarborCraneSystem('harbor');
  const events = [
    { timeMs: 100, sequence: 1, type: 'environment-control', data: { id: 'harbor-crane-markers', active: true } },
    { timeMs: 800, sequence: 2, type: 'environment-control', data: { id: 'harbor-crane-markers', active: false } },
  ];
  const state = crane.setReplayState(events, 500, 'harbor-crane-markers', true);
  assert.equal(state.active, true);
  assert.ok(state.angle > 0);
  assert.equal(crane.setReplayState(events, -1, 'harbor-crane-markers', true), false);
});

test('immutable indexed crane replay timelines reuse transition checkpoints across reverse seeks', () => {
  const events = [
    { timeMs: 100, sequence: 1, type: 'environment-control', data: { id: 'harbor-crane-markers', active: true, mapId: 'harbor' } },
    { timeMs: 900, sequence: 2, type: 'environment-control', data: { id: 'harbor-crane-markers', active: false, mapId: 'harbor' } },
    { timeMs: 1500, sequence: 3, type: 'environment-control', data: { id: 'harbor-crane-markers', active: true, mapId: 'harbor' } },
  ];
  const index = createReplayEventIndex(events, { mapId: 'harbor', durationMs: 2000 });
  const stream = getReplayEventStream(index, 'control', 'harbor-crane-markers');
  const indexed = new HarborCraneSystem('harbor');
  const reference = new HarborCraneSystem('harbor');
  assert.deepEqual(indexed.setReplayState(stream, 1200, 'harbor-crane-markers', true),
    reference.setReplayState(events, 1200));
  const cache = indexed.replayCache;
  assert.equal(Object.isFrozen(cache.checkpoints), true);
  indexed.setReplayState(stream, 1800, 'harbor-crane-markers', true);
  assert.equal(indexed.replayCache, cache);
  assert.deepEqual(indexed.setReplayState(stream, 500, 'harbor-crane-markers', true),
    reference.setReplayState(events, 500));
  assert.equal(indexed.replayCache, cache);
});
