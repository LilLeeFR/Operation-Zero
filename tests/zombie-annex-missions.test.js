import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ZombieAnnexMissionSystem, recordZombieMatch } from '../zombie-progression.js';

test('Annex breach sweep completes after ten Annex kills and awards its mission reward once', () => {
  const missions = new ZombieAnnexMissionSystem();
  const accepted = missions.acceptNext();
  assert.equal(accepted.mission.id, 'annex-breach-sweep');
  for (let i = 0; i < 9; i++) assert.equal(missions.registerKill().completed, false);
  const result = missions.registerKill();
  assert.equal(result.reward, 1200);
  assert.equal(missions.registerKill(), false);
  assert.equal(missions.snapshot().completedCount, 1);
});

test('Annex hold mission advances only while inside and upgrade mission grants one-time mastery', () => {
  const missions = new ZombieAnnexMissionSystem();
  missions.acceptNext();
  for (let i = 0; i < 10; i++) missions.registerKill();
  missions.acceptNext();
  assert.equal(missions.update(30, { insideAnnex: false }), false);
  assert.equal(missions.update(20, { insideAnnex: true }).progress, 20);
  assert.equal(missions.update(25, { insideAnnex: true }).reward, 1500);
  missions.acceptNext(0);
  assert.equal(missions.registerUpgrade(1).completed, false);
  const result = missions.registerUpgrade(2);
  assert.equal(result.reward, 1800);
  assert.equal(result.masteryReward, 2500);
  assert.equal(result.mastery, true);
  const elite = missions.acceptNext();
  assert.equal(elite.accepted, true);
  assert.equal(elite.mission.elite, true);
  assert.equal(elite.mission.cycle, 2);
});

test('Annex mission rewards and mastery are saved to run, modifier and lifetime career totals', () => {
  const save = { profile: {} };
  const record = recordZombieMatch(save, { modifierId: 'nightmare', annexMissionsCompleted: 3, annexMissionPoints: 4500, annexMasteryRewards: 2500 });
  assert.equal(record.annexMissionsCompleted, 3);
  assert.equal(save.profile.zombieModifierStats.nightmare.annexMissionPoints, 4500);
  assert.equal(save.profile.zombieModifierStats.nightmare.annexMasteryRewards, 2500);
  assert.equal(save.profile.zombieCareerTotals.annexMissionsCompleted, 3);
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /zombieAnnexMissions\.registerKill\(\)/);
  assert.match(range, /zombieAnnexMissions\.update\(dt, \{ insideAnnex:/);
  assert.match(range, /completeAnnexMission/);
});
