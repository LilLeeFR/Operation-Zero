const INTERACTIONS = Object.freeze([
  Object.freeze({ id: 'floodgate-sluice-control', mapId: 'floodgate', name: 'SLUICE CONTROL', description: 'Open the service sluice and switch the canal indicators to safe flow.', position: Object.freeze({ x: 25, z: -24 }), effect: 'sluice' }),
  Object.freeze({ id: 'blacksite-security-control', mapId: 'blacksite', name: 'SECURITY OVERRIDE', description: 'Clear the local lockdown warning and activate the facility status lights.', position: Object.freeze({ x: -24, z: -24 }), effect: 'security' }),
  Object.freeze({ id: 'harbor-crane-control', mapId: 'harbor', name: 'CRANE BEACON CONTROL', description: 'Activate the cargo crane beacon and its navigation lights.', position: Object.freeze({ x: 25, z: -24 }), effect: 'beacon' }),
]);

export function getMapInteraction(mapId) {
  return typeof mapId === 'string' ? INTERACTIONS.find(item => item.mapId === mapId) || null : null;
}

export function getMapInteractions() {
  return INTERACTIONS.map(item => ({ ...item, position: { ...item.position } }));
}

export class MapInteractionSystem {
  constructor(mapId, activated = []) {
    this.mapId = typeof mapId === 'string' ? mapId : '';
    this.interaction = getMapInteraction(this.mapId);
    this.activated = new Set(Array.isArray(activated) ? activated.filter(id => typeof id === 'string') : []);
  }

  nearest(position, maxDistance = 4.2) {
    if (!this.interaction || this.activated.has(this.interaction.id) || !position ||
      !Number.isFinite(position.x) || !Number.isFinite(position.z)) return null;
    const limit = Number.isFinite(maxDistance) ? Math.max(0, Math.min(12, maxDistance)) : 4.2;
    const distance = Math.hypot(position.x - this.interaction.position.x, position.z - this.interaction.position.z);
    return Number.isFinite(distance) && distance <= limit ? { ...this.interaction, distance } : null;
  }

  activate(id) {
    if (!this.interaction || id !== this.interaction.id || this.activated.has(id)) return null;
    this.activated.add(id);
    return { ...this.interaction };
  }

  snapshot() {
    return {
      mapId: this.mapId,
      available: this.interaction ? 1 : 0,
      activated: this.interaction && this.activated.has(this.interaction.id) ? 1 : 0,
      remaining: this.interaction && !this.activated.has(this.interaction.id) ? 1 : 0,
      interactionId: this.interaction?.id || null,
    };
  }
}
