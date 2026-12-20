/**
 * Shared, finite-safe formatting for rapidly updated gameplay HUD values.
 * Keep visual widths and ARIA values derived from the same normalized number.
 */
export function normalizeHudPercent(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.round(Math.max(0, Math.min(100, numeric)));
}

export function setProgressBarValue(fillElement, value, description = 'progress') {
  const percent = normalizeHudPercent(value);
  if (!fillElement) return percent;
  fillElement.style.width = percent + '%';
  const progress = fillElement.parentElement;
  if (progress?.getAttribute?.('role') === 'progressbar') {
    progress.setAttribute('aria-valuemin', '0');
    progress.setAttribute('aria-valuemax', '100');
    progress.setAttribute('aria-valuenow', String(percent));
    progress.setAttribute('aria-valuetext', percent + ' percent ' + String(description || 'progress'));
  }
  return percent;
}

export function formatHudClock(seconds, rounding = 'ceil') {
  const numeric = Number(seconds);
  const wholeSeconds = Number.isFinite(numeric)
    ? Math.max(0, rounding === 'floor' ? Math.floor(numeric) : Math.ceil(numeric)) : 0;
  return Math.floor(wholeSeconds / 60) + ':' + String(wholeSeconds % 60).padStart(2, '0');
}

export function normalizeHudCount(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.floor(numeric)));
}

export function formatAmmoReadout(magazine, reserve) {
  const loaded = normalizeHudCount(magazine);
  const stored = normalizeHudCount(reserve);
  return {
    text: String(loaded).padStart(2, '0') + ' / ' + String(stored).padStart(3, '0'),
    label: 'Magazine: ' + loaded + ' rounds. Reserve ammunition: ' + stored + ' rounds.',
  };
}
