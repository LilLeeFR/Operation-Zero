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
  const x = safeNumber(position.x);
  const y = position.y === undefined || position.y === null ? 0.08 : safeNumber(position.y);
  const z = safeNumber(position.z);
  if (![x, y, z].every(Number.isFinite)) return null;
  return { team, position: { x, y, z } };
}

export function normalizeObjectiveAgents(agents) {
  if (!Array.isArray(agents)) return [];
  const normalized = [];
  for (const agent of agents) {
    try {
      if (agent && (agent.team === 'blue' || agent.team === 'red') && isFiniteObjectiveVector(agent.position)) {
        normalized.push(agent);
      }
    } catch {
      // Ignore malformed agent records without interrupting the match update.
    }
  }
  return normalized;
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
    if (!zone || typeof zone !== 'object' || Array.isArray(zone)) return null;
    const id = typeof zone.id === 'string' ? zone.id.trim().slice(0, 24) : '';
    let x, z;
    try { x = Number(zone.x); z = Number(zone.z); } catch { return null; }
    if (!id || ids.has(id) || !Number.isFinite(x) || !Number.isFinite(z)) return null;
    ids.add(id);
    const name = typeof zone.name === 'string' && zone.name.trim()
      ? zone.name.trim().slice(0, 48) : id;
    normalized.push({ id, name, x, z });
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
