import { getReplayEventUpperBound } from './replay-system.js';
export const MAP_LIFTS = Object.freeze([
  Object.freeze({
    id: 'blacksite-lab-lift',
    mapId: 'blacksite',
    name: 'LAB SERVICE LIFT',
    position: Object.freeze({ x: 4, z: -1 }),
    width: 2.2,
    depth: 2.2,
    platformThickness: 0.28,
    lowY: -0.05,
    highY: 4.16,
    upperLanding: Object.freeze({ x: 1.15, z: -1, y: 4.16, width: 3.5, depth: 2.2, thickness: 0.25 }),
    travelSeconds: 4.5,
    interactionRadius: 3.8,
  }),
  Object.freeze({
    id: 'foundry-maintenance-lift',
    mapId: 'foundry',
    name: 'FOUNDRY MAINTENANCE LIFT',
    position: Object.freeze({ x: 24, z: 8 }),
    width: 2.4,
    depth: 2.4,
    platformThickness: 0.3,
    lowY: -0.05,
    highY: 5.05,
    upperLanding: Object.freeze({ x: 20.9, z: 8, y: 5.05, width: 3.8, depth: 2.6, thickness: 0.28 }),
    travelSeconds: 5.2,
    interactionRadius: 4,
  }),
]);

const LIFT_BY_MAP = new Map(MAP_LIFTS.map(item => [item.mapId, item]));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function isInsideLiftFootprint(lift, position, margin = 0) {
  if (!lift || !position || !Number.isFinite(position.x) || !Number.isFinite(position.z) ||
    !Number.isFinite(lift.width) || !Number.isFinite(lift.depth) ||
    lift.width <= 0 || lift.depth <= 0 || !Number.isFinite(margin)) return false;
  const padding = clamp(margin, -Math.min(lift.width, lift.depth) / 2, 1);
  return Math.abs(position.x - lift.position.x) <= lift.width / 2 + padding &&
    Math.abs(position.z - lift.position.z) <= lift.depth / 2 + padding;
}

export function isOnLiftPlatform(lift, position, edgeInset = 0.08) {
  if (!Number.isFinite(edgeInset) || edgeInset < 0) return false;
  return isInsideLiftFootprint(lift, position, -edgeInset);
}

export function syncLiftPlatformCollider(platform, collider, currentY) {
  if (!platform?.position || typeof platform.updateMatrixWorld !== 'function' ||
    typeof collider?.setFromObject !== 'function' || !Number.isFinite(currentY)) return false;
  platform.position.y = currentY;
  platform.updateMatrixWorld(true);
  collider.setFromObject(platform);
  return true;
}

export class MapLiftSystem {
  constructor(mapId) {
    this.mapId = typeof mapId === 'string' ? mapId : '';
    this.lift = LIFT_BY_MAP.get(this.mapId) || null;
    this.currentY = this.lift?.lowY ?? 0;
    this.targetY = this.currentY;
    this.speed = this.lift ? (this.lift.highY - this.lift.lowY) / Math.max(0.5, this.lift.travelSeconds) : 0;
    this.blocked = false;
    this.navigationBlocked = this.computeNavigationBlocked();
    this.replayCache = null;
  }

  computeNavigationBlocked() {
    if (!this.lift) return false;
    const half = this.lift.platformThickness / 2;
    return this.currentY + half > 0.06 && this.currentY - half < 1.8;
  }

  get atTop() {
    return Boolean(this.lift && Math.abs(this.currentY - this.lift.highY) < 1e-6 && Math.abs(this.currentY - this.targetY) < 1e-6);
  }

  get atBottom() {
    return Boolean(this.lift && Math.abs(this.currentY - this.lift.lowY) < 1e-6 && Math.abs(this.currentY - this.targetY) < 1e-6);
  }

  nearest(position) {
    if (!this.lift || !position || !Number.isFinite(position.x) || !Number.isFinite(position.z)) return null;
    const distance = Math.hypot(position.x - this.lift.position.x, position.z - this.lift.position.z);
    if (!Number.isFinite(distance) || distance > this.lift.interactionRadius) return null;
    const moving = Math.abs(this.currentY - this.targetY) >= 1e-6;
    return {
      id: this.lift.id,
      name: this.lift.name,
      distance,
      state: this.snapshot().state,
      targetY: this.targetY,
      blocked: this.blocked,
      canCall: !moving,
    };
  }

  call() {
    if (!this.lift || Math.abs(this.currentY - this.targetY) >= 1e-6) return null;
    this.targetY = Math.abs(this.targetY - this.lift.lowY) < 1e-6 ? this.lift.highY : this.lift.lowY;
    return this.snapshot();
  }

  update(deltaSeconds, options = {}) {
    if (!this.lift) return { ...this.snapshot(), previousY: 0, deltaY: 0, completed: true, navigationChanged: false };
    const blocked = Boolean(options && typeof options === 'object' && !Array.isArray(options) && options.blocked === true);
    const previousY = this.currentY;
    const previousNavigationBlocked = this.navigationBlocked;
    const previousBlocked = this.blocked;
    this.blocked = blocked && Math.abs(this.currentY - this.targetY) >= 1e-6;
    const delta = Number.isFinite(deltaSeconds) ? clamp(deltaSeconds, 0, 0.1) : 0;
    if (!this.blocked && delta > 0 && Math.abs(this.currentY - this.targetY) > 1e-6) {
      const distance = this.targetY - this.currentY;
      const step = Math.sign(distance) * Math.min(Math.abs(distance), this.speed * delta);
      this.currentY += step;
      if (Math.abs(this.currentY - this.targetY) < 1e-6) this.currentY = this.targetY;
    }
    this.navigationBlocked = this.computeNavigationBlocked();
    return {
      ...this.snapshot(),
      previousY,
      deltaY: this.currentY - previousY,
      completed: Math.abs(this.currentY - this.targetY) < 1e-6,
      blockedChanged: previousBlocked !== this.blocked,
      navigationChanged: previousNavigationBlocked !== this.navigationBlocked,
    };
  }

  setReplayState(events, timeMs, indexed = false) {
    if (!this.lift || !Array.isArray(events) || !Number.isFinite(timeMs) || timeMs < 0) return false;
    const previousNavigationBlocked = this.navigationBlocked;
    const initial = { currentY: this.lift.lowY, targetY: this.lift.lowY, blocked: false, cursor: 0 };
    const advanceTo = (state, nextTime) => {
      const elapsedSeconds = Math.max(0, nextTime - state.cursor) / 1000;
      if (!state.blocked && Math.abs(state.currentY - state.targetY) > 1e-6) {
        const distance = state.targetY - state.currentY;
        const step = Math.min(Math.abs(distance), this.speed * elapsedSeconds);
        state.currentY += Math.sign(distance) * step;
        if (Math.abs(state.currentY - state.targetY) < 1e-6) state.currentY = state.targetY;
      }
      state.cursor = nextTime;
    };
    let state;
    if (indexed && Object.isFrozen(events)) {
      if (this.replayCache?.events !== events || this.replayCache.speed !== this.speed) {
        const checkpoints = [];
        const buildState = { ...initial };
        for (const event of events) {
          if (Number.isFinite(event?.timeMs) && event.timeMs >= buildState.cursor) {
            advanceTo(buildState, event.timeMs);
            if (event.type === 'map-lift' && Number.isFinite(event.data?.targetY)) {
              buildState.targetY = clamp(event.data.targetY, this.lift.lowY, this.lift.highY);
            } else if (event.type === 'map-lift-block' && typeof event.data?.blocked === 'boolean') {
              buildState.blocked = event.data.blocked;
            }
          }
          checkpoints.push(Object.freeze({ ...buildState }));
        }
        this.replayCache = Object.freeze({ events, speed: this.speed, checkpoints: Object.freeze(checkpoints) });
      }
      const end = getReplayEventUpperBound(events, timeMs);
      state = end ? { ...this.replayCache.checkpoints[end - 1] } : { ...initial };
    } else {
      const orderedEvents = events.map((event, index) => ({ event, index }))
        .filter(({ event }) => Number.isFinite(event?.timeMs) && event.timeMs >= 0 &&
          ((event.type === 'map-lift' && event.data?.id === this.lift.id && Number.isFinite(event.data.targetY)) ||
            (event.type === 'map-lift-block' && event.data?.id === this.lift.id && typeof event.data.blocked === 'boolean')))
        .sort((a, b) => a.event.timeMs - b.event.timeMs || a.index - b.index)
        .map(({ event }) => event);
      state = { ...initial };
      for (const event of orderedEvents) {
        if (event.timeMs > timeMs) break;
        advanceTo(state, Math.max(state.cursor, event.timeMs));
        if (event.type === 'map-lift') state.targetY = clamp(event.data.targetY, this.lift.lowY, this.lift.highY);
        else if (event.type === 'map-lift-block') state.blocked = event.data.blocked;
      }
    }
    advanceTo(state, Math.max(state.cursor, timeMs));
    this.currentY = state.currentY;
    this.targetY = state.targetY;
    this.blocked = Boolean(state.blocked && Math.abs(state.currentY - state.targetY) >= 1e-6);
    this.navigationBlocked = this.computeNavigationBlocked();
    return { ...this.snapshot(), navigationChanged: previousNavigationBlocked !== this.navigationBlocked };
  }

  reset() {
    if (this.lift) {
      this.currentY = this.lift.lowY;
      this.targetY = this.lift.lowY;
      this.blocked = false;
      this.navigationBlocked = this.computeNavigationBlocked();
    }
    return this.snapshot();
  }

  snapshot() {
    const state = !this.lift ? 'unavailable'
      : this.currentY < this.targetY - 1e-6 ? 'raising'
      : this.currentY > this.targetY + 1e-6 ? 'lowering'
      : Math.abs(this.currentY - this.lift.highY) < 1e-6 ? 'raised' : 'lowered';
    return {
      mapId: this.mapId,
      liftId: this.lift?.id || null,
      currentY: this.currentY,
      targetY: this.targetY,
      state,
      blocked: this.blocked,
      navigationBlocked: this.navigationBlocked,
      atTop: Boolean(this.lift && Math.abs(this.currentY - this.lift.highY) < 1e-6),
      atBottom: Boolean(this.lift && Math.abs(this.currentY - this.lift.lowY) < 1e-6),
    };
  }
}
