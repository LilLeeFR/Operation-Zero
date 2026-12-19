const safeNumber = (value, fallback = NaN) => {
  try {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  } catch {
    return fallback;
  }
};

export function isFiniteObjectiveVector(position) {
  try {
    return Boolean(position && typeof position.distanceTo === 'function' &&
      Number.isFinite(position.x) && Number.isFinite(position.y) && Number.isFinite(position.z));
  } catch {
    return false;
  }
}

export function normalizeEliminationTag(team, position) {
  if ((team !== 'blue' && team !== 'red') || !position || typeof position !== 'object') return null;
  try {
    const x = safeNumber(position.x);
    const rawY = position.y;
    const y = rawY === undefined || rawY === null ? 0.08 : safeNumber(rawY);
    const z = safeNumber(position.z);
    if (![x, y, z].every(Number.isFinite)) return null;
    return { team, position: { x, y, z } };
  } catch {
    return null;
  }
}

export const MAX_OBJECTIVE_AGENTS = 64;

export function normalizeObjectiveAgents(agents, options = {}) {
  try {
    if (!Array.isArray(agents)) return [];
    let requestedLimit = 64;
    try { requestedLimit = Number(options?.maxAgents ?? 64); } catch {}
    const maxAgents = Number.isFinite(requestedLimit)
      ? Math.max(1, Math.min(MAX_OBJECTIVE_AGENTS, Math.floor(requestedLimit)))
      : MAX_OBJECTIVE_AGENTS;
    // Bound the scan independently from the unique-participant limit so early
    // duplicate IDs do not silently reduce the usable participant count.
    const scanLimit = Math.min(agents.length, maxAgents * 4);
    const normalized = [];
    const seenIds = new Set();
    for (let index = 0; index < scanLimit && normalized.length < maxAgents; index++) {
      try {
        const agent = agents[index];
        if (!agent) continue;
        // Read mutable or accessor-backed fields once so the snapshot is internally consistent.
        const team = agent.team;
        if (team !== 'blue' && team !== 'red') continue;
        const sourcePosition = agent.position;
        if (!sourcePosition || typeof sourcePosition !== 'object') continue;
        const x = safeNumber(sourcePosition.x);
        const y = safeNumber(sourcePosition.y);
        const z = safeNumber(sourcePosition.z);
        if (![x, y, z].every(Number.isFinite)) continue;
        const rawId = agent.id;
        const id = typeof rawId === 'string'
          ? rawId.trim().slice(0, 64) || `agent-${index}`
          : typeof rawId === 'number' && Number.isFinite(rawId)
            ? String(rawId) : `agent-${index}`;
        if (seenIds.has(id)) continue;
        seenIds.add(id);
        const position = Object.freeze({
          x, y, z,
          distanceTo(other) {
            try {
              const ox = safeNumber(other?.x);
              const oy = safeNumber(other?.y);
              const oz = safeNumber(other?.z);
              if (![ox, oy, oz].every(Number.isFinite)) return Infinity;
              return Math.hypot(x - ox, y - oy, z - oz);
            } catch { return Infinity; }
          },
        });
        normalized.push(Object.freeze({ id, team, position }));
      } catch {
        // A malformed record or throwing accessor cannot interrupt the match update.
      }
    }
    return normalized;
  } catch {
    // Proxies and hostile collection accessors are treated as an empty collection.
    return [];
  }
}

export function normalizeObjectiveScore(current, amount, limit) {
  const currentScore = safeNumber(current);
  const points = safeNumber(amount);
  const scoreLimit = safeNumber(limit);
  if (!Number.isFinite(currentScore) || !Number.isFinite(points) || points <= 0 ||
      !Number.isFinite(scoreLimit) || scoreLimit <= 0) return null;
  return Math.max(0, Math.min(scoreLimit, currentScore + points));
}

export function normalizeObjectiveZones(zones, options = {}) {
  const requestedLimit = safeNumber(options?.maxZones ?? 16, 16);
  const maxZones = Math.max(1, Math.min(64, Math.floor(requestedLimit)));
  if (!Array.isArray(zones) || zones.length === 0 || zones.length > maxZones) return null;
  const ids = new Set();
  const normalized = [];
  for (const zone of zones) {
    try {
      if (!zone || typeof zone !== 'object' || Array.isArray(zone)) return null;
      const id = typeof zone.id === 'string' ? zone.id.trim().slice(0, 24) : '';
      const x = safeNumber(zone.x);
      const z = safeNumber(zone.z);
      if (!id || ids.has(id) || !Number.isFinite(x) || !Number.isFinite(z)) return null;
      ids.add(id);
      const rawName = zone.name;
      const name = typeof rawName === 'string' && rawName.trim()
        ? rawName.trim().slice(0, 48) : id;
      normalized.push({ id, name, x, z });
    } catch {
      return null;
    }
  }
  return normalized;
}

export function normalizeObjectiveDeltaSeconds(value, maxStep = 0.1) {
  let seconds;
  try { seconds = Number(value); } catch { return 0; }
  let maximum;
  try { maximum = Number(maxStep); } catch { maximum = 0.1; }
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  if (!Number.isFinite(maximum) || maximum <= 0) maximum = 0.1;
  return Math.min(seconds, maximum);
}

export function normalizeObjectiveDuration(value, fallback = 240, maximum = 3600) {
  const safeFallback = safeNumber(fallback, 240) > 0 ? safeNumber(fallback, 240) : 240;
  const safeMaximum = safeNumber(maximum, 3600) > 0 ? safeNumber(maximum, 3600) : 3600;
  const duration = safeNumber(value);
  if (!Number.isFinite(duration) || duration <= 0) return safeFallback;
  return Math.min(duration, safeMaximum);
}
