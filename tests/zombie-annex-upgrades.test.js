import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ZombieAnnexRecoverySystem, recordZombieMatch } from '../zombie-progression.js';

test('Annex recovery upgrades are purchased once and change live combat modifiers', () => {
  const system = new ZombieAnnexRecoverySystem();
  assert.equal(system.purchaseUpgrade('annex-gas-filtration', 1199), false);
  assert.equal(system.purchaseUpgrade('annex-gas-filtration', 1200).id, 'annex-gas-filtration');
  assert.equal(system.gasDamageMultiplier, .5);
  assert.equal(system.purchaseUpgrade('annex-gas-filtration', 5000), false);
  system.purchaseUpgrade('annex-security-grid', 1800);
  assert.equal(system.annexKillBonus, 50);
});

test('three repeatable Annex recovery contracts each require eight Annex eliminations', () => {
  const system = new ZombieAnnexRecoverySystem();
  for (let run = 0; run < 3; run++) {
    assert.ok(system.acceptContract());
    for (let kill = 0; kill < 7; kill++) assert.equal(system.registerAnnexKill().completed, false);
    const result = system.registerAnnexKill();
    assert.equal(result.completed, true);
    assert.equal(result.reward, 900);
  }
  assert.equal(system.acceptContract(), false);
  assert.equal(system.contract.rewardPoints, 2700);
});

test('Annex upgrade and contract career totals persist and gameplay applies their effects', () => {
  const save = { profile: {} };
  const record = recordZombieMatch(save, { modifierId: 'standard', annexUpgradesPurchased: 2, annexContractsCompleted: 3, annexContractPoints: 2700 });
  assert.equal(record.annexUpgradesPurchased, 2);
  assert.equal(save.profile.zombieCareerTotals.annexContractsCompleted, 3);
  assert.equal(save.profile.zombieModifierStats.standard.annexContractPoints, 2700);
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /zombieAnnexRecovery\.gasDamageMultiplier/);
  assert.match(range, /zombieAnnexRecovery\.annexKillBonus/);
  assert.match(range, /zombieAnnexRecovery\.registerAnnexKill\(\)/);
  assert.match(range, /annex-recovery-contract/);
});
