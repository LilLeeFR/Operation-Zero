import test from 'node:test';
import assert from 'node:assert/strict';
import { WEAPON_CATALOG } from '../weapon-system.js';
import { PRIMARY_WEAPON_IDS, SECONDARY_WEAPON_IDS } from '../loadout-system.js';
import { PROGRESSION_REWARDS, normalizeProgression, xpForLevel } from '../progression-system.js';

test('45 unique weapon profiles are available across primary and secondary slots', () => {
  const ids = WEAPON_CATALOG.map(weapon => weapon.id);
  assert.equal(ids.length, 45);
  assert.equal(new Set(ids).size, 45);
  assert.equal(PRIMARY_WEAPON_IDS.length, 43);
  assert.equal(SECONDARY_WEAPON_IDS.length, 2);
  assert.deepEqual(new Set([...PRIMARY_WEAPON_IDS, ...SECONDARY_WEAPON_IDS]), new Set(ids));
  for (const weapon of WEAPON_CATALOG) {
    assert.ok(weapon.name && weapon.className);
    assert.ok(Number.isInteger(weapon.magazineSize) && weapon.magazineSize > 0);
    assert.ok(Number.isFinite(weapon.startingReserve) && weapon.startingReserve >= 0);
    assert.ok(Number.isFinite(weapon.fireInterval) && weapon.fireInterval > 0);
    assert.ok(Number.isFinite(weapon.reloadDuration) && weapon.reloadDuration > 0);
    assert.ok(Number.isFinite(weapon.aimFov) && weapon.aimFov >= 40 && weapon.aimFov <= 90);
  }
});

test('level progression unlocks every catalog weapon exactly once by level 50', () => {
  const save = { profile: { xp: xpForLevel(50) }, unlockedWeapons: [], unlockedAttachments: [], achievements: [] };
  const result = normalizeProgression(save);
  const ids = WEAPON_CATALOG.map(weapon => weapon.id);
  assert.equal(result.snapshot.level, 50);
  assert.equal(save.unlockedWeapons.length, 45);
  assert.deepEqual(new Set(save.unlockedWeapons), new Set(ids));
  const weaponRewards = PROGRESSION_REWARDS.filter(reward => reward.type === 'weapon');
  assert.equal(weaponRewards.length, 40);
  assert.equal(new Set(weaponRewards.map(reward => reward.id)).size, 40);
  assert.ok(weaponRewards.every(reward => ids.includes(reward.id)));
});
