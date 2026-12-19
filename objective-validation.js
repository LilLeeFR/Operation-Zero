export function isFiniteObjectiveVector(position) {
  return Boolean(position && typeof position.distanceTo === 'function' &&
    Number.isFinite(position.x) && Number.isFinite(position.y) && Number.isFinite(position.z));
}

export function normalizeEliminationTag(team, position) {
  if ((team !== 'blue' && team !== 'red') || !position || typeof position !== 'object') return null;
  const x = Number(position.x);
  const y = position.y === undefined || position.y === null ? 0.08 : Number(position.y);
  const z = Number(position.z);
  if (![x, y, z].every(Number.isFinite)) return null;
  return { team, position: { x, y, z } };
}

export function normalizeObjectiveAgents(agents) {
  if (!Array.isArray(agents)) return [];
  return agents.filter(agent =>
    agent && (agent.team === 'blue' || agent.team === 'red') && isFiniteObjectiveVector(agent.position));
}

export function normalizeObjectiveScore(current, amount, limit) {
  const points = Number(amount);
  if (!Number.isFinite(current) || !Number.isFinite(points) || points <= 0 ||
      !Number.isFinite(limit) || limit <= 0) return null;
  return Math.max(0, Math.min(limit, current + points));
}

export function normalizeObjectiveZones(zones, { maxZones = 16 } = {}) {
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
  let duration;
  try { duration = Number(value); } catch { return fallback; }
  if (!Number.isFinite(duration) || duration <= 0) return fallback;
  return Math.min(duration, maximum);
}
