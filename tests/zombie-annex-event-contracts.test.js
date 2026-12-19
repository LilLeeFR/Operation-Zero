import test from 'node:test';
import assert from 'node:assert/strict';
import { ZOMBIE_ANNEX_EVENT_CONTRACTS, ZombieAnnexEventContractSystem, recordZombieMatch } from '../zombie-progression.js';

test('Annex event contract catalog has unique, meaningful event requirements', () => {
  const ids = ZOMBIE_ANNEX_EVENT_CONTRACTS.map(item => item.id);
  assert.deepEqual(ids, ['vent-stabilization', 'operation-sweep', 'adaptive-containment']);
  assert.equal(new Set(ids).size, ids.length);
  for (const contract of ZOMBIE_ANNEX_EVENT_CONTRACTS) {
    assert.ok(contract.description.length > 10);
    assert.ok(contract.reward > 0);
    assert.ok(Object.keys(contract.requirements).length >= 2);
    assert.ok(Object.values(contract.requirements).every(target => target > 0));
  }
});

test('accepted contracts only count new progress after the baseline snapshot', () => {
  const system = new ZombieAnnexEventContractSystem();
  system.accept('vent-stabilization', { annexSurgesCompleted: 5, annexFormationsCleared: 3 });
  const unchanged = system.update({ annexSurgesCompleted: 5, annexFormationsCleared: 3 });
  assert.equal(unchanged.completed, false);
  assert.equal(unchanged.snapshot.progress.annexSurgesCompleted, 0);
  const progress = system.update({ annexSurgesCompleted: 6, annexFormationsCleared: 4 });
  assert.equal(progress.completed, true);
  assert.equal(progress.reward, 1800);
  assert.equal(system.snapshot().completedById['vent-stabilization'], 1);
});

test('operation sweep contract requires both chain completion and adaptive challenge completion', () => {
  const system = new ZombieAnnexEventContractSystem();
  system.accept('operation-sweep', {});
  assert.equal(system.update({ annexOperationsCompleted: 1, annexAdaptiveChallengesCompleted: 0 }).completed, false);
  const completed = system.update({ annexOperationsCompleted: 1, annexAdaptiveChallengesCompleted: 1 });
  assert.equal(completed.completed, true);
  assert.equal(completed.reward, 2200);
});

test('only one contract can be active and completed contracts can be accepted again without duplicate claims', () => {
  const system = new ZombieAnnexEventContractSystem();
  assert.equal(system.accept('adaptive-containment', {}).accepted, true);
  assert.equal(system.accept('operation-sweep', {}), false);
  system.update({ annexAdaptiveChallengesCompleted: 2, annexFormationsCleared: 2 });
  assert.equal(system.snapshot().completed, 1);
  assert.equal(system.update({ annexAdaptiveChallengesCompleted: 2, annexFormationsCleared: 2 }), false);
  const next = system.accept('adaptive-containment', { annexAdaptiveChallengesCompleted: 2, annexFormationsCleared: 2 });
  assert.equal(next.accepted, true);
  assert.equal(system.snapshot().progress.annexFormationsCleared, 0);
});

test('event contract totals and per-contract completions persist in Zombies career records', () => {
  const save = { profile: {} };
  recordZombieMatch(save, { annexEventContractsAccepted: 2, annexEventContractsCompleted: 1, annexEventContractPoints: 1800, annexEventContractCompletions: { 'vent-stabilization': 1 } });
  recordZombieMatch(save, { annexEventContractsAccepted: 1, annexEventContractsCompleted: 1, annexEventContractPoints: 2200, annexEventContractCompletions: { 'operation-sweep': 1, invalid: 5 } });
  assert.equal(save.profile.zombieCareerTotals.annexEventContractsAccepted, 3);
  assert.equal(save.profile.zombieCareerTotals.annexEventContractsCompleted, 2);
  assert.equal(save.profile.zombieCareerTotals.annexEventContractPoints, 4000);
  assert.equal(save.profile.zombieCareerTotals.annexEventContractCompletions['vent-stabilization'], 1);
  assert.equal(save.profile.zombieCareerTotals.annexEventContractCompletions['operation-sweep'], 1);
  assert.equal(save.profile.zombieCareerTotals.annexEventContractCompletions.invalid, undefined);
});

test('operation board contract controls connect to live event counters and match records', async () => {
  const fs = await import('node:fs');
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="zombies-event-contracts"/);
  assert.match(html, /id="zombies-event-contract-status"/);
  assert.match(range, /startAnnexEventContract/);
  assert.match(range, /zombieAnnexEventContracts\.update\(getAnnexEventContractStats\(\)\)/);
  assert.match(range, /annexEventContractsCompleted: zombieAnnexEventContracts\.completed/);
});
