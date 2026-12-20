const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));
const validColor = value => Number.isInteger(value) && value >= 0 && value <= 0xffffff;
const validVector = value => value && ['x','y','z'].every(key => Number.isFinite(value[key]) && Math.abs(value[key]) <= 100);

export function createLightingSnapshot(state) {
  if (!state || typeof state !== 'object' || typeof state.mapId !== 'string' || !state.mapId) return null;
  const snapshot = {
    mapId: state.mapId, backgroundColor: state.backgroundColor, fogColor: state.fogColor,
    fogDensity: state.fogDensity, sunColor: state.sunColor, sunIntensity: state.sunIntensity,
    sunPosition: state.sunPosition, ambientColor: state.ambientColor, ambientIntensity: state.ambientIntensity,
    hemisphereSkyColor: state.hemisphereSkyColor, hemisphereGroundColor: state.hemisphereGroundColor,
    hemisphereIntensity: state.hemisphereIntensity,
  };
  if (![snapshot.backgroundColor, snapshot.fogColor, snapshot.sunColor, snapshot.ambientColor,
    snapshot.hemisphereSkyColor, snapshot.hemisphereGroundColor].every(validColor) ||
    !Number.isFinite(snapshot.fogDensity) || snapshot.fogDensity < 0 || snapshot.fogDensity > .1 ||
    !Number.isFinite(snapshot.sunIntensity) || snapshot.sunIntensity < 0 || snapshot.sunIntensity > 8 ||
    !validVector(snapshot.sunPosition) ||
    !Number.isFinite(snapshot.ambientIntensity) || snapshot.ambientIntensity < 0 || snapshot.ambientIntensity > 8 ||
    !Number.isFinite(snapshot.hemisphereIntensity) || snapshot.hemisphereIntensity < 0 || snapshot.hemisphereIntensity > 8) return null;
  return Object.freeze({ ...snapshot, sunPosition: Object.freeze({ ...snapshot.sunPosition }) });
}

export function resolveReplayLighting(events, timeMs, mapId, lightningEvents = null) {
  if (!Array.isArray(events) || !Number.isFinite(timeMs) || timeMs < 0 || typeof mapId !== 'string' || !mapId) return null;
  let selected = null;
  if (Array.isArray(lightningEvents)) {
    let low = 0, high = events.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (events[middle].timeMs <= timeMs) low = middle + 1;
      else high = middle;
    }
    for (let index = low - 1; index >= 0; index--) {
      const event = events[index];
      if (event?.data?.mapId !== mapId) continue;
      const state = createLightingSnapshot(event.data);
      if (state) { selected = { state }; break; }
    }
  } else {
    for (let index = 0; index < events.length; index++) {
      const event = events[index];
      if (event?.type !== 'lighting-state' || !Number.isFinite(event.timeMs) ||
          event.timeMs < 0 || event.timeMs > timeMs || event.data?.mapId !== mapId) continue;
      const state = createLightingSnapshot(event.data);
      if (!state) continue;
      const sequence = Number.isSafeInteger(event.sequence) && event.sequence >= 0 ? event.sequence : index;
      if (!selected || event.timeMs > selected.timeMs ||
          (event.timeMs === selected.timeMs && sequence >= selected.sequence)) {
        selected = { timeMs: event.timeMs, sequence, state };
      }
    }
  }
  if (!selected) return null;
  let lightning = false;
  if (Array.isArray(lightningEvents)) {
    let low = 0, high = lightningEvents.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (lightningEvents[middle].timeMs <= timeMs) low = middle + 1;
      else high = middle;
    }
    for (let index = low - 1; index >= 0 && timeMs - lightningEvents[index].timeMs < 120; index--) {
      if (lightningEvents[index].data?.mapId === mapId) { lightning = true; break; }
    }
  } else {
    lightning = events.some(event => event?.type === 'weather-lightning' &&
      event.data?.mapId === mapId && Number.isFinite(event.timeMs) &&
      event.timeMs >= 0 && event.timeMs <= timeMs && timeMs - event.timeMs < 120);
  }
  return Object.freeze({ ...selected.state, lightning });
}
export function applyLightingSnapshot(snapshot, targets) {
  if (!snapshot || !targets?.scene?.background || !targets?.sun?.color || !targets?.ambient?.color ||
      !targets?.hemisphere?.color || !targets?.hemisphere?.groundColor) return false;
  targets.scene.background.setHex(snapshot.backgroundColor);
  targets.sun.color.setHex(snapshot.sunColor); targets.sun.intensity = snapshot.sunIntensity;
  targets.sun.position.set(snapshot.sunPosition.x, snapshot.sunPosition.y, snapshot.sunPosition.z);
  targets.ambient.color.setHex(snapshot.ambientColor); targets.ambient.intensity = snapshot.ambientIntensity;
  targets.hemisphere.color.setHex(snapshot.hemisphereSkyColor);
  targets.hemisphere.groundColor.setHex(snapshot.hemisphereGroundColor);
  targets.hemisphere.intensity = snapshot.hemisphereIntensity;
  return true;
}
