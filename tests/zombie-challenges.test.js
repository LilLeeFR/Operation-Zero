import test from 'node:test';
import assert from 'node:assert/strict';
import { createZombieRunChallenges, updateZombieRunChallenges, snapshotZombieRunChallenges, ZOMBIE_RUN_CHALLENGES, recordZombieMatch } from '../zombie-progression.js';

test('run challenge sets contain three varied objectives and rotate between runs', () => {
  const first = createZombieRunChallenges(1);
  const second = createZombieRunChallenges(2);
  assert.equal(first.length, 3);
  assert.equal(new Set(first.map(item => item.id)).size, 3);
  assert.notDeepEqual(first.map(item => item.id), second.map(item => item.id));
  assert.ok(first.every(item => item.progress === 0 && !item.completed));
});

test('challenge progress caps at target and rewards completion only once', () => {
  const challenges = createZombieRunChallenges(1);
  const target = challenges.find(item => item.event === 'kill');
  assert.ok(target);
  const completed = updateZombieRunChallenges(challenges, 'kill', target.target + 5);
  assert.equal(completed.length, 1);
  assert.equal(target.progress, target.target);
  assert.equal(target.completed, true);
  assert.deepEqual(updateZombieRunChallenges(challenges, 'kill', 1), []);
});

test('irrelevant events do not advance objectives and snapshots are detached', () => {
  const challenges = createZombieRunChallenges(3);
  const before = snapshotZombieRunChallenges(challenges);
  updateZombieRunChallenges(challenges, 'not-an-event', 9);
  assert.deepEqual(snapshotZombieRunChallenges(challenges), before);
  const snapshot = snapshotZombieRunChallenges(challenges);
  snapshot[0].progress = 99;
  assert.notEqual(challenges[0].progress, 99);
});

test('completed challenge summary persists in the Zombies career run record', () => {
  const save = { profile: {}, zombieMatchHistory: [] };
  const challenges = createZombieRunChallenges(1);
  updateZombieRunChallenges(challenges, challenges[0].event, challenges[0].target);
  const record = recordZombieMatch(save, { wave: 2, challengesCompleted: 1, challengeXP: challenges[0].xp, challenges: snapshotZombieRunChallenges(challenges) });
  assert.equal(record.challengesCompleted, 1);
  assert.equal(record.challengeXP, challenges[0].xp);
  assert.equal(record.challenges.length, 3);
  assert.equal(record.challenges[0].completed, true);
});

test('challenge catalog has unique IDs, positive targets and positive XP rewards', () => {
  assert.equal(new Set(ZOMBIE_RUN_CHALLENGES.map(item => item.id)).size, ZOMBIE_RUN_CHALLENGES.length);
  assert.ok(ZOMBIE_RUN_CHALLENGES.every(item => item.target > 0 && item.xp > 0));
});
