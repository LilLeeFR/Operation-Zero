import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DamageAttributionLedger, DAMAGE_ASSIST_MINIMUM, DAMAGE_ATTRIBUTION_WINDOW_MS } from '../combat-attribution.js';

function clock() { let now = 1000; return { now: () => now, advance: ms => { now += ms; } }; }

test('damage attribution records multi-hit weapon and headshot contributions', () => {
  const time = clock();
  const ledger = new DamageAttributionLedger({ clock: time.now });
  assert.equal(ledger.recordDamage('target-1', 'player', 34, { weaponId: 'ion-sidearm' }), true);
  ledger.recordDamage('target-1', 'player', 20, { weaponId: 'longwatch-dmr', headshot: true });
  ledger.recordDamage('target-1', 'bot-2', 25, { weaponId: 'ai-burst' });
  const result = ledger.resolveElimination('target-1', 'player');
  assert.equal(result.killerId, 'player');
  assert.equal(result.totalDamage, 79);
  assert.deepEqual(result.assists.map(item => item.actorId), ['bot-2']);
  assert.equal(result.contributions[0].hits, 2);
  assert.equal(result.contributions[0].headshots, 1);
  assert.equal(result.contributions[0].weaponId, 'longwatch-dmr');
  assert.deepEqual(ledger.snapshot(), []);
});

test('assist attribution excludes the killer and contributions below the threshold', () => {
  const ledger = new DamageAttributionLedger({ clock: () => 5000 });
  ledger.recordDamage('target', 'player', 18);
  ledger.recordDamage('target', 'bot-a', DAMAGE_ASSIST_MINIMUM - 1);
  ledger.recordDamage('target', 'bot-b', DAMAGE_ASSIST_MINIMUM);
  const result = ledger.resolveElimination('target', 'player');
  assert.deepEqual(result.assists.map(item => item.actorId), ['bot-b']);
});

test('expired contributions are excluded and the target ledger is consumed once', () => {
  const time = clock();
  const ledger = new DamageAttributionLedger({ clock: time.now });
  ledger.recordDamage('target', 'bot-old', 90);
  time.advance(DAMAGE_ATTRIBUTION_WINDOW_MS + 1);
  ledger.recordDamage('target', 'player', 10);
  const result = ledger.resolveElimination('target', 'player');
  assert.equal(result.totalDamage, 10);
  assert.deepEqual(result.assists, []);
  assert.equal(ledger.resolveElimination('target', 'player').totalDamage, 0);
});

test('invalid damage, self damage and malformed IDs are ignored safely', () => {
  const ledger = new DamageAttributionLedger();
  assert.equal(ledger.recordDamage('', 'player', 10), false);
  assert.equal(ledger.recordDamage('target', 'target', 10), false);
  assert.equal(ledger.recordDamage('target', 'player', Infinity), false);
  assert.equal(ledger.recordDamage('target', 'player', -2), false);
  assert.equal(ledger.snapshot().length, 0);
});

test('contributor count is bounded and reset clears match attribution', () => {
  const ledger = new DamageAttributionLedger({ maxContributors: 2, clock: () => 1 });
  ledger.recordDamage('target', 'a', 10);
  ledger.recordDamage('target', 'b', 20);
  ledger.recordDamage('target', 'c', 30);
  assert.equal(ledger.snapshot()[0].contributors.length, 2);
  ledger.reset();
  assert.deepEqual(ledger.snapshot(), []);
});

test('combat attribution is connected to live match damage and replay elimination events', () => {
  const source = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(source, /combatAttribution\.recordDamage\(hit\.object\.userData\.enemyId, 'player'/);
  assert.match(source, /combatAttribution\.recordDamage\(target\.id, id, botDamage/);
  assert.match(source, /combatAttribution\.recordDamage\(id, 'player', damage, \{ weaponId: 'equipment-area' \}\)/);
  assert.match(source, /attribution\.assists\.length/);
  assert.match(source, /replayRecorder\.event\('elimination', \{ actorId: attackerId, targetId: id, team: defeatedTeam, attribution \}\)/);
});
