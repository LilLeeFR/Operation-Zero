const DISCOVERIES = Object.freeze([
  Object.freeze({ id: 'dustline-ledger', mapId: 'dustline', name: 'OUTPOST LEDGER', title: 'THE LAST RESUPPLY', position: Object.freeze({ x: -22, z: 8 }), text: 'The Dustline station kept its final supply ledger after the evacuation. Its margin notes record the crew choosing to leave the outpost lights on for the next relief team.' }),
  Object.freeze({ id: 'floodgate-maintenance', mapId: 'floodgate', name: 'LOCK MAINTENANCE LOG', title: 'THE QUIET CHANNEL', position: Object.freeze({ x: 22, z: 8 }), text: 'Floodgate operators logged a silent pressure change in the east channel. The lock was secured, but the maintenance team never found the source of the signal.' }),
  Object.freeze({ id: 'blacksite-lab-note', mapId: 'blacksite', name: 'LAB NOTE 09', title: 'THE EMPTY CHAIR', position: Object.freeze({ x: -26, z: -10 }), text: 'A sealed Blacksite note describes an empty observation chair and a recorder that continued to capture room tone after the lab was powered down.' }),
  Object.freeze({ id: 'foundry-shift-record', mapId: 'foundry', name: 'SHIFT RECORD', title: 'THE FINAL CAST', position: Object.freeze({ x: 22, z: -20 }), text: 'The Foundry night shift left a casting record with one unfinished component. The supervisor marked it for the next crew, though no follow-up shift appears in the archive.' }),
  Object.freeze({ id: 'overpass-traffic-tape', mapId: 'overpass', name: 'TRAFFIC ARCHIVE', title: 'THE CLOSED RAMP', position: Object.freeze({ x: -22, z: -8 }), text: 'An Overpass traffic archive shows every ramp closed during a maintenance window. One vehicle marker remained on the map after the system reset.' }),
  Object.freeze({ id: 'quarry-survey', mapId: 'quarry', name: 'SURVEY TABLET', title: 'THE DEEP MARKER', position: Object.freeze({ x: 22, z: 8 }), text: 'The Quarry survey tablet records an unexplained marker beneath the extraction floor. The survey team recommended a second scan, but the request was never approved.' }),
  Object.freeze({ id: 'harbor-manifest', mapId: 'harbor', name: 'HARBOR MANIFEST', title: 'UNCLAIMED CARGO', position: Object.freeze({ x: -22, z: 8 }), text: 'The Harbor manifest lists a sealed container with no sender, destination or handling instructions. The container number was later removed from the terminal index.' }),
  Object.freeze({ id: 'relay-signal-log', mapId: 'relay', name: 'SIGNAL LOG', title: 'THE EXTRA PULSE', position: Object.freeze({ x: 22, z: -8 }), text: 'The Relay log contains a repeating pulse outside the station schedule. Engineers classified it as interference, but the signal returned every night.' }),
  Object.freeze({ id: 'scrapyard-inventory', mapId: 'scrapyard', name: 'SALVAGE INVENTORY', title: 'THE MATCHED SERIALS', position: Object.freeze({ x: -22, z: 8 }), text: 'The Scrapyard inventory lists two salvaged components with identical serials. Both were checked in, although only one component was ever delivered.' }),
  Object.freeze({ id: 'observatory-star-chart', mapId: 'observatory', name: 'OBSERVATORY CHART', title: 'THE MISSING CONSTELLATION', position: Object.freeze({ x: 22, z: 8 }), text: 'The Observatory chart marks a small gap in an otherwise complete sky survey. The astronomer annotated it as a calibration issue, then crossed out the explanation.' }),
]);

const DISCOVERY_IDS = new Set(DISCOVERIES.map(item => item.id));
const DISCOVERY_BY_MAP = new Map(DISCOVERIES.map(item => [item.mapId, item]));

export function normalizeMapDiscoveries(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(id => typeof id === 'string' && DISCOVERY_IDS.has(id)))].slice(0, DISCOVERIES.length);
}

export function getMapDiscovery(mapId) {
  return typeof mapId === 'string' ? DISCOVERY_BY_MAP.get(mapId) || null : null;
}


export function getMapDiscoveries() { return DISCOVERIES.map(item => ({ ...item, position: { ...item.position } })); }

export class MapDiscoverySystem {
  constructor(mapId, discovered = []) {
    this.mapId = typeof mapId === 'string' ? mapId : '';
    this.discovery = getMapDiscovery(this.mapId);
    this.discovered = new Set(normalizeMapDiscoveries(discovered));
  }

  nearest(position, maxDistance = 4.2) {
    if (!this.discovery || this.discovered.has(this.discovery.id) || !position ||
      !Number.isFinite(position.x) || !Number.isFinite(position.z)) return null;
    const limit = Number.isFinite(maxDistance) ? Math.max(0, Math.min(12, maxDistance)) : 4.2;
    const distance = Math.hypot(position.x - this.discovery.position.x, position.z - this.discovery.position.z);
    return Number.isFinite(distance) && distance <= limit ? { ...this.discovery, distance } : null;
  }

  collect(id) {
    if (!this.discovery || id !== this.discovery.id || this.discovered.has(id)) return null;
    this.discovered.add(id);
    return { ...this.discovery };
  }

  snapshot() {
    return {
      mapId: this.mapId,
      total: this.discovery ? 1 : 0,
      found: this.discovery && this.discovered.has(this.discovery.id) ? 1 : 0,
      remaining: this.discovery && !this.discovered.has(this.discovery.id) ? 1 : 0,
      discoveryId: this.discovery?.id || null,
    };
  }
}
