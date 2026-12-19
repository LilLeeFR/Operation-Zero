import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { getZombieCareerMilestones, ZOMBIE_CAREER_MILESTONES } from '../zombie-progression.js';

const emptySave = () => ({ profile: { zombieCareerTotals: {} }, zombieCareerMilestones: [] });

test('Zombies career milestones expose zero progress and locked state for a new career', () => {
  const milestones = getZombieCareerMilestones(emptySave());
  assert.equal(milestones.length, ZOMBIE_CAREER_MILESTONES.length);
  assert.ok(milestones.every(item => item.unlocked === false && item.ready === false && item.progressPercent === 0));
  assert.ok(milestones.every(item => item.requirements.length > 0));
});

test('multi-requirement milestones use the least-complete requirement and retain individual values', () => {
  const save = emptySave();
  save.profile.zombieCareerTotals = { annexSurgesCompleted: 5, annexFormationsCleared: 2 };
  const item = getZombieCareerMilestones(save).find(milestone => milestone.id === 'zombie-annex-surge-veteran');
  assert.equal(item.ready, false);
  assert.equal(item.unlocked, false);
  assert.equal(item.progressPercent, 40);
  assert.deepEqual(item.requirements.map(value => [value.key, value.current, value.target]), [
    ['annexSurgesCompleted', 5, 5],
    ['annexFormationsCleared', 2, 5],
  ]);
});

test('ready and already-awarded milestones remain distinguishable without inventing a claim action', () => {
  const save = emptySave();
  save.profile.zombieCareerTotals = { kills: 1 };
  const ready = getZombieCareerMilestones(save).find(item => item.id === 'zombie-first-blood');
  assert.equal(ready.ready, true);
  assert.equal(ready.unlocked, false);
  save.zombieCareerMilestones = ['zombie-first-blood'];
  const unlocked = getZombieCareerMilestones(save).find(item => item.id === 'zombie-first-blood');
  assert.equal(unlocked.ready, true);
  assert.equal(unlocked.unlocked, true);
  assert.equal(unlocked.progressPercent, 100);
});

test('invalid and missing lifetime totals are safely clamped to zero progress', () => {
  const save = { profile: { zombieCareerTotals: { kills: -5, highestWave: 'invalid' } } };
  const milestones = getZombieCareerMilestones(save);
  assert.equal(milestones.find(item => item.id === 'zombie-first-blood').requirements[0].current, 0);
  assert.equal(milestones.find(item => item.id === 'zombie-wave-five').requirements[0].current, 0);
});

test('Annex chapter cards expose explicit prerequisite, auto-award and meaningful progress states', () => {
  const menu = fs.readFileSync(new URL('../menu.js', import.meta.url), 'utf8');
  assert.match(menu, /COMPLETE · XP AWARDED/);
  assert.match(menu, /LOCKED · PREVIOUS CHAPTER REQUIRED/);
  assert.match(menu, /READY · AUTO-AWARD ON CAREER RECORD/);
  assert.match(menu, /role="progressbar" aria-label="' \+ chapter\.title \+ ' overall requirements"/);
  assert.match(menu, /chapterPercent/);
  assert.match(menu, /aria-valuetext="' \+ current \+ ' of ' \+ target \+ ' required"/);
});

test('Annex milestone cards distinguish progress from automatic XP unlocks and expose lifetime requirement values', () => {
  const menu = fs.readFileSync(new URL('../menu.js', import.meta.url), 'utf8');
  assert.match(menu, /UNLOCKED · XP AWARDED/);
  assert.match(menu, /READY · AUTO-AWARD ON CAREER RECORD/);
  assert.match(menu, /IN PROGRESS · LOCKED/);
  assert.match(menu, /item\.progressPercent/);
  assert.match(menu, /aria-valuetext="\$\{detail\}"/);
  assert.match(menu, /item\.requirements\.map/);
});
