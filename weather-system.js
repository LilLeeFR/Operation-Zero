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

export class DynamicWeatherSystem {
  constructor({ mapId = 'training', seed = 1, enabled = true, intensity = 1 } = {}) {
    this.mapId = String(mapId);
    this.profile = WEATHER_PROFILES[this.mapId] || ['clear', 'clouds', 'rain', 'fog'];
    this.seed = hashSeed(seed);
    this.enabled = Boolean(enabled);
    this.intensity = clamp(intensity, 0, 1.5);
    this.current = 'clear';
    this.target = 'clear';
    this.transition = 1;
    this.transitionDuration = 1;
    this.elapsed = 0;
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
    const wetTypes = ['rain', 'heavy-rain', 'thunderstorm'];
    const wetness = this.enabled && wetTypes.includes(type) ? (type === 'heavy-rain' || type === 'thunderstorm' ? .9 : .55) * this.intensity * blend : 0;
    const precipitation = type === 'snow' ? .5 * this.intensity * blend : wetTypes.includes(type) ? (type === 'heavy-rain' ? 1 : type === 'thunderstorm' ? .9 : .55) * this.intensity * blend : 0;
    const fog = type === 'fog' ? .018 * this.intensity * blend : type === 'thunderstorm' ? .006 * this.intensity * blend : type === 'rain' || type === 'heavy-rain' ? .002 * this.intensity * blend : 0;
    this.lightningClock += delta;
    const lightning = this.enabled && type === 'thunderstorm' && this.lightningClock >= 7.5;
    if (lightning) this.lightningClock = 0;
    return { mapId: this.mapId, current: this.current, target: this.target, type, blend, intensity: this.intensity, wetness, precipitation, fog, lightning, enabled: this.enabled, indoor: this.profile.length === 1 };
  }

  snapshot() {
    const blend = this.transition;
    return { type: blend >= 1 ? this.target : blend < .5 ? this.current : this.target, current: this.current, target: this.target, blend, intensity: this.intensity, enabled: this.enabled };
  }
}
