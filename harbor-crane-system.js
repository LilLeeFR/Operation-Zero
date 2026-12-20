import { getReplayEventUpperBound } from './replay-system.js';
export class HarborCraneSystem {
  constructor(mapId, { rotationSpeed = 3.2, liftSpeed = 2.8, activeAngle = 0.72, activeDrop = 1.15 } = {}) {
    this.mapId = typeof mapId === 'string' ? mapId : '';
    this.available = this.mapId === 'harbor';
    this.rotationSpeed = Number.isFinite(rotationSpeed) ? Math.max(0.2, Math.min(8, rotationSpeed)) : 3.2;
    this.liftSpeed = Number.isFinite(liftSpeed) ? Math.max(0.2, Math.min(8, liftSpeed)) : 2.8;
    this.activeAngle = Number.isFinite(activeAngle) ? Math.max(-1.4, Math.min(1.4, activeAngle)) : 0.72;
    this.activeDrop = Number.isFinite(activeDrop) ? Math.max(0, Math.min(3, activeDrop)) : 1.15;
    this.active = false;
    this.angle = 0;
    this.loadDrop = 0;
    this.replayCache = null;
  }

  setActive(active) {
    if (!this.available || typeof active !== 'boolean') return false;
    const changed = this.active !== active;
    this.active = active;
    return changed;
  }

  update(deltaSeconds) {
    if (!this.available) return this.snapshot();
    const delta = Number.isFinite(deltaSeconds) ? Math.max(0, Math.min(0.1, deltaSeconds)) : 0;
    const rotationBlend = 1 - Math.exp(-delta * this.rotationSpeed);
    const liftBlend = 1 - Math.exp(-delta * this.liftSpeed);
    const targetAngle = this.active ? this.activeAngle : 0;
    const targetDrop = this.active ? this.activeDrop : 0;
    this.angle += (targetAngle - this.angle) * rotationBlend;
    this.loadDrop += (targetDrop - this.loadDrop) * liftBlend;
    if (Math.abs(targetAngle - this.angle) < 0.0005) this.angle = targetAngle;
    if (Math.abs(targetDrop - this.loadDrop) < 0.0005) this.loadDrop = targetDrop;
    return this.snapshot();
  }

  reset() {
    this.active = false;
    this.angle = 0;
    this.loadDrop = 0;
    return this.snapshot();
  }

  setReplayState(events, timeMs, controlId = 'harbor-crane-markers', indexed = false) {
    if (!this.available || !Array.isArray(events) || !Number.isFinite(timeMs) || timeMs < 0) return false;
    this.reset();
    if (indexed && Object.isFrozen(events)) {
      if (this.replayCache?.events !== events) {
        const checkpoints = [];
        let cursor = 0;
        for (const event of events) {
          if (!Number.isFinite(event?.timeMs) || event.timeMs < cursor || typeof event.data?.active !== 'boolean') {
            checkpoints.push(Object.freeze({ active: this.active, angle: this.angle, loadDrop: this.loadDrop, cursor }));
            continue;
          }
          this.advanceReplayState((event.timeMs - cursor) / 1000);
          this.active = event.data.active;
          cursor = event.timeMs;
          checkpoints.push(Object.freeze({ active: this.active, angle: this.angle, loadDrop: this.loadDrop, cursor }));
        }
        this.replayCache = Object.freeze({ events, checkpoints: Object.freeze(checkpoints) });
      }
      const end = getReplayEventUpperBound(events, timeMs);
      const checkpoint = end ? this.replayCache.checkpoints[end - 1] : null;
      if (checkpoint) {
        this.active = checkpoint.active;
        this.angle = checkpoint.angle;
        this.loadDrop = checkpoint.loadDrop;
        this.advanceReplayState(Math.max(0, timeMs - checkpoint.cursor) / 1000);
      } else {
        this.advanceReplayState(timeMs / 1000);
      }
      return this.snapshot();
    }
    let cursor = 0;
    for (const event of events) {
      if (!Number.isFinite(event?.timeMs) || event.timeMs > timeMs) break;
      if (event.type !== 'environment-control' || event.data?.id !== controlId) continue;
      const eventTime = Math.max(cursor, event.timeMs);
      this.advanceReplayState((eventTime - cursor) / 1000);
      this.active = Boolean(event.data.active);
      cursor = eventTime;
    }
    this.advanceReplayState(Math.max(0, timeMs - cursor) / 1000);
    return this.snapshot();
  }

  advanceReplayState(deltaSeconds) {
    const delta = Number.isFinite(deltaSeconds) ? Math.max(0, Math.min(86400, deltaSeconds)) : 0;
    const rotationBlend = 1 - Math.exp(-delta * this.rotationSpeed);
    const liftBlend = 1 - Math.exp(-delta * this.liftSpeed);
    const targetAngle = this.active ? this.activeAngle : 0;
    const targetDrop = this.active ? this.activeDrop : 0;
    this.angle += (targetAngle - this.angle) * rotationBlend;
    this.loadDrop += (targetDrop - this.loadDrop) * liftBlend;
  }


  snapshot() {
    return {
      mapId: this.mapId,
      available: this.available,
      active: this.active,
      angle: this.angle,
      loadDrop: this.loadDrop,
    };
  }
}
