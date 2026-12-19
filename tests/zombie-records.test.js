import test from 'node:test';
import assert from 'node:assert/strict';
import { recordZombieMatch } from '../zombie-progression.js';

function makeSave() {
  return { profile: { highestWave: 3 }, zombieMatchHistory: [] };
}

test('completed Zombies runs persist personal bests and a detailed history record', () => {
  const save = makeSave();
  const record = recordZombieMatch(save, {
    wave: 8, kills: 37, survivalSeconds: 642.8, pointsEarned: 5100,
    pointsSpent: 2200, weaponsPurchased: 2, routesUnlocked: 1,
    barricadesRepaired: 4, specialKills: 5, bossesDefeated: 1,
  });
  assert.equal(record.wave, 8);
  assert.equal(record.survivalSeconds, 642);
  assert.equal(save.profile.highestWave, 8);
  assert.equal(save.profile.zombieBestKills, 37);
  assert.equal(save.profile.zombieBestSurvivalSeconds, 642);
  assert.equal(save.profile.zombieBestPoints, 5100);
  assert.equal(save.zombieMatchHistory.length, 1);
  assert.equal(save.zombieMatchHistory[0].bossesDefeated, 1);
  assert.ok(Number.isFinite(Date.parse(record.playedAt)));
});

test('lower subsequent runs do not erase personal bests', () => {
  const save = makeSave();
  recordZombieMatch(save, { wave: 9, kills: 40, survivalSeconds: 900, pointsEarned: 6000 });
  recordZombieMatch(save, { wave: 4, kills: 7, survivalSeconds: 80, pointsEarned: 500 });
  assert.equal(save.profile.highestWave, 9);
  assert.equal(save.profile.zombieBestKills, 40);
  assert.equal(save.profile.zombieBestSurvivalSeconds, 900);
  assert.equal(save.profile.zombieBestPoints, 6000);
  assert.equal(save.zombieMatchHistory.length, 2);
});

test('Zombies history is bounded to the latest twenty runs', () => {
  const save = makeSave();
  for (let wave = 1; wave <= 25; wave++) recordZombieMatch(save, { wave, kills: wave });
  assert.equal(save.zombieMatchHistory.length, 20);
  assert.equal(save.zombieMatchHistory[0].wave, 6);
  assert.equal(save.zombieMatchHistory.at(-1).wave, 25);
});

test('invalid save objects are rejected instead of silently losing records', () => {
  assert.throws(() => recordZombieMatch(null, {}), /valid player save/);
  assert.throws(() => recordZombieMatch({ profile: null }, {}), /valid player save/);
});
