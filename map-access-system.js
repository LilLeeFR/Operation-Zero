export const MAP_ACCESS_MECHANISMS = Object.freeze([
  Object.freeze({
    id: 'floodgate-canal-gate',
    mapId: 'floodgate',
    name: 'CANAL LOCK GATE',
    description: 'A vertically retracting steel floodgate that seals the central canal when closed.',
    position: Object.freeze({ x: 0, y: 1.35, z: 0 }),
    width: 12,
    height: 2.7,
    depth: 0.48,
    openOffsetY: -3.85,
    threshold: Object.freeze({ centerX: 0, centerZ: 0, halfWidth: 6.15, halfDepth: 0.72 }),
  }),
  Object.freeze({
    id: 'blacksite-security-door',
    mapId: 'blacksite',
    name: 'BLACKSITE SECURITY DOOR',
    description: 'A powered vertical security shutter sealing the laboratory south entrance.',
    position: Object.freeze({ x: 0, y: 1.35, z: 5.2 }),
    width: 4.8,
    height: 2.7,
    depth: 0.48,
    openOffsetY: 3.5,
    threshold: Object.freeze({ centerX: 0, centerZ: 5.2, halfWidth: 2.55, halfDepth: 0.72 }),
  }),
]);

const MECHANISM_BY_MAP = new Map(MAP_ACCESS_MECHANISMS.map(item => [item.mapId, item]));

export class MapAccessSystem {
  constructor(mapId) {
    this.mapId = typeof mapId === 'string' ? mapId : '';
    this.mechanism = MECHANISM_BY_MAP.get(this.mapId) || null;
    this.open = false;
  }

  setOpen(open) {
    if (!this.mechanism || typeof open !== 'boolean') return null;
    const changed = this.open !== open;
    this.open = open;
    return { ...this.mechanism, open: this.open, changed };
  }

  toggle() {
    return this.setOpen(!this.open);
  }

  reset() {
    this.open = false;
    return this.snapshot();
  }

  snapshot() {
    return {
      mapId: this.mapId,
      mechanismId: this.mechanism?.id || null,
      open: this.open,
    };
  }
}

export function isAccessThresholdOccupied(positions, {
  centerX = 0,
  centerZ = 0,
  halfWidth = 6.15,
  halfDepth = 0.72,
} = {}) {
  if (!Array.isArray(positions)) return false;
  const x = Number.isFinite(centerX) ? centerX : 0;
  const z = Number.isFinite(centerZ) ? centerZ : 0;
  const width = Number.isFinite(halfWidth) ? Math.max(0, Math.min(20, halfWidth)) : 6.15;
  const depth = Number.isFinite(halfDepth) ? Math.max(0, Math.min(5, halfDepth)) : 0.72;
  return positions.some(position => position &&
    Number.isFinite(position.x) && Number.isFinite(position.z) &&
    Math.abs(position.x - x) < width && Math.abs(position.z - z) < depth);
}
