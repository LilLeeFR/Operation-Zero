import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadSave, resetSave, writeSave, getSavePersistenceStatus, getSaveRecoveryStatus, getSaveRecoveryData } from '../saves.js';

const validSave = () => ({ version: 3, profile: {} });

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

function withStorage(storage, run) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
    run(storage);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
}


test('healthy, recovered and unavailable save states are reported without losing source data', () => {
  withStorage({
    values: new Map([['operation-zero-save', JSON.stringify(validSave())]]),
    getItem(key) { return this.values.get(key) ?? null; },
    setItem(key, value) { this.values.set(key, value); },
  }, () => {
    loadSave();
    assert.equal(getSaveRecoveryStatus(), 'none');
    assert.notEqual(getSavePersistenceStatus(), 'storage-unavailable');
  });
  withStorage({
    values: new Map([
      ['operation-zero-save', '{corrupt'],
      ['operation-zero-save-backup', JSON.stringify(validSave())],
    ]),
    getItem(key) { return this.values.get(key) ?? null; },
    setItem(key, value) { this.values.set(key, value); },
  }, () => {
    const restored = loadSave();
    assert.equal(getSaveRecoveryStatus(), 'backup-restored');
    assert.equal(restored.version, 3);
    assert.equal(getSaveRecoveryData(), '{corrupt');
    assert.equal(getSaveRecoveryData(), '{corrupt');
  });
  withStorage(null, () => {
    loadSave();
    assert.equal(getSaveRecoveryStatus(), 'storage-unavailable');
    assert.equal(getSavePersistenceStatus(), 'storage-unavailable');
  });
});


test('confirmed save reset removes old backup and recovery copies after the new profile is saved', () => {
  const values = new Map([
    ['operation-zero-save', JSON.stringify(validSave())],
    ['operation-zero-save-backup', JSON.stringify(validSave())],
    ['operation-zero-save-recovery', '{old-corrupt-data'],
  ]);
  withStorage({
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, value); },
    removeItem(key) { values.delete(key); },
  }, () => {
    const fresh = resetSave();
    assert.equal(fresh.profile.level, 1);
    assert.equal(getSavePersistenceStatus(), 'saved');
    assert.equal(getSaveRecoveryStatus(), 'none');
    assert.equal(values.has('operation-zero-save-backup'), false);
    assert.equal(values.has('operation-zero-save-recovery'), false);
    assert.equal(JSON.parse(values.get('operation-zero-save')).profile.level, 1);
  });
});

test('save writes expose accurate saved, unavailable, failed and invalid-data states', () => {
  withStorage({
    values: new Map(),
    getItem(key) { return this.values.get(key) || null; },
    setItem(key, value) { this.values.set(key, value); },
  }, () => {
    assert.equal(writeSave(validSave()), true);
    assert.equal(getSavePersistenceStatus(), 'saved');
  });
  withStorage(null, () => {
    assert.equal(writeSave(validSave()), false);
    assert.equal(getSavePersistenceStatus(), 'storage-unavailable');
  });
  withStorage({ getItem() { return null; }, setItem() { throw new Error('blocked'); } }, () => {
    assert.equal(writeSave(validSave()), false);
    assert.equal(getSavePersistenceStatus(), 'save-failed');
  });
  assert.equal(writeSave(null), false);
  assert.equal(getSavePersistenceStatus(), 'invalid-data');
});

test('save recovery health and export controls are labelled and announce honest outcomes', () => {
  const menu = read('menu.js');
  assert.match(menu, /id="save-recovery-status" role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(menu, /LAST SAVE LOADED SUCCESSFULLY/);
  assert.match(menu, /aria-label="Download preserved original save data" aria-describedby="save-recovery-export-warning"/);
  assert.match(menu, /PRESERVED SAVE EXPORT REQUESTED · CHECK BROWSER DOWNLOADS/);
  assert.match(menu, /SAVE EXPORT FAILED · CURRENT PROFILE UNCHANGED/);
  assert.match(menu, /getSavePersistenceStatus\(\)/);
  assert.doesNotMatch(menu, /PRESERVED ORIGINAL SAVE DATA DOWNLOADED/);
});

test('replay library summary exposes storage and pin estimates as a polite status', () => {
  const menu = read('menu.js');
  assert.match(menu, /id="replay-library-summary" role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(menu, /SAVED REPLAYS · ' \+ Math\.round\(storageBytes \/ 1024\)/);
  assert.match(menu, /report\.pinnedCount \+ ' PINNED/);
  assert.match(menu, /id="replay-filter-status" role="status" aria-live="polite" aria-atomic="true"/);
});

test('single replay deletion and clear-all require a consequence-labelled confirmation before mutation', () => {
  const menu = read('menu.js');
  assert.match(menu, /id="replay-delete-confirmation" class="replay-delete-confirmation" role="alertdialog"/);
  assert.match(menu, /aria-labelledby="replay-delete-confirm-title" aria-describedby="replay-delete-confirm-description"/);
  assert.match(menu, /This permanently deletes every saved replay\. Pinned and unpinned records will be removed/);
  assert.match(menu, /data-replay-delete-confirm/);
  assert.match(menu, /data-replay-delete-cancel/);
  assert.match(menu, /function cancelReplayDeleteConfirmation\(\)/);
  assert.match(menu, /if \(pendingReplayDelete\) \{ cancelReplayDeleteConfirmation\(\); return; \}/);
  assert.match(menu, /pendingReplayDelete = \{ all: Boolean\(clearAll\)/);
  assert.match(menu, /const changed = pending\.all \? clearReplayHistory\(save\) : deleteReplayRecord\(save, pending\.id\)/);
});

test('cancel restores focus to the original destructive action and confirm focuses the result status', () => {
  const menu = read('menu.js');
  assert.match(menu, /const target = \[\.\.\.\$\('panel-body'\)\.querySelectorAll\('\[data-replay-delete\], \[data-replay-clear-all\]'\)\]/);
  assert.match(menu, /\(target \|\| \$\('replay-filter-status'\)\)\?\.focus/);
  assert.match(menu, /status\.textContent = message; status\.tabIndex = -1; status\.focus/);
});

test('pinning, unpinning and cleanup report persistence and preserve useful focus', () => {
  const menu = read('menu.js');
  assert.match(menu, /REPLAY PINNED/);
  assert.match(menu, /REPLAY UNPINNED/);
  assert.match(menu, /pinTarget \|\| status/);
  assert.match(menu, /REPLAY CLEANUP REMOVED/);
  assert.match(menu, /SAVE FAILED · CHANGE MAY NOT PERSIST/);
  assert.match(menu, /aria-label="Preview which unpinned replay records cleanup would delete"/);
  assert.match(menu, /aria-label="Apply replay cleanup and delete the unpinned records listed above"/);
});

test('retention, budget and automatic cleanup controls explain consequences and restore focus after changes', () => {
  const menu = read('menu.js');
  assert.match(menu, /aria-describedby="replay-retention-description"/);
  assert.match(menu, /aria-describedby="replay-budget-description"/);
  assert.match(menu, /aria-describedby="replay-auto-cleanup-description"/);
  assert.match(menu, /Changing the retention limit can remove older unpinned replays/);
  assert.match(menu, /When enabled, automatic cleanup removes older unpinned replay records/);
  assert.match(menu, /REPLAY STORAGE SETTINGS UPDATED/);
  assert.match(menu, /const target = \$\('panel-body'\)\.querySelector\(selector\)/);
  assert.match(menu, /\(target \|\| status\)\?\.focus/);
});

test('empty replay library and empty filters retain readable status and list structure', () => {
  const menu = read('menu.js');
  assert.match(menu, /NO SAVED MATCH REPLAYS\. COMPLETE A MATCH TO CREATE A REPLAY/);
  assert.match(menu, /id="replay-filter-empty" class="replay-library-empty" role="status"/);
  assert.match(menu, /id="replay-library-records" role="list" aria-label="Saved match replays"/);
});

test('profile reset explains the full destructive scope and reports persistence honestly', () => {
  const menu = read('menu.js');
  assert.match(menu, /Resetting replaces the current profile, career statistics, unlocks, saved settings and replay library with a new profile/);
  assert.match(menu, /const persisted = getSavePersistenceStatus\(\) === 'saved'/);
  assert.match(menu, /SAVE RESET COULD NOT BE SAVED · EXISTING BROWSER DATA MAY REMAIN/);
  assert.match(menu, /SAVE DATA RESET AND SAVED LOCALLY/);
});

test('pinning never silently applies cleanup that could delete other recordings', () => {
  const menu = read('menu.js');
  assert.match(menu, /const cleanupPreview = changed && save\.replaySettings\?\.autoCleanup !== false \? previewReplayCleanup\(save\) : null/);
  assert.match(menu, /RECORDS NEED CLEANUP · PREVIEW BEFORE DELETING/);
  assert.doesNotMatch(menu, /const cleanup = changed && save\.replaySettings\?\.autoCleanup !== false \? applyReplayCleanup/);
});
