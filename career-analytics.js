import { normalizeMatchHistory } from './match-history.js';

const safeCount = value => Math.max(0, Math.min(1_000_000, Math.floor(Number.isFinite(Number(value)) ? Number(value) : 0)));
const ratio = (numerator, denominator) => denominator > 0 ? numerator / denominator : null;

export function buildCareerAnalytics(history, replayHistory = [], profile = {}) {
  const safeProfile = profile && typeof profile === 'object' && !Array.isArray(profile) ? profile : {};
  const records = normalizeMatchHistory(history, replayHistory);
  const modeMap = new Map();
  for (const record of records) {
    const item = modeMap.get(record.mode) || { mode: record.mode, matches: 0, wins: 0, losses: 0, draws: 0, kills: 0, deaths: 0, xp: 0 };
    item.matches++;
    if (record.outcome === 'win') item.wins++;
    else if (record.outcome === 'loss' || record.outcome === 'containment-lost') item.losses++;
    else if (record.outcome === 'draw') item.draws++;
    item.kills += safeCount(record.kills);
    item.deaths += safeCount(record.deaths);
    item.xp += safeCount(record.xpEarned);
    modeMap.set(record.mode, item);
  }
  const chronological = [...records].sort((a, b) => Date.parse(a.endedAt) - Date.parse(b.endedAt));
  const recent = chronological.slice(-5);
  const zombies = records.filter(record => record.mode === 'zombies');
  const replayIds = new Set((Array.isArray(replayHistory) ? replayHistory : []).map(item => item?.id).filter(id => typeof id === 'string'));
  const replayLinked = records.filter(record => record.replayId && replayIds.has(record.replayId));
  const totals = [...modeMap.values()].reduce((sum, item) => ({
    matches: sum.matches + item.matches, wins: sum.wins + item.wins,
    losses: sum.losses + item.losses, draws: sum.draws + item.draws,
    kills: sum.kills + item.kills, deaths: sum.deaths + item.deaths, xp: sum.xp + item.xp,
  }), { matches: 0, wins: 0, losses: 0, draws: 0, kills: 0, deaths: 0, xp: 0 });
  const lifetime = {
    matches: safeCount(safeProfile.matches),
    wins: safeCount(safeProfile.wins),
    losses: safeCount(safeProfile.losses),
    kills: safeCount(safeProfile.kills),
    deaths: safeCount(safeProfile.deaths),
    xp: safeCount(safeProfile.xp),
    shots: safeCount(safeProfile.shots),
    hits: safeCount(safeProfile.hits),
    headshots: safeCount(safeProfile.headshots),
  };
  lifetime.draws = Math.max(0, lifetime.matches - lifetime.wins - lifetime.losses);
  lifetime.winRate = ratio(lifetime.wins, lifetime.matches);
  lifetime.killDeath = ratio(lifetime.kills, lifetime.deaths);
  lifetime.accuracy = ratio(lifetime.hits, lifetime.shots);
  lifetime.headshotRate = ratio(lifetime.headshots, lifetime.hits);
  const lifetime = {
    matches: safeCount(safeProfile.matches),
    wins: safeCount(safeProfile.wins),
    losses: safeCount(safeProfile.losses),
    kills: safeCount(safeProfile.kills),
    deaths: safeCount(safeProfile.deaths),
    xp: safeCount(safeProfile.xp),
    shots: safeCount(safeProfile.shots),
    hits: safeCount(safeProfile.hits),
    headshots: safeCount(safeProfile.headshots),
  };
  lifetime.draws = Math.max(0, lifetime.matches - lifetime.wins - lifetime.losses);
  lifetime.winRate = ratio(lifetime.wins, lifetime.matches);
  lifetime.killDeath = ratio(lifetime.kills, lifetime.deaths);
  lifetime.accuracy = ratio(lifetime.hits, lifetime.shots);
  lifetime.headshotRate = ratio(lifetime.headshots, lifetime.hits);
  return {
    totals,
    lifetime,
    modes: [...modeMap.values()].map(item => ({ ...item, winRate: ratio(item.wins, item.matches), killDeath: ratio(item.kills, item.deaths), xpPerMatch: ratio(item.xp, item.matches) })).sort((a, b) => a.mode.localeCompare(b.mode)),
    recent: recent.map(record => ({ id: record.id, mode: record.mode, outcome: record.outcome, kills: record.kills, deaths: record.deaths, xpEarned: record.xpEarned, endedAt: record.endedAt, replayId: record.replayId })),
    trends: recent.map(record => ({ id: record.id, mode: record.mode, endedAt: record.endedAt, kills: record.kills, deaths: record.deaths, xpEarned: record.xpEarned })),
    zombies: {
      runs: Math.max(safeCount(safeProfile.zombieMatches), zombies.length),
      bestWave: Math.max(safeCount(safeProfile.highestWave), zombies.reduce((best, record) => Math.max(best, safeCount(record.wave)), 0)),
      bestSurvivalSeconds: Math.max(safeCount(safeProfile.zombieBestSurvivalSeconds), zombies.reduce((best, record) => Math.max(best, safeCount(record.survivalSeconds)), 0)),
      totalKills: Math.max(safeCount(safeProfile.zombieKills), zombies.reduce((sum, record) => sum + safeCount(record.kills), 0)),
      bestKills: safeCount(safeProfile.zombieBestKills),
      bestPoints: safeCount(safeProfile.zombieBestPoints),
    },
    replayLinkedCount: replayLinked.length,
    ratios: { winRate: ratio(totals.wins, totals.matches), killDeath: ratio(totals.kills, totals.deaths), xpPerMatch: ratio(totals.xp, totals.matches) },
  };
}
