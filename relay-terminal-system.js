import { getReplayEventUpperBound } from './replay-system.js';
export class RelayTerminalSystem {
  constructor(mapId, { id = 'relay-communications-terminal', durationMs = 5200, interactionRadius = 3.8 } = {}) {
    this.mapId = typeof mapId === 'string' ? mapId : '';
    this.available = this.mapId === 'relay';
    this.id = id;
    this.durationMs = Number.isFinite(durationMs) ? Math.max(1000, Math.min(30000, durationMs)) : 5200;
    this.interactionRadius = Number.isFinite(interactionRadius) ? Math.max(1, Math.min(10, interactionRadius)) : 3.8;
    this.position = Object.freeze({ x: -7, y: 0, z: 14 });
    this.state = 'idle';
    this.elapsedMs = 0;
    this.progress = 0;
    this.completionReported = false;
  }

  nearest(position, maxDistance = this.interactionRadius) {
    if (!this.available || !position || !Number.isFinite(position.x) || !Number.isFinite(position.z)) return null;
    const radius = Number.isFinite(maxDistance) ? Math.max(0, Math.min(12, maxDistance)) : this.interactionRadius;
    const distance = Math.hypot(position.x - this.position.x, position.z - this.position.z);
    return Number.isFinite(distance) && distance <= radius
      ? { ...this.snapshot(), distance }
      : null;
  }

  start() {
    if (!this.available || this.state !== 'idle') return false;
    this.state = 'transmitting';
    this.elapsedMs = 0;
    this.progress = 0;
    this.completionReported = false;
    return true;
  }

  update(deltaSeconds) {
    if (!this.available || this.state !== 'transmitting') {
      return { ...this.snapshot(), completedNow: false };
    }
    const delta = Number.isFinite(deltaSeconds) ? Math.max(0, Math.min(0.1, deltaSeconds)) : 0;
    this.elapsedMs = Math.min(this.durationMs, this.elapsedMs + delta * 1000);
    this.progress = Math.min(1, this.elapsedMs / this.durationMs);
    let completedNow = false;
    if (this.progress >= 1) {
      this.state = 'complete';
      this.completionReported = true;
      completedNow = true;
    }
    return { ...this.snapshot(), completedNow };
  }

  setReplayState(events, timeMs, indexed = false) {
    if (!this.available || !Array.isArray(events) || !Number.isFinite(timeMs) || timeMs < 0) return false;
    let startedAt = null;
    let completed = false;
    if (indexed) {
      const end = getReplayEventUpperBound(events, timeMs);
      let latest = null;
      let latestIndex = -1;
      for (let index = end - 1; index >= 0; index--) {
        const event = events[index];
        if (!Number.isFinite(event?.timeMs) || event.timeMs < 0) continue;
        if (event.data?.action === 'started' || event.data?.action === 'completed') {
          latest = event;
          latestIndex = index;
          break;
        }
      }
      if (latest?.data?.action === 'started') startedAt = latest.timeMs;
      else if (latest?.data?.action === 'completed') {
        completed = true;
        for (let index = latestIndex - 1; index >= 0; index--) {
          if (events[index]?.data?.action === 'started') {
            startedAt = events[index].timeMs;
            break;
          }
        }
      }
    } else {
      for (const event of events) {
        if (!Number.isFinite(event?.timeMs) || event.timeMs > timeMs) break;
        if (event.type !== 'relay-terminal' || event.data?.id !== this.id) continue;
        if (event.data.action === 'started') {
          startedAt = event.timeMs;
          completed = false;
        } else if (event.data.action === 'completed') completed = true;
      }
    }
    if (startedAt === null) {
      this.state = 'idle';
      this.elapsedMs = 0;
      this.progress = 0;
      this.completionReported = false;
      return this.snapshot();
    }
    this.elapsedMs = Math.max(0, Math.min(this.durationMs, timeMs - startedAt));
    this.progress = this.elapsedMs / this.durationMs;
    this.state = completed || this.progress >= 1 ? 'complete' : 'transmitting';
    this.completionReported = this.state === 'complete';
    return this.snapshot();
  }

  reset() {
    this.state = 'idle';
    this.elapsedMs = 0;
    this.progress = 0;
    this.completionReported = false;
    return this.snapshot();
  }

  snapshot() {
    return {
      mapId: this.mapId,
      id: this.id,
      available: this.available,
      state: this.state,
      elapsedMs: this.elapsedMs,
      durationMs: this.durationMs,
      progress: this.progress,
      canStart: this.available && this.state === 'idle',
      complete: this.state === 'complete',
    };
  }
}
