import test from 'node:test';
import assert from 'node:assert/strict';
import { ZOMBIE_ANNEX_OPERATION_VARIANTS, ZombieAnnexMissionSystem, recordZombieMatch } from '../zombie-progression.js';

test('Annex operation board exposes distinct, validated mission variants', () => {
  const ids = ZOMBIE_ANNEX_OPERATION_VARIANTS.map(item => item.id);
  assert.deepEqual(ids, ['standard', 'rapid-response', 'high-pressure', 'containment']);
  assert.equal(new Set(ids).size, ids.length);
  for (const item of ZOMBIE_ANNEX_OPERATION_VARIANTS) {
    assert.ok(item.name.length > 5);
    assert.ok(item.description.length > 10);
    assert.ok(item.targetMultiplier > 0);
    assert.ok(item.holdMultiplier > 0);
    assert.ok(item.rewardMultiplier > 0);
  }
});

test('selected Annex variants change real objective targets and rewards', () => {
  const standard = new ZombieAnnexMissionSystem();
  const pressure = new ZombieAnnexMissionSystem();
  const quick = new ZombieAnnexMissionSystem();
  const baseline = standard.acceptNext(0, 'standard').mission;
  const hard = pressure.acceptNext(0, 'high-pressure').mission;
  const fast = quick.acceptNext(0, 'rapid-response').mission;
  assert.equal(baseline.event, 'kill');
  assert.ok(hard.target > baseline.target);
  assert.ok(hard.reward > baseline.reward);
  assert.ok(fast.target < baseline.target);
  assert.ok(fast.reward < baseline.reward);
  assert.equal(pressure.acceptNext(0, 'rapid-response'), false, 'an active operation cannot be replaced');
});

test('hold-focused variant changes the hold duration while retaining elite cycle scaling', () => {
  const system = new ZombieAnnexMissionSystem();
  for (let i = 0; i < 3; i++) {
    const mission = system.acceptNext(0, 'standard').mission;
    if (mission.event === 'kill') for (let k = 0; k < mission.target; k++) system.registerKill();
    else if (mission.event === 'hold') system.update(mission.target, { insideAnnex: true });
    else system.registerUpgrade(mission.target);
  }
  const base = system.acceptNext(0, 'standard').mission;
  const second = new ZombieAnnexMissionSystem();
  for (let i = 0; i < 3; i++) {
    const mission = second.acceptNext(0, 'standard').mission;
    if (mission.event === 'kill') for (let k = 0; k < mission.target; k++) second.registerKill();
    else if (mission.event === 'hold') second.update(mission.target, { insideAnnex: true });
    else second.registerUpgrade(mission.target);
  }
  const eliteHold = second.acceptNext(0, 'containment').mission;
  assert.equal(base.event, 'hold');
  assert.equal(eliteHold.event, 'hold');
  assert.ok(eliteHold.target > base.target);
  assert.equal(eliteHold.variantId, 'containment');
});

test('operation variant completion totals persist in match history and career records', () => {
  const system = new ZombieAnnexMissionSystem();
  const accepted = system.acceptNext(0, 'high-pressure');
  for (let i = 0; i < accepted.mission.target; i++) system.registerKill();
  assert.deepEqual(system.snapshot().variantRuns, { 'high-pressure': 1 });
  const save = { profile: {} };
  const record = recordZombieMatch(save, { annexMissionsCompleted: 1, annexMissionVariants: system.snapshot().variantRuns });
  assert.equal(record.annexMissionVariants['high-pressure'], 1);
  assert.equal(save.profile.zombieCareerTotals.annexMissionVariants['high-pressure'], 1);
  const second = recordZombieMatch(save, { annexMissionVariants: { standard: 2, 'high-pressure': 1, invalid: 99 } });
  assert.deepEqual(second.annexMissionVariants, { standard: 2, 'high-pressure': 1 });
  assert.equal(save.profile.zombieCareerTotals.annexMissionVariants.standard, 2);
  assert.equal(save.profile.zombieCareerTotals.annexMissionVariants['high-pressure'], 2);
});
