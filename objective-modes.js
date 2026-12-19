import { isFiniteObjectiveVector, normalizeEliminationTag, normalizeObjectiveAgents, normalizeObjectiveScore, normalizeObjectiveZones, normalizeObjectiveDeltaSeconds, normalizeObjectiveDuration } from './objective-validation.js';

export const OBJECTIVE_MODES = Object.freeze({
  DOMINATION: 'domination',
  HARDPOINT: 'hardpoint',
  KILL_CONFIRMED: 'kill-confirmed',
  KING_OF_THE_HILL: 'king-of-hill',
});

function deepFreeze(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
  for (const child of Object.values(value)) deepFreeze(child);
  return Object.freeze(value);
}

export const OBJECTIVE_DEFINITIONS = deepFreeze({
  domination: {
    title: 'DOMINATION',
    scoreLimit: 100,
    zones: [
      { id: 'A', name: 'WEST RELAY', x: -14, z: 0 },
      { id: 'B', name: 'CENTRAL YARD', x: 0, z: -1 },
      { id: 'C', name: 'EAST RELAY', x: 14, z: 0 },
    ],
  },
  hardpoint: {
    title: 'HARDPOINT',
    scoreLimit: 100,
    rotationSeconds: 45,
    zones: [
      { id: '01', name: 'WEST COVER', x: -13, z: -12 },
      { id: '02', name: 'NORTH BAY', x: 12, z: -12 },
      { id: '03', name: 'EAST COVER', x: 13, z: 12 },
      { id: '04', name: 'SOUTH BAY', x: -12, z: 12 },
    ],
  },
  'king-of-hill': {
    title: 'KING OF THE HILL',
    scoreLimit: 100,
    zones: [{ id: 'HILL', name: 'CENTRAL HILL', x: 0, z: 0 }],
  },
  'kill-confirmed': {
    title: 'KILL CONFIRMED',
    scoreLimit: 30,
    zones: [],
  },
});

class ObjectiveVector {
  constructor(x, y, z) { this.x = x; this.y = y; this.z = z; }
  distanceTo(other) {
    const dx = this.x - other.x, dy = this.y - other.y, dz = this.z - other.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  clone() { return new ObjectiveVector(this.x, this.y, this.z); }
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const MAX_OBJECTIVE_TAGS = 64;
export const MAX_OBJECTIVE_FRAME_SECONDS = 5;
const MAX_OBJECTIVE_STEP_SECONDS = 0.1;

export class ObjectiveModeSystem {
  constructor(options = {}) {
    const { mode, duration = 240, zoneOverrides = null, onEvent = () => {} } =
      options && typeof options === 'object' ? options : {};
    if (!OBJECTIVE_DEFINITIONS[mode]) throw new Error('Unsupported objective mode: ' + mode);
    this.mode = mode;
    const normalizedZones = zoneOverrides === null || zoneOverrides === undefined
      ? null : normalizeObjectiveZones(zoneOverrides);
    this.definition = normalizedZones
      ? deepFreeze({ ...OBJECTIVE_DEFINITIONS[mode], zones: normalizedZones })
      : OBJECTIVE_DEFINITIONS[mode];
    this.duration = normalizeObjectiveDuration(duration);
    this.remaining = this.duration;
    this.scores = { blue: 0, red: 0 };
    this.zoneOwners = new Map(this.definition.zones.map(zone => [zone.id, null]));
    this.zoneProgress = new Map(this.definition.zones.map(zone => [zone.id, 0]));
    this.activeZoneIndex = 0;
    let rotationSeconds = 0;
    try { const value = Number(this.definition.rotationSeconds); if (Number.isFinite(value) && value > 0) rotationSeconds = Math.min(300, value); } catch {}
    this.definition = deepFreeze({ ...this.definition, rotationSeconds });
    this.rotationRemaining = this.definition.rotationSeconds;
    this.tags = [];
    this.nextTagId = 1;
    this.onEvent = typeof onEvent === 'function' ? onEvent : () => {};
    this.eventErrors = 0;
    this.lastEventError = null;
    this.finished = false;
    this.finishReason = null;
  }

  _emit(event) {
    try {
      this.onEvent(deepFreeze(event));
      return true;
    } catch (error) {
      this.eventErrors++;
      try {
        const message = error && typeof error === 'object' && typeof error.message === 'string'
          ? error.message
          : typeof error === 'string' ? error : 'Objective event handler failed';
        this.lastEventError = message.slice(0, 160);
      } catch {
        this.lastEventError = 'Objective event handler failed';
      }
      return false;
    }
  }

  _finish(reason) {
    if (this.finished) return false;
    this.finished = true;
    this.finishReason = reason;
    const winner = this.scores.blue > this.scores.red ? 'blue' : this.scores.red > this.scores.blue ? 'red' : 'draw';
    this._emit({ type: 'match-finished', reason, winner, scores: { ...this.scores } });
    return true;
  }

  get activeZone() {
    const zone = this.definition.zones[this.activeZoneIndex];
    return zone ? { ...zone } : null;
  }

  addEliminationTag(team, position) {
    if (this.mode !== OBJECTIVE_MODES.KILL_CONFIRMED || this.finished || this.tags.length >= MAX_OBJECTIVE_TAGS) return null;
    const normalized = normalizeEliminationTag(team, position);
    if (!normalized) return null;
    const tag = {
      id: this.nextTagId++,
      team: normalized.team,
      position: new ObjectiveVector(normalized.position.x, normalized.position.y, normalized.position.z),
    };
    this.tags.push(tag);
    this._emit({ type: 'tag-dropped', tag: { id: tag.id, team: tag.team } });
    return tag.id;
  }

  addScore(team, amount = 1, reason = 'objective') {
    if (this.finished || (team !== 'blue' && team !== 'red')) return false;
    const nextScore = normalizeObjectiveScore(this.scores[team], amount, this.definition.scoreLimit);
    if (nextScore === null) return false;
    const awarded = nextScore - this.scores[team];
    if (awarded <= 0) return false;
    this.scores[team] = nextScore;
    const safeReason = typeof reason === 'string' && reason.trim() ? reason.trim().slice(0, 48) : 'objective';
    this._emit({ type: 'score', team, amount: awarded, reason: safeReason, scores: { ...this.scores } });
    if (this.scores[team] >= this.definition.scoreLimit) this._finish('score-limit');
    return true;
  }

  _collectTags(playerPosition, agents) {
    const collectors = [
      ...(isFiniteObjectiveVector(playerPosition) ? [{ id: 'player', team: 'blue', position: playerPosition }] : []),
      ...agents.map(agent => ({ id: agent.id, team: agent.team, position: agent.position })),
    ];
    for (let index = this.tags.length - 1; index >= 0; index--) {
      const tag = this.tags[index];
      let collector = null;
      let nearest = 1.9;
      for (const candidate of collectors) {
        const distance = candidate.position.distanceTo(tag.position);
        if (distance < nearest) { nearest = distance; collector = candidate; }
      }
      if (!collector) continue;
      this.tags.splice(index, 1);
      if (collector.team !== tag.team) {
        this._emit({ type: 'tag-confirmed', collectorId: collector.id, team: collector.team });
        this.addScore(collector.team, 1, 'confirmed-tag');
        // A score-limit finish ends collection immediately; remaining tags stay
        // untouched in the final snapshot and cannot emit post-match events.
        if (this.finished) break;
      } else {
        this._emit({ type: 'tag-denied', collectorId: collector.id, team: collector.team });
      }
    }
  }

  _updateDomination(dt, playerPosition, agents) {
    const participants = [
      ...(isFiniteObjectiveVector(playerPosition) ? [{ team: 'blue', position: playerPosition }] : []),
      ...agents.map(agent => ({ team: agent.team, position: agent.position })),
    ];
    for (const zone of this.definition.zones) {
      if (this.finished) break;
      const center = new ObjectiveVector(zone.x, 0.08, zone.z);
      const present = participants.filter(item => item.position.distanceTo(center) <= 5.2);
      const blue = present.filter(item => item.team === 'blue').length;
      const red = present.filter(item => item.team === 'red').length;
      if (blue && red) continue;
      const team = blue ? 'blue' : red ? 'red' : null;
      if (!team) {
        const owner = this.zoneOwners.get(zone.id);
        if (owner) this.addScore(owner, dt * 1.15, 'zone-control');
        this.zoneProgress.set(zone.id, 0);
        continue;
      }
      const currentOwner = this.zoneOwners.get(zone.id);
      if (currentOwner === team) {
        this.zoneProgress.set(zone.id, 0);
        this.addScore(team, dt * 1.15, 'zone-control');
        continue;
      }
      const direction = team === 'blue' ? 1 : -1;
      const next = clamp(this.zoneProgress.get(zone.id) + direction * dt / 9, -1, 1);
      this.zoneProgress.set(zone.id, next);
      if (Math.abs(next) >= 1) {
        this.zoneProgress.set(zone.id, 0);
        if (currentOwner && currentOwner !== team) {
          this.zoneOwners.set(zone.id, null);
          this._emit({ type: 'zone-neutralized', zone: zone.id, team });
        } else {
          this.zoneOwners.set(zone.id, team);
          this._emit({ type: 'zone-captured', zone: zone.id, team });
        }
      }
    }
  }

  _updateSinglePoint(dt, playerPosition, agents) {
    const zone = this.activeZone;
    if (!zone) return;
    const center = new ObjectiveVector(zone.x, 0.08, zone.z);
    const participants = [
      ...(isFiniteObjectiveVector(playerPosition) ? [{ team: 'blue', position: playerPosition }] : []),
      ...agents.map(agent => ({ team: agent.team, position: agent.position })),
    ];
    const present = participants.filter(item => item.position.distanceTo(center) <= 5.6);
    const blue = present.some(item => item.team === 'blue');
    const red = present.some(item => item.team === 'red');
    if (blue !== red) this.addScore(blue ? 'blue' : 'red', dt * 2, this.mode);
    if (this.finished) return;
    if (this.mode === 'hardpoint') {
      this.rotationRemaining -= dt;
      while (this.rotationRemaining <= 0) {
        this.activeZoneIndex = (this.activeZoneIndex + 1) % this.definition.zones.length;
        this.rotationRemaining += this.definition.rotationSeconds;
        this._emit({ type: 'point-rotated', zone: this.activeZone.id });
      }
    }
  }

  update(deltaSeconds, state = {}) {
    if (this.finished) return this.snapshot();
    let playerPosition = null;
    let rawAgents = [];
    if (state && typeof state === 'object') {
      // State fields are isolated: a broken player accessor must not discard valid
      // AI participants, and a broken agent accessor must not discard the player.
      try { playerPosition = state.playerPosition ?? null; } catch { playerPosition = null; }
      try { rawAgents = state.agents ?? []; } catch { rawAgents = []; }
    }
    try {
      if (playerPosition && typeof playerPosition === 'object') {
        const x = Number(playerPosition.x);
        const y = Number(playerPosition.y);
        const z = Number(playerPosition.z);
        playerPosition = [x, y, z].every(Number.isFinite) ? new ObjectiveVector(x, y, z) : null;
      } else {
        playerPosition = null;
      }
    } catch {
      playerPosition = null;
    }
    const agents = normalizeObjectiveAgents(rawAgents);
    // Preserve elapsed match time after a slow frame, while keeping objective
    // simulation steps small and bounded for stable capture/rotation behavior.
    const elapsed = normalizeObjectiveDeltaSeconds(deltaSeconds, MAX_OBJECTIVE_FRAME_SECONDS);
    this.remaining = Math.max(0, this.remaining - elapsed);
    if (this.remaining <= 0) {
      this._finish('time-limit');
      return this.snapshot();
    }
    let pending = elapsed;
    while (pending > 0 && !this.finished) {
      const dt = Math.min(pending, MAX_OBJECTIVE_STEP_SECONDS);
      if (this.mode === 'domination') this._updateDomination(dt, playerPosition, agents);
      else if (this.mode === 'hardpoint' || this.mode === 'king-of-hill') this._updateSinglePoint(dt, playerPosition, agents);
      else if (this.mode === 'kill-confirmed') this._collectTags(playerPosition, agents);
      pending = Math.max(0, pending - dt);
      if (this.scores.blue >= this.definition.scoreLimit || this.scores.red >= this.definition.scoreLimit) {
        this._finish('score-limit');
      }
    }
    if (!this.finished && this.remaining <= 0) this._finish('time-limit');
    return this.snapshot();
  }

  getResult() {
    if (!this.finished) return null;
    const winner = this.scores.blue > this.scores.red ? 'blue' : this.scores.red > this.scores.blue ? 'red' : 'draw';
    return Object.freeze({
      mode: this.mode,
      winner,
      reason: this.finishReason,
      scores: Object.freeze({ blue: this.scores.blue, red: this.scores.red }),
      duration: this.duration,
      elapsed: Math.max(0, this.duration - this.remaining),
      scoreLimit: this.definition.scoreLimit,
    });
  }

  snapshot() {
    return {
      mode: this.mode,
      title: this.definition.title,
      remaining: this.remaining,
      scores: { ...this.scores },
      scoreLimit: this.definition.scoreLimit,
      activeZone: this.activeZone ? { ...this.activeZone } : null,
      rotationRemaining: this.rotationRemaining,
      zoneOwners: Object.fromEntries(this.zoneOwners),
      zoneProgress: Object.fromEntries(this.zoneProgress),
      tags: this.tags.map(tag => ({ id: tag.id, team: tag.team, position: tag.position.clone() })),
      finished: this.finished,
      winner: this.finished ? (this.scores.blue > this.scores.red ? 'blue' : this.scores.red > this.scores.blue ? 'red' : 'draw') : null,
      finishReason: this.finishReason,
      eventErrors: this.eventErrors,
      lastEventError: this.lastEventError,
    };
  }
}
