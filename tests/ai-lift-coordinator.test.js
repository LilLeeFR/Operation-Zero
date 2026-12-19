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
      x: -8, y: 0.08, z: -1,
      set(x, y, z) { this.x = x; this.y = y; this.z = z; },
    },
    velocity: { set() {} },
    externalGoal: null,
    externalMovement: false,
    goalUpdates: 0,
    setExternalGoal(goal, navigation) {
      this.externalGoal = { ...goal };
      this.navigation = navigation;
      this.goalUpdates++;
      return true;
    },
    clearExternalGoal() {
      this.externalGoal = null;
      this.externalMovement = false;
    },
  };
}

test('AI lift coordinator starts only with a valid agent, lift and navigation grid', () => {
  const coordinator = new AILiftCoordinator();
  const lift = new MapLiftSystem('blacksite');
  const agent = makeAgent();
  assert.equal(coordinator.start(agent, lift, {}), true);
  assert.equal(coordinator.state, AI_LIFT_STATES.APPROACH_LOWER);
  assert.equal(coordinator.agentId, agent.id);
  assert.equal(coordinator.start(agent, lift, {}), false);
  assert.equal(new AILiftCoordinator().start(agent, new MapLiftSystem('harbor'), {}), false);
  assert.equal(new AILiftCoordinator().start(agent, lift, null), false);
});

test('AI reaches the lower call point, boards, rides up and exits onto the upper landing', () => {
  const coordinator = new AILiftCoordinator({ dwellSeconds: 0.2 });
  const lift = new MapLiftSystem('blacksite');
  const agent = makeAgent();
  assert.equal(coordinator.start(agent, lift, {}), true);
  const lowerCall = coordinator.lowerCallPoint(lift);
  agent.position.set(lowerCall.x, lowerCall.y, lowerCall.z);
  let result = coordinator.update(agent, lift, 0.1);
  assert.equal(result.state, AI_LIFT_STATES.APPROACH_PLATFORM);
  const platform = coordinator.platformPoint(lift);
  agent.position.set(platform.x, platform.y, platform.z);
  result = coordinator.update(agent, lift, 0.1);
  assert.equal(result.state, AI_LIFT_STATES.RIDING_UP);
  assert.equal(result.callRequested, true);
  assert.equal(coordinator.riderId, agent.id);
  assert.equal(agent.externalMovement, true);
  for (let i = 0; i < Math.ceil(lift.lift.travelSeconds / 0.1); i++) {
    const step = lift.update(0.1);
    agent.position.y += step.deltaY;
    result = coordinator.update(agent, lift, 0.1);
  }
  assert.equal(result.state, AI_LIFT_STATES.APPROACH_UPPER);
  assert.equal(coordinator.riderId, null);
  assert.equal(agent.externalMovement, false);
  const upper = coordinator.upperLandingPoint(lift);
  agent.position.set(2, upper.y, upper.z);
  result = coordinator.update(agent, lift, 0.1);
  assert.equal(result.state, AI_LIFT_STATES.UPPER_DWELL);
  assert.equal(agent.externalMovement, true);
  coordinator.update(agent, lift, 0.1);
  result = coordinator.update(agent, lift, 0.1);
  assert.equal(result.state, AI_LIFT_STATES.APPROACH_UPPER_PLATFORM);
});

test('AI boards the upper platform, rides down and restores its original patrol state', () => {
  const coordinator = new AILiftCoordinator({ dwellSeconds: 0 });
  const lift = new MapLiftSystem('blacksite');
  const agent = makeAgent();
  coordinator.start(agent, lift, {});
  agent.position.set(coordinator.lowerCallPoint(lift).x, 0.09, -1);
  coordinator.update(agent, lift, 0.1);
  agent.position.set(4, 0.09, -1);
  coordinator.update(agent, lift, 0.1);
  for (let i = 0; i < Math.ceil(lift.lift.travelSeconds / 0.1); i++) {
    const step = lift.update(0.1);
    agent.position.y += step.deltaY;
    coordinator.update(agent, lift, 0.1);
  }
  agent.position.set(2, 2.34, -1);
  coordinator.update(agent, lift, 0.1);
  coordinator.update(agent, lift, 0.1);
  coordinator.update(agent, lift, 0.1);
  agent.position.set(4, 2.34, -1);
  const result = coordinator.update(agent, lift, 0.1);
  assert.equal(result.state, AI_LIFT_STATES.RIDING_DOWN);
  assert.equal(result.callRequested, true);
  for (let i = 0; i < Math.ceil(lift.lift.travelSeconds / 0.1); i++) {
    const step = lift.update(0.1);
    agent.position.y += step.deltaY;
    coordinator.update(agent, lift, 0.1);
  }
  assert.equal(coordinator.state, AI_LIFT_STATES.APPROACH_LOWER_EXIT);
  const lowerCall = coordinator.lowerCallPoint(lift);
  agent.position.set(lowerCall.x, lowerCall.y, lowerCall.z);
  const completed = coordinator.update(agent, lift, 0.1);
  assert.equal(completed.state, AI_LIFT_STATES.COMPLETE);
  assert.equal(agent.externalMovement, false);
  assert.equal(agent.externalGoal, null);
  assert.equal(agent.state, 'patrol');
  assert.equal(coordinator.riderId, null);
});

test('AI lift coordinator resets scripted movement without leaving an external goal', () => {
  const coordinator = new AILiftCoordinator();
  const agent = makeAgent();
  const lift = new MapLiftSystem('blacksite');
  coordinator.start(agent, lift, {});
  const reset = coordinator.reset(agent);
  assert.equal(reset.state, AI_LIFT_STATES.IDLE);
  assert.equal(agent.externalGoal, null);
  assert.equal(agent.externalMovement, false);
  assert.equal(agent.state, 'patrol');
});

test('AIAgent external goals override patrol routing and external movement freezes safely', () => {
  const source = fs.readFileSync(new URL('../ai-system.js', import.meta.url), 'utf8');
  assert.ok(source.includes('this.externalGoal = null'));
  assert.ok(source.includes('setExternalGoal(goal, navigation)'));
  assert.ok(source.includes('clearExternalGoal()'));
  assert.ok(source.includes('if (this.externalGoal)'));
  assert.ok(source.includes('if (this.externalMovement) { this.velocity.set(0, 0, 0); return; }'));
});

test('live Blacksite AI lift coordination uses the lift, carries its rider and records calls', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.ok(range.includes('new AILiftCoordinator()'));
  assert.ok(range.includes('new AINavigationGrid(world.colliders.filter(collider => collider !== mapLiftVisual.collider))'));
  assert.ok(range.includes('aiLiftCoordinator.start(enemy.agent, mapLiftSystem, navigation)'));
  assert.ok(range.includes('aiLiftCoordinator.riderId'));
  assert.ok(range.includes('enemy.agent.id !== riderId'));
  assert.ok(range.includes('rider.agent.position.y += state.deltaY'));
  assert.ok(range.includes('aiLiftCoordinator.update(enemy.agent, mapLiftSystem, dt)'));
  assert.ok(range.includes("replayRecorder.event('map-lift', { id: mapLiftSystem.lift.id, targetY: result.targetY })"));
  assert.ok(range.includes('aiLiftCoordinator.reset(liftAgent)'));
});
