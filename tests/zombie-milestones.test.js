import test from 'node:test';
import assert from 'node:assert/strict';
import { recordZombieMatch, getZombieCareerMilestones, ZOMBIE_CAREER_MILESTONES } from '../zombie-progression.js';

function save() { return { profile: {}, zombieMatchHistory: [] }; }

test('Zombies career milestones unlock once when career totals cross their thresholds', () => {
  const data = save();
  const first = recordZombieMatch(data, { wave: 5, kills: 100, weaponsPurchased: 10, barricadesRepaired: 25, bossesDefeated: 1 });
  const ids = first.newMilestones.map(item => item.id);
  for (const id of ['zombie-first-blood','zombie-wave-five','zombie-kills-100','zombie-boss-one','zombie-quartermaster','zombie-engineer']) assert.ok(ids.includes(id));
  const again = recordZombieMatch(data, { wave: 5, kills: 100, weaponsPurchased: 10, barricadesRepaired: 25, bossesDefeated: 1 });
  assert.deepEqual(again.newMilestones, []);
  assert.equal(data.zombieCareerMilestones.length, ids.length);
});

test('career milestones use lifetime totals and retain unlocks across weaker runs', () => {
  const data = save();
  recordZombieMatch(data, { wave: 8, kills: 80, bossesDefeated: 1 });
  const second = recordZombieMatch(data, { wave: 3, kills: 25 });
  assert.ok(second.newMilestones.some(item => item.id === 'zombie-kills-100'));
  assert.equal(data.profile.zombieCareerTotals.kills, 105);
  assert.equal(data.profile.zombieCareerTotals.highestWave, 8);
  assert.equal(getZombieCareerMilestones(data).filter(item => item.unlocked).length, 3);
});

test('all milestone definitions have unique ids and positive XP rewards', () => {
  assert.equal(new Set(ZOMBIE_CAREER_MILESTONES.map(item => item.id)).size, ZOMBIE_CAREER_MILESTONES.length);
  assert.ok(ZOMBIE_CAREER_MILESTONES.every(item => item.xp > 0 && typeof item.test === 'function'));
});
