const CONTROLS = Object.freeze([
  Object.freeze({ id: 'dustline-floodlights', mapId: 'dustline', name: 'PERIMETER FLOODLIGHTS', title: 'OUTPOST LIGHTING CIRCUIT', effect: 'Toggle the outpost perimeter beacon circuit.', color: 0xd6a45a, position: Object.freeze({ x: 24, z: 8 }) }),
  Object.freeze({ id: 'floodgate-lock-lamps', mapId: 'floodgate', name: 'LOCK SIGNAL LIGHTS', title: 'CANAL SIGNAL CIRCUIT', effect: 'Toggle the lock signal lights and canal access gate.', color: 0x59b9c9, effectDirection: 0, position: Object.freeze({ x: -24, z: -8 }) }),
  Object.freeze({ id: 'blacksite-lab-power', mapId: 'blacksite', name: 'LAB SECURITY ACCESS', title: 'LAB ACCESS CONTROL', effect: 'Toggle the laboratory status lights and security shutter.', color: 0x73c9a5, position: Object.freeze({ x: 24, z: 8 }) }),
  Object.freeze({ id: 'foundry-furnace-lamps', mapId: 'foundry', name: 'FOUNDRY VENTILATION', title: 'EXHAUST ROTOR CONTROL', effect: 'Toggle furnace indicator lights and start or stop the exhaust rotor.', color: 0xe07a42, position: Object.freeze({ x: -24, z: 8 }) }),
  Object.freeze({ id: 'overpass-ramp-signals', mapId: 'overpass', name: 'RAMP SIGNALS', title: 'OVERPASS SIGNAL CIRCUIT', effect: 'Toggle the elevated ramp signal lights.', color: 0xa4c5db, position: Object.freeze({ x: 24, z: 8 }) }),
  Object.freeze({ id: 'quarry-warning-beacons', mapId: 'quarry', name: 'QUARRY WARNING BEACONS', title: 'EXTRACTION WARNING CIRCUIT', effect: 'Toggle the quarry warning beacons.', color: 0xe3c46b, effectDirection: 0, position: Object.freeze({ x: -24, z: -8 }) }),
  Object.freeze({ id: 'harbor-crane-markers', mapId: 'harbor', name: 'HARBOR CRANE CONTROL', title: 'CARGO CRANE OPERATION', effect: 'Swing the crane boom and lower the suspended cargo load.', color: 0x5db8d5, position: Object.freeze({ x: 24, z: -8 }) }),
  Object.freeze({ id: 'relay-array-markers', mapId: 'relay', name: 'ARRAY MARKER LIGHTS', title: 'RELAY ARRAY CIRCUIT', effect: 'Toggle the relay array marker lights.', color: 0x7bd2c8, position: Object.freeze({ x: -24, z: 8 }) }),
  Object.freeze({ id: 'scrapyard-yard-lamps', mapId: 'scrapyard', name: 'YARD WORK LIGHTS', title: 'SALVAGE YARD CIRCUIT', effect: 'Toggle the scrapyard work lights.', color: 0xb6a071, position: Object.freeze({ x: 24, z: -8 }) }),
  Object.freeze({ id: 'observatory-dome-lights', mapId: 'observatory', name: 'DOME GUIDE LIGHTS', title: 'OBSERVATORY GUIDE CIRCUIT', effect: 'Toggle the observatory guide lights.', color: 0x9f9bdc, position: Object.freeze({ x: -24, z: -8 }) }),
]);

const CONTROL_BY_MAP = new Map(CONTROLS.map(item => [item.mapId, item]));

export function getMapControl(mapId) {
  return typeof mapId === 'string' ? CONTROL_BY_MAP.get(mapId) || null : null;
}

export function getMapControls() {
  return CONTROLS.map(item => ({ ...item, position: { ...item.position } }));
}

export class MapControlSystem {
  constructor(mapId) {
    this.mapId = typeof mapId === 'string' ? mapId : '';
    this.control = getMapControl(this.mapId);
    this.active = false;
  }

  nearest(position, maxDistance = 3.6) {
    if (!this.control || !position || !Number.isFinite(position.x) || !Number.isFinite(position.z)) return null;
    const limit = Number.isFinite(maxDistance) ? Math.max(0, Math.min(12, maxDistance)) : 3.6;
    const distance = Math.hypot(position.x - this.control.position.x, position.z - this.control.position.z);
    return Number.isFinite(distance) && distance <= limit ? { ...this.control, distance, active: this.active } : null;
  }

  toggle(id) {
    if (!this.control || id !== this.control.id) return null;
    this.active = !this.active;
    return { ...this.control, active: this.active, action: this.active ? 'activated' : 'deactivated' };
  }

  reset() {
    this.active = false;
    return this.snapshot();
  }

  snapshot() {
    return { mapId: this.mapId, controlId: this.control?.id || null, active: this.active };
  }
}
