import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ZombieSectorBossEncounter, ZOMBIE_SECTOR_BOSS } from '../zombie-progression.js';

test('Records Annex boss remains gated until sector control and wave ten', () => {
  const encounter = new ZombieSectorBossEncounter();
  assert.equal(encounter.start({ wave: 10, sectorControlled: false }), false);
  assert.equal(encounter.start({ wave: 9, sectorControlled: true }), false);
  assert.equal(encounter.start({ wave: 10, sectorControlled: true }).status, 'active');
});

test('Annex lockdown pressures players outside the sector and ends on boss defeat', () => {
  const encounter = new ZombieSectorBossEncounter();
  encounter.start({ wave: 10, sectorControlled: true });
  assert.equal(encounter.update(.25, { playerInSector: false, bossAlive: true }).damage, ZOMBIE_SECTOR_BOSS.lockdownDamage);
  assert.equal(encounter.update(.25, { playerInSector: true, bossAlive: true }).damage, 0);
  assert.equal(encounter.defeatBoss().reward, ZOMBIE_SECTOR_BOSS.reward);
  assert.equal(encounter.snapshot().status, 'secured');
  assert.equal(encounter.defeatBoss(), false);
});

test('lockdown timeout is a real breach state and range spawns the sector boss', () => {
  const encounter = new ZombieSectorBossEncounter();
  encounter.start({ wave: 10, sectorControlled: true });
  for (let i = 0; i < 141; i++) encounter.update(.25, { playerInSector: true, bossAlive: true });
  assert.equal(encounter.snapshot().status, 'breached');
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /id: 'annex-sector-boss'/);
  assert.match(range, /spawnZombie\(\{ id: 'annex-sector-boss'/);
  assert.match(range, /zombieSectorBossEncounter\.defeatBoss\(\)/);
  assert.match(range, /LOCKDOWN EXPOSURE/);
});
