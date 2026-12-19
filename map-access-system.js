export const MAP_ACCESS_MECHANISMS = Object.freeze([
  Object.freeze({
    id: 'floodgate-canal-gate',
    mapId: 'floodgate',
    name: 'CANAL LOCK GATE',
    description: 'A vertically retracting steel floodgate that seals the central canal when closed.',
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

export function isAccessThresholdOccupied(positions, { halfWidth = 6.15, halfDepth = 0.72 } = {}) {
  if (!Array.isArray(positions)) return false;
  const width = Number.isFinite(halfWidth) ? Math.max(0, Math.min(20, halfWidth)) : 6.15;
  const depth = Number.isFinite(halfDepth) ? Math.max(0, Math.min(5, halfDepth)) : 0.72;
  return positions.some(position => position &&
    Number.isFinite(position.x) && Number.isFinite(position.z) &&
    Math.abs(position.x) < width && Math.abs(position.z) < depth);
}
