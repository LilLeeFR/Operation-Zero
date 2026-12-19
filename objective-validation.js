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
