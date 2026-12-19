export const MAP_MACHINERY = Object.freeze([
  Object.freeze({
    id: 'foundry-exhaust-rotor',
    mapId: 'foundry',
    name: 'FOUNDRY EXHAUST ROTOR',
    description: 'A powered industrial extraction fan mounted to the eastern furnace tower.',
    position: Object.freeze({ x: 25, y: 6, z: -6.28 }),
    radius: 1.12,
    speed: 2.4,
  }),
]);

const MACHINERY_BY_MAP = new Map(MAP_MACHINERY.map(item => [item.mapId, item]));

export class MapMachinerySystem {
  constructor(mapId) {
    this.mapId = typeof mapId === 'string' ? mapId : '';
    this.mechanism = MACHINERY_BY_MAP.get(this.mapId) || null;
    this.active = false;
    this.angle = 0;
    this.speed = this.mechanism && Number.isFinite(this.mechanism.speed)
      ? Math.max(0.1, Math.min(8, this.mechanism.speed))
      : 0;
  }

  setActive(active) {
    if (!this.mechanism || typeof active !== 'boolean') return false;
    const changed = this.active !== active;
    this.active = active;
    if (!active) this.angle = 0;
    return changed;
  }

  update(deltaSeconds) {
    if (!this.mechanism) return { available: false, active: false, angle: 0 };
    const delta = Number.isFinite(deltaSeconds) ? Math.max(0, Math.min(0.1, deltaSeconds)) : 0;
    if (this.active) this.angle = (this.angle + this.speed * delta) % (Math.PI * 2);
    return this.snapshot();
  }

  setReplayState(active, elapsedSeconds = 0) {
    if (!this.mechanism || typeof active !== 'boolean') return false;
    this.active = active;
    const elapsed = Number.isFinite(elapsedSeconds) ? Math.max(0, Math.min(86400, elapsedSeconds)) : 0;
    this.angle = active ? (this.speed * elapsed) % (Math.PI * 2) : 0;
    return true;
  }

  reset() {
    this.active = false;
    this.angle = 0;
    return this.snapshot();
  }

  snapshot() {
    return {
      mapId: this.mapId,
      mechanismId: this.mechanism?.id || null,
      active: this.active,
      angle: this.angle,
    };
  }
}
