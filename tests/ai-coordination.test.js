import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { AIObjectiveCoordinator, buildObjectiveTargets } from '../ai-coordination.js';

test('AI objective coordinator distributes a team across objectives deterministically', () => {
  const coordinator = new AIObjectiveCoordinator({ loadPenalty: 24, retentionBonus: 0 });
  const agents = [
    { id: 'bot-1', team: 'red', position: { x: 0, z: 0 } },
    { id: 'bot-2', team: 'red', position: { x: 0, z: 0 } },
    { id: 'bot-3', team: 'red', position: { x: 0, z: 0 } },
  ];
  const objectives = [
    { id: 'A', x: 0, z: 0 },
    { id: 'B', x: 10, z: 0 },
    { id: 'C', x: 20, z: 0 },
  ];
  const result = coordinator.assign(agents, objectives);
  assert.deepEqual(result.map(item => item.agentId), ['bot-1', 'bot-2', 'bot-3']);
  assert.equal(new Set(result.map(item => item.objectiveId)).size, 3);
  assert.deepEqual(result.map(item => item.role), ['objective-lead', 'objective-lead', 'objective-lead']);
  assert.deepEqual(coordinator.assign(agents, objectives), result);
});

test('objective assignments are balanced independently per team and exclude friendly tags', () => {
  const coordinator = new AIObjectiveCoordinator();
  const agents = [
    { id: 'red-1', team: 'red', position: { x: 0, z: 0 } },
    { id: 'red-2', team: 'red', position: { x: 1, z: 0 } },
    { id: 'blue-1', team: 'blue', position: { x: 0, z: 0 } },
  ];
  const tags = [
    { id: 'red-tag', team: 'red', x: 1, z: 0 },
    { id: 'blue-tag', team: 'blue', x: 9, z: 0 },
  ];
  const result = coordinator.assign(agents, tags);
  assert.equal(result.find(item => item.agentId === 'red-1').objectiveId, 'blue-tag');
  assert.equal(result.find(item => item.agentId === 'red-2').objectiveId, 'blue-tag');
  assert.equal(result.find(item => item.agentId === 'blue-1').objectiveId, 'red-tag');
});

test('objective retention adds hysteresis to prevent unnecessary reassignment', () => {
  const coordinator = new AIObjectiveCoordinator({ loadPenalty: 0, retentionBonus: 4 });
  const agent = { id: 'bot', team: 'red', objectiveId: 'A', position: { x: 0, z: 0 } };
  const result = coordinator.assign([agent], [
    { id: 'A', x: 10, z: 0 },
    { id: 'B', x: 8, z: 0 },
  ]);
  assert.equal(result[0].objectiveId, 'A');
});

test('AI agents expose objective role application and restore their base patrol route', () => {
  const source = fs.readFileSync(new URL('../ai-system.js', import.meta.url), 'utf8');
  assert.match(source, /this\.basePatrolPoints = this\.patrolPoints\.map\(point => point\.clone\(\)\)/);
  assert.match(source, /setObjective\(objectiveId, position, role = 'objective-support'\)/);
  assert.match(source, /this\.patrolPoints = \[new THREE\.Vector3\(position\.x, position\.y \?\? 0\.08, position\.z\)\]/);
  assert.match(source, /clearObjective\(\)/);
  assert.match(source, /this\.patrolPoints = this\.basePatrolPoints\.map\(point => point\.clone\(\)\)/);
  assert.match(source, /objectiveRole: this\.objectiveRole/);
});

test('invalid and empty objective inputs return safely without creating assignments', () => {
  const coordinator = new AIObjectiveCoordinator();
  assert.deepEqual(coordinator.assign(null, []), []);
  assert.deepEqual(coordinator.assign([], null), []);
  assert.deepEqual(coordinator.assign([{ id: 'bot', team: 'red', position: { x: 0, z: 0 } }], []), []);
  assert.deepEqual(coordinator.assign([{ id: '', position: { x: 0, z: 0 } }], [{ id: 'bad', x: NaN, z: 0 }]), []);
});

test('live objective modes use the coordinator and agent snapshots expose role state', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const source = fs.readFileSync(new URL('../ai-system.js', import.meta.url), 'utf8');
  assert.match(range, /new AIObjectiveCoordinator\(\)/);
  assert.match(range, /aiObjectiveCoordinator\.assign\(/);
  assert.match(range, /enemy\.agent\.setObjective\(/);
  assert.match(range, /enemy\.agent\.clearObjective\(\)/);
  assert.match(source, /objectiveRole: this\.objectiveRole/);
});


test('objective coordinator safely normalizes hostile constructor values', () => {
  assert.doesNotThrow(() => new AIObjectiveCoordinator({ maxObjectives: Symbol('bad'), loadPenalty: Symbol('bad'), retentionBonus: Infinity }));
  const coordinator = new AIObjectiveCoordinator({ maxObjectives: 0, loadPenalty: -5, retentionBonus: 500 });
  assert.equal(coordinator.maxObjectives, 8);
  assert.equal(coordinator.loadPenalty, 0);
  assert.equal(coordinator.retentionBonus, 20);
});

test('objective coordinator isolates throwing objective and agent accessors', () => {
  const badAgent = Object.defineProperty({}, 'id', { get() { throw new Error('bad agent'); } });
  const badObjective = Object.defineProperty({ z: 0 }, 'id', { get() { throw new Error('bad objective'); } });
  const result = new AIObjectiveCoordinator().assign([
    badAgent,
    { id: 'valid', team: 'red', position: { x: 1, z: 2 } },
  ], [badObjective, { id: 'zone', x: 4, z: 5 }]);
  assert.deepEqual(result.map(item => item.agentId), ['valid']);
  assert.equal(result[0].objectiveId, 'zone');
});

test('objective coordinator deduplicates participant and objective IDs before balancing', () => {
  const result = new AIObjectiveCoordinator({ loadPenalty: 20 }).assign([
    { id: 'bot-a', team: 'red', position: { x: 0, z: 0 } },
    { id: 'bot-a', team: 'red', position: { x: 10, z: 0 } },
    { id: 'bot-b', team: 'red', position: { x: 0, z: 0 } },
  ], [
    { id: 'A', x: 0, z: 0 },
    { id: 'A', x: 99, z: 99 },
    { id: 'B', x: 10, z: 0 },
  ]);
  assert.equal(result.length, 2);
  assert.deepEqual(result.map(item => item.agentId), ['bot-a', 'bot-b']);
  assert.equal(result[0].objectiveId, 'A');
});

test('objective coordinator does not retain a now-ineligible friendly tag target', () => {
  const result = new AIObjectiveCoordinator({ loadPenalty: 0, retentionBonus: 20 }).assign([
    { id: 'red-bot', team: 'red', objectiveId: 'friendly', position: { x: 0, z: 0 } },
  ], [
    { id: 'friendly', team: 'red', x: 0, z: 0 },
    { id: 'enemy', team: 'blue', x: 2, z: 0 },
  ]);
  assert.equal(result[0].objectiveId, 'enemy');
});

test('objective coordinator bounds scanning and keeps assignments deterministic', () => {
  const agents = Array.from({ length: 300 }, (_, index) => ({
    id: 'bot-' + String(index).padStart(3, '0'), team: 'red', position: { x: index, z: 0 },
  }));
  const result = new AIObjectiveCoordinator().assign(agents, [{ id: 'zone', x: 0, z: 0 }]);
  assert.equal(result.length, 64);
  assert.equal(result[0].agentId, 'bot-000');
  assert.equal(result.at(-1).agentId, 'bot-063');
});


test('AI objective targets reject non-finite vertical coordinates before mutating patrol state', () => {
  const source = fs.readFileSync(new URL('../ai-system.js', import.meta.url), 'utf8');
  assert.match(source, /position\.y !== undefined && position\.y !== null && !Number\.isFinite\(position\.y\)/);
  assert.match(source, /if \(changed\) \{/);
  assert.match(source, /this\.goalCell = null/);
});


test('AI objective support agents receive stable flank approach points while leads hold center', () => {
  const source = fs.readFileSync(new URL('../ai-system.js', import.meta.url), 'utf8');
  assert.match(source, /normalizedRole === 'objective-support' && !objectiveId\.startsWith\('tag-'\)/);
  assert.match(source, /targetX \+= Math\.cos\(angle\) \* 2\.2/);
  assert.match(source, /targetZ \+= Math\.sin\(angle\) \* 2\.2/);
  assert.match(source, /this\.path = \[\]/);
  assert.match(source, /this\.pathIndex = 0/);
});

test('AI collectible-tag objectives keep support agents on the exact tag position', () => {
  const source = fs.readFileSync(new URL('../ai-system.js', import.meta.url), 'utf8');
  assert.match(source, /!objectiveId\.startsWith\('tag-'\)/);
  assert.match(source, /let targetX = position\.x/);
});


test('objective AI target snapshots follow the active hardpoint after every rotation', () => {
  const first = { id: '01', name: 'WEST', x: -5, z: 0 };
  const next = { id: '02', name: 'NORTH', x: 5, z: 0 };
  const system = { activeZone: first };
  assert.deepEqual(buildObjectiveTargets('hardpoint', system), [first]);
  system.activeZone = next;
  assert.deepEqual(buildObjectiveTargets('hardpoint', system), [next]);
});

test('objective AI target snapshots isolate friendly Kill Confirmed tags', () => {
  const system = { tags: [
    { id: 1, team: 'blue', position: { x: 1, y: 0, z: 1 } },
    { id: 2, team: 'red', position: { x: 2, y: 0, z: 2 } },
    { id: 3, team: 'neutral', position: { x: 3, y: 0, z: 3 } },
  ] };
  assert.deepEqual(buildObjectiveTargets('kill-confirmed', system).map(item => item.id), ['tag-1', 'tag-2']);
});

test('objective AI target snapshots safely handle malformed and unsupported modes', () => {
  assert.deepEqual(buildObjectiveTargets('domination', { definition: { zones: [null, { id: 'A', x: 0, z: 0 }, { x: 1, z: 1 }] } }), [{ id: 'A', x: 0, z: 0 }]);
  assert.deepEqual(buildObjectiveTargets('king-of-hill', { activeZone: null }), []);
  assert.deepEqual(buildObjectiveTargets('unknown', { activeZone: { id: 'A' } }), []);
  assert.deepEqual(buildObjectiveTargets('kill-confirmed', { tags: Symbol('bad') }), []);
});
