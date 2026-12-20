function finiteNumber(value) {
  try {
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  } catch {
    return null;
  }
}

export function normalizeViewportSize(width, height, fallbackWidth = 1, fallbackHeight = 1) {
  const safeWidth = finiteNumber(width);
  const safeHeight = finiteNumber(height);
  const safeFallbackWidth = finiteNumber(fallbackWidth);
  const safeFallbackHeight = finiteNumber(fallbackHeight);
  return {
    width: safeWidth !== null && safeWidth > 0
      ? safeWidth
      : safeFallbackWidth !== null && safeFallbackWidth > 0 ? safeFallbackWidth : 1,
    height: safeHeight !== null && safeHeight > 0
      ? safeHeight
      : safeFallbackHeight !== null && safeFallbackHeight > 0 ? safeFallbackHeight : 1,
  };
}

export function normalizeFrameDelta(delta, maximum = 0.1) {
  const limit = Number.isFinite(maximum) && maximum > 0 ? maximum : 0.1;
  const value = finiteNumber(delta);
  return value !== null && value > 0 ? Math.min(value, limit) : 0;
}

export function normalizePixelRatio(deviceRatio, maximum = 1.75) {
  const limit = Number.isFinite(maximum) && maximum >= 1 ? maximum : 1.75;
  const value = finiteNumber(deviceRatio);
  return value !== null && value > 0 ? Math.min(Math.max(1, value), limit) : 1;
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
  const sample = finiteNumber(value);
  return sample !== null && sample >= 0 ? sample : 0;
}

export function summarizePerformanceSamples(values, count = values?.length ?? 0) {
  const source = Array.isArray(values) ? values : [];
  const requested = Number.isFinite(count) ? Math.max(0, Math.min(source.length, Math.floor(count))) : source.length;
  const samples = Array.from(source).slice(0, requested).map(normalizePerformanceSample).sort((a, b) => a - b);
  if (!samples.length) return { sampleCount: 0, average: 0, minimum: 0, p50: 0, p95: 0, maximum: 0 };
  // Scale samples before summing: this avoids overflow while preserving the
  // conventional sum/count result for ordinary values and large finite samples.
  const scale = samples[samples.length - 1];
  const average = scale > 0
    ? (samples.reduce((sum, value) => sum + value / scale, 0) / samples.length) * scale
    : 0;
  const middle = Math.floor(samples.length / 2);
  const p50 = samples.length % 2
    ? samples[middle]
    : samples[middle - 1] / 2 + samples[middle] / 2;
  return {
    sampleCount: samples.length,
    average,
    minimum: samples[0],
    p50,
    p95: samples[Math.min(samples.length - 1, Math.ceil(samples.length * 0.95) - 1)],
    maximum: samples[samples.length - 1],
  };
}

export function normalizeRendererCounter(value) {
  const counter = finiteNumber(value);
  return counter !== null && counter > 0 ? Math.floor(counter) : 0;
}
