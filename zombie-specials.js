export const ZOMBIE_ARCHETYPES = Object.freeze({
  regular: Object.freeze({ id: 'regular', name: 'CONTAINMENT INFECTED', health: 1, speed: 1, damage: 1, scale: 1, attackCooldown: 1.15, bonusPoints: 0 }),
  runner: Object.freeze({ id: 'runner', name: 'RUNNER', health: 0.72, speed: 1.48, damage: 0.82, scale: 0.88, attackCooldown: 1.05, bonusPoints: 75 }),
  brute: Object.freeze({ id: 'brute', name: 'BRUTE', health: 2.35, speed: 0.66, damage: 1.7, scale: 1.32, attackCooldown: 2.05, bonusPoints: 150 }),
  screamer: Object.freeze({ id: 'screamer', name: 'SCREAMER', health: 1.35, speed: 0.88, damage: 0.9, scale: 1.08, attackCooldown: 1.25, bonusPoints: 125 }),
  boss: Object.freeze({ id: 'boss', name: 'THE WARDEN', health: 6, speed: 0.82, damage: 2.1, scale: 1.72, attackCooldown: 2.6, bonusPoints: 1000 }),
});

export const ZOMBIE_BOSS_PHASES = Object.freeze([
  Object.freeze({ phase: 1, threshold: 1, label: 'PHASE I · PURSUIT', speed: 1, radius: 4.4, damage: 18, warning: 1.5, cooldown: 5.8 }),
  Object.freeze({ phase: 2, threshold: 0.66, label: 'PHASE II · OVERLOAD', speed: 1.18, radius: 5.2, damage: 23, warning: 1.25, cooldown: 5.1 }),
  Object.freeze({ phase: 3, threshold: 0.33, label: 'PHASE III · CRITICAL', speed: 1.32, radius: 6.1, damage: 28, warning: 1.05, cooldown: 4.5 }),
]);

export function getZombieSpawnProfile(wave, index, count, stats) {
  let archetype = 'regular';
  if (wave >= 5 && wave % 5 === 0 && index === count - 1) archetype = 'boss';
  else if (wave >= 6 && index > 0 && index % 7 === 0) archetype = 'screamer';
  else if (wave >= 4 && index > 0 && index % 5 === 0) archetype = 'brute';
  else if (wave >= 3 && index > 0 && index % 3 === 0) archetype = 'runner';
  const definition = ZOMBIE_ARCHETYPES[archetype];
  const waveStats = stats || { health: 100, speed: 1.85, damage: 12 };
  return Object.freeze({
    ...definition,
    maxHealth: Math.max(1, Math.round(waveStats.health * definition.health)),
    speed: Math.min(archetype === 'runner' ? 4.8 : 4.2, waveStats.speed * definition.speed),
    damage: Math.min(45, Math.round(waveStats.damage * definition.damage)),
    attackCooldown: definition.attackCooldown,
  });
}

export function getZombieBossPhase(health, maxHealth) {
  const ratio = maxHealth > 0 ? Math.max(0, health / maxHealth) : 0;
  if (ratio <= ZOMBIE_BOSS_PHASES[2].threshold) return ZOMBIE_BOSS_PHASES[2];
  if (ratio <= ZOMBIE_BOSS_PHASES[1].threshold) return ZOMBIE_BOSS_PHASES[1];
  return ZOMBIE_BOSS_PHASES[0];
}

export class ZombieBossController {
  constructor(maxHealth) {
    this.maxHealth = Math.max(1, Number(maxHealth) || 1);
    this.phase = 1;
    this.cooldown = 3.2;
    this.warningRemaining = 0;
    this.warningDuration = 0;
    this.warningPhase = 0;
    this.warningRadius = 0;
  }

  update(deltaSeconds, health, distance) {
    const dt = Math.max(0, Math.min(.25, Number(deltaSeconds) || 0));
    const current = getZombieBossPhase(health, this.maxHealth);
    const events = [];
    if (current.phase !== this.phase) {
      this.phase = current.phase;
      if (this.warningRemaining > 0) {
        this.warningRemaining = Math.min(this.warningRemaining, current.warning);
        this.warningDuration = current.warning;
        this.warningRadius = current.radius;
        this.warningPhase = current.phase;
      }
      events.push({ type: 'phase-change', phase: current.phase, label: current.label });
    }
    if (this.warningRemaining > 0) {
      this.warningRemaining = Math.max(0, this.warningRemaining - dt);
      if (this.warningRemaining <= 1e-6) {
        this.warningRemaining = 0;
        events.push({ type: 'slam', hit: Number(distance) <= current.radius, radius: current.radius, damage: current.damage, phase: current.phase });
        this.cooldown = current.cooldown;
      }
    } else {
      this.cooldown = Math.max(0, this.cooldown - dt);
      if (this.cooldown <= 0) {
        this.warningRemaining = current.warning;
        this.warningDuration = current.warning;
        this.warningPhase = current.phase;
        this.warningRadius = current.radius;
        events.push({ type: 'warning', phase: current.phase, label: current.label, duration: current.warning, radius: current.radius });
      }
    }
    return events;
  }

  snapshot() {
    const phase = ZOMBIE_BOSS_PHASES[this.phase - 1];
    return { phase: this.phase, label: phase.label, warningRemaining: this.warningRemaining, warningDuration: this.warningDuration, warningRadius: this.warningRadius };
  }
}
