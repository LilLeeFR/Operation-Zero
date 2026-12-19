import test from 'node:test';
import assert from 'node:assert/strict';
import { ZombieAnnexOperationChainSystem, recordZombieMatch } from '../zombie-progression.js';

test('Annex operation chain enforces systems, recovery contract and hostile sweep phases', () => {
  const chain = new ZombieAnnexOperationChainSystem();
  const accepted = chain.accept(0, 'standard');
  assert.equal(accepted.accepted, true);
  assert.equal(chain.phase.id, 'systems');
  assert.equal(chain.registerKill(), false, 'hostile kills cannot skip the upgrade phase');
  assert.equal(chain.registerUpgrade(1).progress, 1);
  const systems = chain.registerUpgrade(2);
  assert.equal(systems[0].type, 'phase-complete');
  assert.equal(chain.phase.id, 'contract');
  assert.equal(chain.registerContract()[0].phase.id, 'contract');
  assert.equal(chain.phase.id, 'sweep');
  for (let i = 0; i < 11; i++) assert.equal(chain.registerKill().status, 'active');
  const completed = chain.registerKill();
  assert.equal(completed[0].type, 'phase-complete');
  assert.equal(completed[1].type, 'operation-complete');
  assert.equal(chain.status, 'completed');
  assert.equal(chain.runsCompleted, 1);
  assert.equal(chain.totalReward, 5500);
});

test('repeat Annex chains scale hostile requirements and rewards without making upgrades impossible', () => {
  const chain = new ZombieAnnexOperationChainSystem();
  chain.accept(2, 'standard');
  chain.registerContract();
  for (let i = 0; i < 12; i++) chain.registerKill();
  assert.equal(chain.status, 'completed');
  const next = chain.accept(2, 'high-pressure');
  assert.equal(next.accepted, true);
  assert.equal(chain.phase.id, 'contract', 'already installed upgrades satisfy the fixed systems phase');
  assert.ok(chain.phase.reward > 1000);
  chain.registerContract();
  const repeatTarget = chain.phase.target;
  assert.ok(repeatTarget > 12, 'repeat run and variant scale the hostile sweep');
  for (let i = 0; i < repeatTarget; i++) chain.registerKill();
});

test('operation chain progress, rewards and variant totals persist in match and career records', () => {
  const chain = new ZombieAnnexOperationChainSystem();
  chain.accept(2, 'containment');
  chain.registerContract();
  const target = chain.phase.target;
  for (let i = 0; i < target; i++) chain.registerKill();
  const save = { profile: {} };
  const record = recordZombieMatch(save, {
    annexOperationsStarted: chain.runsStarted,
    annexOperationsCompleted: chain.runsCompleted,
    annexOperationPoints: chain.totalReward,
    annexOperationVariantId: chain.variantId,
    annexOperationVariants: chain.snapshot().variantRuns,
  });
  assert.equal(record.annexOperationsStarted, 1);
  assert.equal(record.annexOperationsCompleted, 1);
  assert.ok(record.annexOperationPoints > 0);
  assert.equal(save.profile.zombieCareerTotals.annexOperationsCompleted, 1);
  assert.equal(save.profile.zombieCareerTotals.annexOperationVariants.containment, 1);
  assert.deepEqual(record.annexOperationVariants, { containment: 1 });
});

test('live Annex operation board connects chain launch, upgrades, contracts and hostile kills', async () => {
  const fs = await import('node:fs');
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="zombies-operation-chain"/);
  assert.match(html, /id="zombies-operation-chain-status"/);
  assert.match(range, /startAnnexOperationChain/);
  assert.match(range, /zombieAnnexOperationChain\.registerUpgrade/);
  assert.match(range, /zombieAnnexOperationChain\.registerContract/);
  assert.match(range, /zombieAnnexOperationChain\.registerKill/);
  assert.match(range, /annexOperationsCompleted: zombieAnnexOperationChain\.runsCompleted/);
});
