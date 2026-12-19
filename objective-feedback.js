const safeScore = value => {
  try {
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(0, number) : 0;
  } catch {
    return 0;
  }
};

export function formatObjectiveScore(scores = {}) {
  const blue = safeScore(scores?.blue);
  const red = safeScore(scores?.red);
  return `BLUE ${blue.toFixed(0)}  —  RED ${red.toFixed(0)}`;
}

export function formatObjectiveZoneStatus(zones, owners = {}) {
  if (!Array.isArray(zones) || zones.length === 0) return 'NO CONTROL ZONES';
  return zones.map(zone => {
    const id = typeof zone?.id === 'string' && zone.id.trim() ? zone.id.trim() : 'UNKNOWN';
    const owner = owners && (owners[id] === 'blue' || owners[id] === 'red') ? owners[id].toUpperCase() : 'NEUTRAL';
    return `${id}:${owner}`;
  }).join('  ·  ');
}

export function formatObjectiveTimer(remaining) {
  const seconds = safeScore(remaining);
  const whole = Math.ceil(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export function formatObjectiveFinishReason(reason) {
  if (reason === 'score-limit') return 'SCORE LIMIT';
  if (reason === 'time-limit') return 'TIME LIMIT';
  return 'MATCH COMPLETE';
}

export function formatObjectiveResult(result) {
  if (!result || typeof result !== 'object') return 'OBJECTIVE RESULT UNAVAILABLE';
  return `${formatObjectiveScore(result.scores)} · ${formatObjectiveFinishReason(result.reason)}`;
}
