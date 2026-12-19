import test from 'node:test';
import assert from 'node:assert/strict';
import { ZombieAnnexContainmentEventSystem, ZOMBIE_ANNEX_SURGE, recordZombieMatch } from '../zombie-progression.js';

test('Annex containment surges remain gated until sector security and the first wave threshold', () => {
  const events = new ZombieAnnexContainmentEventSystem();
  assert.equal(events.update(1, { wave: 20, sectorSecured: false }).event, null);
  assert.equal(events.update(0, { wave: 7, sectorSecured: true }).status, 'idle');
  const warning = events.update(0, { wave: 8, sectorSecured: true });
  assert.equal(warning.event, 'warning');
  assert.equal(warning.status, 'warning');
  assert.equal(warning.remaining, ZOMBIE_ANNEX_SURGE.warningDuration);
});

test('surge warning transitions to active hazard, damages exposed players and increases hostile pressure', () => {
  const events = new ZombieAnnexContainmentEventSystem();
  events.update(0, { wave: 8, sectorSecured: true });
  const active = events.update(ZOMBIE_ANNEX_SURGE.warningDuration, { wave: 8, sectorSecured: true });
  assert.equal(active.event, 'active');
  assert.equal(active.status, 'active');
  assert.equal(events.hostileSpeedMultiplier, ZOMBIE_ANNEX_SURGE.hostileSpeedMultiplier);
  const first = events.update(0, { wave: 8, sectorSecured: true, playerInHazardZone: true });
  assert.equal(first.damage, ZOMBIE_ANNEX_SURGE.damage);
  const second = events.update(ZOMBIE_ANNEX_SURGE.damageInterval, { wave: 8, sectorSecured: true, playerInHazardZone: true });
  assert.equal(second.damage, ZOMBIE_ANNEX_SURGE.damage);
  assert.equal(events.snapshot().exposureDamage, ZOMBIE_ANNEX_SURGE.damage * 2);
});

test('surge completion awards points, enters cooldown and schedules the next wave interval', () => {
  const events = new ZombieAnnexContainmentEventSystem();
  events.update(0, { wave: 8, sectorSecured: true });
  events.update(ZOMBIE_ANNEX_SURGE.warningDuration, { wave: 8, sectorSecured: true });
  const completed = events.update(ZOMBIE_ANNEX_SURGE.activeDuration, { wave: 8, sectorSecured: true });
  assert.equal(completed.event, 'complete');
  assert.equal(completed.reward, ZOMBIE_ANNEX_SURGE.reward);
  assert.equal(completed.status, 'cooldown');
  assert.equal(completed.surgesCompleted, 1);
  assert.equal(completed.pointsEarned, ZOMBIE_ANNEX_SURGE.reward);
  events.update(ZOMBIE_ANNEX_SURGE.cooldownDuration, { wave: 8, sectorSecured: true });
  assert.equal(events.update(0, { wave: 10, sectorSecured: true }).status, 'idle');
  assert.equal(events.update(0, { wave: 11, sectorSecured: true }).event, 'warning');
});

test('surge completion, exposure and reward totals persist in Zombies career records', () => {
  const save = { profile: {} };
  const record = recordZombieMatch(save, { annexSurgesCompleted: 2, annexSurgeExposureDamage: 21, annexSurgePoints: 2000 });
  assert.equal(record.annexSurgesCompleted, 2);
  assert.equal(save.profile.zombieCareerTotals.annexSurgesCompleted, 2);
  assert.equal(save.profile.zombieCareerTotals.annexSurgeExposureDamage, 21);
  assert.equal(save.profile.zombieCareerTotals.annexSurgePoints, 2000);
  recordZombieMatch(save, { annexSurgesCompleted: 1, annexSurgeExposureDamage: 7, annexSurgePoints: 1000 });
  assert.equal(save.profile.zombieCareerTotals.annexSurgesCompleted, 3);
  assert.equal(save.profile.zombieCareerTotals.annexSurgePoints, 3000);
});

test('live range and HUD integrate the containment surge system', async () => {
  const fs = await import('node:fs');
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="zombies-surge-status"/);
  assert.match(range, /zombieAnnexContainmentEvents\.update/);
  assert.match(range, /zombieAnnexContainmentEvents\.hostileSpeedMultiplier/);
  assert.match(range, /annexSurgesCompleted: zombieAnnexContainmentEvents\.surgesCompleted/);
  assert.match(range, /CONTAINMENT SURGE WARNING/);
});
