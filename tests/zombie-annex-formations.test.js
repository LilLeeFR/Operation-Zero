import test from 'node:test';
import assert from 'node:assert/strict';
import { ZombieAnnexFormationDirector, ZOMBIE_ANNEX_FORMATIONS, recordZombieMatch } from '../zombie-progression.js';

test('surge and operation formations have bounded, distinct hostile profiles', () => {
  assert.equal(ZOMBIE_ANNEX_FORMATIONS['surge-response'].count, 2);
  assert.equal(ZOMBIE_ANNEX_FORMATIONS['operation-sweep'].count, 2);
  for (const formation of Object.values(ZOMBIE_ANNEX_FORMATIONS)) {
    assert.ok(formation.healthMultiplier >= 1 && formation.healthMultiplier <= 1.2);
    assert.ok(formation.speedMultiplier >= 1 && formation.speedMultiplier <= 1.2);
    assert.ok(formation.damageMultiplier >= 1 && formation.damageMultiplier <= 1.2);
    assert.ok(formation.rewardMultiplier > 1);
  }
});

test('formation director prevents duplicate active formations and tracks full clearance', () => {
  const director = new ZombieAnnexFormationDirector();
  const formation = director.trigger('surge-response', 10);
  assert.equal(formation.count, 2);
  assert.equal(director.trigger('surge-response', 10), false, 'same formation cannot spawn twice in one wave');
  assert.equal(director.trigger('operation-sweep', 10), false, 'overlapping formation spawns are capped');
  assert.equal(director.snapshot().pending.length, 1);
  assert.equal(director.update(2.5).length, 1, 'formation appears only after its warning telegraph');
  const first = director.registerElimination(formation.id, 15);
  assert.equal(first.completed, false);
  const second = director.registerElimination(formation.id, 20);
  assert.equal(second.completed, true);
  assert.equal(director.snapshot().formationsCleared, 1);
  assert.equal(director.snapshot().formationHostilesEliminated, 2);
  assert.equal(director.snapshot().bonusPoints, 35);
});

test('cleared formations allow a different event formation and avoid repeated same-wave triggers', () => {
  const director = new ZombieAnnexFormationDirector();
  const surge = director.trigger('surge-response', 12);
  director.update(2.5);
  director.registerElimination(surge.id);
  director.registerElimination(surge.id);
  const operation = director.trigger('operation-sweep', 12);
  assert.ok(operation);
  assert.equal(director.snapshot().pending.length, 1);
  assert.equal(director.update(2.5).length, 1);
  assert.equal(operation.id.includes('operation-sweep'), true);
});

test('formation totals and bonus points persist in Zombies career records', () => {
  const save = { profile: {} };
  recordZombieMatch(save, { annexFormationsTriggered: 2, annexFormationsCleared: 1, annexFormationHostilesEliminated: 2, annexFormationBonusPoints: 35 });
  recordZombieMatch(save, { annexFormationsTriggered: 1, annexFormationsCleared: 1, annexFormationHostilesEliminated: 2, annexFormationBonusPoints: 40 });
  assert.equal(save.profile.zombieCareerTotals.annexFormationsTriggered, 3);
  assert.equal(save.profile.zombieCareerTotals.annexFormationsCleared, 2);
  assert.equal(save.profile.zombieCareerTotals.annexFormationHostilesEliminated, 4);
  assert.equal(save.profile.zombieCareerTotals.annexFormationBonusPoints, 75);
});

test('live Zombies loop spawns event formations and applies their reward multipliers', async () => {
  const fs = await import('node:fs');
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /spawnAnnexFormation\('surge-response'/);
  assert.match(range, /spawnAnnexFormation\('operation-sweep'/);
  assert.match(range, /spawnAnnexFormationHostiles/);
  assert.match(range, /arrival in 2\.5 seconds/);
  assert.match(range, /formationRewardMultiplier/);
  assert.match(range, /zombieAnnexFormations\.registerElimination/);
  assert.match(range, /annexFormationsCleared: zombieAnnexFormations\.formationsCleared/);
});
