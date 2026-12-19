import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCareerAnalytics } from '../career-analytics.js';

const record = (id, mode, outcome, overrides = {}) => ({
  id, mode, mapId: mode === 'zombies' ? 'quarantine-yard' : 'harbor',
  startedAt: '2026-12-19T10:00:00.000Z', endedAt: '2026-12-19T10:05:00.000Z',
  outcome, scoreLabel: 'RECORDED SCORE', kills: 10, deaths: 2, xpEarned: 100,
  replayId: null, ...overrides,
});

test('career analytics derives per-mode totals, rates and trends from validated completed records', () => {
  const history = [
    record('a', 'ffa', 'win', { kills: 12, deaths: 3, xpEarned: 120, replayId: 'r1' }),
    record('b', 'ffa', 'loss', { kills: 4, deaths: 5, xpEarned: 80 }),
    record('c', 'zombies', 'containment-lost', { wave: 14, survivalSeconds: 720, kills: 30, deaths: 1, xpEarned: 200 }),
    record('d', 'tdm', 'draw', { kills: 6, deaths: 4, xpEarned: 90 }),
  ];
  const result = buildCareerAnalytics(history, [{ id: 'r1' }]);
  assert.deepEqual(result.totals, { matches: 4, wins: 1, losses: 2, draws: 1, kills: 52, deaths: 13, xp: 490 });
  assert.equal(result.ratios.winRate, 0.25);
  assert.equal(result.ratios.killDeath, 4);
  assert.equal(result.ratios.xpPerMatch, 122.5);
  assert.equal(result.modes.find(item => item.mode === 'ffa').wins, 1);
  assert.equal(result.modes.find(item => item.mode === 'ffa').winRate, 0.5);
  assert.equal(result.modes.find(item => item.mode === 'ffa').killDeath, 2);
  assert.equal(result.modes.find(item => item.mode === 'ffa').xpPerMatch, 100);
  assert.equal(result.zombies.bestKills, 30);
  assert.equal(result.zombies.bestWave, 14);
  assert.equal(result.zombies.bestSurvivalSeconds, 720);
  assert.equal(result.replayLinkedCount, 1);
  assert.deepEqual(result.recent.map(item => item.id), ['a', 'b', 'c', 'd']);
  assert.deepEqual(result.trends.map(item => item.mode), ['ffa', 'ffa', 'zombies', 'tdm']);
  assert.deepEqual(result.trends.map(item => item.outcome), ['win', 'loss', 'containment-lost', 'draw']);
  assert.equal(result.trends[0].replayId, 'r1');
});

test('career analytics handles empty, malformed, duplicate and retention-limited history without fabricated values', () => {
  const empty = buildCareerAnalytics(null, []);
  assert.equal(empty.totals.matches, 0);
  assert.equal(empty.ratios.winRate, null);
  assert.equal(empty.ratios.killDeath, null);
  assert.equal(empty.ratios.xpPerMatch, null);
  assert.equal(empty.zombies.bestWave, 0);
  const mixed = buildCareerAnalytics([
    record('valid', 'ffa', 'win'),
    { id: 'broken', mode: 'unknown', outcome: 'win' },
    record('valid', 'ffa', 'loss', { kills: 99 }),
  ], []);
  assert.equal(mixed.totals.matches, 1);
  assert.equal(mixed.totals.kills, 99);
  assert.equal(mixed.replayLinkedCount, 0);
});

test('career analytics is bounded by the twenty completed records retained by match history', () => {
  const history = Array.from({ length: 27 }, (_, index) => record('retained-' + index, 'ffa', 'win', {
    startedAt: new Date(Date.UTC(2026, 11, 19, 9, index)).toISOString(),
    endedAt: new Date(Date.UTC(2026, 11, 19, 9, index + 1)).toISOString(),
    kills: index,
  }));
  const result = buildCareerAnalytics(history);
  assert.equal(result.totals.matches, 20);
  assert.equal(result.totals.kills, 330);
  assert.equal(result.trends.length, 5);
  assert.equal(result.trends[0].id, 'retained-22');
});

test('career analytics limits recent trends to the five newest valid completed matches', () => {
  const history = Array.from({ length: 8 }, (_, index) => record('m' + index, 'ffa', index % 2 ? 'loss' : 'win', {
    startedAt: new Date(Date.UTC(2026, 11, 19, 10, index)).toISOString(),
    endedAt: new Date(Date.UTC(2026, 11, 19, 10, index + 1)).toISOString(),
    kills: index,
  }));
  const result = buildCareerAnalytics(history);
  assert.equal(result.trends.length, 5);
  assert.equal(result.trends[0].id, 'm3');
  assert.equal(result.trends.at(-1).id, 'm7');
});

test('career analytics includes saved lifetime accuracy, K/D, win rate and Zombies bests', () => {
  const profile = { matches: 10, wins: 6, losses: 3, kills: 200, deaths: 50, xp: 9000, shots: 1000, hits: 400, headshots: 100, zombieMatches: 7, zombieKills: 350, highestWave: 30, zombieBestKills: 120, zombieBestSurvivalSeconds: 1800, zombieBestPoints: 25000 };
  const result = buildCareerAnalytics([], [], profile);
  assert.equal(result.lifetime.matches, 10);
  assert.equal(result.lifetime.draws, 1);
  assert.equal(result.lifetime.winRate, 0.6);
  assert.equal(result.lifetime.killDeath, 4);
  assert.equal(result.lifetime.accuracy, 0.4);
  assert.equal(result.lifetime.headshotRate, 0.25);
  assert.equal(result.zombies.runs, 7);
  assert.equal(result.zombies.bestWave, 30);
  assert.equal(result.zombies.bestKills, 120);
  assert.equal(result.zombies.bestSurvivalSeconds, 1800);
  assert.equal(result.zombies.bestPoints, 25000);
});

test('career analytics uses N/A for undefined lifetime ratios and exposes recent form', () => {
  const result = buildCareerAnalytics([
    record('w', 'ffa', 'win'), record('d', 'ffa', 'draw'), record('l', 'ffa', 'loss'),
  ], [], { matches: 0, wins: 0, losses: 0, kills: 0, deaths: 0, shots: 0, hits: 0 });
  assert.equal(result.lifetime.winRate, null);
  assert.equal(result.lifetime.killDeath, null);
  assert.equal(result.lifetime.accuracy, null);
  assert.equal(result.recentForm, 'W · D · L');
});

test('career analytics uses actual lifetime profile counters for accuracy, K/D and Zombies bests', () => {
  const profile = { matches: 10, wins: 6, losses: 3, kills: 200, deaths: 50, xp: 9000, shots: 1000, hits: 400, headshots: 100, zombieMatches: 7, zombieKills: 350, highestWave: 30, zombieBestKills: 120, zombieBestSurvivalSeconds: 1800, zombieBestPoints: 25000 };
  const result = buildCareerAnalytics([], [], profile);
  assert.equal(result.lifetime.matches, 10);
  assert.equal(result.lifetime.draws, 1);
  assert.equal(result.lifetime.winRate, 0.6);
  assert.equal(result.lifetime.killDeath, 4);
  assert.equal(result.lifetime.accuracy, 0.4);
  assert.equal(result.lifetime.headshotRate, 0.25);
  assert.equal(result.zombies.runs, 7);
  assert.equal(result.zombies.bestWave, 30);
  assert.equal(result.zombies.bestKills, 120);
  assert.equal(result.zombies.bestSurvivalSeconds, 1800);
  assert.equal(result.zombies.bestPoints, 25000);
});

test('career analytics handles zero denominators and exposes recent form without inventing rates', () => {
  const result = buildCareerAnalytics([
    record('w', 'ffa', 'win'), record('d', 'ffa', 'draw'), record('l', 'ffa', 'loss'),
  ], [], { matches: 0, wins: 0, losses: 0, kills: 0, deaths: 0, shots: 0, hits: 0 });
  assert.equal(result.lifetime.winRate, null);
  assert.equal(result.lifetime.killDeath, null);
  assert.equal(result.lifetime.accuracy, null);
  assert.equal(result.recentForm, 'W · D · L');
});

test('inconsistent legacy counters do not produce impossible lifetime percentages', () => {
  const result = buildCareerAnalytics([], [], { matches: 2, wins: 5, losses: 1, shots: 10, hits: 14, headshots: 20 });
  assert.equal(result.lifetime.winRate, null);
  assert.equal(result.lifetime.accuracy, null);
  assert.equal(result.lifetime.headshotRate, null);
});
