const finite = value => Number.isFinite(value);
const cleanId = value => {
  if (typeof value !== 'string') return '';
  const id = value.trim();
  return id.length > 0 && id.length <= 80 ? id : '';
};

function normalizePoint(point) {
  if (!point || !finite(point.x) || !finite(point.y) || !finite(point.z)) return null;
  return Object.freeze({ x: point.x, y: point.y, z: point.z });
}

function normalizeConnector(value) {
  const id = cleanId(value?.id);
  const from = cleanId(value?.from);
  const to = cleanId(value?.to);
  const entry = normalizePoint(value?.entry);
  const exit = normalizePoint(value?.exit);
  const travelSeconds = value?.travelSeconds;
  const flagsValid = (value?.bidirectional === undefined || typeof value.bidirectional === 'boolean') &&
    (value?.enabled === undefined || typeof value.enabled === 'boolean') &&
    (value?.blocked === undefined || typeof value.blocked === 'boolean');
  const kind = value?.kind === undefined ? 'vertical' : cleanId(value.kind);
  const bidirectional = value?.bidirectional !== false;
  if (!id || !from || !to || from === to || !entry || !exit || !flagsValid || !kind ||
    !finite(travelSeconds) || travelSeconds <= 0 || travelSeconds > 600) return null;
  return Object.freeze({
    id, from, to, entry, exit, travelSeconds, bidirectional,
    enabled: value?.enabled !== false,
    blocked: value?.blocked === true,
    kind,
  });
}

/**
 * Reusable level graph for lifts, stairs, ramps and other authored connectors.
 * It plans routes only; physical traversal remains owned by the connector's
 * runtime system. Unavailable connectors are excluded without disabling
 * ordinary same-level navigation.
 */
export class MultiLevelNavigationGraph {
  constructor(definitions = []) {
    this.connectors = new Map();
    this.revision = 0;
    for (const definition of Array.isArray(definitions) ? definitions : []) this.register(definition);
  }

  register(definition) {
    const connector = normalizeConnector(definition);
    if (!connector || this.connectors.has(connector.id)) return false;
    this.connectors.set(connector.id, connector);
    this.revision++;
    return true;
  }

  unregister(id) {
    const removed = this.connectors.delete(cleanId(id));
    if (removed) this.revision++;
    return removed;
  }

  update(id, patch = {}) {
    const key = cleanId(id);
    const current = this.connectors.get(key);
    if (!current || !patch || typeof patch !== 'object' || Array.isArray(patch)) return false;
    const next = normalizeConnector({ ...current, ...patch, id: key });
    if (!next) return false;
    const changed = next.enabled !== current.enabled || next.blocked !== current.blocked ||
      next.bidirectional !== current.bidirectional || next.kind !== current.kind ||
      next.travelSeconds !== current.travelSeconds ||
      next.from !== current.from || next.to !== current.to ||
      next.entry.x !== current.entry.x || next.entry.y !== current.entry.y || next.entry.z !== current.entry.z ||
      next.exit.x !== current.exit.x || next.exit.y !== current.exit.y || next.exit.z !== current.exit.z;
    if (changed) {
      this.connectors.set(key, next);
      this.revision++;
    }
    return changed;
  }

  get(id) {
    return this.connectors.get(cleanId(id)) || null;
  }

  edgesFrom(level) {
    const key = cleanId(level);
    if (!key) return [];
    const edges = [];
    for (const connector of this.connectors.values()) {
      if (!connector.enabled || connector.blocked) continue;
      if (connector.from === key) edges.push({ connector, from: connector.from, to: connector.to, reverse: false });
      if (connector.bidirectional && connector.to === key) edges.push({ connector, from: connector.to, to: connector.from, reverse: true });
    }
    return edges;
  }

  findRoute(startLevel, destinationLevel) {
    const start = cleanId(startLevel);
    const destination = cleanId(destinationLevel);
    if (!start || !destination) return null;
    if (start === destination) return { levels: [start], steps: [], travelSeconds: 0, revision: this.revision };
    const queue = [{ level: start, travelSeconds: 0, steps: [] }];
    const best = new Map([[start, 0]]);
    while (queue.length) {
      queue.sort((a, b) => a.travelSeconds - b.travelSeconds);
      const current = queue.shift();
      if (current.level === destination) {
        return { levels: [start, ...current.steps.map(step => step.to)], steps: current.steps, travelSeconds: current.travelSeconds, revision: this.revision };
      }
      if (current.travelSeconds > (best.get(current.level) ?? Infinity)) continue;
      for (const edge of this.edgesFrom(current.level)) {
        const cost = current.travelSeconds + edge.connector.travelSeconds;
        if (cost >= (best.get(edge.to) ?? Infinity)) continue;
        best.set(edge.to, cost);
        const step = Object.freeze({
          connectorId: edge.connector.id,
          kind: edge.connector.kind,
          from: edge.from,
          to: edge.to,
          entry: edge.reverse ? edge.connector.exit : edge.connector.entry,
          exit: edge.reverse ? edge.connector.entry : edge.connector.exit,
          reverse: edge.reverse,
          travelSeconds: edge.connector.travelSeconds,
        });
        queue.push({ level: edge.to, travelSeconds: cost, steps: [...current.steps, step] });
      }
    }
    return null;
  }

  nearestStaging(position, level, { radius = 4, includeBlocked = false } = {}) {
    if (!position || !finite(position.x) || !finite(position.z) || !finite(radius) || radius < 0) return null;
    const currentLevel = cleanId(level);
    let nearest = null;
    for (const connector of this.connectors.values()) {
      if (!connector.enabled || (!includeBlocked && connector.blocked)) continue;
      let point = null;
      let destination = null;
      let reverse = false;
      if (connector.from === currentLevel) { point = connector.entry; destination = connector.to; }
      else if (connector.bidirectional && connector.to === currentLevel) { point = connector.exit; destination = connector.from; reverse = true; }
      if (!point) continue;
      const distance = Math.hypot(position.x - point.x, position.z - point.z);
      if (distance > radius || (nearest && distance >= nearest.distance)) continue;
      nearest = { connectorId: connector.id, point, destination, distance, reverse, blocked: connector.blocked };
    }
    return nearest;
  }

  snapshot() {
    return {
      revision: this.revision,
      connectors: [...this.connectors.values()].map(item => ({
        id: item.id, from: item.from, to: item.to, kind: item.kind,
        enabled: item.enabled, blocked: item.blocked, bidirectional: item.bidirectional,
      })),
    };
  }

  resetDynamicState() {
    let changed = false;
    for (const [id, connector] of this.connectors) {
      if (!connector.blocked) continue;
      this.connectors.set(id, normalizeConnector({ ...connector, blocked: false }));
      changed = true;
    }
    if (changed) this.revision++;
    return changed;
  }
}
