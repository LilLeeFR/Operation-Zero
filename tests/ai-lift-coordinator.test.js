import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { AILiftCoordinator, AI_LIFT_STATES } from '../ai-lift-coordinator.js';
import { MapLiftSystem } from '../map-lift-system.js';

function makeAgent() {
  return {
    id: 'service-bot',
    state: 'patrol',
    position: {
      x: -8, y: 0.09, z: -1,
      set(x, y, z) { this.x = x; this.y = y; this.z = z; },
    },
    velocity: { set() {} },
    externalGoal: null,
    externalMovement: false,
    goalCell: null,
    path: [],
    pathIndex: 0,
    setExternalGoal(goal, navigation) {
      this.externalGoal = { ...goal };
      this.externalNavigation = navigation;
      this.goalCell = null;
      this.path = [];
      this.pathIndex = 0;
      return true;
    },
    clearExternalGoal() {
      this.externalGoal = null;
      this.externalNavigation = null;
      this.externalMovement = false;
      this.goalCell = null;
      this.path = [];
      this.pathIndex = 0;
    },
  };
}

function place(agent, point) {
  agent.position.set(point.x, point.y, point.z);
}

function ride(lift, coordinator, agent) {
  for (let i = 0; i < Math.ceil(lift.lift.travelSeconds / 0.1) + 1; i++) {
    const movement = lift.update(0.1);
    if (coordinator.riderId === agent.id) agent.position.y += movement.deltaY;
    coordinator.update(agent, lift, 0.1);
  }
}

test('AI lift coordinator starts only with a valid agent, lift and navigation grid', () => {
  const coordinator = new AILiftCoordinator();
  const lift = new MapLiftSystem('blacksite');
  const agent = makeAgent();
  const navigation = { id: 'lift-nav' };
  assert.equal(coordinator.start(agent, lift, navigation), true);
  assert.equal(coordinator.state, AI_LIFT_STATES.APPROACH_LOWER);
  assert.equal(coordinator.agentId, agent.id);
  assert.equal(agent.externalNavigation, navigation);
  assert.equal(coordinator.start(agent, lift, navigation), false);
  assert.equal(new AILiftCoordinator().start(agent, new MapLiftSystem('harbor'), navigation), false);
  assert.equal(new AILiftCoordinator().start(agent, lift, null), false);
});

test('AI boards at the lower landing without horizontal teleport and rides to the roof', () => {
  const coordinator = new AILiftCoordinator({ dwellSeconds: 0.2 });
  const lift = new MapLiftSystem('blacksite');
  const agent = makeAgent();
  coordinator.start(agent, lift, {});
  place(agent, coordinator.lowerCallPoint(lift));
  coordinator.update(agent, lift, 0.1);
  assert.equal(coordinator.state, AI_LIFT_STATES.APPROACH_PLATFORM);
  place(agent, { x: 3.5, y: lift.currentY + lift.lift.platformThickness / 2, z: -1 });
  const boardX = agent.position.x;
  const boarded = coordinator.update(agent, lift, 0.1);
  assert.equal(boarded.state, AI_LIFT_STATES.RIDING_UP);
  assert.equal(boarded.riderId, agent.id);
  assert.equal(agent.position.x, boardX);
  assert.equal(agent.externalMovement, true);
  ride(lift, coordinator, agent);
  assert.equal(lift.snapshot().atTop, true);
  assert.equal(coordinator.state, AI_LIFT_STATES.APPROACH_UPPER);
  const upper = coordinator.upperLandingPoint(lift);
  assert.ok(upper.x < 2.9);
  assert.equal(agent.position.x, boardX);
  place(agent, upper);
  coordinator.update(agent, lift, 0.1);
  assert.equal(coordinator.state, AI_LIFT_STATES.UPPER_DWELL);
  assert.equal(agent.externalMovement, true);
  coordinator.update(agent, lift, 0.1);
  coordinator.update(agent, lift, 0.1);
  assert.equal(coordinator.state, AI_LIFT_STATES.WAIT_UPPER);
  coordinator.update(agent, lift, 0.1);
  assert.equal(coordinator.state, AI_LIFT_STATES.APPROACH_UPPER_PLATFORM);
});

test('AI waits for the upper lift landing before boarding and exits at the lower call point', () => {
  const coordinator = new AILiftCoordinator({ dwellSeconds: 0 });
  const lift = new MapLiftSystem('blacksite');
  const agent = makeAgent();
  coordinator.start(agent, lift, {});
  place(agent, coordinator.lowerCallPoint(lift));
  coordinator.update(agent, lift, 0.1);
  place(agent, coordinator.platformPoint(lift));
  coordinator.update(agent, lift, 0.1);
  ride(lift, coordinator, agent);
  place(agent, coordinator.upperLandingPoint(lift));
  coordinator.update(agent, lift, 0.1);
  coordinator.update(agent, lift, 0.1);
  assert.equal(coordinator.state, AI_LIFT_STATES.WAIT_UPPER);
  coordinator.update(agent, lift, 0.1);
  assert.equal(coordinator.state, AI_LIFT_STATES.APPROACH_UPPER_PLATFORM);
  place(agent, coordinator.platformPoint(lift));
  const boardX = agent.position.x;
  const boarded = coordinator.update(agent, lift, 0.1);
  assert.equal(boarded.state, AI_LIFT_STATES.RIDING_DOWN);
  assert.equal(agent.position.x, boardX);
  ride(lift, coordinator, agent);
  assert.equal(lift.snapshot().atBottom, true);
  assert.equal(coordinator.state, AI_LIFT_STATES.APPROACH_LOWER_EXIT);
  assert.equal(agent.position.x, boardX);
  place(agent, coordinator.lowerCallPoint(lift));
  const completed = coordinator.update(agent, lift, 0.1);
  assert.equal(completed.state, AI_LIFT_STATES.COMPLETE);
  assert.equal(agent.externalMovement, false);
  assert.equal(agent.externalGoal, null);
  assert.equal(agent.state, 'patrol');
  assert.equal(coordinator.riderId, null);
});

test('AI does not board while the lift is blocked or between landings', () => {
  const coordinator = new AILiftCoordinator();
  const lift = new MapLiftSystem('blacksite');
  const agent = makeAgent();
  coordinator.start(agent, lift, {});
  place(agent, coordinator.lowerCallPoint(lift));
  coordinator.update(agent, lift, 0.1);
  place(agent, coordinator.platformPoint(lift));
  lift.call();
  lift.update(0.1, { blocked: true });
  const before = { x: agent.position.x, y: agent.position.y, z: agent.position.z };
  const result = coordinator.update(agent, lift, 0.1);
  assert.equal(result.riderId, null);
  assert.equal(agent.position.x, before.x);
  assert.equal(agent.position.y, before.y);
  assert.notEqual(result.state, AI_LIFT_STATES.RIDING_UP);
});

test('AI route is refreshed when map access changes and the navigation grid is rebuilt', () => {
  const coordinator = new AILiftCoordinator();
  const lift = new MapLiftSystem('blacksite');
  const agent = makeAgent();
  const closedDoorGrid = { id: 'closed-door' };
  const openDoorGrid = { id: 'open-door' };
  coordinator.start(agent, lift, closedDoorGrid);
  assert.equal(coordinator.setNavigation(openDoorGrid, agent), true);
  assert.equal(coordinator.navigation, openDoorGrid);
  assert.equal(agent.externalNavigation, openDoorGrid);
  assert.equal(agent.goalCell, null);
  assert.deepEqual(agent.path, []);
});

test('AI waits at the correct staging landing while a player or another AI occupies the shaft', () => {
  const coordinator = new AILiftCoordinator();
  const lift = new MapLiftSystem('blacksite');
  const agent = makeAgent();
  coordinator.start(agent, lift, {});
  coordinator.state = AI_LIFT_STATES.APPROACH_PLATFORM;
  assert.equal(coordinator.waitForClearance(agent, lift), true);
  assert.deepEqual(agent.externalGoal, coordinator.lowerCallPoint(lift));
  for (const state of [
    AI_LIFT_STATES.APPROACH_UPPER,
    AI_LIFT_STATES.UPPER_DWELL,
    AI_LIFT_STATES.WAIT_UPPER,
    AI_LIFT_STATES.APPROACH_UPPER_PLATFORM,
  ]) {
    coordinator.state = state;
    assert.equal(coordinator.waitForClearance(agent, lift), true);
    assert.deepEqual(agent.externalGoal, coordinator.upperLandingPoint(lift));
  }
  assert.equal(coordinator.riderId, null);
});

test('reset releases the AI rider and restores the original patrol behavior', () => {
  const coordinator = new AILiftCoordinator();
  const agent = makeAgent();
  const lift = new MapLiftSystem('blacksite');
  coordinator.start(agent, lift, {});
  agent.externalMovement = true;
  coordinator.riderId = agent.id;
  const reset = coordinator.reset(agent);
  assert.equal(reset.state, AI_LIFT_STATES.IDLE);
  assert.equal(agent.externalGoal, null);
  assert.equal(agent.externalMovement, false);
  assert.equal(agent.state, 'patrol');
  assert.equal(coordinator.riderId, null);
});

test('AIAgent external goals override patrol routing and external movement freezes safely', () => {
  const source = fs.readFileSync(new URL('../ai-system.js', import.meta.url), 'utf8');
  assert.ok(source.includes('setExternalGoal(goal, navigation)'));
  assert.ok(source.includes('clearExternalGoal()'));
  assert.ok(source.includes('if (this.externalGoal)'));
  assert.ok(source.includes('if (this.externalMovement) { this.velocity.set(0, 0, 0); return; }'));
});

test('live Blacksite AI lift integration carries the rider and refreshes its private navigation grid', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const source = fs.readFileSync(new URL('../ai-lift-coordinator.js', import.meta.url), 'utf8');
  assert.ok(range.includes('new AILiftCoordinator()'));
  assert.ok(range.includes('aiConnectorSequencer.start(enemy.agent, multiLevelNavigation'));
  assert.ok(range.includes('aiLiftCoordinator.start(agent, mapLiftSystem, navigation)'));
  assert.ok(range.includes('aiConnectorSequencer.update(dt)'));
  assert.ok(range.includes('aiLiftCoordinator.update(agent, mapLiftSystem, deltaSeconds)'));
  assert.ok(range.includes('aiLiftCoordinator.riderId'));
  assert.ok(range.includes('rider.agent.position.y += state.deltaY'));
  assert.ok(range.includes('aiLiftCoordinator.setNavigation(liftNavigation, liftAgent)'));
  assert.ok(range.includes('aiLiftCoordinator.waitForClearance(enemy.agent, mapLiftSystem)'));
  assert.ok(range.includes('const playerInShaft = playerAlive && isInsideMapLiftFootprint(player.position)'));
  assert.ok(range.includes('const otherAIInShaft = [...enemies.values()]'));
  assert.ok(range.includes('const agentInShaft = isInsideMapLiftFootprint(enemy.agent.position)'));
  assert.ok(range.includes('playerInside && (!playerRiding || Boolean(aiLiftCoordinator.riderId))'));
  assert.ok(range.includes('world.colliders.filter(collider => collider !== mapLiftVisual.collider)'));
  assert.ok(range.includes("replayRecorder.event('map-lift', { id: mapLiftSystem.lift.id, targetY: result.targetY })"));
  assert.ok(range.includes('aiLiftCoordinator.reset(liftAgent)'));
  assert.ok(source.includes('agent.position.y = point.y'));
  assert.ok(!source.includes('agent.position.set(point.x, point.y, point.z)'));
  assert.ok(source.includes('APPROACH_LOWER_EXIT'));
});

test('Foundry map receives the second authored lift through shared map geometry and AI route graph', () => {
  const source = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const mapLiftSource = fs.readFileSync(new URL('../map-lift-system.js', import.meta.url), 'utf8');
  assert.match(mapLiftSource, /id: 'foundry-maintenance-lift'[\s\S]*?mapId: 'foundry'/);
  assert.match(source, /mapLiftSystem = includeMapIntel \? new MapLiftSystem\(activeMap\.id\) : null/);
  assert.match(source, /const activeLift = mapLiftSystem\?\.lift/);
  assert.match(source, /multiLevelNavigation = new MultiLevelNavigationGraph\(activeLift \? \[/);
  assert.match(source, /buildRelayTerminal\(\); buildMapLift\(\);/);
  assert.match(source, /aiConnectorSequencer\.start\(enemy\.agent, multiLevelNavigation/);
});

test('map rebuild, match reset and actor removal share safe connector lifecycle cleanup', () => {
  const source = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const start = source.indexOf("function resetMapLiftTraversal(");
  const end = source.indexOf("function updateMapLift(", start);
  assert.ok(start >= 0 && end > start);
  const cleanup = source.slice(start, end);
  assert.match(cleanup, /liftAgent = aiLiftCoordinator\.agentId/);
  assert.match(cleanup, /aiConnectorSequencer\.reset\(\)/);
  assert.match(cleanup, /aiLiftCoordinator\.reset\(liftAgent\)/);
  assert.match(cleanup, /if \(resetLift\) mapLiftSystem\?\.reset\(\)/);
  assert.ok(cleanup.indexOf('aiConnectorSequencer.reset()') < cleanup.indexOf('mapLiftSystem?.reset()'));
  assert.match(source, /function buildMapGeometry\([\s\S]*?resetMapLiftTraversal\(\);[\s\S]*?clearWeatherVisuals\(\);/);
  assert.match(source, /function resetMapControl\(\) \{\s*resetMapLiftTraversal\(\{ syncVisual: true \}\);/);
  assert.match(source, /if \(aiLiftCoordinator\.agentId && !enemy\) \{\s*resetMapLiftTraversal\(\{ resetLift: false \}\);/);
});

test('Foundry AI completes a full round trip through its own lift and upper landing', () => {
  const coordinator = new AILiftCoordinator({ dwellSeconds: 0 });
  const lift = new MapLiftSystem('foundry');
  const agent = makeAgent();
  assert.equal(coordinator.start(agent, lift, {}), true);
  place(agent, coordinator.lowerCallPoint(lift));
  coordinator.update(agent, lift, 0.1);
  assert.equal(coordinator.state, AI_LIFT_STATES.APPROACH_PLATFORM);
  place(agent, coordinator.platformPoint(lift));
  assert.equal(coordinator.update(agent, lift, 0.1).state, AI_LIFT_STATES.RIDING_UP);
  ride(lift, coordinator, agent);
  assert.equal(lift.snapshot().atTop, true);
  assert.equal(coordinator.state, AI_LIFT_STATES.APPROACH_UPPER);
  const upper = coordinator.upperLandingPoint(lift);
  assert.equal(upper.y, lift.lift.upperLanding.y + lift.lift.upperLanding.thickness / 2);
  place(agent, upper);
  coordinator.update(agent, lift, 0.1);
  assert.equal(coordinator.state, AI_LIFT_STATES.UPPER_DWELL);
  coordinator.update(agent, lift, 0.1);
  assert.equal(coordinator.state, AI_LIFT_STATES.WAIT_UPPER);
  coordinator.update(agent, lift, 0.1);
  assert.equal(coordinator.state, AI_LIFT_STATES.APPROACH_UPPER_PLATFORM);
  place(agent, coordinator.platformPoint(lift));
  assert.equal(coordinator.update(agent, lift, 0.1).state, AI_LIFT_STATES.RIDING_DOWN);
  ride(lift, coordinator, agent);
  assert.equal(lift.snapshot().atBottom, true);
  place(agent, coordinator.lowerCallPoint(lift));
  assert.equal(coordinator.update(agent, lift, 0.1).state, AI_LIFT_STATES.COMPLETE);
  assert.equal(agent.externalGoal, null);
  assert.equal(agent.state, 'patrol');
  assert.equal(coordinator.agentId, null);
  assert.equal(coordinator.riderId, null);
  assert.equal(coordinator.navigation, null);
  assert.equal(coordinator.previousAgentState, null);
});

test('coordinator startup rejects invalid actor positions and failed goal assignment atomically', () => {
  const lift = new MapLiftSystem('blacksite');
  const coordinator = new AILiftCoordinator();
  const invalidAgent = makeAgent();
  let invalidGoalCalls = 0;
  invalidAgent.position.x = NaN;
  invalidAgent.setExternalGoal = () => { invalidGoalCalls++; return true; };
  assert.equal(coordinator.start(invalidAgent, lift, {}), false);
  assert.equal(invalidGoalCalls, 0);
  assert.equal(coordinator.state, AI_LIFT_STATES.IDLE);
  assert.equal(coordinator.agentId, null);
  assert.equal(coordinator.navigation, null);

  const rejectedAgent = makeAgent();
  rejectedAgent.externalMovement = true;
  rejectedAgent.setExternalGoal = () => false;
  assert.equal(coordinator.start(rejectedAgent, lift, {}), false);
  assert.equal(coordinator.state, AI_LIFT_STATES.IDLE);
  assert.equal(coordinator.agentId, null);
  assert.equal(coordinator.riderId, null);
  assert.equal(coordinator.navigation, null);
  assert.equal(coordinator.previousAgentState, null);
  assert.equal(rejectedAgent.externalMovement, true);
});

test('AI lift retries a failed navigation goal assignment without throwing or losing coordinator state', () => {
  const coordinator = new AILiftCoordinator();
  const lift = new MapLiftSystem('blacksite');
  const agent = makeAgent();
  const navigation = { id: 'retry-navigation' };
  const assign = agent.setExternalGoal.bind(agent);
  let rejectGoal = false;
  agent.setExternalGoal = (goal, grid) => {
    if (rejectGoal) throw new Error('temporary navigation failure');
    return assign(goal, grid);
  };

  moveTo(agent, { x: -8, y: 0.09, z: -1 });
  assert.equal(coordinator.start(agent, lift, navigation), true);
  rejectGoal = true;
  moveTo(agent, coordinator.lowerCallPoint(lift));
  assert.doesNotThrow(() => coordinator.update(agent, lift, 0.1));
  assert.equal(coordinator.snapshot().state, AI_LIFT_STATES.APPROACH_PLATFORM);
  assert.notDeepEqual(agent.externalGoal, coordinator.platformPoint(lift));

  rejectGoal = false;
  assert.doesNotThrow(() => coordinator.update(agent, lift, 0.1));
  assert.deepEqual(agent.externalGoal, coordinator.platformPoint(lift));
  assert.equal(coordinator.snapshot().state, AI_LIFT_STATES.APPROACH_PLATFORM);
});
