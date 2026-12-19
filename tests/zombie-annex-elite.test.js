import test from 'node:test';
import assert from 'node:assert/strict';
import { ZombieAnnexMissionSystem, recordZombieMatch } from '../zombie-progression.js';

function completeMission(system, upgradeCount = 0) {
  const accepted = system.activeId ? { accepted: true, mission: system.activeMission } : system.acceptNext(upgradeCount);
  assert.ok(accepted && accepted.accepted, 'next mission should be available');
  const mission = accepted.mission;
  let result;
  if (mission.event === 'kill') {
    for (let i = 0; i < mission.target; i++) result = system.registerKill();
  } else if (mission.event === 'hold') {
    result = system.update(mission.target, { insideAnnex: true });
  } else {
    result = system.registerUpgrade(mission.target);
  }
  assert.equal(result.completed, true);
  return result;
}

test('Annex mission rotations remain available and scale targets and rewards each cycle', () => {
  const system = new ZombieAnnexMissionSystem();
  for (let i = 0; i < 3; i++) completeMission(system);
  assert.equal(system.missionsCompleted, 3);
  assert.equal(system.cyclesCompleted, 0);
  const elite = system.acceptNext();
  assert.equal(elite.accepted, true);
  assert.equal(elite.mission.cycle, 2);
  assert.equal(elite.mission.elite, true);
  assert.equal(elite.mission.target, 12);
  assert.equal(elite.mission.reward, 1440);
  for (let i = 0; i < 2; i++) completeMission(system);
  const eliteFinish = completeMission(system);
  assert.equal(eliteFinish.eliteCycleComplete, true);
  assert.equal(system.cyclesCompleted, 1);
  assert.equal(system.missionsCompleted, 6);
  assert.equal(system.cyclesCompleted, 1);
  system.acceptNext();
  assert.equal(system.cyclesCompleted, 1, 'starting another elite rotation must not award a second completion');
});

test('Containment Crest mastery unlocks once and is persisted to the player profile', () => {
  const system = new ZombieAnnexMissionSystem();
  let result;
  for (let i = 0; i < 3; i++) result = completeMission(system);
  assert.equal(result.mastery, true);
  assert.equal(result.masteryReward, 2500);
  assert.equal(system.snapshot().cosmeticUnlocked, true);
  const save = { profile: {} };
  const first = recordZombieMatch(save, { annexMasteryCosmetics: 1 });
  const second = recordZombieMatch(save, { annexMasteryCosmetics: 1 });
  assert.equal(first.annexMasteryCosmetics, 1);
  assert.equal(second.annexMasteryCosmetics, 0);
  assert.equal(save.profile.zombieContainmentCrestUnlocked, true);
  assert.equal(save.profile.zombieCareerTotals.annexMasteryCosmetics, 1);
});

test('career records retain cumulative mission and completed elite-rotation totals', () => {
  const system = new ZombieAnnexMissionSystem();
  for (let i = 0; i < 3; i++) completeMission(system);
  system.acceptNext();
  for (let i = 0; i < 3; i++) completeMission(system);
  const save = { profile: {} };
  const record = recordZombieMatch(save, {
    annexMissionsCompleted: system.missionsCompleted,
    annexMissionPoints: system.totalReward,
    annexEliteCycles: system.cyclesCompleted,
    annexElitePoints: system.elitePoints,
  });
  assert.equal(record.annexMissionsCompleted, 6);
  assert.equal(record.annexEliteCycles, 1);
  assert.ok(record.annexElitePoints > 0);
  assert.equal(save.profile.zombieCareerTotals.annexMissionsCompleted, 6);
  assert.equal(save.profile.zombieCareerTotals.annexEliteCycles, 1);
});
