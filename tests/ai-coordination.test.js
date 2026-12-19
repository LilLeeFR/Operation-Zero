import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { AIAgent, AIObjectiveCoordinator } from '../ai-system.js';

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

test('agents apply objective roles and restore their original patrol route when cleared', () => {
  const agent = new AIAgent({
    id: 'bot-1',
    team: 'red',
    position: { x: 0, y: 0.08, z: 0 },
    patrolPoints: [{ x: 2, y: 0.08, z: 2 }],
  });
  assert.equal(agent.setObjective('zone-b', { x: 10, y: 0.08, z: 5 }, 'objective-lead'), true);
  assert.equal(agent.snapshot().objectiveId, 'zone-b');
  assert.equal(agent.snapshot().objectiveRole, 'objective-lead');
  assert.equal(agent.patrolPoints[0].x, 10);
  assert.equal(agent.clearObjective(), true);
  assert.equal(agent.snapshot().objectiveId, null);
  assert.equal(agent.snapshot().objectiveRole, 'flex');
  assert.equal(agent.patrolPoints[0].x, 2);
  assert.equal(agent.patrolPoints[0].z, 2);
  agent.dispose();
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
