export const MAP_LIFTS = Object.freeze([
  Object.freeze({
    id: 'blacksite-lab-lift',
    mapId: 'blacksite',
    name: 'LAB SERVICE LIFT',
    position: Object.freeze({ x: 4, z: -1 }),
    width: 2.2,
    depth: 2.2,
    platformThickness: 0.28,
    lowY: 0.2,
    highY: 1.85,
    travelSeconds: 2.4,
    interactionRadius: 3.8,
  }),
]);

const LIFT_BY_MAP = new Map(MAP_LIFTS.map(item => [item.mapId, item]));

export class MapLiftSystem {
  constructor(mapId) {
    this.mapId = typeof mapId === 'string' ? mapId : '';
    this.lift = LIFT_BY_MAP.get(this.mapId) || null;
    this.currentY = this.lift?.lowY ?? 0;
    this.targetY = this.currentY;
    this.speed = this.lift ? (this.lift.highY - this.lift.lowY) / Math.max(0.5, this.lift.travelSeconds) : 0;
  }

  nearest(position) {
    if (!this.lift || !position || !Number.isFinite(position.x) || !Number.isFinite(position.z)) return null;
    const distance = Math.hypot(position.x - this.lift.position.x, position.z - this.lift.position.z);
    if (!Number.isFinite(distance) || distance > this.lift.interactionRadius) return null;
    return {
      id: this.lift.id,
      name: this.lift.name,
      distance,
      state: this.snapshot().state,
      targetY: this.targetY,
      canCall: Math.abs(this.currentY - this.targetY) < 1e-6,
    };
  }

  call() {
    if (!this.lift) return null;
    const nextTarget = Math.abs(this.targetY - this.lift.lowY) < 1e-6 ? this.lift.highY : this.lift.lowY;
    this.targetY = nextTarget;
    return this.snapshot();
  }

  update(deltaSeconds) {
    if (!this.lift) return this.snapshot();
    const delta = Number.isFinite(deltaSeconds) ? Math.max(0, Math.min(0.1, deltaSeconds)) : 0;
    const previousY = this.currentY;
    if (delta > 0 && Math.abs(this.currentY - this.targetY) > 1e-6) {
      const distance = this.targetY - this.currentY;
      const step = Math.sign(distance) * Math.min(Math.abs(distance), this.speed * delta);
      this.currentY += step;
      if (Math.abs(this.currentY - this.targetY) < 1e-6) this.currentY = this.targetY;
    }
    return { ...this.snapshot(), previousY, deltaY: this.currentY - previousY, completed: Math.abs(this.currentY - this.targetY) < 1e-6 };
  }

  setReplayState(events, timeMs) {
    if (!this.lift || !Array.isArray(events) || !Number.isFinite(timeMs)) return false;
    let startY = this.lift.lowY;
    let targetY = this.lift.lowY;
    let startTimeMs = 0;
    const durationMs = this.lift.travelSeconds * 1000;
    for (const event of events) {
      if (!Number.isFinite(event?.timeMs) || event.timeMs > timeMs) break;
      if (event.type !== 'map-lift' || event.data?.id !== this.lift.id || !Number.isFinite(event.data.targetY)) continue;
      const elapsed = Math.max(0, Math.min(1, (event.timeMs - startTimeMs) / durationMs));
      startY += (targetY - startY) * elapsed;
      targetY = Math.max(this.lift.lowY, Math.min(this.lift.highY, event.data.targetY));
      startTimeMs = event.timeMs;
    }
    const progress = Math.max(0, Math.min(1, (timeMs - startTimeMs) / durationMs));
    this.currentY = startY + (targetY - startY) * progress;
    this.targetY = targetY;
    return this.snapshot();
  }

  reset() {
    if (this.lift) {
      this.currentY = this.lift.lowY;
      this.targetY = this.lift.lowY;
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
      atTop: Boolean(this.lift && Math.abs(this.currentY - this.lift.highY) < 1e-6),
      atBottom: Boolean(this.lift && Math.abs(this.currentY - this.lift.lowY) < 1e-6),
    };
  }
}
