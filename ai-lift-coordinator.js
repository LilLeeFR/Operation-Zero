export const AI_LIFT_STATES = Object.freeze({
  IDLE: 'idle',
  APPROACH_LOWER: 'approach-lower',
  WAIT_LOWER: 'wait-lower',
  APPROACH_PLATFORM: 'approach-platform',
  RIDING_UP: 'riding-up',
  APPROACH_UPPER: 'approach-upper',
  UPPER_DWELL: 'upper-dwell',
  WAIT_UPPER: 'wait-upper',
  APPROACH_UPPER_PLATFORM: 'approach-upper-platform',
  RIDING_DOWN: 'riding-down',
  APPROACH_LOWER_EXIT: 'approach-lower-exit',
  COMPLETE: 'complete',
});

export class AILiftCoordinator {
  constructor({ arrivalRadius = 1, dwellSeconds = 1.2 } = {}) {
    this.arrivalRadius = Math.max(0.25, Math.min(2, Number(arrivalRadius) || 0.62));
    const requestedDwell = Number(dwellSeconds);
    this.dwellSeconds = Number.isFinite(requestedDwell) ? Math.max(0, Math.min(10, requestedDwell)) : 1.2;
    this.agentId = null;
    this.riderId = null;
    this.state = AI_LIFT_STATES.IDLE;
    this.timer = 0;
    this.navigation = null;
    this.previousAgentState = null;
  }

  start(agent, liftSystem, navigation) {
    if (!agent?.id || !agent.position || !Number.isFinite(agent.position.x) ||
      !Number.isFinite(agent.position.y) || !Number.isFinite(agent.position.z) ||
      typeof agent.setExternalGoal !== 'function' || !liftSystem?.lift ||
      !navigation || this.state !== AI_LIFT_STATES.IDLE) return false;
    const lowerGoal = this.lowerCallPoint(liftSystem);
    if (agent.setExternalGoal(lowerGoal, navigation) !== true) return false;
    this.agentId = agent.id;
    this.riderId = null;
    this.previousAgentState = agent.state;
    this.navigation = navigation;
    this.state = AI_LIFT_STATES.APPROACH_LOWER;
    agent.externalMovement = false;
    return true;
  }

  lowerCallPoint(liftSystem) {
    const lift = liftSystem.lift;
    return { x: lift.position.x - lift.width / 2 - 0.48, y: lift.lowY + lift.platformThickness / 2, z: lift.position.z };
  }

  platformPoint(liftSystem) {
    const lift = liftSystem.lift;
    return { x: lift.position.x, y: liftSystem.currentY + lift.platformThickness / 2, z: lift.position.z };
  }

  upperLandingPoint(liftSystem) {
    const landing = liftSystem.lift.upperLanding;
    return { x: landing.x + landing.width / 2 - 0.3, y: landing.y + landing.thickness / 2, z: landing.z };
  }

  distanceTo(agent, point) {
    return Math.hypot(agent.position.x - point.x, agent.position.z - point.z);
  }

  setGoal(agent, point) {
    agent.externalMovement = false;
    const current = agent.externalGoal;
    if (current && Math.hypot(current.x - point.x, current.z - point.z) < 0.05) return;
    try {
      return agent.setExternalGoal(point, this.navigation) === true;
    } catch {
      // Keep the current coordinator state and retry this goal on the next
      // update rather than allowing one navigation adapter error to abort a match.
      return false;
    }
  }

  waitForClearance(agent, liftSystem) {
    if (!agent || agent.id !== this.agentId || !liftSystem?.lift || this.riderId === agent.id) return false;
    const upperStates = [
      AI_LIFT_STATES.APPROACH_UPPER,
      AI_LIFT_STATES.UPPER_DWELL,
      AI_LIFT_STATES.WAIT_UPPER,
      AI_LIFT_STATES.APPROACH_UPPER_PLATFORM,
    ];
    const point = upperStates.includes(this.state)
      ? this.upperLandingPoint(liftSystem) : this.lowerCallPoint(liftSystem);
    this.setGoal(agent, point);
    return true;
  }

  setNavigation(navigation, agent = null) {
    if (!navigation) return false;
    this.navigation = navigation;
    if (agent?.id === this.agentId && agent.externalGoal) {
      agent.externalNavigation = navigation;
      agent.goalCell = null;
      agent.path = [];
      agent.pathIndex = 0;
    }
    return true;
  }

  board(agent, liftSystem, direction) {
    if (liftSystem.blocked) return { callRequested: false };
    const call = liftSystem.call();
    if (!call) return { callRequested: false };
    const point = this.platformPoint(liftSystem);
    agent.position.y = point.y;
    agent.velocity?.set?.(0, 0, 0);
    agent.externalMovement = true;
    this.riderId = agent.id;
    this.state = direction === 'up' ? AI_LIFT_STATES.RIDING_UP : AI_LIFT_STATES.RIDING_DOWN;
    return { callRequested: true, targetY: call.targetY };
  }

  update(agent, liftSystem, deltaSeconds) {
    if (!agent || agent.id !== this.agentId || !liftSystem?.lift || this.state === AI_LIFT_STATES.IDLE ||
      this.state === AI_LIFT_STATES.COMPLETE) return this.snapshot();
    const dt = Number.isFinite(deltaSeconds) ? Math.max(0, Math.min(0.1, deltaSeconds)) : 0;
    let callRequested = false;
    let targetY = liftSystem.targetY;

    if (liftSystem.blocked && this.riderId !== agent.id) return { ...this.snapshot(), blocked: true, callRequested: false, targetY };

    if (this.state === AI_LIFT_STATES.APPROACH_LOWER) {
      const point = this.lowerCallPoint(liftSystem);
      this.setGoal(agent, point);
      if (this.distanceTo(agent, point) <= this.arrivalRadius) {
        if (liftSystem.atBottom) {
          this.state = AI_LIFT_STATES.APPROACH_PLATFORM;
          this.setGoal(agent, this.platformPoint(liftSystem));
        } else if (liftSystem.atTop && !liftSystem.blocked) {
          const call = liftSystem.call();
          if (call) { this.state = AI_LIFT_STATES.WAIT_LOWER; callRequested = true; targetY = call.targetY; }
        } else {
          this.state = AI_LIFT_STATES.WAIT_LOWER;
        }
      }
    } else if (this.state === AI_LIFT_STATES.WAIT_LOWER) {
      if (liftSystem.atTop && !liftSystem.blocked) {
        const call = liftSystem.call();
        if (call) { callRequested = true; targetY = call.targetY; }
      } else if (liftSystem.atBottom) {
        this.state = AI_LIFT_STATES.APPROACH_PLATFORM;
        this.setGoal(agent, this.platformPoint(liftSystem));
      }
    } else if (this.state === AI_LIFT_STATES.APPROACH_PLATFORM) {
      this.setGoal(agent, this.platformPoint(liftSystem));
      if (liftSystem.atBottom && !liftSystem.blocked &&
        this.distanceTo(agent, this.platformPoint(liftSystem)) <= this.arrivalRadius) {
        const result = this.board(agent, liftSystem, 'up');
        callRequested = result.callRequested;
        targetY = result.targetY ?? liftSystem.targetY;
      }
    } else if (this.state === AI_LIFT_STATES.RIDING_UP) {
      if (liftSystem.atTop) {
        this.riderId = null;
        agent.externalMovement = false;
        const point = this.upperLandingPoint(liftSystem);
        this.state = AI_LIFT_STATES.APPROACH_UPPER;
        this.setGoal(agent, point);
      }
    } else if (this.state === AI_LIFT_STATES.APPROACH_UPPER) {
      const point = this.upperLandingPoint(liftSystem);
      this.setGoal(agent, point);
      if (this.distanceTo(agent, point) <= this.arrivalRadius * 0.65) {
        agent.externalMovement = true;
        agent.velocity?.set?.(0, 0, 0);
        this.timer = this.dwellSeconds;
        this.state = AI_LIFT_STATES.UPPER_DWELL;
      }
    } else if (this.state === AI_LIFT_STATES.UPPER_DWELL) {
      this.timer = Math.max(0, this.timer - dt);
      if (this.timer <= 1e-6) {
        this.timer = 0;
        this.state = AI_LIFT_STATES.WAIT_UPPER;
      }
    } else if (this.state === AI_LIFT_STATES.WAIT_UPPER) {
      if (liftSystem.atBottom && !liftSystem.blocked) {
        const call = liftSystem.call();
        if (call) { callRequested = true; targetY = call.targetY; }
      } else if (liftSystem.atTop) {
        this.state = AI_LIFT_STATES.APPROACH_UPPER_PLATFORM;
        this.setGoal(agent, this.platformPoint(liftSystem));
      }
    } else if (this.state === AI_LIFT_STATES.APPROACH_UPPER_PLATFORM) {
      this.setGoal(agent, this.platformPoint(liftSystem));
      if (liftSystem.atTop && !liftSystem.blocked &&
        this.distanceTo(agent, this.platformPoint(liftSystem)) <= this.arrivalRadius) {
        const result = this.board(agent, liftSystem, 'down');
        callRequested = result.callRequested;
        targetY = result.targetY ?? liftSystem.targetY;
      }
    } else if (this.state === AI_LIFT_STATES.RIDING_DOWN && liftSystem.atBottom) {
      this.riderId = null;
      agent.externalMovement = false;
      this.state = AI_LIFT_STATES.APPROACH_LOWER_EXIT;
      this.setGoal(agent, this.lowerCallPoint(liftSystem));
    } else if (this.state === AI_LIFT_STATES.APPROACH_LOWER_EXIT) {
      const point = this.lowerCallPoint(liftSystem);
      this.setGoal(agent, point);
      if (this.distanceTo(agent, point) <= this.arrivalRadius * 0.65) {
        agent.clearExternalGoal?.();
        if (this.previousAgentState) agent.state = this.previousAgentState;
        this.agentId = null;
        this.riderId = null;
        this.navigation = null;
        this.previousAgentState = null;
        this.state = AI_LIFT_STATES.COMPLETE;
      }
    }

    return { ...this.snapshot(), callRequested, targetY };
  }

  reset(agent = null) {
    if (agent?.id === this.agentId) {
      agent.externalMovement = false;
      agent.clearExternalGoal?.();
      if (this.previousAgentState) agent.state = this.previousAgentState;
      agent.velocity?.set?.(0, 0, 0);
    }
    this.agentId = null;
    this.riderId = null;
    this.state = AI_LIFT_STATES.IDLE;
    this.timer = 0;
    this.navigation = null;
    this.previousAgentState = null;
    return this.snapshot();
  }

  snapshot() {
    return {
      agentId: this.agentId,
      riderId: this.riderId,
      state: this.state,
      timer: this.timer,
    };
  }
}
