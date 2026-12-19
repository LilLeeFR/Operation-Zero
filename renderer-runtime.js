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
