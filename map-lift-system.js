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
    highY: 2.2,
    upperLanding: Object.freeze({ x: 4, z: -3.25, y: 2.2, width: 2.6, depth: 2.5, thickness: 0.28 }),
    travelSeconds: 2.4,
    interactionRadius: 3.8,
  }),
]);

const LIFT_BY_MAP = new Map(MAP_LIFTS.map(item => [item.mapId, item]));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export class MapLiftSystem {
  constructor(mapId) {
    this.mapId = typeof mapId === 'string' ? mapId : '';
    this.lift = LIFT_BY_MAP.get(this.mapId) || null;
    this.currentY = this.lift?.lowY ?? 0;
    this.targetY = this.currentY;
    this.speed = this.lift ? (this.lift.highY - this.lift.lowY) / Math.max(0.5, this.lift.travelSeconds) : 0;
    this.blocked = false;
    this.navigationBlocked = this.computeNavigationBlocked();
  }

  computeNavigationBlocked() {
    if (!this.lift) return false;
    const half = this.lift.platformThickness / 2;
    return this.currentY + half > 0.06 && this.currentY - half < 1.8;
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

  update(deltaSeconds, { blocked = false } = {}) {
    if (!this.lift) return { ...this.snapshot(), previousY: 0, deltaY: 0, completed: true, navigationChanged: false };
    const previousY = this.currentY;
    const previousNavigationBlocked = this.navigationBlocked;
    this.blocked = Boolean(blocked && Math.abs(this.currentY - this.targetY) >= 1e-6);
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
      navigationChanged: previousNavigationBlocked !== this.navigationBlocked,
    };
  }

  setReplayState(events, timeMs) {
    if (!this.lift || !Array.isArray(events) || !Number.isFinite(timeMs)) return false;
    const previousNavigationBlocked = this.navigationBlocked;
    let startY = this.lift.lowY;
    let targetY = this.lift.lowY;
    let startTimeMs = 0;
    const durationMs = this.lift.travelSeconds * 1000;
    for (const event of events) {
      if (!Number.isFinite(event?.timeMs) || event.timeMs > timeMs) break;
      if (event.type !== 'map-lift' || event.data?.id !== this.lift.id || !Number.isFinite(event.data.targetY)) continue;
      const elapsed = clamp((event.timeMs - startTimeMs) / durationMs, 0, 1);
      startY += (targetY - startY) * elapsed;
      targetY = clamp(event.data.targetY, this.lift.lowY, this.lift.highY);
      startTimeMs = event.timeMs;
    }
    const progress = clamp((timeMs - startTimeMs) / durationMs, 0, 1);
    this.currentY = startY + (targetY - startY) * progress;
    this.targetY = targetY;
    this.blocked = false;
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
