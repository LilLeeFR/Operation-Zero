export class MapGateSystem {
  constructor(mapId, { speed = 1.8, openThreshold = 0.82, openHeight = 3.1 } = {}) {
    this.mapId = typeof mapId === 'string' ? mapId : '';
    this.gate = this.mapId === 'floodgate'
      ? Object.freeze({ id: 'floodgate-service-gate', name: 'FLOODGATE SERVICE ACCESS', position: Object.freeze({ x: 0, y: 1.4, z: -8 }), width: 18, height: 2.8, depth: 0.42 })
      : null;
    this.speed = Number.isFinite(speed) ? Math.max(0.2, Math.min(5, speed)) : 1.8;
    this.openThreshold = Number.isFinite(openThreshold) ? Math.max(0.5, Math.min(0.98, openThreshold)) : 0.82;
    this.closeThreshold = 0.12;
    this.openHeight = Number.isFinite(openHeight) ? Math.max(1, Math.min(6, openHeight)) : 3.1;
    this.progress = 0;
    this.targetOpen = false;
    this.colliderActive = Boolean(this.gate);
  }

  setOpen(open) {
    if (!this.gate) return false;
    const next = Boolean(open);
    const changed = this.targetOpen !== next;
    this.targetOpen = next;
    return changed;
  }

  toggle() {
    return this.setOpen(!this.targetOpen);
  }

  update(deltaSeconds) {
    if (!this.gate) return { available: false, progress: 0, colliderActive: false, colliderChanged: false, open: false };
    const delta = Number.isFinite(deltaSeconds) ? Math.max(0, Math.min(0.1, deltaSeconds)) : 0;
    const previousCollider = this.colliderActive;
    const target = this.targetOpen ? 1 : 0;
    const step = this.speed * delta;
    this.progress = this.progress < target ? Math.min(target, this.progress + step) : Math.max(target, this.progress - step);
    this.colliderActive = this.targetOpen ? this.progress < this.openThreshold : this.progress <= this.closeThreshold;
    return {
      available: true,
      progress: this.progress,
      colliderActive: this.colliderActive,
      colliderChanged: previousCollider !== this.colliderActive,
      open: this.progress >= 0.995,
      targetOpen: this.targetOpen,
      closeThreshold: this.closeThreshold,
    };
  }

  reset() {
    this.progress = 0;
    this.targetOpen = false;
    this.colliderActive = Boolean(this.gate);
    return this.snapshot();
  }

  snapshot() {
    return {
      mapId: this.mapId,
      gateId: this.gate?.id || null,
      progress: this.progress,
      targetOpen: this.targetOpen,
      colliderActive: this.colliderActive,
    };
  }
}
