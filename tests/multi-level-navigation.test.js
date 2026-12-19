import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MultiLevelNavigationGraph } from '../multi-level-navigation.js';

const lift = (id, from, to, seconds, entryX = 0, exitX = 0) => ({
  id, from, to, travelSeconds: seconds,
  entry: { x: entryX, y: 0, z: 0 },
  exit: { x: exitX, y: 4, z: 0 },
});

test('multi-level graph registers unique valid connector definitions', () => {
  const graph = new MultiLevelNavigationGraph([lift('lift-a', 'lower', 'upper', 4)]);
  assert.equal(graph.get('lift-a').from, 'lower');
  assert.equal(graph.register(lift('lift-a', 'lower', 'roof', 2)), false);
  assert.equal(graph.register({ id: 'bad', from: 'a', to: 'b', travelSeconds: Infinity }), false);
  assert.equal(graph.snapshot().connectors.length, 1);
});

test('route planner chooses the lowest-travel-time connector chain', () => {
  const graph = new MultiLevelNavigationGraph([
    lift('slow-direct', 'ground', 'roof', 12),
    lift('lift-one', 'ground', 'mezzanine', 3),
    lift('lift-two', 'mezzanine', 'roof', 4),
  ]);
  const route = graph.findRoute('ground', 'roof');
  assert.deepEqual(route.steps.map(step => step.connectorId), ['lift-one', 'lift-two']);
  assert.equal(route.travelSeconds, 7);
  assert.deepEqual(route.levels, ['ground', 'mezzanine', 'roof']);
});

test('bidirectional connectors produce correctly reversed entry and exit points', () => {
  const graph = new MultiLevelNavigationGraph([lift('service-lift', 'lower', 'upper', 5, 2, 8)]);
  const route = graph.findRoute('upper', 'lower');
  assert.equal(route.steps[0].reverse, true);
  assert.deepEqual(route.steps[0].entry, { x: 8, y: 4, z: 0 });
  assert.deepEqual(route.steps[0].exit, { x: 2, y: 0, z: 0 });
});

test('blocked and disabled connectors are excluded and routes recover after reopening', () => {
  const graph = new MultiLevelNavigationGraph([
    lift('a', 'ground', 'mid', 2),
    lift('b', 'mid', 'roof', 2),
  ]);
  assert.ok(graph.findRoute('ground', 'roof'));
  assert.equal(graph.update('b', { blocked: true }), true);
  assert.equal(graph.findRoute('ground', 'roof'), null);
  assert.equal(graph.update('b', { blocked: false }), true);
  assert.equal(graph.findRoute('ground', 'roof').travelSeconds, 4);
  assert.equal(graph.update('a', { enabled: false }), true);
  assert.equal(graph.findRoute('ground', 'roof'), null);
});

test('same-level and unreachable routes are explicit and never invent connector steps', () => {
  const graph = new MultiLevelNavigationGraph([lift('a', 'ground', 'roof', 3)]);
  assert.deepEqual(graph.findRoute('ground', 'ground').steps, []);
  assert.equal(graph.findRoute('basement', 'roof'), null);
  assert.equal(graph.findRoute('', 'roof'), null);
});

test('nearest staging point is level-aware and respects radius and obstruction', () => {
  const graph = new MultiLevelNavigationGraph([
    lift('lower-lift', 'ground', 'upper', 3, 1, 9),
    lift('upper-lift', 'upper', 'roof', 4, 2, 10),
  ]);
  assert.equal(graph.nearestStaging({ x: 1.5, z: 0 }, 'ground', { radius: 2 }).connectorId, 'lower-lift');
  assert.equal(graph.nearestStaging({ x: 1.5, z: 0 }, 'upper', { radius: 2 }).connectorId, 'upper-lift');
  graph.update('lower-lift', { blocked: true });
  assert.equal(graph.nearestStaging({ x: 1.5, z: 0 }, 'ground', { radius: 2 }), null);
  assert.equal(graph.nearestStaging({ x: 1.5, z: 0 }, 'ground', { radius: 2, includeBlocked: true }).blocked, true);
});

test('dynamic obstruction reset is deterministic and revisioned', () => {
  const graph = new MultiLevelNavigationGraph([lift('a', 'ground', 'roof', 3)]);
  const before = graph.snapshot().revision;
  graph.update('a', { blocked: true });
  assert.equal(graph.resetDynamicState(), true);
  assert.equal(graph.get('a').blocked, false);
  assert.ok(graph.snapshot().revision > before);
  assert.equal(graph.resetDynamicState(), false);
});

test('live range registers authored lift connectors and preserves flat-navigation fallback', () => {
  const source = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(source, /new MultiLevelNavigationGraph\(activeLift \?/);
  assert.match(source, /multiLevelNavigation\.findRoute\('lower', 'upper'\)/);
  assert.match(source, /multiLevelNavigation\.nearestStaging/);
  assert.match(source, /multiLevelNavigation\.update\(lift\.id, \{ blocked: state\.blocked \}\)/);
  assert.match(source, /multiLevelNavigation\.update\(mapLiftSystem\.lift\.id, \{ blocked: state\.blocked \}\)/);
  assert.match(source, /new AINavigationGrid\(/);
  assert.match(source, /if \(!mapLiftSystem\?\.lift \|\| !mapLiftVisual/);
});

test('connector graph rejects malformed identifiers, costs, points and boolean flags without changing revision', () => {
  const graph = new MultiLevelNavigationGraph([lift('stable', 'lower', 'upper', 4)]);
  const revision = graph.revision;
  assert.equal(graph.register(lift('x'.repeat(81), 'lower', 'upper', 4)), false);
  assert.equal(graph.register({ ...lift('string-cost', 'lower', 'upper', 4), travelSeconds: '4' }), false);
  assert.equal(graph.register({ ...lift('bad-flag', 'lower', 'upper', 4), bidirectional: 'false' }), false);
  assert.equal(graph.register({ ...lift('bad-enabled', 'lower', 'upper', 4), enabled: 0 }), false);
  assert.equal(graph.register({ ...lift('bad-blocked', 'lower', 'upper', 4), blocked: 'false' }), false);
  assert.equal(graph.register({ ...lift('bad-point', 'lower', 'upper', 4), entry: { x: 0, y: Infinity, z: 0 } }), false);
  assert.equal(graph.update('stable', []), false);
  assert.equal(graph.update('stable', { travelSeconds: '9' }), false);
  assert.equal(graph.update('stable', { bidirectional: 'no' }), false);
  assert.equal(graph.revision, revision);
  assert.equal(graph.get('stable').travelSeconds, 4);
});

test('routing-cost and direction mutations advance graph revision and immediately affect route planning', () => {
  const graph = new MultiLevelNavigationGraph([
    lift('direct', 'lower', 'upper', 5),
    lift('first', 'lower', 'mid', 2),
    lift('second', 'mid', 'upper', 2),
  ]);
  assert.deepEqual(graph.findRoute('lower', 'upper').steps.map(step => step.connectorId), ['first', 'second']);
  const revision = graph.revision;
  assert.equal(graph.update('first', { travelSeconds: 8 }), true);
  assert.equal(graph.revision, revision + 1);
  assert.deepEqual(graph.findRoute('lower', 'upper').steps.map(step => step.connectorId), ['direct']);
  const directionRevision = graph.revision;
  assert.equal(graph.update('direct', { bidirectional: false, kind: 'powered-lift' }), true);
  assert.equal(graph.revision, directionRevision + 1);
  assert.deepEqual(graph.findRoute('upper', 'lower').steps.map(step => step.connectorId), ['second', 'first']);
  assert.equal(graph.edgesFrom('upper').some(edge => edge.connector.id === 'direct'), false);
  assert.equal(graph.get('direct').kind, 'powered-lift');
});

test('connector definitions and their endpoint objects are immutable to callers', () => {
  const graph = new MultiLevelNavigationGraph([lift('sealed', 'lower', 'upper', 3)]);
  const connector = graph.get('sealed');
  assert.equal(Object.isFrozen(connector), true);
  assert.equal(Object.isFrozen(connector.entry), true);
  assert.equal(Object.isFrozen(connector.exit), true);
  assert.throws(() => { connector.entry.x = 100; }, TypeError);
  assert.equal(graph.get('sealed').entry.x, 0);
});
