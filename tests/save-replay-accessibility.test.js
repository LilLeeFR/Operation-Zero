import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { defaultSave, writeSave, getSavePersistenceStatus } from '../saves.js';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

function withStorage(storage, run) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
    run();
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
}

test('save writes expose accurate saved, unavailable, failed and invalid-data states', () => {
  withStorage({
    values: new Map(),
    getItem(key) { return this.values.get(key) || null; },
    setItem(key, value) { this.values.set(key, value); },
  }, () => {
    assert.equal(writeSave(defaultSave()), true);
    assert.equal(getSavePersistenceStatus(), 'saved');
  });
  withStorage(null, () => {
    assert.equal(writeSave(defaultSave()), false);
    assert.equal(getSavePersistenceStatus(), 'storage-unavailable');
  });
  withStorage({ getItem() { return null; }, setItem() { throw new Error('blocked'); } }, () => {
    assert.equal(writeSave(defaultSave()), false);
    assert.equal(getSavePersistenceStatus(), 'save-failed');
  });
  assert.equal(writeSave(null), false);
  assert.equal(getSavePersistenceStatus(), 'invalid-data');
});

test('save recovery health and export controls are labelled and announce honest outcomes', () => {
  const menu = read('menu.js');
  assert.match(menu, /id="save-recovery-status" role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(menu, /aria-label="Download preserved original save data" aria-describedby="save-recovery-export-warning"/);
  assert.match(menu, /PRESERVED SAVE EXPORT REQUESTED · CHECK BROWSER DOWNLOADS/);
  assert.match(menu, /SAVE EXPORT FAILED · CURRENT PROFILE UNCHANGED/);
  assert.match(menu, /getSavePersistenceStatus\(\)/);
  assert.doesNotMatch(menu, /PRESERVED ORIGINAL SAVE DATA DOWNLOADED/);
});

test('replay library summary exposes storage and pin estimates as a polite status', () => {
  const menu = read('menu.js');
  assert.match(menu, /id="replay-library-summary" role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(menu, /SAVED REPLAYS · ' \+ Math\.round\(storageBytes \/ 1000\)/);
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
