export function normalizeViewportSize(width, height, fallbackWidth = 1, fallbackHeight = 1) {
  const safeWidth = Number(width);
  const safeHeight = Number(height);
  const safeFallbackWidth = Number(fallbackWidth);
  const safeFallbackHeight = Number(fallbackHeight);
  return {
    width: Number.isFinite(safeWidth) && safeWidth > 0
      ? safeWidth
      : Number.isFinite(safeFallbackWidth) && safeFallbackWidth > 0 ? safeFallbackWidth : 1,
    height: Number.isFinite(safeHeight) && safeHeight > 0
      ? safeHeight
      : Number.isFinite(safeFallbackHeight) && safeFallbackHeight > 0 ? safeFallbackHeight : 1,
  };
}

export function normalizeFrameDelta(delta, maximum = 0.1) {
  const limit = Number.isFinite(maximum) && maximum > 0 ? maximum : 0.1;
  const value = Number(delta);
  return Number.isFinite(value) && value > 0 ? Math.min(value, limit) : 0;
}

export function normalizePixelRatio(deviceRatio, maximum = 1.75) {
  const limit = Number.isFinite(maximum) && maximum >= 1 ? maximum : 1.75;
  const value = Number(deviceRatio);
  return Number.isFinite(value) && value > 0 ? Math.min(Math.max(1, value), limit) : 1;
}

export function shouldRenderFrame({ visible = true, contextLost = false } = {}) {
  return visible !== false && contextLost !== true;
}


/**
 * Subscribe to live reduced-motion preference changes.
 * Returns an idempotent cleanup function and supports older Safari listeners.
 */
export function watchReducedMotionPreference(mediaQuery, onChange) {
  if (!mediaQuery || typeof onChange !== 'function') return () => {};
  const handleChange = event => onChange(Boolean(event?.matches));
  let remove = null;
  try {
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      remove = () => mediaQuery.removeEventListener?.('change', handleChange);
    } else if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(handleChange);
      remove = () => mediaQuery.removeListener?.(handleChange);
    }
  } catch {
    return () => {};
  }
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    try { remove?.(); } catch {}
  };
}


export function shouldAnimateMenu(reducedMotion) {
  return reducedMotion !== true;
}

export function runFrameUpdate(update, delta, onError) {
  if (typeof update !== 'function') return false;
  try {
    update(delta);
    return true;
  } catch (error) {
    try { onError?.(error); } catch {}
    return false;
  }
}

export function normalizePerformanceSample(value) {
  const sample = Number(value);
  return Number.isFinite(sample) && sample >= 0 ? sample : 0;
}

export function summarizePerformanceSamples(values, count = values?.length ?? 0) {
  const source = Array.isArray(values) ? values : [];
  const requested = Number.isFinite(count) ? Math.max(0, Math.min(source.length, Math.floor(count))) : source.length;
  const samples = source.slice(0, requested).map(normalizePerformanceSample).sort((a, b) => a - b);
  if (!samples.length) return { sampleCount: 0, average: 0, minimum: 0, p50: 0, p95: 0, maximum: 0 };
  const total = samples.reduce((sum, value) => sum + value, 0);
  return {
    sampleCount: samples.length,
    average: total / samples.length,
    minimum: samples[0],
    p50: samples[Math.floor((samples.length - 1) * 0.5)],
    p95: samples[Math.min(samples.length - 1, Math.ceil(samples.length * 0.95) - 1)],
    maximum: samples[samples.length - 1],
  };
}

export function normalizeRendererCounter(value) {
  const counter = Number(value);
  return Number.isFinite(counter) && counter > 0 ? Math.floor(counter) : 0;
}
