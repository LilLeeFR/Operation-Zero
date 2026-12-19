import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MultiLevelNavigationGraph } from '../multi-level-navigation.js';
import { AIConnectorTraversalSequencer } from '../ai-connector-traversal.js';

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
