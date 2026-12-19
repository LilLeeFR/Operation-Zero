export const MAP_TERMINALS = Object.freeze([
  Object.freeze({
    id: 'relay-comms-terminal',
    mapId: 'relay',
    name: 'RELAY COMMUNICATIONS TERMINAL',
    position: Object.freeze({ x: 0, y: 0.72, z: 5.65 }),
    radius: 4.2,
    scanSpeed: 2.1,
  }),
]);

const TERMINAL_BY_MAP = new Map(MAP_TERMINALS.map(item => [item.mapId, item]));

export class MapTerminalSystem {
  constructor(mapId) {
    this.mapId = typeof mapId === 'string' ? mapId : '';
    this.terminal = TERMINAL_BY_MAP.get(this.mapId) || null;
    this.active = false;
    this.scanAngle = 0;
    this.scanSpeed = this.terminal && Number.isFinite(this.terminal.scanSpeed)
      ? Math.max(0.1, Math.min(8, this.terminal.scanSpeed))
      : 0;
  }

  nearest(position) {
    if (!this.terminal || !position || !Number.isFinite(position.x) || !Number.isFinite(position.z)) return null;
    const distance = Math.hypot(position.x - this.terminal.position.x, position.z - this.terminal.position.z);
    if (!Number.isFinite(distance) || distance > this.terminal.radius) return null;
    return { id: this.terminal.id, name: this.terminal.name, active: this.active, distance };
  }

  toggle(id) {
    if (!this.terminal || id !== this.terminal.id) return null;
    this.active = !this.active;
    if (!this.active) this.scanAngle = 0;
    return this.snapshot();
  }

  setReplayState(active, elapsedSeconds = 0) {
    if (!this.terminal || typeof active !== 'boolean') return false;
    const elapsed = Number.isFinite(elapsedSeconds) ? Math.max(0, Math.min(86400, elapsedSeconds)) : 0;
    this.active = active;
    this.scanAngle = active ? (this.scanSpeed * elapsed) % (Math.PI * 2) : 0;
    return true;
  }

  update(deltaSeconds) {
    if (!this.terminal) return this.snapshot();
    const delta = Number.isFinite(deltaSeconds) ? Math.max(0, Math.min(0.1, deltaSeconds)) : 0;
    if (this.active) this.scanAngle = (this.scanAngle + this.scanSpeed * delta) % (Math.PI * 2);
    return this.snapshot();
  }

  reset() {
    this.active = false;
    this.scanAngle = 0;
    return this.snapshot();
  }

  snapshot() {
    return {
      mapId: this.mapId,
      terminalId: this.terminal?.id || null,
      active: this.active,
      scanAngle: this.scanAngle,
    };
  }
}
