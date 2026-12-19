import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MultiLevelNavigationGraph } from '../multi-level-navigation.js';
import { AIConnectorTraversalSequencer } from '../ai-connector-traversal.js';
import { MAP_LIFTS } from '../map-lift-system.js';

const connector = (id, from, to, travelSeconds = 1) => ({
  id, from, to, travelSeconds,
  entry: { x: 0, y: 0, z: 0 }, exit: { x: 0, y: 4, z: 0 },
});

function adapter(log, id, { blocked = false } = {}) {
  let ticks = 0;
  return {
    start(agent, step) { log.push(['start', id, agent.id, step.from, step.to]); ticks = 0; return true; },
    update(agent, dt, step) {
      log.push(['update', id, dt, step.connectorId]);
      if (blocked) return { status: 'blocked' };
      return { status: ++ticks >= 2 ? 'complete' : 'active' };
    },
    reset(agent) { log.push(['reset', id, agent?.id]); },
    safeToReplan() { return true; },
  };
}

test('sequencer executes each adapter in multi-hop route order', () => {
  const graph = new MultiLevelNavigationGraph([
    connector('lift-a', 'ground', 'mezzanine', 2),
    connector('lift-b', 'mezzanine', 'roof', 3),
  ]);
  const log = [];
  const agent = { id: 'ai-01' };
  const sequence = new AIConnectorTraversalSequencer();
  assert.equal(sequence.start(agent, graph, new Map([
    ['lift-a', adapter(log, 'lift-a')],
    ['lift-b', adapter(log, 'lift-b')],
  ]), 'ground', 'roof'), true);
  assert.equal(sequence.snapshot().activeConnectorId, 'lift-a');
  sequence.update(0.1); sequence.update(0.1);
  assert.equal(sequence.snapshot().activeConnectorId, 'lift-b');
  sequence.update(0.1); sequence.update(0.1);
  assert.equal(sequence.snapshot().state, 'complete');
  assert.deepEqual(log.filter(row => row[0] === 'start').map(row => row[1]), ['lift-a', 'lift-b']);
  assert.equal(sequence.agent, null);
  assert.equal(sequence.graph, null);
  assert.equal(sequence.adapters.size, 0);
  assert.equal(sequence.snapshot().agentId, null);
});

test('sequencer refuses routes with missing physical adapters', () => {
  const graph = new MultiLevelNavigationGraph([connector('lift-a', 'ground', 'roof')]);
  const sequence = new AIConnectorTraversalSequencer();
  assert.equal(sequence.start({ id: 'ai' }, graph, new Map(), 'ground', 'roof'), false);
  assert.equal(sequence.snapshot().state, 'idle');
});

test('blocked connector pauses sequence and a safe graph change replans from current level', () => {
  const graph = new MultiLevelNavigationGraph([
    connector('lift-a', 'ground', 'mid', 1),
    connector('lift-b', 'mid', 'roof', 1),
    connector('stairs-alt', 'mid', 'roof', 5),
  ]);
  const log = [];
  const sequence = new AIConnectorTraversalSequencer();
  const agent = { id: 'ai' };
  const adapters = new Map([
    ['lift-a', adapter(log, 'lift-a')],
    ['lift-b', adapter(log, 'lift-b')],
    ['stairs-alt', adapter(log, 'stairs-alt')],
  ]);
  sequence.start(agent, graph, adapters, 'ground', 'roof');
  sequence.update(0.1); sequence.update(0.1);
  assert.equal(sequence.snapshot().currentLevel, 'mid');
  graph.update('lift-b', { blocked: true });
  assert.equal(sequence.notifyConnectorChanged(), true);
  assert.equal(sequence.snapshot().activeConnectorId, 'stairs-alt');
  assert.equal(sequence.snapshot().state, 'traversing');
});

test('unsafe active connector is not detached when graph changes', () => {
  const graph = new MultiLevelNavigationGraph([connector('lift-a', 'ground', 'roof')]);
  const log = [];
  const unsafe = adapter(log, 'lift-a');
  unsafe.safeToReplan = () => false;
  const sequence = new AIConnectorTraversalSequencer();
  sequence.start({ id: 'ai' }, graph, new Map([['lift-a', unsafe]]), 'ground', 'roof');
  graph.update('lift-a', { blocked: true });
  assert.equal(sequence.notifyConnectorChanged(), false);
  assert.equal(sequence.snapshot().state, 'traversing');
});

test('reset releases the active adapter and clears route lifecycle state', () => {
  const graph = new MultiLevelNavigationGraph([connector('lift-a', 'ground', 'roof')]);
  const log = [];
  const sequence = new AIConnectorTraversalSequencer();
  sequence.start({ id: 'ai' }, graph, new Map([['lift-a', adapter(log, 'lift-a')]]), 'ground', 'roof');
  const reset = sequence.reset();
  assert.equal(reset.state, 'idle');
  assert.equal(reset.agentId, null);
  assert.ok(log.some(row => row[0] === 'reset'));
});

test('same-level request completes without invoking any physical adapter', () => {
  const sequence = new AIConnectorTraversalSequencer();
  assert.equal(sequence.start({ id: 'ai' }, new MultiLevelNavigationGraph(), new Map(), 'ground', 'ground'), true);
  assert.equal(sequence.snapshot().state, 'complete');
  assert.equal(sequence.snapshot().stepCount, 0);
  assert.equal(sequence.agent, null);
  assert.equal(sequence.graph, null);
  assert.equal(sequence.adapters.size, 0);
});

test('live Blacksite AI lift uses the reusable traversal sequencer and safe reset lifecycle', () => {
  const source = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(source, /new AIConnectorTraversalSequencer\(\)/);
  assert.match(source, /aiConnectorSequencer\.start\(/);
  assert.match(source, /aiConnectorSequencer\.notifyConnectorChanged\(\)/);
  assert.match(source, /aiConnectorSequencer\.update\(dt\)/);
  assert.match(source, /aiConnectorSequencer\.reset\(\)/);
  assert.match(source, /safeToReplan: agent =>[\s\S]*AI_LIFT_STATES\.APPROACH_LOWER/);
});

test('map-specific lift routes select only their own adapter and connector-free maps stay idle', () => {
  const agent = { id: 'map-agent' };
  const selected = [];
  const makeMapGraph = lift => new MultiLevelNavigationGraph([{
    id: lift.id, from: 'lower', to: 'upper', travelSeconds: lift.travelSeconds,
    entry: { x: lift.position.x, y: lift.lowY, z: lift.position.z },
    exit: { x: lift.upperLanding.x, y: lift.highY, z: lift.upperLanding.z },
  }]);
  for (const mapId of ['blacksite', 'foundry']) {
    const lift = MAP_LIFTS.find(item => item.mapId === mapId);
    const graph = makeMapGraph(lift);
    const sequence = new AIConnectorTraversalSequencer();
    const own = adapter([], lift.id);
    const otherLift = MAP_LIFTS.find(item => item.mapId !== mapId);
    const foreign = adapter([], otherLift.id);
    const adapters = new Map([[lift.id, {
      ...own,
      start(actor, step) {
        selected.push([mapId, step.connectorId]);
        return own.start(actor, step);
      },
    }], [otherLift.id, foreign]]);
    assert.equal(sequence.start(agent, graph, adapters, 'lower', 'upper'), true);
    assert.equal(sequence.snapshot().activeConnectorId, lift.id);
    assert.deepEqual(selected.at(-1), [mapId, lift.id]);
    sequence.reset();
  }
  const noLiftGraph = new MultiLevelNavigationGraph([]);
  const noLiftSequence = new AIConnectorTraversalSequencer();
  assert.equal(noLiftSequence.start(agent, noLiftGraph, new Map(), 'lower', 'upper'), false);
  assert.equal(noLiftSequence.snapshot().state, 'idle');
  assert.equal(noLiftSequence.agent, null);
});

test('connector obstruction waits for a safe staging point, then recovers without losing actor ownership', () => {
  const graph = new MultiLevelNavigationGraph([connector('service-lift', 'ground', 'roof')]);
  const calls = { starts: 0, resets: 0 };
  let safe = false;
  const physicalAdapter = {
    start() { calls.starts++; return true; },
    update() { return { status: 'active' }; },
    reset() { calls.resets++; },
    safeToReplan() { return safe; },
  };
  const agent = { id: 'recovery-agent' };
  const sequence = new AIConnectorTraversalSequencer();
  assert.equal(sequence.start(agent, graph, new Map([['service-lift', physicalAdapter]]), 'ground', 'roof'), true);
  graph.update('service-lift', { blocked: true });
  assert.equal(sequence.notifyConnectorChanged(), false);
  assert.equal(sequence.snapshot().state, 'traversing');
  assert.equal(calls.resets, 0);
  assert.equal(sequence.snapshot().agentId, agent.id);

  safe = true;
  assert.equal(sequence.notifyConnectorChanged(), false);
  assert.equal(sequence.snapshot().state, 'blocked');
  assert.equal(sequence.snapshot().blockedReason, 'route-unavailable');
  assert.equal(sequence.snapshot().agentId, agent.id);
  assert.equal(calls.resets, 1);
  assert.equal(calls.starts, 1);

  graph.update('service-lift', { blocked: false });
  assert.equal(sequence.notifyConnectorChanged(), true);
  assert.equal(sequence.snapshot().state, 'traversing');
  assert.equal(sequence.snapshot().blockedReason, '');
  assert.equal(sequence.snapshot().activeConnectorId, 'service-lift');
  assert.equal(sequence.snapshot().agentId, agent.id);
  assert.equal(calls.resets, 1);
  assert.equal(calls.starts, 2);
  sequence.reset();
  assert.equal(calls.resets, 2);
});

test('sequencer reports invalid adapter results and retries a failed adapter start after graph change', () => {
  const graph = new MultiLevelNavigationGraph([connector('lift', 'lower', 'upper')]);
  let starts = 0;
  const adapterWithInvalidResult = {
    start() { starts++; return true; },
    update() { return { status: 'finished-ish' }; },
    reset() {},
    safeToReplan() { return true; },
  };
  const sequence = new AIConnectorTraversalSequencer();
  const agent = { id: 'status-agent' };
  assert.equal(sequence.start(agent, graph, new Map([['lift', adapterWithInvalidResult]]), 'lower', 'upper'), true);
  assert.equal(sequence.update(0.1).blockedReason, 'invalid-adapter-result');
  assert.equal(sequence.snapshot().state, 'blocked');
  graph.update('lift', { kind: 'maintenance-lift' });
  assert.equal(sequence.notifyConnectorChanged(), true);
  assert.equal(sequence.snapshot().state, 'traversing');
  assert.equal(sequence.snapshot().blockedReason, '');
  assert.equal(starts, 2);

  const retryGraph = new MultiLevelNavigationGraph([connector('retry-lift', 'lower', 'upper')]);
  let attempts = 0;
  const retryAdapter = {
    start() { attempts++; return attempts > 1; },
    update() { return { status: 'active' }; },
    reset() {},
    safeToReplan() { return true; },
  };
  const retrySequence = new AIConnectorTraversalSequencer();
  assert.equal(retrySequence.start(agent, retryGraph, new Map([['retry-lift', retryAdapter]]), 'lower', 'upper'), false);
  assert.equal(retrySequence.snapshot().blockedReason, 'adapter-start-failed');
  retryGraph.update('retry-lift', { travelSeconds: 2 });
  assert.equal(retrySequence.notifyConnectorChanged(), true);
  assert.equal(retrySequence.snapshot().state, 'traversing');
  assert.equal(retrySequence.snapshot().blockedReason, '');
  assert.equal(attempts, 2);
});

test('sequencer clamps invalid and oversized frame deltas before physical adapter updates', () => {
  const graph = new MultiLevelNavigationGraph([connector('delta-lift', 'lower', 'upper')]);
  const received = [];
  const physical = {
    start() { return true; },
    update(agent, dt) { received.push(dt); return { status: 'active' }; },
    reset() {},
    safeToReplan() { return false; },
  };
  const sequence = new AIConnectorTraversalSequencer();
  assert.equal(sequence.start({ id: 'delta-agent' }, graph, new Map([['delta-lift', physical]]), 'lower', 'upper'), true);
  sequence.update(0.8);
  sequence.update(-1);
  sequence.update(Number.NaN);
  sequence.update('0.05');
  sequence.update(0.05);
  assert.deepEqual(received, [0.1, 0, 0, 0, 0.05]);
  assert.equal(sequence.snapshot().state, 'traversing');
});
