export const WEATHER_TYPES = Object.freeze(['clear', 'clouds', 'rain', 'heavy-rain', 'fog', 'thunderstorm', 'snow']);
export const WEATHER_PROFILES = Object.freeze({
  training: ['clear'],
  blacksite: ['clear'],
  dustline: ['clear', 'clouds', 'rain', 'fog', 'thunderstorm'],
  quarry: ['clear', 'clouds', 'rain', 'fog', 'thunderstorm', 'snow'],
  floodgate: ['clear', 'clouds', 'rain', 'heavy-rain', 'fog', 'thunderstorm'],
  foundry: ['clear', 'clouds', 'rain', 'fog', 'thunderstorm'],
  overpass: ['clear', 'clouds', 'rain', 'heavy-rain', 'fog', 'thunderstorm'],
  harbor: ['clear', 'clouds', 'rain', 'heavy-rain', 'fog', 'thunderstorm'],
  relay: ['clear', 'clouds', 'rain', 'fog', 'thunderstorm', 'snow'],
  scrapyard: ['clear', 'clouds', 'rain', 'fog', 'thunderstorm'],
  coastline: ['clear', 'clouds', 'rain', 'heavy-rain', 'fog', 'thunderstorm'],
  industrial: ['clear', 'clouds', 'rain', 'heavy-rain', 'fog', 'thunderstorm'],
});

const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));
const hashSeed = value => { let hash = 2166136261; for (const char of String(value)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619); return hash >>> 0; };

const WEATHER_METRICS = Object.freeze({
  clear: { wetness: 0, precipitation: 0, fog: 0, cloudiness: 0 },
  clouds: { wetness: 0, precipitation: 0, fog: 0, cloudiness: .42 },
  rain: { wetness: .55, precipitation: .55, fog: .002, cloudiness: .28 },
  'heavy-rain': { wetness: .9, precipitation: 1, fog: .003, cloudiness: .36 },
  fog: { wetness: 0, precipitation: 0, fog: .018, cloudiness: .55 },
  thunderstorm: { wetness: .9, precipitation: .9, fog: .006, cloudiness: .62 },
  snow: { wetness: .12, precipitation: .5, fog: .003, cloudiness: .24 },
});

export class DynamicWeatherSystem {
  constructor({ mapId = 'training', seed = 1, enabled = true, intensity = 1 } = {}) {
    this.mapId = String(mapId);
    this.profile = WEATHER_PROFILES[this.mapId] || ['clear', 'clouds', 'rain', 'fog'];
    this.seed = hashSeed(seed);
    this.enabled = Boolean(enabled);
    this.intensity = clamp(intensity, 0, 1.5);
    this.initialEnabled = this.enabled;
    this.initialIntensity = this.intensity;
    this.current = 'clear';
    this.target = 'clear';
    this.transition = 1;
    this.transitionDuration = 1;
    this.elapsed = 0;
    this.transitionStartElapsed = 0;
    this.nextChangeAt = this.profile.length > 1 ? 48 : Infinity;
    this.sequence = 0;
    this.lightningClock = 0;
  }

  setEnabled(enabled) {
    const next = Boolean(enabled);
    if (next === this.enabled) return;
    this.enabled = next;
    if (!this.enabled) this.setWeather('clear', 12);
  }

  setIntensity(value) {
    this.intensity = clamp(value, 0, 1.5);
  }

  setWeather(type, duration = 24) {
    if (!this.profile.includes(type)) return false;
    if (type === this.target && this.transition >= 1) return true;
    this.current = this.snapshot().type;
    this.target = type;
    this.transition = 0;
    this.transitionDuration = clamp(duration, 4, 90);
    this.transitionStartElapsed = this.elapsed;
    return true;
  }

  chooseNext() {
    if (!this.enabled || this.profile.length < 2) return;
    this.sequence += 1;
    let value = (this.seed + this.sequence * 2654435761) >>> 0;
    value ^= value << 13; value ^= value >>> 17; value ^= value << 5;
    const candidates = this.profile.filter(type => type !== this.target);
    const next = candidates[value % candidates.length] || 'clear';
    const duration = 18 + (value % 15);
    this.setWeather(next, duration);
    this.nextChangeAt = this.elapsed + 72 + (value % 48);
  }

  update(dt = 0) {
    const delta = clamp(dt, 0, .1);
    this.elapsed += delta;
    if (this.enabled && this.elapsed >= this.nextChangeAt && this.transition >= 1) this.chooseNext();
    if (this.transition < 1) {
      this.transition = clamp(this.transition + delta / this.transitionDuration, 0, 1);
      if (this.transition >= 1) this.current = this.target;
    }
    if (!this.enabled && this.target !== 'clear') this.setWeather('clear', 12);
    const blend = this.transition;
    const type = blend >= 1 ? this.target : (blend < .5 ? this.current : this.target);
    const from = WEATHER_METRICS[this.current] || WEATHER_METRICS.clear;
    const to = WEATHER_METRICS[this.target] || WEATHER_METRICS.clear;
    const mix = key => ((from[key] || 0) + ((to[key] || 0) - (from[key] || 0)) * blend) * (this.enabled ? this.intensity : 0);
    const wetness = mix('wetness');
    const precipitation = mix('precipitation');
    const fog = mix('fog');
    const cloudiness = mix('cloudiness');
    this.lightningClock += delta;
    const lightning = this.enabled && type === 'thunderstorm' && this.lightningClock >= 7.5;
    if (lightning) this.lightningClock = 0;
    return { mapId: this.mapId, current: this.current, target: this.target, type, blend, intensity: this.intensity, wetness, precipitation, fog, cloudiness, lightning, enabled: this.enabled, indoor: this.profile.length === 1 };
  }

  replaySnapshot() {
    return { mapId: this.mapId, current: this.current, target: this.target, transition: this.transition,
      transitionDuration: this.transitionDuration, transitionStartElapsed: this.transitionStartElapsed,
      elapsed: this.elapsed, intensity: this.intensity, enabled: this.enabled };
  }

  resetReplayBaseline() {
    this.current = 'clear';
    this.target = 'clear';
    this.transition = 1;
    this.transitionDuration = 1;
    this.elapsed = 0;
    this.transitionStartElapsed = 0;
    this.intensity = this.initialIntensity;
    this.enabled = this.initialEnabled;
    this.lightningClock = 0;
    this.sequence = 0;
    this.nextChangeAt = this.profile.length > 1 ? 48 : Infinity;
    return this;
  }

  getReplayFrame(lightning = false) {
    const blend = this.transition;
    const type = blend >= 1 ? this.target : blend < .5 ? this.current : this.target;
    const from = WEATHER_METRICS[this.current] || WEATHER_METRICS.clear;
    const to = WEATHER_METRICS[this.target] || WEATHER_METRICS.clear;
    const mix = key => ((from[key] || 0) + ((to[key] || 0) - (from[key] || 0)) * blend) * (this.enabled ? this.intensity : 0);
    return Object.freeze({ mapId: this.mapId, current: this.current, target: this.target, type, blend, intensity: this.intensity,
      wetness: mix('wetness'), precipitation: mix('precipitation'), fog: mix('fog'), cloudiness: mix('cloudiness'),
      lightning, enabled: this.enabled, indoor: this.profile.length === 1 });
  }

  setReplayState(events, timeMs, lightningEvents = null) {
    if (!Array.isArray(events) || !Number.isFinite(timeMs) || timeMs < 0) return false;
    let selected = null;
    let malformedForMap = false;
    if (Array.isArray(lightningEvents)) {
      let low = 0, high = events.length;
      while (low < high) {
        const middle = (low + high) >>> 1;
        if (events[middle].timeMs <= timeMs) low = middle + 1;
        else high = middle;
      }
      for (let index = low - 1; index >= 0; index--) {
        const event = events[index];
        if (event?.data?.mapId !== this.mapId) continue;
        const data = event.data;
        if (!this.profile.includes(data.current) || !this.profile.includes(data.target) ||
            !Number.isFinite(data.transitionDuration) || !Number.isFinite(data.transitionStartElapsed) ||
            !Number.isFinite(data.elapsed) || !Number.isFinite(data.intensity) || typeof data.enabled !== 'boolean') {
          malformedForMap = true;
          continue;
        }
        selected = { event, data, index };
        break;
      }
    } else {
      for (let index = 0; index < events.length; index++) {
        const event = events[index];
        if (event?.type !== 'weather-state' || !Number.isFinite(event.timeMs) ||
            event.timeMs < 0 || event.timeMs > timeMs || event.data?.mapId !== this.mapId) continue;
        const data = event.data;
        if (!this.profile.includes(data.current) || !this.profile.includes(data.target) ||
            !Number.isFinite(data.transitionDuration) || !Number.isFinite(data.transitionStartElapsed) ||
            !Number.isFinite(data.elapsed) || !Number.isFinite(data.intensity) || typeof data.enabled !== 'boolean') {
          malformedForMap = true;
          continue;
        }
        const sequence = Number.isSafeInteger(event.sequence) && event.sequence >= 0 ? event.sequence : index;
        const selectedSequence = selected ? (Number.isSafeInteger(selected.event.sequence) && selected.event.sequence >= 0 ? selected.event.sequence : selected.index) : -1;
        if (!selected || event.timeMs > selected.event.timeMs ||
            (event.timeMs === selected.event.timeMs && sequence >= selectedSequence)) selected = { event, data, index };
      }
    }
    if (!selected) {
      if (malformedForMap) return false;
      this.resetReplayBaseline();
      return this.getReplayFrame(false);
    }
    const data = selected.data;
    this.current = data.current; this.target = data.target;
    this.transitionDuration = clamp(data.transitionDuration, 4, 90);
    this.transitionStartElapsed = Math.max(0, data.transitionStartElapsed);
    this.elapsed = Math.max(0, data.elapsed + (timeMs - selected.event.timeMs) / 1000);
    this.transition = clamp((this.elapsed - this.transitionStartElapsed) / this.transitionDuration, 0, 1);
    this.intensity = clamp(data.intensity, 0, 1.5); this.enabled = data.enabled;
    let lightning = false;
    if (Array.isArray(lightningEvents)) {
      let low = 0, high = lightningEvents.length;
      while (low < high) {
        const middle = (low + high) >>> 1;
        if (lightningEvents[middle].timeMs <= timeMs) low = middle + 1;
        else high = middle;
      }
      for (let index = low - 1; index >= 0 && timeMs - lightningEvents[index].timeMs < 120; index--) {
        if (lightningEvents[index].data?.mapId === this.mapId) { lightning = true; break; }
      }
    } else {
      lightning = events.some(event => event?.type === 'weather-lightning' &&
        event.data?.mapId === this.mapId && Number.isFinite(event.timeMs) &&
        event.timeMs >= 0 && event.timeMs <= timeMs && timeMs - event.timeMs < 120);
    }
    return this.getReplayFrame(lightning);
  }
  snapshot() {
    const blend = this.transition;
    return { type: blend >= 1 ? this.target : blend < .5 ? this.current : this.target, current: this.current, target: this.target, blend, intensity: this.intensity, enabled: this.enabled };
  }
}
