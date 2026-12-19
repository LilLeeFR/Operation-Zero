import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_DIFFICULTIES,
  DEFAULT_AI_SETTINGS,
  normalizeAISettings,
  loadAISettings,
  getAIDifficultySettings,
  setAIDifficulty,
} from '../ai-settings.js';

function makeStorage(seed = {}) {
  const data = new Map(Object.entries(seed));
  return {
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, String(value)); },
  };
}

test('AI difficulty defaults to Normal and rejects unknown values', () => {
  assert.deepEqual(DEFAULT_AI_SETTINGS, { difficulty: 'normal' });
  assert.deepEqual(normalizeAISettings(null), { difficulty: 'normal' });
  assert.deepEqual(normalizeAISettings({ difficulty: 'nightmare' }), { difficulty: 'normal' });
  assert.deepEqual(AI_DIFFICULTIES, ['easy', 'normal', 'hard']);
});

test('AI difficulty settings load persisted valid preferences', () => {
  const storage = makeStorage({ 'operation-zero-ai-settings': JSON.stringify({ difficulty: 'hard' }) });
  assert.deepEqual(loadAISettings(storage), { difficulty: 'hard' });
});

test('AI difficulty settings recover from malformed or inaccessible storage', () => {
  assert.deepEqual(loadAISettings(makeStorage({ 'operation-zero-ai-settings': '{bad' })), { difficulty: 'normal' });
  assert.deepEqual(loadAISettings({ getItem() { throw new Error('storage blocked'); } }), { difficulty: 'normal' });
});

test('AI difficulty changes persist and return isolated snapshots', () => {
  const storage = makeStorage();
  const changed = setAIDifficulty('easy', storage);
  assert.deepEqual(changed, { difficulty: 'easy' });
  assert.deepEqual(JSON.parse(storage.getItem('operation-zero-ai-settings')), { difficulty: 'easy' });
  changed.difficulty = 'hard';
  assert.deepEqual(getAIDifficultySettings(), { difficulty: 'easy' });
});

test('invalid AI difficulty selection safely normalizes to Normal', () => {
  assert.deepEqual(setAIDifficulty('impossible', makeStorage()), { difficulty: 'normal' });
});
