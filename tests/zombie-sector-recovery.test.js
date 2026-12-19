import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ZombieSectorBossEncounter, recordZombieMatch } from '../zombie-progression.js';

test('Archive recovery can only be claimed after boss defeat and only once', () => {
  const encounter = new ZombieSectorBossEncounter();
  assert.equal(encounter.claimRecovery(), false);
  encounter.start({ wave: 10, sectorControlled: true });
  assert.equal(encounter.claimRecovery(), false);
  assert.equal(encounter.defeatBoss().status, 'secured');
  assert.deepEqual(encounter.claimRecovery(), { reward: 1800, status: 'recovered' });
  assert.equal(encounter.claimRecovery(), false);
});

test('boss recovery claims and points persist in run and modifier career totals', () => {
  const save = { profile: {} };
  const record = recordZombieMatch(save, { modifierId: 'standard', bossRecoveryClaims: 1, bossRecoveryPoints: 1800 });
  assert.equal(record.bossRecoveryClaims, 1);
  assert.equal(record.bossRecoveryPoints, 1800);
  assert.equal(save.profile.zombieCareerTotals.bossRecoveryClaims, 1);
  assert.equal(save.profile.zombieCareerTotals.bossRecoveryPoints, 1800);
  assert.equal(save.profile.zombieModifierStats.standard.bossRecoveryPoints, 1800);
});

test('the playable Annex reveals and accepts the post-boss recovery interaction', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /RESTORE ANNEX SYSTEMS/);
  assert.match(range, /zombieSectorBossEncounter\.claimRecovery\(\)/);
  assert.match(range, /zombieRecoveryObject\.screen\.visible = unlocked/);
  assert.match(range, /annex-boss-recovery/);
});
