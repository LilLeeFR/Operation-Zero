const STORAGE_KEY = 'operation-zero-ai-settings';
export const AI_DIFFICULTIES = Object.freeze(['easy', 'normal', 'hard']);
export const DEFAULT_AI_SETTINGS = Object.freeze({ difficulty: 'normal' });

export function normalizeAISettings(value) {
  return { difficulty: AI_DIFFICULTIES.includes(value?.difficulty) ? value.difficulty : DEFAULT_AI_SETTINGS.difficulty };
}

export function loadAISettings(storage) {
  try {
    storage ??= globalThis.localStorage;
    return normalizeAISettings(JSON.parse(storage?.getItem(STORAGE_KEY) || 'null'));
  } catch {
    return { ...DEFAULT_AI_SETTINGS };
  }
}

let current = loadAISettings();
export function getAIDifficultySettings() { return { ...current }; }
export function setAIDifficulty(difficulty, storage) {
  current = normalizeAISettings({ difficulty });
  try {
    storage ??= globalThis.localStorage;
    storage?.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {}
  return getAIDifficultySettings();
}
