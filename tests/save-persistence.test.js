import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  getSavePersistenceStatus,
  getSaveRecoveryStatus,
  loadSave,
  writeSave,
} from '../saves.js';

function installStorage(storage) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  return () => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  };
}

function memoryStorage() {
  const values = new Map();
  return {
    values,
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
}

test('save writes verify read-back and recover the last known-good backup', () => {
  const storage = memoryStorage();
  const restore = installStorage(storage);
  try {
    const first = { version: 3, profile: { kills: 12, level: 4 } };
    const second = { version: 3, profile: { kills: 27, level: 7 } };
    assert.equal(writeSave(first), true);
    assert.equal(getSavePersistenceStatus(), 'saved');
    assert.equal(writeSave(second), true);
    assert.equal(JSON.parse(storage.getItem('operation-zero-save-backup')).profile.kills, 12);

    storage.setItem('operation-zero-save', '{corrupted-save');
    const restored = loadSave();
    assert.equal(getSaveRecoveryStatus(), 'backup-restored');
    assert.equal(restored.profile.kills, 12);
    assert.equal(JSON.parse(storage.getItem('operation-zero-save')).profile.kills, 12);
    assert.equal(storage.getItem('operation-zero-save-recovery'), '{corrupted-save');
  } finally {
    restore();
  }
});

test('save does not report success when storage silently drops the primary write', () => {
  const storage = {
    getItem() { return null; },
    setItem() {},
    removeItem() {},
  };
  const restore = installStorage(storage);
  try {
    assert.equal(writeSave({ version: 3, profile: { kills: 1 } }), false);
    assert.equal(getSavePersistenceStatus(), 'verification-failed');
  } finally {
    restore();
  }
});

test('settings surface explains when a save write cannot be verified', () => {
  const menu = fs.readFileSync(new URL('../menu.js', import.meta.url), 'utf8');
  assert.match(menu, /verification-failed' \? ' · SAVE WRITE COULD NOT BE VERIFIED'/);
});
