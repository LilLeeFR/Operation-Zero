const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export const ZOMBIE_WAVE_CONFIG = Object.freeze({
  firstWaveCount: 6,
  additionalPerWave: 2,
  spawnInterval: 1.25,
  intermission: 8,
  baseHealth: 100,
  healthPerWave: 15,
  baseSpeed: 1.85,
  speedPerWave: 0.075,
  maxSpeed: 3.35,
  baseDamage: 12,
  damagePerWave: 1.35,
  maxDamage: 28,
  baseAliveLimit: 6,
  additionalAliveEveryTwoWaves: 1,
  maxAlive: 12,
});

export class ZombieWaveSystem {
  constructor(config = {}) {
    this.config = { ...ZOMBIE_WAVE_CONFIG, ...config };
    this.wave = 1;
    this.phase = 'ready';
    this.pending = 0;
    this.active = 0;
    this.totalKills = 0;
    this.waveKills = 0;
    this.spawnedThisWave = 0;
    this.spawnRemaining = 0;
    this.intermissionRemaining = 0;
    this.ended = false;
  }

  start() {
    if (this.phase !== 'ready') return this.snapshot();
    this.phase = 'spawning';
    this.pending = this.countForWave(this.wave);
    this.spawnRemaining = 0;
    this.waveKills = 0;
    this.spawnedThisWave = 0;
    return this.snapshot();
  }

  countForWave(wave = this.wave) {
    return this.config.firstWaveCount + Math.max(0, wave - 1) * this.config.additionalPerWave;
  }

  aliveLimitForWave(wave = this.wave) {
    return Math.min(this.config.maxAlive,
      this.config.baseAliveLimit + Math.floor(Math.max(0, wave - 1) / 2) * this.config.additionalAliveEveryTwoWaves);
  }

  statsForWave(wave = this.wave) {
    return {
      health: this.config.baseHealth + (wave - 1) * this.config.healthPerWave,
      speed: Math.min(this.config.maxSpeed, this.config.baseSpeed + (wave - 1) * this.config.speedPerWave),
      damage: Math.min(this.config.maxDamage, this.config.baseDamage + (wave - 1) * this.config.damagePerWave),
    };
  }

  update(deltaSeconds) {
    if (this.ended || this.phase === 'ready' || this.phase === 'complete') return [];
    const dt = clamp(Number(deltaSeconds) || 0, 0, 0.25);
    const events = [];
    if (this.phase === 'intermission') {
      this.intermissionRemaining = Math.max(0, this.intermissionRemaining - dt);
      if (this.intermissionRemaining <= 1e-6) {
        this.intermissionRemaining = 0;
        this.wave++;
        this.phase = 'spawning';
        this.pending = this.countForWave(this.wave);
        this.waveKills = 0;
        this.spawnedThisWave = 0;
        this.spawnRemaining = 0;
        events.push({ type: 'wave-start', wave: this.wave, count: this.pending });
      }
      return events;
    }
    this.spawnRemaining = Math.max(0, this.spawnRemaining - dt);
    if (this.phase === 'spawning' && this.pending > 0 && this.active < this.aliveLimitForWave() && this.spawnRemaining <= 0) {
      const index = this.spawnedThisWave++;
      this.pending--;
      this.active++;
      this.spawnRemaining = this.config.spawnInterval;
      events.push({ type: 'spawn', id: `zombie-${this.wave}-${index + 1}`, wave: this.wave, index, stats: this.statsForWave() });
    }
    if (this.phase === 'spawning' && this.pending === 0 && this.active === 0) {
      this.phase = 'intermission';
      this.intermissionRemaining = this.config.intermission;
      events.push({ type: 'wave-clear', wave: this.wave, kills: this.waveKills, nextWaveIn: this.intermissionRemaining });
    }
    return events;
  }

  registerKill() {
    if (this.ended || this.active <= 0) return false;
    this.active--;
    this.totalKills++;
    this.waveKills++;
    return true;
  }

  end() {
    this.ended = true;
    this.phase = 'complete';
    this.pending = 0;
    this.intermissionRemaining = 0;
    return this.snapshot();
  }

  snapshot() {
    return {
      wave: this.wave,
      phase: this.phase,
      pending: this.pending,
      active: this.active,
      totalKills: this.totalKills,
      waveKills: this.waveKills,
      spawnedThisWave: this.spawnedThisWave,
      intermissionRemaining: this.intermissionRemaining,
      aliveLimit: this.aliveLimitForWave(),
      stats: this.statsForWave(),
      ended: this.ended,
    };
  }
}
