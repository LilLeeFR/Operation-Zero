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
