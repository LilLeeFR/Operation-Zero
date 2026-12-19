const cleanId = value => typeof value === 'string' ? value.trim().slice(0, 80) : '';
const safeDamage = value => Number.isFinite(Number(value)) ? Math.max(0, Math.min(100000, Number(value))) : 0;
const cleanWeapon = value => typeof value === 'string' ? value.trim().slice(0, 48) : '';

export const DAMAGE_ATTRIBUTION_WINDOW_MS = 12000;
export const DAMAGE_ASSIST_MINIMUM = 20;

/**
 * Tracks recent damage contributions for match actors. This is attribution only:
 * it does not change damage, health, scoring, or match rules.
 */
export class DamageAttributionLedger {
  constructor({ windowMs = DAMAGE_ATTRIBUTION_WINDOW_MS, assistMinimum = DAMAGE_ASSIST_MINIMUM, maxContributors = 8, clock = () => Date.now() } = {}) {
    this.windowMs = Math.max(1000, Math.min(60000, Number.isFinite(Number(windowMs)) ? Number(windowMs) : DAMAGE_ATTRIBUTION_WINDOW_MS));
    this.assistMinimum = Math.max(0, Math.min(100000, Number.isFinite(Number(assistMinimum)) ? Number(assistMinimum) : DAMAGE_ASSIST_MINIMUM));
    this.maxContributors = Math.max(1, Math.min(16, Math.floor(Number(maxContributors) || 8)));
    this.clock = typeof clock === 'function' ? clock : () => Date.now();
    this.targets = new Map();
  }

  recordDamage(targetId, actorId, damage, metadata = {}) {
    const target = cleanId(targetId);
    const actor = cleanId(actorId);
    const amount = safeDamage(damage);
    if (!target || !actor || target === actor || amount <= 0) return false;
    const now = Number(this.clock());
    if (!Number.isFinite(now)) return false;
    let contributors = this.targets.get(target);
    if (!contributors) { contributors = new Map(); this.targets.set(target, contributors); }
    let entry = contributors.get(actor);
    if (!entry) {
      entry = { actorId: actor, damage: 0, hits: 0, headshots: 0, firstHitAt: now, lastHitAt: now, weaponId: '' };
      contributors.set(actor, entry);
    }
    entry.damage = Math.min(1000000, entry.damage + amount);
    entry.hits = Math.min(100000, entry.hits + 1);
    if (metadata.headshot === true) entry.headshots = Math.min(100000, entry.headshots + 1);
    entry.lastHitAt = now;
    const weaponId = cleanWeapon(metadata.weaponId);
    if (weaponId) entry.weaponId = weaponId;
    if (contributors.size > this.maxContributors) {
      const oldest = [...contributors.values()].sort((a, b) => a.lastHitAt - b.lastHitAt)[0];
      if (oldest) contributors.delete(oldest.actorId);
    }
    return true;
  }

  resolveElimination(targetId, killerId = '') {
    const target = cleanId(targetId);
    if (!target) return null;
    const now = Number(this.clock());
    const contributors = this.targets.get(target);
    this.targets.delete(target);
    if (!contributors) return { targetId: target, killerId: cleanId(killerId) || null, assists: [], contributions: [], totalDamage: 0 };
    const active = [...contributors.values()]
      .filter(item => Number.isFinite(now) && now - item.lastHitAt <= this.windowMs)
      .sort((a, b) => b.damage - a.damage || b.lastHitAt - a.lastHitAt)
      .map(item => ({ ...item }));
    const killer = cleanId(killerId) || active[0]?.actorId || null;
    const assists = active.filter(item => item.actorId !== killer && item.damage >= this.assistMinimum)
      .map(item => ({ actorId: item.actorId, damage: item.damage, hits: item.hits, headshots: item.headshots, weaponId: item.weaponId || null }));
    return {
      targetId: target,
      killerId: killer,
      assists,
      contributions: active.map(item => ({ actorId: item.actorId, damage: item.damage, hits: item.hits, headshots: item.headshots, weaponId: item.weaponId || null })),
      totalDamage: active.reduce((sum, item) => sum + item.damage, 0),
    };
  }

  clearTarget(targetId) { return this.targets.delete(cleanId(targetId)); }
  reset() { this.targets.clear(); }
  snapshot() {
    return [...this.targets.entries()].map(([targetId, contributors]) => ({
      targetId,
      contributors: [...contributors.values()].map(item => ({ ...item })),
    }));
  }
}
