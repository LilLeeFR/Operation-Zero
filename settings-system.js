const STORAGE_KEY = 'operation-zero-graphics-settings';
export const DEFAULT_GRAPHICS_SETTINGS = Object.freeze({ quality: 'high' });
const QUALITY = Object.freeze({ low: { pixelRatio: 1, shadows: false }, balanced: { pixelRatio: 1.35, shadows: true }, high: { pixelRatio: 1.75, shadows: true } });

export function normalizeGraphicsSettings(value) {
  const quality = ['low', 'balanced', 'high'].includes(value?.quality) ? value.quality : DEFAULT_GRAPHICS_SETTINGS.quality;
  return { quality };
}

export function loadGraphicsSettings(storage) {
  try { storage ??= globalThis.localStorage; return normalizeGraphicsSettings(JSON.parse(storage?.getItem(STORAGE_KEY) || 'null')); }
  catch { return { ...DEFAULT_GRAPHICS_SETTINGS }; }
}

let current = loadGraphicsSettings();
const listeners = new Set();
export function getGraphicsSettings() { return { ...current }; }
export function setGraphicsSetting(name, value, storage) {
  if (name !== 'quality') return getGraphicsSettings();
  current = normalizeGraphicsSettings({ quality: value });
  try { storage ??= globalThis.localStorage; storage?.setItem(STORAGE_KEY, JSON.stringify(current)); } catch {}
  for (const listener of listeners) listener(getGraphicsSettings());
  return getGraphicsSettings();
}
export function onGraphicsSettingsChange(listener) { listeners.add(listener); return () => listeners.delete(listener); }
export function applyGraphicsSettings(renderer, value = current) {
  if (!renderer) return false;
  const preset = QUALITY[normalizeGraphicsSettings(value).quality];
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, preset.pixelRatio));
  if (renderer.shadowMap) renderer.shadowMap.enabled = preset.shadows;
  return true;
}
