import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ZombieProgressionSystem, ZOMBIE_SECTOR_OBJECTIVES, ZOMBIE_SECTOR_DEFENSE, recordZombieMatch } from '../zombie-progression.js';

function openedAnnex() {
  const system = new ZombieProgressionSystem({ startingPoints: 1800 });
  assert.ok(system.unlockRoute('north-gate'));
  return system;
}

test('Records Annex objectives stay locked until Research Wing access is purchased', () => {
  const system = new ZombieProgressionSystem({ startingPoints: 0 });
  assert.equal(system.nearestInteractable(ZOMBIE_SECTOR_OBJECTIVES[0].position, 5.8), null);
  assert.equal(system.completeSectorObjective('restore-archive-relay'), false);
});

test('restoring the archive relay starts a timed defense and awards its objective once', () => {
  const system = openedAnnex();
  const first = system.completeSectorObjective('restore-archive-relay');
  assert.equal(first.reward, 450);
  assert.equal(system.completeSectorObjective('restore-archive-relay'), false);
  assert.equal(system.startSectorDefense().status, 'active');
  assert.equal(system.completeSectorObjective('recover-archive-index'), false);
});

test('relay defense pauses outside its radius and nearby hostiles slow progress', () => {
  const system = openedAnnex();
  system.completeSectorObjective('restore-archive-relay');
  system.startSectorDefense();
  const before = system.getSectorDefenseSnapshot().remaining;
  system.updateSectorDefense(10, { playerInZone: false });
  assert.equal(system.getSectorDefenseSnapshot().remaining, before);
  system.updateSectorDefense(10, { playerInZone: true, hostilesNearby: 3 });
  assert.ok(system.getSectorDefenseSnapshot().remaining < before);
  assert.ok(system.getSectorDefenseSnapshot().remaining > before - 10);
});

test('successful defense unlocks the archive index and full completion grants sector control once', () => {
  const system = openedAnnex();
  system.completeSectorObjective('restore-archive-relay');
  system.startSectorDefense();
  for (let i = 0; i < 200; i++) system.updateSectorDefense(.25, { playerInZone: true });
  assert.equal(system.getSectorDefenseSnapshot().status, 'secured');
  assert.equal(system.sectorDefenseWins, 1);
  const second = system.nearestInteractable(ZOMBIE_SECTOR_OBJECTIVES[1].position, 5.8);
  assert.equal(second.id, 'recover-archive-index');
  const result = system.completeSectorObjective(second.id);
  assert.equal(result.sectorControlled, true);
  assert.equal(system.sectorsControlled, 1);
  assert.equal(system.sectorControlPoints, ZOMBIE_SECTOR_DEFENSE.controlReward);
  assert.equal(system.completeSectorObjective(second.id), false);
});

test('sector objective, defense and control totals persist in run and modifier career records', () => {
  const save = { profile: {}, zombieMatchHistory: [] };
  const record = recordZombieMatch(save, { modifierId: 'nightmare', sectorObjectivesCompleted: 2, sectorDefenseWins: 1, sectorsControlled: 1, sectorControlPoints: 1500 });
  assert.equal(record.sectorObjectivesCompleted, 2);
  assert.equal(save.profile.zombieModifierStats.nightmare.sectorDefenseWins, 1);
  assert.equal(save.profile.zombieModifierStats.nightmare.sectorsControlled, 1);
  assert.equal(save.profile.zombieModifierStats.nightmare.sectorControlPoints, 1500);
  assert.equal(save.profile.zombieCareerTotals.sectorsControlled, 1);
});

test('live Zombies arena renders and wires Annex objectives and timed defense', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /zombieObjectiveObjects\.set/);
  assert.match(range, /item\.type === 'sector-objective'/);
  assert.match(range, /updateSectorDefense\(dt/);
  assert.match(range, /DEFEND ARCHIVE RELAY/);
  assert.match(range, /sectorObjectivesCompleted: runProgress/);
});
