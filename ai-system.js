import * as THREE from 'three';

export const AI_STATES = Object.freeze({
  IDLE: 'idle',
  PATROL: 'patrol',
  INVESTIGATE: 'investigate',
  ENGAGE: 'engage',
  DISABLED: 'disabled',
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export const AI_DIFFICULTY_PROFILES = Object.freeze({
  easy: Object.freeze({ speedMultiplier: 0.85, viewDistanceMultiplier: 0.85, thinkInterval: 0.36 }),
  normal: Object.freeze({ speedMultiplier: 1, viewDistanceMultiplier: 1, thinkInterval: 0.25 }),
  hard: Object.freeze({ speedMultiplier: 1.12, viewDistanceMultiplier: 1.15, thinkInterval: 0.16 }),
});

export function normalizeAIDifficulty(value) {
  return Object.hasOwn(AI_DIFFICULTY_PROFILES, value) ? value : 'normal';
}


export class AIObjectiveCoordinator {
  constructor({ maxObjectives = 8, loadPenalty = 18, retentionBonus = 4 } = {}) {
    this.maxObjectives = Math.max(1, Math.min(16, Math.floor(Number(maxObjectives) || 8)));
    this.loadPenalty = clamp(Number.isFinite(Number(loadPenalty)) ? Number(loadPenalty) : 18, 0, 100);
    this.retentionBonus = clamp(Number.isFinite(Number(retentionBonus)) ? Number(retentionBonus) : 4, 0, 20);
  }

  assign(agents = [], objectives = []) {
    if (!Array.isArray(agents) || !Array.isArray(objectives)) return [];
    const validObjectives = objectives
      .filter(item => item && typeof item.id === 'string' && item.id.trim() &&
        Number.isFinite(Number(item.x ?? item.position?.x)) && Number.isFinite(Number(item.z ?? item.position?.z)))
      .map(item => ({
        id: item.id.trim().slice(0, 48),
        x: Number(item.x ?? item.position.x),
        z: Number(item.z ?? item.position.z),
        team: typeof item.team === 'string' ? item.team : null,
      }))
      .sort((a, b) => a.id.localeCompare(b.id))
      .slice(0, this.maxObjectives);
    if (!validObjectives.length) return [];

    const validAgents = agents
      .filter(agent => agent && typeof agent.id === 'string' && agent.position &&
        Number.isFinite(agent.position.x) && Number.isFinite(agent.position.z))
      .slice(0, 64)
      .sort((a, b) => String(a.team || '').localeCompare(String(b.team || '')) || a.id.localeCompare(b.id));
    const teams = new Map();
    for (const agent of validAgents) {
      const team = typeof agent.team === 'string' ? agent.team : '';
      if (!teams.has(team)) teams.set(team, []);
      teams.get(team).push(agent);
    }

    const assignments = [];
    for (const [team, members] of teams) {
      const eligible = validObjectives.filter(objective => !objective.team || objective.team !== team);
      if (!eligible.length) continue;
      const occupancy = new Map(eligible.map(objective => [objective.id, 0]));
      for (const agent of members) {
        let selected = null;
        let selectedScore = Infinity;
        for (const objective of eligible) {
          const measuredDistance = Math.hypot(agent.position.x - objective.x, agent.position.z - objective.z);
          const distance = Number.isFinite(measuredDistance) ? measuredDistance : 1_000_000_000;
          const retained = agent.objectiveId === objective.id ? this.retentionBonus : 0;
          const score = distance + occupancy.get(objective.id) * this.loadPenalty - retained;
          if (score < selectedScore || (score === selectedScore && objective.id < selected.id)) {
            selected = objective;
            selectedScore = score;
          }
        }
        const count = occupancy.get(selected.id);
        occupancy.set(selected.id, count + 1);
        assignments.push({
          agentId: agent.id,
          team,
          objectiveId: selected.id,
          role: count === 0 ? 'objective-lead' : 'objective-support',
        });
      }
    }
    return assignments.sort((a, b) => a.agentId.localeCompare(b.agentId));
  }
}
const cellKey = (x, z) => x + ',' + z;

class MinHeap {
  constructor() { this.items = []; }
  get size() { return this.items.length; }
  push(node) {
    const items = this.items;
    items.push(node);
    let index = items.length - 1;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (items[parent].f <= node.f) break;
      items[index] = items[parent];
      index = parent;
    }
    items[index] = node;
  }
  pop() {
    const items = this.items;
    if (!items.length) return null;
    const first = items[0];
    const last = items.pop();
    if (items.length) {
      let index = 0;
      while (true) {
        const left = index * 2 + 1;
        const right = left + 1;
        if (left >= items.length) break;
        const child = right < items.length && items[right].f < items[left].f ? right : left;
        if (items[child].f >= last.f) break;
        items[index] = items[child];
        index = child;
      }
      items[index] = last;
    }
    return first;
  }
}

function segmentIntersectsBox(start, end, box) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dz = end.z - start.z;
  let low = 0;
  let high = 1;
  for (let axis = 0; axis < 3; axis++) {
    const origin = axis === 0 ? start.x : axis === 1 ? start.y : start.z;
    const delta = axis === 0 ? dx : axis === 1 ? dy : dz;
    const min = axis === 0 ? box.min.x : axis === 1 ? box.min.y : box.min.z;
    const max = axis === 0 ? box.max.x : axis === 1 ? box.max.y : box.max.z;
    if (Math.abs(delta) < 1e-8) {
      if (origin < min || origin > max) return false;
      continue;
    }
    let a = (min - origin) / delta;
    let b = (max - origin) / delta;
    if (a > b) { const swap = a; a = b; b = swap; }
    low = Math.max(low, a);
    high = Math.min(high, b);
    if (low > high) return false;
  }
  return high >= 0 && low <= 1;
}

export class AINavigationGrid {
  constructor(colliders = [], { min = -29, max = 29, cellSize = 2, agentHeight = 1.8, clearance = 0.42 } = {}) {
    this.min = min;
    this.max = max;
    this.cellSize = cellSize;
    this.agentHeight = agentHeight;
    this.clearance = clearance;
    this.cells = new Map();
    const count = Math.floor((max - min) / cellSize);
    for (let x = 0; x <= count; x++) {
      for (let z = 0; z <= count; z++) {
        const worldX = min + (x + 0.5) * cellSize;
        const worldZ = min + (z + 0.5) * cellSize;
        const blocked = colliders.some(box =>
          box.max.y > 0.06 && box.min.y < agentHeight
          && worldX + clearance > box.min.x && worldX - clearance < box.max.x
          && worldZ + clearance > box.min.z && worldZ - clearance < box.max.z
        );
        this.cells.set(cellKey(x, z), { x, z, worldX, worldZ, blocked });
      }
    }
    this.width = count + 1;
    this.height = count + 1;
  }

  worldToCell(position) {
    const x = Math.round((position.x - this.min) / this.cellSize - 0.5);
    const z = Math.round((position.z - this.min) / this.cellSize - 0.5);
    if (x < 0 || z < 0 || x >= this.width || z >= this.height) return null;
    return this.cells.get(cellKey(x, z)) || null;
  }

  cellToWorld(cell) {
    return new THREE.Vector3(cell.worldX, 0.08, cell.worldZ);
  }

  findPath(startPosition, goalPosition) {
    const start = this.worldToCell(startPosition);
    const goal = this.worldToCell(goalPosition);
    if (!start || !goal || start.blocked || goal.blocked) return [];
    const startKey = cellKey(start.x, start.z);
    const open = new MinHeap();
    open.push({ cell: start, key: startKey, g: 0, f: 0 });
    const cameFrom = new Map();
    const scores = new Map([[startKey, 0]]);
    const closed = new Set();
    const heuristic = cell => Math.abs(cell.x - goal.x) + Math.abs(cell.z - goal.z);
    const directions = [[1,0],[-1,0],[0,1],[0,-1]];
    let visits = 0;
    while (open.size && visits++ < this.width * this.height * 4) {
      const current = open.pop();
      if (current.g !== scores.get(current.key) || closed.has(current.key)) continue;
      if (current.cell.x === goal.x && current.cell.z === goal.z) {
        const path = [this.cellToWorld(current.cell)];
        let key = current.key;
        while (cameFrom.has(key)) {
          key = cameFrom.get(key);
          const [x, z] = key.split(',').map(Number);
          path.unshift(this.cellToWorld(this.cells.get(cellKey(x, z))));
        }
        path.shift();
        return path;
      }
      closed.add(current.key);
      for (const [dx, dz] of directions) {
        const x = current.cell.x + dx;
        const z = current.cell.z + dz;
        const key = cellKey(x, z);
        const neighbor = this.cells.get(key);
        if (!neighbor || neighbor.blocked || closed.has(key)) continue;
        const score = current.g + 1;
        if (score >= (scores.get(key) ?? Infinity)) continue;
        cameFrom.set(key, current.key);
        scores.set(key, score);
        open.push({ cell: neighbor, key, g: score, f: score + heuristic(neighbor) });
      }
    }
    return [];
  }

  hasLineOfSight(start, end, colliders = []) {
    return !colliders.some(box => segmentIntersectsBox(start, end, box));
  }
}

export class AIAgent {
  constructor({ id, team = 'opposing', position, patrolPoints = [], speed = 2.8, viewDistance = 24, viewAngle = Math.PI * 0.62, difficulty = 'normal' } = {}) {
    if (!id || !position) throw new Error('AIAgent requires an id and starting position.');
    this.id = id;
    this.team = team;
    this.position = new THREE.Vector3(position.x, position.y ?? 0.08, position.z);
    this.velocity = new THREE.Vector3();
    this.forward = new THREE.Vector3(0, 0, 1);
    this.patrolPoints = patrolPoints.map(point => new THREE.Vector3(point.x, point.y ?? 0.08, point.z));
    this.basePatrolPoints = this.patrolPoints.map(point => point.clone());
    this.objectiveId = null;
    this.objectiveRole = 'flex';
    this.patrolIndex = 0;
    this.difficulty = normalizeAIDifficulty(difficulty);
    const difficultyProfile = AI_DIFFICULTY_PROFILES[this.difficulty];
    this.speed = clamp(speed * difficultyProfile.speedMultiplier, 0.5, 5);
    this.viewDistance = clamp(viewDistance * difficultyProfile.viewDistanceMultiplier, 4, 40);
    this.thinkInterval = difficultyProfile.thinkInterval;
    this.viewAngle = clamp(viewAngle, Math.PI * 0.2, Math.PI * 0.9);
    this.state = this.patrolPoints.length ? AI_STATES.PATROL : AI_STATES.IDLE;
    this.lastKnownTarget = null;
    this.investigationRemaining = 0;
    this.thinkRemaining = 0;
    this.path = [];
    this.pathIndex = 0;
    this.goalCell = null;
    this.disposed = false;
    this._eye = new THREE.Vector3();
    this._targetPoint = new THREE.Vector3();
    this._toTarget = new THREE.Vector3();
    this._direction = new THREE.Vector3();
  }

  canSee(target, colliders) {
    const eye = this._eye.set(this.position.x, this.position.y + 1.55, this.position.z);
    const targetPoint = this._targetPoint.set(target.x, target.y + 1.1, target.z);
    const toTarget = this._toTarget.subVectors(targetPoint, eye);
    const distanceSq = toTarget.lengthSq();
    if (distanceSq > this.viewDistance * this.viewDistance || distanceSq < 0.0001) return false;
    const inverseDistance = 1 / Math.sqrt(distanceSq);
    const facingDot = this.forward.x * toTarget.x * inverseDistance +
      this.forward.y * toTarget.y * inverseDistance +
      this.forward.z * toTarget.z * inverseDistance;
    if (facingDot < Math.cos(this.viewAngle * 0.5)) return false;
    return !colliders.some(box => segmentIntersectsBox(eye, targetPoint, box));
  }

  setObjective(objectiveId, position, role = 'objective-support') {
    if (typeof objectiveId !== 'string' || !objectiveId || !position ||
      !Number.isFinite(position.x) || !Number.isFinite(position.z)) return false;
    const changed = this.objectiveId !== objectiveId ||
      !this.patrolPoints[0] ||
      Math.hypot(this.patrolPoints[0].x - position.x, this.patrolPoints[0].z - position.z) > 0.25;
    this.objectiveId = objectiveId;
    this.objectiveRole = role === 'objective-lead' ? 'objective-lead' : 'objective-support';
    if (!this.patrolPoints.length) this.patrolPoints.push(new THREE.Vector3(position.x, position.y ?? 0.08, position.z));
    else this.patrolPoints[0].set(position.x, position.y ?? 0.08, position.z);
    if (changed) {
      this.patrolIndex = 0;
      this.goalCell = null;
      if (this.state === AI_STATES.IDLE) this.state = AI_STATES.PATROL;
    }
    return changed;
  }

  clearObjective() {
    if (!this.objectiveId) return false;
    this.objectiveId = null;
    this.objectiveRole = 'flex';
    this.patrolPoints = this.basePatrolPoints.map(point => point.clone());
    this.patrolIndex = 0;
    this.goalCell = null;
    this.path = [];
    this.pathIndex = 0;
    this.state = this.patrolPoints.length ? AI_STATES.PATROL : AI_STATES.IDLE;
    return true;
  }

  setGoal(goal, navigation) {
    if (!goal) { this.path = []; this.pathIndex = 0; return; }
    const cell = navigation.worldToCell(goal);
    const key = cell ? cellKey(cell.x, cell.z) : null;
    if (key === this.goalCell) return;
    this.goalCell = key;
    this.path = navigation.findPath(this.position, goal);
    this.pathIndex = 0;
  }

  think(dt, target, navigation, colliders) {
    this.thinkRemaining -= dt;
    if (this.thinkRemaining > 0) return;
    this.thinkRemaining = this.thinkInterval + (this.id.length % 4) * 0.025;
    if (target && this.canSee(target, colliders)) {
      this.lastKnownTarget = target.clone();
      this.investigationRemaining = 4.5;
      this.state = AI_STATES.ENGAGE;
      this.setGoal(target, navigation);
      return;
    }
    if (this.state === AI_STATES.ENGAGE) this.state = AI_STATES.INVESTIGATE;
    if (this.state === AI_STATES.INVESTIGATE) {
      if (this.lastKnownTarget && this.investigationRemaining > 0.05) {
        this.setGoal(this.lastKnownTarget, navigation);
        return;
      }
      this.state = this.patrolPoints.length ? AI_STATES.PATROL : AI_STATES.IDLE;
      this.lastKnownTarget = null;
      this.goalCell = null;
    }
    if (this.state === AI_STATES.PATROL && this.patrolPoints.length) {
      const waypoint = this.patrolPoints[this.patrolIndex];
      if (this.position.distanceTo(waypoint) < 1.2) {
        this.patrolIndex = (this.patrolIndex + 1) % this.patrolPoints.length;
        this.goalCell = null;
      }
      this.setGoal(this.patrolPoints[this.patrolIndex], navigation);
    }
  }

  update(deltaSeconds, target, navigation, colliders = []) {
    if (this.disposed || this.state === AI_STATES.DISABLED) return;
    const dt = clamp(Number(deltaSeconds) || 0, 0, 0.1);
    if (this.state === AI_STATES.INVESTIGATE) this.investigationRemaining = Math.max(0, this.investigationRemaining - dt);
    this.think(dt, target, navigation, colliders);
    const waypoint = this.path[this.pathIndex];
    if (!waypoint) { this.velocity.set(0, 0, 0); return; }
    const direction = this._direction.subVectors(waypoint, this.position);
    direction.y = 0;
    const distance = direction.length();
    if (distance < 0.32) {
      this.pathIndex++;
      if (this.pathIndex >= this.path.length) this.velocity.set(0, 0, 0);
      return;
    }
    direction.normalize();
    this.forward.lerp(direction, Math.min(1, dt * 5)).normalize();
    const step = Math.min(distance, this.speed * dt);
    this.position.addScaledVector(direction, step);
    this.velocity.copy(direction).multiplyScalar(this.speed);
  }

  disable() { this.state = AI_STATES.DISABLED; this.velocity.set(0, 0, 0); this.path = []; }
  snapshot() {
    return { id: this.id, team: this.team, state: this.state, objectiveId: this.objectiveId, objectiveRole: this.objectiveRole,
      position: { x: this.position.x, y: this.position.y, z: this.position.z },
      velocity: { x: this.velocity.x, y: this.velocity.y, z: this.velocity.z } };
  }
  dispose() { this.disposed = true; this.path = []; this.patrolPoints.length = 0; }
}

export function selectEnemyTarget(agent, candidates, canSee, maxDistance = 26) {
  let best = null;
  let bestDistance = maxDistance;
  for (const candidate of candidates) {
    if (candidate.id === agent.id || (candidate.team != null && candidate.team === agent.team)) continue;
    const distanceSquared = agent.position.distanceToSquared(candidate.position);
    if (distanceSquared < bestDistance * bestDistance && canSee(candidate)) {
      best = candidate;
      bestDistance = Math.sqrt(distanceSquared);
    }
  }
  return best;
}

export class AISystem {
  constructor({ colliders = [], navigation = null, onEvent = () => {}, difficulty = 'normal' } = {}) {
    this.colliders = colliders;
    this.difficulty = normalizeAIDifficulty(difficulty);
    this.navigation = navigation || new AINavigationGrid(colliders);
    this.agents = new Map();
    this.onEvent = onEvent;
    this.disposed = false;
  }
  addAgent(config) {
    if (this.disposed) throw new Error('AISystem has been disposed.');
    if (this.agents.has(config.id)) throw new Error('AI agent id must be unique.');
    const agent = new AIAgent({ ...config, difficulty: config.team === 'zombies' ? 'normal' : this.difficulty });
    this.agents.set(agent.id, agent);
    this.onEvent({ type: 'agent-added', agent: agent.snapshot() });
    return agent;
  }
  removeAgent(id) {
    const agent = this.agents.get(id);
    if (!agent) return false;
    agent.dispose();
    this.agents.delete(id);
    this.onEvent({ type: 'agent-removed', id });
    return true;
  }
  update(deltaSeconds, targetPosition) {
    if (this.disposed) return [];
    for (const agent of this.agents.values()) {
      const previousState = agent.state;
      const target = typeof targetPosition === 'function' ? targetPosition(agent, this.agents) : targetPosition;
      agent.update(deltaSeconds, target, this.navigation, this.colliders);
      if (agent.state !== previousState) this.onEvent({ type: 'state-change', id: agent.id, from: previousState, to: agent.state });
    }
    return this.snapshot();
  }
  snapshot() { return [...this.agents.values()].map(agent => agent.snapshot()); }
  dispose() {
    for (const agent of this.agents.values()) agent.dispose();
    this.agents.clear();
    this.disposed = true;
  }
}
