const STORAGE_KEY = 'operation-zero-graphics-settings';
export const DEFAULT_GRAPHICS_SETTINGS = Object.freeze({ quality: 'high', hudScale: 1, weatherEffects: true, weatherIntensity: 1 });
const QUALITY = Object.freeze({ low: { pixelRatio: 1, shadows: false }, balanced: { pixelRatio: 1.35, shadows: true }, high: { pixelRatio: 1.75, shadows: true } });

export function normalizeGraphicsSettings(value) {
  const quality = ['low', 'balanced', 'high'].includes(value?.quality) ? value.quality : DEFAULT_GRAPHICS_SETTINGS.quality;
  const hudScale = Number.isFinite(Number(value?.hudScale)) ? Math.max(0.8, Math.min(1.2, Number(value.hudScale))) : DEFAULT_GRAPHICS_SETTINGS.hudScale;
  const weatherIntensity = Number.isFinite(Number(value?.weatherIntensity)) ? Math.max(0, Math.min(1.5, Number(value.weatherIntensity))) : DEFAULT_GRAPHICS_SETTINGS.weatherIntensity;
  return { quality, hudScale, weatherEffects: value?.weatherEffects !== false, weatherIntensity };
}

export function loadGraphicsSettings(storage) {
  try { storage ??= globalThis.localStorage; return normalizeGraphicsSettings(JSON.parse(storage?.getItem(STORAGE_KEY) || 'null')); }
  catch { return { ...DEFAULT_GRAPHICS_SETTINGS }; }
}

let current = loadGraphicsSettings();
const listeners = new Set();
export function getGraphicsSettings() { return { ...current }; }
export function setGraphicsSetting(name, value, storage) {
  if (!['quality', 'hudScale', 'weatherEffects', 'weatherIntensity'].includes(name)) return getGraphicsSettings();
  current = normalizeGraphicsSettings({ ...current, [name]: value });
  try { storage ??= globalThis.localStorage; storage?.setItem(STORAGE_KEY, JSON.stringify(current)); } catch {}
  for (const listener of listeners) listener(getGraphicsSettings());
  return getGraphicsSettings();
}
export function onGraphicsSettingsChange(listener) { listeners.add(listener); return () => listeners.delete(listener); }
export function applyGraphicsSettings(renderer, value = current) {
  if (!renderer) return false;
  const normalized = normalizeGraphicsSettings(value);
  const preset = QUALITY[normalized.quality];
  applyHudScale(normalized.hudScale);
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, preset.pixelRatio));
  if (renderer.shadowMap) renderer.shadowMap.enabled = preset.shadows;
  return true;
}

export function applyHudScale(value = current.hudScale, root = globalThis.document?.documentElement) {
  if (!root?.style?.setProperty) return false;
  const scale = Math.max(0.8, Math.min(1.2, Number(value) || 1));
  root.style.setProperty('--oz-hud-scale', String(scale));
  return true;
}
