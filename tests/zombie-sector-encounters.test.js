import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { getZombieSectorEncounter, ZOMBIE_SECTOR_ENCOUNTERS } from '../zombie-progression.js';

test('Records Annex breach begins at wave five only after Research Wing access is unlocked', () => {
  assert.equal(getZombieSectorEncounter('records-annex', 4, ['north-gate']), null);
  assert.equal(getZombieSectorEncounter('records-annex', 5, []), null);
  const encounter = getZombieSectorEncounter('records-annex', 5, ['north-gate']);
  assert.equal(encounter.name, 'ARCHIVE BREACH');
  assert.equal(encounter.firstWave, 5);
});

test('Annex encounter defines distinct spawn points and stronger hostile parameters', () => {
  const encounter = ZOMBIE_SECTOR_ENCOUNTERS[0];
  assert.equal(encounter.spawnPoints.length, 4);
  assert.ok(encounter.healthMultiplier > 1);
  assert.ok(encounter.speedMultiplier > 1);
  assert.ok(encounter.damageMultiplier > 1);
  assert.ok(encounter.spawnPoints.every(point => point.z < -20));
});

test('Annex gas hazard has bounded damage and a timed exposure interval', () => {
  const hazard = ZOMBIE_SECTOR_ENCOUNTERS[0].hazard;
  assert.ok(hazard.radius > 0);
  assert.ok(hazard.damage > 0 && hazard.damage <= 20);
  assert.ok(hazard.interval >= 1);
  assert.equal(hazard.center.z, -30);
});

test('the live Zombies loop routes breach waves and applies the sector gas hazard', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /getZombieSectorEncounter\('records-annex', event\.wave/);
  assert.match(range, /useAnnexSpawn/);
  assert.match(range, /sectorEncounter\.healthMultiplier/);
  assert.match(range, /sectorEncounter\.speedMultiplier/);
  assert.match(range, /sectorEncounter\.damageMultiplier/);
  assert.match(range, /zombieSectorHazardCooldown/);
  assert.match(range, /TOXIC ARCHIVE GAS/);
  assert.match(range, /visual\.hazardVisual/);
});
