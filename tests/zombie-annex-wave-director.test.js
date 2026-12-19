import test from 'node:test';
import assert from 'node:assert/strict';
import { ZombieAnnexWaveDirector, recordZombieMatch } from '../zombie-progression.js';

test('adaptive Annex wave director keeps baseline waves unchanged without event pressure', () => {
  const director = new ZombieAnnexWaveDirector();
  const profile = director.startWave({ wave: 4 });
  assert.equal(profile.extraHostiles, 0);
  assert.equal(profile.spawnIntervalMultiplier, 1);
  assert.equal(profile.aliveLimitBonus, 0);
  assert.equal(profile.rewardMultiplier, 1);
  assert.equal(profile.challenge, null);
});

test('combined surge and operation pressure adjusts spawn pacing and creates a bounded challenge', () => {
  const director = new ZombieAnnexWaveDirector();
  const profile = director.startWave({ wave: 12, surgeActive: true, operationSweep: true });
  assert.equal(profile.extraHostiles, 3);
  assert.equal(profile.spawnIntervalMultiplier, .82);
  assert.equal(profile.aliveLimitBonus, 2);
  assert.equal(profile.rewardMultiplier, 1.25);
  assert.equal(profile.challenge.target, 3);
  assert.equal(profile.challenge.reward, 925);
});

test('adaptive Annex challenge advances on Annex eliminations and pays once', () => {
  const director = new ZombieAnnexWaveDirector();
  director.startWave({ wave: 9, surgeActive: true });
  assert.equal(director.registerAnnexElimination().progress, 1);
  const complete = director.registerAnnexElimination();
  assert.equal(complete.completed, true);
  assert.equal(complete.reward, 750);
  assert.equal(director.registerAnnexElimination(), false);
  assert.equal(director.snapshot().challengesCompleted, 1);
});

test('incomplete adaptive challenges expire and completed formations can create low-intensity events', () => {
  const director = new ZombieAnnexWaveDirector();
  director.startWave({ wave: 10, operationSweep: true });
  const next = director.startWave({ wave: 11, formationsCleared: 1 });
  assert.equal(next.extraHostiles, 1);
  assert.equal(next.rewardMultiplier, 1.05);
  assert.equal(director.snapshot().challengesExpired, 1);
  assert.equal(director.snapshot().adaptiveEventsTriggered, 2);
});

test('adaptive wave and challenge totals persist in Zombies career records', () => {
  const save = { profile: {} };
  recordZombieMatch(save, { annexAdaptiveEvents: 3, annexAdaptiveHostiles: 7, annexAdaptiveChallengesCompleted: 2, annexAdaptiveChallengesExpired: 1, annexAdaptiveRewardPoints: 1500 });
  recordZombieMatch(save, { annexAdaptiveEvents: 1, annexAdaptiveHostiles: 2, annexAdaptiveChallengesCompleted: 1, annexAdaptiveChallengesExpired: 0, annexAdaptiveRewardPoints: 575 });
  assert.equal(save.profile.zombieCareerTotals.annexAdaptiveEvents, 4);
  assert.equal(save.profile.zombieCareerTotals.annexAdaptiveHostiles, 9);
  assert.equal(save.profile.zombieCareerTotals.annexAdaptiveChallengesCompleted, 3);
  assert.equal(save.profile.zombieCareerTotals.annexAdaptiveChallengesExpired, 1);
  assert.equal(save.profile.zombieCareerTotals.annexAdaptiveRewardPoints, 2075);
});

test('live wave system applies adaptive spawn, alive-limit and reward modifiers', async () => {
  const fs = await import('node:fs');
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="zombies-adaptive-status"/);
  assert.match(range, /zombieAnnexWaveDirector\.startWave/);
  assert.match(range, /zombieWaves\.pending \+= adaptive\.extraHostiles/);
  assert.match(range, /zombieWaves\.config\.spawnInterval = ZOMBIE_WAVE_CONFIG\.spawnInterval/);
  assert.match(range, /zombieAnnexWaveDirector\.registerAnnexElimination/);
});
