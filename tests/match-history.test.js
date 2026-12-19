import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MATCH_HISTORY_LIMIT, normalizeMatchHistoryRecord, normalizeMatchHistory, recordMatchHistory } from '../match-history.js';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const base = (id, overrides = {}) => ({
  id, mode: 'ffa', mapId: 'harbor', startedAt: '2026-12-19T10:00:00.000Z',
  endedAt: '2026-12-19T10:05:00.000Z', outcome: 'win', scoreLabel: 'ELIMINATIONS 12 · RIVAL LEAD 8',
  kills: 12, deaths: 3, xpEarned: 1450, replayId: null, ...overrides,
});

test('match history accepts genuine wins, losses, draws and Zombies containment results', () => {
  const outcomes = ['win', 'loss', 'draw', 'containment-lost'];
  const records = outcomes.map((outcome, index) => normalizeMatchHistoryRecord(base('result-' + index, {
    mode: outcome === 'containment-lost' ? 'zombies' : 'ffa',
    mapId: outcome === 'containment-lost' ? 'blacksite' : 'harbor',
    outcome,
    ...(outcome === 'containment-lost' ? { wave: 12, survivalSeconds: 640, modifierId: 'nightmare' } : {}),
  })));
  assert.deepEqual(records.map(record => record.outcome), outcomes);
  assert.equal(records[3].wave, 12);
  assert.equal(records[3].survivalSeconds, 640);
  assert.equal(records[3].modifierId, 'nightmare');
});

test('match history rejects incomplete, malformed, unsupported and impossible records', () => {
  assert.equal(normalizeMatchHistoryRecord(null), null);
  assert.equal(normalizeMatchHistoryRecord({ ...base('incomplete'), outcome: 'incomplete' }), null);
  assert.equal(normalizeMatchHistoryRecord({ ...base('bad-mode'), mode: 'unknown' }), null);
  assert.equal(normalizeMatchHistoryRecord({ ...base('bad-date'), startedAt: 'not-a-date' }), null);
  assert.equal(normalizeMatchHistoryRecord({ ...base('bad-order'), startedAt: '2026-12-20T10:00:00Z' }), null);
  assert.equal(normalizeMatchHistoryRecord({ ...base('no-score'), scoreLabel: '' }), null);
});

test('history normalization deduplicates IDs, caps storage and clears replay references that no longer exist', () => {
  const entries = Array.from({ length: MATCH_HISTORY_LIMIT + 5 }, (_, index) => base('match-' + index, { replayId: 'replay-' + index }));
  entries.push(base('match-24', { kills: 99, replayId: 'missing-replay' }));
  const normalized = normalizeMatchHistory(entries, [{ id: 'replay-24' }]);
  assert.equal(normalized.length, MATCH_HISTORY_LIMIT);
  assert.equal(normalized.at(-1).id, 'match-24');
  assert.equal(normalized.at(-1).kills, 99);
  assert.equal(normalized.at(-1).replayId, null);
  assert.equal(normalized.some(record => record.id === 'match-0'), false);
  const refreshed = normalizeMatchHistory([base('oldest'), ...Array.from({ length: 21 }, (_, index) => base('recent-' + index)), base('oldest', { kills: 77 })]);
  assert.equal(refreshed.at(-1).id, 'oldest');
  assert.equal(refreshed.at(-1).kills, 77);
});

test('recordMatchHistory adds validated records, bounds history and only retains real replay IDs', () => {
  const save = { profile: {}, replayHistory: [{ id: 'saved-replay' }], matchHistory: [] };
  const first = recordMatchHistory(save, base('win-1', { replayId: 'saved-replay' }));
  const second = recordMatchHistory(save, base('loss-1', { outcome: 'loss', replayId: 'not-saved' }));
  assert.equal(first.recorded, true);
  assert.equal(first.record.replayId, 'saved-replay');
  assert.equal(second.recorded, true);
  assert.equal(second.record.replayId, null);
  assert.equal(save.matchHistory.length, 2);
  assert.equal(recordMatchHistory({}, base('invalid')).recorded, false);
  assert.equal(recordMatchHistory(save, { ...base('bad'), outcome: 'incomplete' }).recorded, false);
});

test('save migration normalizes history after replay retention and drops stale replay links', () => {
  const saves = read('saves.js');
  assert.match(saves, /matchHistory: \[\]/);
  assert.match(saves, /normalizeMatchHistory\(data\.matchHistory, normalizedReplayHistory\)/);
  assert.match(saves, /matchHistoryChanged/);
  assert.match(saves, /matchHistoryChanged\) writeSave\(data\)/);
});

test('standard and Zombies completed matches are recorded with timestamps and optional saved replay IDs', () => {
  const range = read('range.js');
  assert.match(range, /import \{ recordMatchHistory \} from '\.\/match-history\.js'/);
  assert.equal((range.match(/matchStartedAt = new Date\(\)\.toISOString\(\)/g) || []).length, 2);
  assert.match(range, /outcome: draw \? 'draw' : won \? 'win' : 'loss'/);
  assert.match(range, /outcome: 'containment-lost'/);
  assert.match(range, /mapId: 'quarantine-yard'/);
  assert.match(range, /replayRecorder\.start\(\{ mode: activeMode, mapId: 'quarantine-yard' \}\)/);
  assert.match(range, /replayId: replayStored\.stored \? replayStored\.replayId : null/);
  assert.equal((range.match(/recordMatchHistory\(save,/g) || []).length, 2);
  const incompleteStart = range.indexOf('function exitActiveMatch()');
  const incompleteEnd = range.indexOf('function finishMatch()', incompleteStart);
  assert.doesNotMatch(range.slice(incompleteStart, incompleteEnd), /recordMatchHistory/);
});

test('Match History menu is searchable, filterable, accessible and links only to retained replays', () => {
  const menu = read('menu.js');
  assert.match(menu, /\['MATCH HISTORY', matchHistoryHtml\]/);
  assert.match(menu, /function matchHistoryHtml\(\)/);
  assert.match(menu, /data-match-history-search/);
  assert.match(menu, /data-match-history-mode-filter/);
  assert.match(menu, /function applyMatchHistoryFilter\(\)/);
  assert.match(menu, /data-match-history-replay/);
  assert.match(menu, /role="list" aria-label="Completed match history"/);
  assert.match(menu, /role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(menu, /NO COMPLETED MATCHES RECORDED YET/);
  assert.match(menu, /NO REPLAY SAVED OR RETAINED/);
  assert.match(menu, /const replay = record\.replayId \? replayMap\.get\(record\.replayId\) : null/);
  assert.match(menu, /normalizeMatchHistory\(save\.matchHistory, save\.replayHistory\)/);
});

test('incomplete exits remain separate from completed match history', () => {
  const range = read('range.js');
  const incompleteStart = range.indexOf('function exitActiveMatch()');
  const incompleteEnd = range.indexOf('function finishMatch()', incompleteStart);
  const incomplete = range.slice(incompleteStart, incompleteEnd);
  assert.match(incomplete, /save\.profile\.incompleteMatches/);
  assert.match(incomplete, /NO WIN\/LOSS OR MATCH XP AWARDED/);
  assert.doesNotMatch(incomplete, /recordMatchHistory/);
});
