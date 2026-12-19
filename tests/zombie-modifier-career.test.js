import test from 'node:test';
import assert from 'node:assert/strict';
import { addZombieModifierXP, calculateZombieModifierXP, recordZombieMatch } from '../zombie-progression.js';

test('modifier XP uses the selected balanced multiplier and rounds down safely', () => {
  assert.equal(calculateZombieModifierXP(101, 'standard'), 101);
  assert.equal(calculateZombieModifierXP(101, 'nightmare'), 151);
  assert.equal(calculateZombieModifierXP(101, 'blitz'), 126);
  assert.equal(calculateZombieModifierXP(-20, 'nightmare'), 0);
  assert.equal(calculateZombieModifierXP(100, 'unknown'), 100);
});

test('career totals are tracked independently for each modifier', () => {
  const save = { profile: {}, zombieMatchHistory: [] };
  const standard = recordZombieMatch(save, { modifierId: 'standard', wave: 4, kills: 12, survivalSeconds: 200, pointsEarned: 1400, pointsSpent: 500, challengeXP: 100, bossesDefeated: 1 });
  const nightmare = recordZombieMatch(save, { modifierId: 'nightmare', wave: 7, kills: 20, survivalSeconds: 400, pointsEarned: 2500, pointsSpent: 900, challengeXP: 250 });
  recordZombieMatch(save, { modifierId: 'standard', wave: 3, kills: 5, survivalSeconds: 100, pointsEarned: 600 });
  const stats = save.profile.zombieModifierStats;
  assert.equal(stats.standard.matches, 2);
  assert.equal(stats.standard.highestWave, 4);
  assert.equal(stats.standard.bestKills, 12);
  assert.equal(stats.standard.totalKills, 17);
  assert.equal(stats.standard.totalPointsEarned, 2000);
  assert.equal(stats.standard.totalPointsSpent, 500);
  assert.equal(stats.standard.totalChallengeXP, 100);
  assert.equal(stats.standard.bossesDefeated, 1);
  assert.equal(stats.nightmare.matches, 1);
  assert.equal(stats.nightmare.highestWave, 7);
  assert.equal(stats.nightmare.bestSurvivalSeconds, 400);
  assert.equal(standard.modifierId, 'standard');
  assert.equal(nightmare.modifierId, 'nightmare');
});

test('modifier XP updates the correct career bucket and completed run record', () => {
  const save = { profile: {}, zombieMatchHistory: [] };
  const record = recordZombieMatch(save, { modifierId: 'blitz', wave: 2 });
  const result = addZombieModifierXP(save, 'blitz', 275, record);
  assert.equal(result.totalXP, 275);
  assert.equal(save.profile.zombieModifierStats.blitz.totalXP, 275);
  assert.equal(record.xpEarned, 275);
  addZombieModifierXP(save, 'blitz', 25);
  assert.equal(save.profile.zombieModifierStats.blitz.totalXP, 300);
  assert.equal(save.profile.zombieModifierStats.standard, undefined);
});

test('legacy records and unknown modifiers remain compatible and normalized', () => {
  const save = { profile: { zombieModifierStats: [] }, zombieMatchHistory: [] };
  const record = recordZombieMatch(save, { modifierId: 'not-real', wave: 1 });
  assert.equal(record.modifierId, 'standard');
  assert.equal(save.profile.zombieModifierStats.standard.matches, 1);
  assert.equal(record.xpEarned, 0);
});

test('career UI displays separate modifier performance and awarded XP', () => {
  const fs = require('node:fs');
  const menu = fs.readFileSync(new URL('../menu.js', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(menu, /MODIFIER CAREER RECORDS/);
  assert.match(menu, /profile\.zombieModifierStats\?\.\[modifier\.id\]/);
  assert.match(menu, /CAREER XP/);
  assert.match(menu, /record\.xpEarned/);
  assert.match(css, /\.zombie-modifier-stats/);
});
