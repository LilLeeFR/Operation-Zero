import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  MatchReplayRecorder,
  normalizeReplaySettings,
  normalizeReplayHistory,
  previewReplayCleanup,
  applyReplayCleanup,
  setReplayPinned,
  deleteReplayRecord,
  clearReplayHistory,
  storeMatchReplay,
} from '../replay-system.js';

function makeReplay(id, pinned = false) {
  const recorder = new MatchReplayRecorder({ sampleIntervalMs: 100 });
  recorder.start({ mode: 'ffa', mapId: 'arena' });
  recorder.update(.1, [{ id: 'player', team: 'blue', position: { x: 1, y: 0, z: 2 }, yaw: 0, state: 'active' }]);
  const replay = recorder.finish({ outcome: 'win', kills: 3 });
  replay.id = id;
  replay.pinned = pinned;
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
