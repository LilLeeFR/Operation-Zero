import test from 'node:test';
import assert from 'node:assert/strict';
import { ZombieProgressionSystem, ZOMBIE_MAP_SECRETS, recordZombieMatch } from '../zombie-progression.js';

test('Quarantine Yard contains three distinct exploration caches with escalating rewards', () => {
  assert.equal(ZOMBIE_MAP_SECRETS.length, 4);
  assert.equal(new Set(ZOMBIE_MAP_SECRETS.map(item => item.id)).size, 3);
  assert.deepEqual(ZOMBIE_MAP_SECRETS.map(item => item.reward), [500, 750, 1000, 1500]);
  assert.ok(ZOMBIE_MAP_SECRETS.every(item => item.clue && Number.isFinite(item.position.x) && Number.isFinite(item.position.z)));
});

test('secret discovery is available through the existing nearest-interaction system', () => {
  const progression = new ZombieProgressionSystem();
  const secret = ZOMBIE_MAP_SECRETS[0];
  const nearby = progression.nearestInteractable({ x: secret.position.x, z: secret.position.z }, 5.8);
  assert.equal(nearby.type, 'secret');
  assert.equal(nearby.id, secret.id);
  assert.equal(nearby.reward, secret.reward);
});

test('collecting a secret awards points once and removes it from future interactions', () => {
  const progression = new ZombieProgressionSystem({ startingPoints: 0 });
  const secret = ZOMBIE_MAP_SECRETS[1];
  const found = progression.collectSecret(secret.id);
  assert.equal(found.reward, secret.reward);
  assert.equal(progression.points, secret.reward);
  assert.equal(progression.secretPointsEarned, secret.reward);
  assert.equal(progression.collectSecret(secret.id), false);
  assert.equal(progression.nearestInteractable(secret.position, 5.8)?.id === secret.id, false);
  assert.deepEqual(progression.snapshot().collectedSecrets, [secret.id]);
});

test('run records and per-modifier career totals retain exploration progress', () => {
  const save = { profile: {}, zombieMatchHistory: [] };
  const record = recordZombieMatch(save, { modifierId: 'nightmare', wave: 3, secretsFound: 2, secretPointsEarned: 1250, secretIds: ['sealed-research-cache', 'warden-blackbox'] });
  assert.equal(record.secretsFound, 2);
  assert.equal(record.secretPointsEarned, 1250);
  assert.deepEqual(record.secretIds, ['sealed-research-cache', 'warden-blackbox']);
  assert.equal(save.profile.zombieModifierStats.nightmare.secretsFound, 2);
  assert.equal(save.profile.zombieModifierStats.nightmare.secretPointsEarned, 1250);
});

test('career and live game code expose discovery and saved exploration results', async () => {
  const fs = await import('node:fs');
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const menu = fs.readFileSync(new URL('../menu.js', import.meta.url), 'utf8');
  assert.match(range, /zombieSecretObjects\.set/);
  assert.match(range, /item\.type === 'secret'/);
  assert.match(range, /DISCOVER /);
  assert.match(range, /secretPointsEarned: runProgress/);
  assert.match(menu, /SECRETS FOUND/);
  assert.match(menu, /Secret bonus points/);
});
