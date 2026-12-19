import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EnvironmentalDamageSystem, DESTRUCTIBLE_PROP_TYPES } from '../environment-destruction.js';

test('destructible prop catalog contains bounded fictional environmental archetypes', () => {
  assert.deepEqual(Object.keys(DESTRUCTIBLE_PROP_TYPES), ['crate', 'glass', 'light', 'barrier']);
  assert.ok(Object.values(DESTRUCTIBLE_PROP_TYPES).every(item => item.maxHealth > 0 && item.debrisCount <= 14));
});

test('environmental damage advances visible damage stages at health thresholds', () => {
  const system = new EnvironmentalDamageSystem();
  system.register('crate-a', 'crate');
  const first = system.applyDamage('crate-a', 34);
  assert.equal(first.state.damageStage, 1);
  const second = system.applyDamage('crate-a', 20);
  assert.equal(second.state.damageStage, 2);
  assert.equal(second.state.destroyed, false);
});

test('destroyed props reach zero health and cannot be damaged or destroyed twice', () => {
  const system = new EnvironmentalDamageSystem();
  system.register('glass-a', 'glass');
  const result = system.applyDamage('glass-a', 80);
  assert.equal(result.destroyed, true);
  assert.equal(result.state.health, 0);
  assert.equal(system.applyDamage('glass-a', 80).applied, false);
});

test('invalid prop types and non-positive damage are safely rejected', () => {
  const system = new EnvironmentalDamageSystem();
  assert.equal(system.register('bad', 'unknown'), null);
  system.register('crate', 'crate');
  assert.equal(system.applyDamage('crate', 0).applied, false);
  assert.equal(system.applyDamage('missing', 30).applied, false);
});

test('reset restores health and clears damage stages for a new match', () => {
  const system = new EnvironmentalDamageSystem();
  system.register('barrier-a', 'barrier');
  system.applyDamage('barrier-a', 200);
  const snapshot = system.reset();
  assert.equal(snapshot[0].health, snapshot[0].maxHealth);
  assert.equal(snapshot[0].damageStage, 0);
  assert.equal(snapshot[0].destroyed, false);
});

test('range connects environmental hits to debris, replay events and collision/navigation cleanup', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const audio = fs.readFileSync(new URL('../audio-system.js', import.meta.url), 'utf8');
  assert.match(range, /function createDestructibleProps/);
  assert.match(range, /world\.addStaticMesh\(mesh\)/);
  assert.match(range, /function damageEnvironmentalProp/);
  assert.match(range, /const destructibleId = hit\?\.object\?\.userData\?\.destructibleId/);
  assert.match(range, /new AINavigationGrid\(world\.colliders\)/);
  assert.match(range, /function spawnEnvironmentalDebris/);
  assert.match(range, /function updateEnvironmentalDebris/);
  assert.match(range, /replayRecorder\.event\('environment-destroyed'/);
  assert.match(range, /environmentalDebris\.length >= 40/);
  assert.match(audio, /'glass-break'/);
  assert.match(audio, /'metal-break'/);
  assert.match(audio, /'prop-break'/);
});

test('destruction resets on new match and is cleared when returning to the menu', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /createDestructibleProps\(\);/);
  assert.match(range, /function clearEnvironmentalDestruction/);
  assert.match(range, /clearEnvironmentalDestruction\(\);/);
});
