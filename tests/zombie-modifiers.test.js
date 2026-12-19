import test from 'node:test';
import assert from 'node:assert/strict';
import { ZOMBIE_MATCH_MODIFIERS, getZombieMatchModifier, recordZombieMatch } from '../zombie-progression.js';
import { ZombieWaveSystem, ZOMBIE_WAVE_CONFIG } from '../zombie-system.js';

test('modifier catalog contains standard, double-points, nightmare and blitz presets', () => {
  assert.deepEqual(ZOMBIE_MATCH_MODIFIERS.map(item => item.id), ['standard','double-points','nightmare','blitz']);
  assert.equal(getZombieMatchModifier('unknown').id, 'standard');
});

test('modifier presets produce distinct wave configurations without mutating defaults', () => {
  const standard = new ZombieWaveSystem(getZombieMatchModifier('standard').waveConfig);
  const nightmare = new ZombieWaveSystem(getZombieMatchModifier('nightmare').waveConfig);
  const blitz = new ZombieWaveSystem(getZombieMatchModifier('blitz').waveConfig);
  assert.equal(standard.config.baseHealth, ZOMBIE_WAVE_CONFIG.baseHealth);
  assert.ok(nightmare.statsForWave(1).health > standard.statsForWave(1).health);
  assert.ok(nightmare.statsForWave(1).damage > standard.statsForWave(1).damage);
  assert.ok(blitz.config.spawnInterval < standard.config.spawnInterval);
  assert.ok(blitz.config.intermission < standard.config.intermission);
  assert.ok(blitz.countForWave(1) > standard.countForWave(1));
});

test('modifier rewards and XP multipliers are positive and defined', () => {
  assert.ok(ZOMBIE_MATCH_MODIFIERS.every(item => item.rewardMultiplier >= 1));
  assert.ok(ZOMBIE_MATCH_MODIFIERS.every(item => (item.xpMultiplier || 1) >= 1));
});

test('selected modifier is stored in completed Zombies match history', () => {
  const save = { profile: {}, zombieMatchHistory: [] };
  const record = recordZombieMatch(save, { modifierId: 'nightmare', wave: 4 });
  assert.equal(record.modifierId, 'nightmare');
  assert.equal(save.zombieMatchHistory[0].modifierId, 'nightmare');
});

test('unknown modifier IDs safely fall back to standard in saved records', () => {
  const save = { profile: {}, zombieMatchHistory: [] };
  const record = recordZombieMatch(save, { modifierId: 'invalid-mode' });
  assert.equal(record.modifierId, 'standard');
});
