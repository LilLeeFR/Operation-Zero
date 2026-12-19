import test from 'node:test';
import assert from 'node:assert/strict';
import { AILiftCoordinator, AI_LIFT_STATES } from '../ai-lift-coordinator.js';
import { MAP_LIFTS, MapLiftSystem } from '../map-lift-system.js';

function makeAgent(id) {
  return {
    id,
    state: 'patrol',
    position: {
      x: 0, y: 0, z: 0,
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

function moveTo(agent, point) {
  agent.position.set(point.x, point.y, point.z);
}

function tickRide(agent, lift, coordinator, direction) {
  const expected = direction === 'up' ? lift.lift.highY : lift.lift.lowY;
  for (let ticks = 0; ticks < 120 && Math.abs(lift.currentY - expected) > 1e-6; ticks++) {
    const movement = lift.update(0.1);
    if (coordinator.riderId === agent.id) agent.position.y += movement.deltaY;
    coordinator.update(agent, lift, 0.1);
  }
  assert.equal(lift.currentY, expected, 'Lift must reach the requested landing without overshoot.');
  coordinator.update(agent, lift, 0.1);
}

for (const definition of MAP_LIFTS) {
  test(definition.name + ' completes an AI round trip with physical lift state synchronized', () => {
    const lift = new MapLiftSystem(definition.mapId);
    const coordinator = new AILiftCoordinator({ arrivalRadius: 1, dwellSeconds: 0 });
    const agent = makeAgent('integration-' + definition.mapId);
    const navigation = { id: definition.mapId + '-navigation' };

    moveTo(agent, coordinator.lowerCallPoint(lift));
    assert.equal(coordinator.start(agent, lift, navigation), true);
    assert.equal(coordinator.snapshot().state, AI_LIFT_STATES.APPROACH_LOWER);

    coordinator.update(agent, lift, 0.1);
    assert.equal(coordinator.snapshot().state, AI_LIFT_STATES.APPROACH_PLATFORM);
    moveTo(agent, coordinator.platformPoint(lift));
    coordinator.update(agent, lift, 0.1);
    assert.equal(coordinator.snapshot().state, AI_LIFT_STATES.RIDING_UP);
    assert.equal(coordinator.riderId, agent.id);

    tickRide(agent, lift, coordinator, 'up');
    assert.equal(coordinator.snapshot().state, AI_LIFT_STATES.APPROACH_UPPER);
    assert.equal(coordinator.riderId, null);
    moveTo(agent, coordinator.upperLandingPoint(lift));
    coordinator.update(agent, lift, 0.1);
    assert.equal(coordinator.snapshot().state, AI_LIFT_STATES.UPPER_DWELL);
    coordinator.update(agent, lift, 0.1);
    assert.equal(coordinator.snapshot().state, AI_LIFT_STATES.WAIT_UPPER);

    coordinator.update(agent, lift, 0.1);
    assert.equal(coordinator.snapshot().state, AI_LIFT_STATES.APPROACH_UPPER_PLATFORM);
    moveTo(agent, coordinator.platformPoint(lift));
    coordinator.update(agent, lift, 0.1);
    assert.equal(coordinator.snapshot().state, AI_LIFT_STATES.RIDING_DOWN);
    assert.equal(coordinator.riderId, agent.id);

    tickRide(agent, lift, coordinator, 'down');
    assert.equal(coordinator.snapshot().state, AI_LIFT_STATES.APPROACH_LOWER_EXIT);
    moveTo(agent, coordinator.lowerCallPoint(lift));
    coordinator.update(agent, lift, 0.1);

    assert.equal(coordinator.snapshot().state, AI_LIFT_STATES.COMPLETE);
    assert.equal(coordinator.agentId, null);
    assert.equal(coordinator.riderId, null);
    assert.equal(coordinator.navigation, null);
    assert.equal(agent.state, 'patrol');
    assert.equal(agent.externalGoal, null);
    assert.equal(agent.externalMovement, false);
    assert.equal(lift.atBottom, true);
    assert.equal(lift.navigationBlocked, true);
  });
}
