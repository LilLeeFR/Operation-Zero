const STORAGE_KEY = 'operation-zero-graphics-settings';
const ACCESSIBILITY_KEY = 'operation-zero-accessibility-settings';
export const DEFAULT_GRAPHICS_SETTINGS = Object.freeze({ quality: 'high', hudScale: 1, weatherEffects: true, weatherIntensity: 1 });
export const DEFAULT_ACCESSIBILITY_SETTINGS = Object.freeze({
  colorVision: 'normal',
  highContrast: false,
  textScale: 1,
  subtitleScale: 1,
  subtitleBackground: true,
  subtitleContrast: 'high',
  reducedMotion: false,
  reducedCameraMotion: false,
  reducedScreenShake: true,
});
const QUALITY = Object.freeze({ low: { pixelRatio: 1, shadows: false }, balanced: { pixelRatio: 1.35, shadows: true }, high: { pixelRatio: 1.75, shadows: true } });
const clamp = (value, min, max, fallback) => Number.isFinite(Number(value)) ? Math.max(min, Math.min(max, Number(value))) : fallback;

export function normalizeGraphicsSettings(value) {
  const quality = ['low', 'balanced', 'high'].includes(value?.quality) ? value.quality : DEFAULT_GRAPHICS_SETTINGS.quality;
  const hudScale = clamp(value?.hudScale, .8, 1.2, DEFAULT_GRAPHICS_SETTINGS.hudScale);
  const weatherIntensity = clamp(value?.weatherIntensity, 0, 1.5, DEFAULT_GRAPHICS_SETTINGS.weatherIntensity);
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
  const scale = clamp(value, .8, 1.2, 1);
  root.style.setProperty('--oz-hud-scale', String(scale));
  return true;
}

export function normalizeAccessibilitySettings(value) {
  return {
    colorVision: ['normal', 'protanopia', 'deuteranopia', 'tritanopia'].includes(value?.colorVision) ? value.colorVision : 'normal',
    highContrast: value?.highContrast === true,
    textScale: clamp(value?.textScale, .85, 1.5, 1),
    subtitleScale: clamp(value?.subtitleScale, .8, 1.8, 1),
    subtitleBackground: value?.subtitleBackground !== false,
    subtitleContrast: ['standard', 'high'].includes(value?.subtitleContrast) ? value.subtitleContrast : 'high',
    reducedMotion: value?.reducedMotion === true,
    reducedCameraMotion: value?.reducedCameraMotion === true,
    reducedScreenShake: value?.reducedScreenShake !== false,
  };
}

export function loadAccessibilitySettings(storage) {
  try {
    storage ??= globalThis.localStorage;
    return normalizeAccessibilitySettings(JSON.parse(storage?.getItem(ACCESSIBILITY_KEY) || 'null'));
  } catch { return { ...DEFAULT_ACCESSIBILITY_SETTINGS }; }
}

let accessibility = loadAccessibilitySettings();
let accessibilitySaveSucceeded = false;
const accessibilityListeners = new Set();
const systemMotionListeners = new Set();
const systemMotionQuery = typeof globalThis.matchMedia === 'function'
  ? globalThis.matchMedia('(prefers-reduced-motion: reduce)')
  : null;
let systemReducedMotion = Boolean(systemMotionQuery?.matches);
export function watchSystemMotionPreference(mediaQuery, onChange) {
  if (!mediaQuery || typeof onChange !== 'function') return () => {};
  const handleChange = event => onChange(Boolean(event?.matches));
  if (typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener?.('change', handleChange);
  }
  // Safari versions with the legacy MediaQueryList interface expose addListener.
  if (typeof mediaQuery.addListener === 'function') {
    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener?.(handleChange);
  }
  return () => {};
}
watchSystemMotionPreference(systemMotionQuery, matches => {
  systemReducedMotion = matches;
  for (const listener of systemMotionListeners) listener(systemReducedMotion);
});
export function resolveReducedCameraMotion(userPreference, systemPreference) {
  return userPreference === true || systemPreference === true;
}
export function getEffectiveReducedCameraMotion(value = accessibility) {
  return resolveReducedCameraMotion(normalizeAccessibilitySettings(value).reducedCameraMotion, systemReducedMotion);
}
export function onSystemMotionPreferenceChange(listener) {
  if (typeof listener !== 'function') return () => {};
  systemMotionListeners.add(listener);
  return () => systemMotionListeners.delete(listener);
}
export function getAccessibilitySettings() { return { ...accessibility }; }
export function setAccessibilitySetting(name, value, storage) {
  if (!Object.hasOwn(DEFAULT_ACCESSIBILITY_SETTINGS, name)) return getAccessibilitySettings();
  accessibility = normalizeAccessibilitySettings({ ...accessibility, [name]: value });
  accessibilitySaveSucceeded = false;
  try { storage ??= globalThis.localStorage; if (storage?.setItem) { storage.setItem(ACCESSIBILITY_KEY, JSON.stringify(accessibility)); accessibilitySaveSucceeded = true; } } catch {}
  applyAccessibilitySettings(accessibility);
  for (const listener of accessibilityListeners) listener(getAccessibilitySettings());
  return getAccessibilitySettings();
}

export function getAccessibilitySaveStatus() { return accessibilitySaveSucceeded; }
export function onAccessibilitySettingsChange(listener) {
  if (typeof listener !== 'function') return () => {};
  accessibilityListeners.add(listener);
  return () => accessibilityListeners.delete(listener);
}

export function applyAccessibilitySettings(value = accessibility, root = globalThis.document?.documentElement) {
  if (!root?.style?.setProperty || !root?.classList) return false;
  const settings = normalizeAccessibilitySettings(value);
  root.dataset.colorVision = settings.colorVision;
  root.dataset.subtitleContrast = settings.subtitleContrast;
  root.classList.toggle('oz-high-contrast', settings.highContrast);
  root.classList.toggle('oz-reduced-motion', settings.reducedMotion);
  root.classList.toggle('oz-reduced-camera-motion', settings.reducedCameraMotion);
  root.classList.toggle('oz-reduced-screen-shake', settings.reducedScreenShake);
  root.style.setProperty('--oz-text-scale', String(settings.textScale));
  root.style.setProperty('--oz-subtitle-scale', String(settings.subtitleScale));
  root.style.setProperty('--oz-subtitle-background', settings.subtitleBackground ? '1' : '0');
  return true;
}

applyAccessibilitySettings();
