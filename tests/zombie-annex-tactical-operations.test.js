import test from 'node:test';
import assert from 'node:assert/strict';
import { ZOMBIE_ANNEX_TACTICAL_OPERATIONS, ZombieAnnexTacticalOperationSystem, recordZombieMatch } from '../zombie-progression.js';

test('tactical operation catalog defines distinct multi-system objectives and rewards', () => {
  const ids = ZOMBIE_ANNEX_TACTICAL_OPERATIONS.map(item => item.id);
  assert.deepEqual(ids, ['containment-command', 'archive-purge', 'full-annex-recovery']);
  assert.equal(new Set(ids).size, ids.length);
  for (const operation of ZOMBIE_ANNEX_TACTICAL_OPERATIONS) {
    assert.ok(operation.description.length > 20);
    assert.ok(operation.reward >= 3500);
    assert.ok(Object.keys(operation.requirements).length >= 3);
  }
});

test('tactical operation progress is measured from acceptance baseline and pays once', () => {
  const system = new ZombieAnnexTacticalOperationSystem();
  system.accept('containment-command', { annexEventContractsCompleted: 3, annexOperationsCompleted: 2, annexSurgesCompleted: 4, annexFormationsCleared: 5 });
  const oldProgress = system.update({ annexEventContractsCompleted: 3, annexOperationsCompleted: 2, annexSurgesCompleted: 4, annexFormationsCleared: 5 });
  assert.equal(oldProgress.completed, false);
  const completed = system.update({ annexEventContractsCompleted: 4, annexOperationsCompleted: 3, annexSurgesCompleted: 5, annexFormationsCleared: 6 });
  assert.equal(completed.completed, true);
  assert.equal(completed.reward, 3500);
  assert.equal(system.update({ annexEventContractsCompleted: 4, annexOperationsCompleted: 3, annexSurgesCompleted: 5, annexFormationsCleared: 6 }), false);
});

test('only one tactical operation can be active and repeat operations use fresh baselines', () => {
  const system = new ZombieAnnexTacticalOperationSystem();
  assert.equal(system.accept('archive-purge', {}).accepted, true);
  assert.equal(system.accept('full-annex-recovery', {}), false);
  system.update({ annexOperationsCompleted: 1, annexAdaptiveChallengesCompleted: 2, annexFormationsCleared: 2 });
  assert.equal(system.snapshot().completed, 1);
  const next = system.accept('archive-purge', { annexOperationsCompleted: 1, annexAdaptiveChallengesCompleted: 2, annexFormationsCleared: 2 });
  assert.equal(next.accepted, true);
  assert.equal(system.snapshot().progress.annexOperationsCompleted, 0);
  assert.ok(system.activeOperation);
});

test('tactical operation reward scaling and career totals persist by operation type', () => {
  const system = new ZombieAnnexTacticalOperationSystem();
  system.accept('full-annex-recovery', {});
  system.update({ annexEventContractsCompleted: 2, annexOperationsCompleted: 2, annexSurgesCompleted: 2 });
  system.accept('full-annex-recovery', {});
  const second = system.update({ annexEventContractsCompleted: 4, annexOperationsCompleted: 4, annexSurgesCompleted: 4 });
  assert.equal(second.reward, 6720);
  const save = { profile: {} };
  recordZombieMatch(save, {
    annexTacticalOperationsStarted: system.started,
    annexTacticalOperationsCompleted: system.completed,
    annexTacticalOperationPoints: system.pointsEarned,
    annexTacticalOperationCompletions: system.snapshot().completedById,
  });
  assert.equal(save.profile.zombieCareerTotals.annexTacticalOperationsCompleted, 2);
  assert.equal(save.profile.zombieCareerTotals.annexTacticalOperationPoints, 12720);
  assert.equal(save.profile.zombieCareerTotals.annexTacticalOperationCompletions['full-annex-recovery'], 2);
});

test('operation board exposes tactical operations and the live range updates their requirements', async () => {
  const fs = await import('node:fs');
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="zombies-tactical-operations"/);
  assert.match(html, /id="zombies-tactical-operation-status"/);
  assert.match(range, /startAnnexTacticalOperation/);
  assert.match(range, /zombieAnnexTacticalOperations\.update\(getAnnexTacticalOperationStats\(\)\)/);
  assert.match(range, /annexTacticalOperationsCompleted: zombieAnnexTacticalOperations\.completed/);
});
