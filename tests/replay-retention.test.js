import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  MatchReplayRecorder,
  normalizeReplaySettings,
  normalizeReplayHistory,
  getReplayStorageReport,
  previewReplayCleanup,
  applyReplayCleanup,
  setReplayPinned,
  deleteReplayRecord,
  clearReplayHistory,
  storeMatchReplay,
  computeReplayIntegrity,
} from '../replay-system.js';

function makeReplay(id, pinned = false) {
  const recorder = new MatchReplayRecorder({ sampleIntervalMs: 100 });
  recorder.start({ mode: 'ffa', mapId: 'arena' });
  recorder.update(.1, [{ id: 'player', team: 'blue', position: { x: 1, y: 0, z: 2 }, yaw: 0, state: 'active' }]);
  const replay = recorder.finish({ outcome: 'win', kills: 3 });
  replay.id = id;
  replay.pinned = pinned;
  replay.integrity = computeReplayIntegrity(replay);
  return replay;
}

test('replay settings normalize to supported retention and storage choices', () => {
  assert.deepEqual(normalizeReplaySettings(), { retentionCount: 4, maxStorageKB: 850, autoCleanup: true });
  assert.deepEqual(normalizeReplaySettings({ retentionCount: 3, maxStorageKB: 900, autoCleanup: false }), { retentionCount: 4, maxStorageKB: 850, autoCleanup: false });
  assert.deepEqual(normalizeReplaySettings({ retentionCount: 2, maxStorageKB: 256, autoCleanup: true }), { retentionCount: 2, maxStorageKB: 256, autoCleanup: true });
});

test('cleanup preview retains the newest unpinned records within the configured count', () => {
  const save = { replaySettings: { retentionCount: 2, maxStorageKB: 850, autoCleanup: true }, replayHistory: [makeReplay('old'), makeReplay('middle'), makeReplay('new')] };
  const preview = previewReplayCleanup(save);
  assert.deepEqual(preview.removeIds, ['old']);
  assert.equal(preview.remainingCount, 2);
  assert.equal(preview.overBudget, false);
  assert.equal(save.replayHistory.length, 3);
});

test('pinned records are protected while unpinned records are selected for cleanup', () => {
  const save = { replaySettings: { retentionCount: 1, maxStorageKB: 850, autoCleanup: true }, replayHistory: [makeReplay('pinned', true), makeReplay('old'), makeReplay('new')] };
  const preview = previewReplayCleanup(save);
  assert.deepEqual(preview.removeIds, ['old', 'new']);
  assert.equal(preview.remainingCount, 1);
  assert.equal(normalizeReplayHistory([makeReplay('pin-a', true), makeReplay('pin-b', true), makeReplay('pin-c', true), makeReplay('pin-d', true), makeReplay('free')]).length, 4);
});

test('applying cleanup removes only previewed records and preserves pinned records', () => {
  const save = { replaySettings: { retentionCount: 1, maxStorageKB: 850, autoCleanup: true }, replayHistory: [makeReplay('keep', true), makeReplay('remove-a'), makeReplay('remove-b')] };
  const result = applyReplayCleanup(save);
  assert.equal(result.applied, true);
  assert.equal(result.removeCount, 2);
  assert.deepEqual(save.replayHistory.map(item => item.id), ['keep']);
});

test('automatic retention removes oldest unpinned records when saving a new replay', () => {
  const save = { profile: {}, replaySettings: { retentionCount: 2, maxStorageKB: 850, autoCleanup: true }, replayHistory: [makeReplay('old'), makeReplay('middle')] };
  const result = storeMatchReplay(save, makeReplay('new'));
  assert.equal(result.stored, true);
  assert.deepEqual(save.replayHistory.map(item => item.id), ['middle', 'new']);
});

test('pinned records survive automatic cleanup and can block a new record when all slots are protected', () => {
  const save = { profile: {}, replaySettings: { retentionCount: 1, maxStorageKB: 850, autoCleanup: true }, replayHistory: [makeReplay('keep', true)] };
  const result = storeMatchReplay(save, makeReplay('new'));
  assert.equal(result.stored, false);
  assert.equal(result.reason, 'retention-limit');
  assert.deepEqual(save.replayHistory.map(item => item.id), ['keep']);
});

test('manual cleanup mode rejects over-limit additions until the player applies cleanup', () => {
  const save = { profile: {}, replaySettings: { retentionCount: 1, maxStorageKB: 850, autoCleanup: false }, replayHistory: [makeReplay('old')] };
  const result = storeMatchReplay(save, makeReplay('new'));
  assert.equal(result.stored, false);
  assert.equal(result.reason, 'cleanup-required');
  assert.equal(save.replayHistory.length, 1);
});

test('pin, delete and clear helpers update only replay history', () => {
  const save = { profile: { matchesPlayed: 7 }, replayHistory: [makeReplay('one'), makeReplay('two')] };
  assert.equal(setReplayPinned(save, 'one', true), true);
  assert.equal(save.replayHistory[0].pinned, true);
  assert.equal(deleteReplayRecord(save, 'two'), true);
  assert.deepEqual(save.replayHistory.map(item => item.id), ['one']);
  assert.equal(clearReplayHistory(save), true);
  assert.equal(save.replayHistory.length, 0);
  assert.equal(save.profile.matchesPlayed, 7);
});

function makeLargeReplay(id, pinned = false) {
  const replay = makeReplay(id, pinned);
  replay.durationMs = 149850;
  replay.samples = Array.from({ length: 450 }, (_, frame) => [frame * 333, Array.from({ length: 10 }, (_, actor) => ['actor-' + actor, 'red', frame / 10, 0, actor, 0, 'active', 0])]);
  replay.integrity = computeReplayIntegrity(replay);
  return replay;
}

test('storage-budget preview removes oldest unpinned replay and reports freed space', () => {
  const save = { replaySettings: { retentionCount: 4, maxStorageKB: 256, autoCleanup: true }, replayHistory: [makeLargeReplay('large-old'), makeLargeReplay('large-new')] };
  const preview = previewReplayCleanup(save);
  assert.deepEqual(preview.removeIds, ['large-old']);
  assert.ok(preview.afterBytes <= 256000);
  assert.equal(preview.remainingCount, 1);
  assert.equal(save.replayHistory.length, 2);
});

test('storage-budget preview never deletes pinned records even when they exceed the budget', () => {
  const save = { replaySettings: { retentionCount: 4, maxStorageKB: 256, autoCleanup: true }, replayHistory: [makeLargeReplay('pinned-a', true), makeLargeReplay('pinned-b', true)] };
  const preview = previewReplayCleanup(save);
  assert.deepEqual(preview.removeIds, []);
  assert.equal(preview.overBudget, true);
  assert.equal(preview.remainingCount, 2);
});


test('replay storage report uses UTF-8 byte estimates and the same KiB budget as cleanup', () => {
  const replay = makeReplay('utf8');
  replay.mapId = 'café-東京';
  for (const event of replay.events) if (event.data?.mapId) event.data.mapId = replay.mapId;
  replay.integrity = computeReplayIntegrity(replay);
  const save = { replaySettings: { retentionCount: 4, maxStorageKB: 256, autoCleanup: true }, replayHistory: [replay] };
  const report = getReplayStorageReport(save);
  const expectedBytes = new TextEncoder().encode(JSON.stringify([replay])).length;
  assert.equal(report.bytes, expectedBytes);
  assert.equal(report.budgetBytes, 256 * 1024);
  assert.equal(report.overBudget, expectedBytes > 256 * 1024);
});

test('cleanup preview reports UTF-8 bytes freed and never selects pinned records', () => {
  const save = { replaySettings: { retentionCount: 1, maxStorageKB: 850, autoCleanup: true }, replayHistory: [makeReplay('pinned', true), makeReplay('remove-a'), makeReplay('remove-b')] };
  const preview = previewReplayCleanup(save);
  assert.equal(preview.removeCount, 2);
  assert.ok(preview.bytesFreed > 0);
  assert.equal(preview.afterBytes, new TextEncoder().encode(JSON.stringify([save.replayHistory[0]])).length);
});

test('save migration and Replay Library expose persistent retention and cleanup controls', () => {
  const saves = fs.readFileSync(new URL('../saves.js', import.meta.url), 'utf8');
  const menu = fs.readFileSync(new URL('../menu.js', import.meta.url), 'utf8');
  assert.match(saves, /replaySettings: \{ retentionCount: 4, maxStorageKB: 850, autoCleanup: true \}/);
  assert.match(saves, /normalizeReplaySettings\(data\.replaySettings\)/);
  assert.match(menu, /data-replay-retention/);
  assert.match(menu, /data-replay-budget/);
  assert.match(menu, /data-replay-auto-cleanup/);
  assert.match(menu, /data-replay-preview-cleanup/);
  assert.match(menu, /data-replay-apply-cleanup/);
  assert.match(menu, /data-replay-pin/);
});
