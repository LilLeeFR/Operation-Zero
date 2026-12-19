export const MATCH_HISTORY_LIMIT = 20;

const MODES = new Set([
  'ffa', 'free-for-all', 'tdm', 'team-deathmatch', 'domination', 'hardpoint',
  'kill-confirmed', 'king-of-hill', 'king-of-the-hill', 'search-destroy',
  'gun-game', 'zombies',
]);
const OUTCOMES = new Set(['win', 'loss', 'draw', 'containment-lost']);
let sequence = 0;

const cleanText = (value, max = 96) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const count = value => Math.max(0, Math.min(1_000_000, Math.floor(Number.isFinite(Number(value)) ? Number(value) : 0)));
const validDate = value => {
  const timestamp = typeof value === 'string' ? Date.parse(value) : NaN;
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : '';
};

export function normalizeMatchHistoryRecord(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const id = cleanText(value.id, 80);
  const mode = cleanText(value.mode, 32).toLowerCase();
  const mapId = cleanText(value.mapId, 48).toLowerCase();
  const startedAt = validDate(value.startedAt);
  const endedAt = validDate(value.endedAt);
  const outcome = cleanText(value.outcome, 24).toLowerCase();
  const scoreLabel = cleanText(value.scoreLabel, 120);
  if (!id || !MODES.has(mode) || !mapId || !startedAt || !endedAt || !OUTCOMES.has(outcome) || !scoreLabel) return null;
  if (Date.parse(endedAt) < Date.parse(startedAt)) return null;
  const replayId = cleanText(value.replayId, 80) || null;
  const modifierId = cleanText(value.modifierId, 32) || null;
  return {
    id, mode, mapId, startedAt, endedAt, outcome, scoreLabel,
    kills: count(value.kills),
    deaths: count(value.deaths),
    xpEarned: count(value.xpEarned),
    replayId,
    ...(modifierId ? { modifierId } : {}),
    ...(outcome === 'containment-lost' ? {
      wave: count(value.wave),
      survivalSeconds: count(value.survivalSeconds),
    } : {}),
  };
}

export function normalizeMatchHistory(value, replayHistory = []) {
  if (!Array.isArray(value)) return [];
  const replayIds = new Set((Array.isArray(replayHistory) ? replayHistory : []).map(item => cleanText(item?.id, 80)).filter(Boolean));
  const unique = new Map();
  for (const item of value.slice(-MATCH_HISTORY_LIMIT * 3)) {
    const record = normalizeMatchHistoryRecord(item);
    if (record) {
      if (record.replayId && !replayIds.has(record.replayId)) record.replayId = null;
      if (unique.has(record.id)) unique.delete(record.id);
      unique.set(record.id, record);
    }
  }
  return [...unique.values()].slice(-MATCH_HISTORY_LIMIT);
}

export function recordMatchHistory(save, value) {
  if (!save || typeof save !== 'object' || !save.profile || typeof save.profile !== 'object') {
    return { recorded: false, reason: 'invalid-save' };
  }
  const id = cleanText(value?.id, 80) || 'match-' + Date.now().toString(36) + '-' + (++sequence).toString(36);
  const record = normalizeMatchHistoryRecord({ ...value, id });
  if (!record) return { recorded: false, reason: 'invalid-record' };
  if (record.replayId && !(Array.isArray(save.replayHistory) && save.replayHistory.some(item => item?.id === record.replayId))) record.replayId = null;
  const history = normalizeMatchHistory(save.matchHistory, save.replayHistory).filter(item => item.id !== record.id);
  save.matchHistory = [...history, record].slice(-MATCH_HISTORY_LIMIT);
  return { recorded: true, record };
}
