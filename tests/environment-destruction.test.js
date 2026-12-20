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


test('environment replay restores exact damage stages and destruction at a requested timestamp', () => {
  const system = new EnvironmentalDamageSystem();
  system.register('crate-a', 'crate'); system.register('glass-a', 'glass');
  const events = [
    { timeMs: 100, type: 'environment-damage', data: { id: 'crate-a', health: 46, damageStage: 1, destroyed: false } },
    { timeMs: 200, type: 'environment-damage', data: { id: 'glass-a', health: 0, damageStage: 3, destroyed: true } },
    { timeMs: 300, type: 'environment-damage', data: { id: 'crate-a', health: 12, damageStage: 2, destroyed: false } },
    { timeMs: 400, type: 'environment-destroyed', data: { id: 'crate-a' } },
  ];
  let state = system.setReplayState(events, 250);
  assert.equal(state.find(item => item.id === 'crate-a').health, 46);
  assert.equal(state.find(item => item.id === 'glass-a').destroyed, true);
  state = system.setReplayState(events, 350);
  assert.equal(state.find(item => item.id === 'crate-a').health, 12);
  assert.equal(state.find(item => item.id === 'crate-a').damageStage, 2);
  assert.equal(state.find(item => item.id === 'crate-a').destroyed, false);
  state = system.setReplayState(events, 500);
  assert.equal(state.find(item => item.id === 'crate-a').destroyed, true);
});

test('environment replay seeking backwards resets prior damage and ignores malformed or unknown events', () => {
  const system = new EnvironmentalDamageSystem(); system.register('barrier-a', 'barrier');
  const events = [
    { timeMs: 0, type: 'environment-damage', data: { id: 'barrier-a', health: 90, damageStage: 1 } },
    { timeMs: 100, type: 'environment-damage', data: { id: 'barrier-a', health: 0, damageStage: 3, destroyed: true } },
    { timeMs: 200, type: 'environment-damage', data: { id: 'unknown', health: 1 } },
    { timeMs: 250, type: 'environment-damage', data: { id: 'barrier-a', health: 'invalid' } },
  ];
  assert.equal(system.setReplayState(events, 150).find(item => item.id === 'barrier-a').destroyed, true);
  const rewound = system.setReplayState(events, 50).find(item => item.id === 'barrier-a');
  assert.equal(rewound.health, 90); assert.equal(rewound.damageStage, 1); assert.equal(rewound.destroyed, false);
  assert.equal(system.setReplayState(events, -1), false);
  assert.equal(system.get('barrier-a').health, 90);
});

test('environment replay orders same-time events stably and clamps recorded health to registered bounds', () => {
  const system = new EnvironmentalDamageSystem(); system.register('crate-a', 'crate');
  const state = system.setReplayState([
    { timeMs: 10, type: 'environment-damage', data: { id: 'crate-a', health: 1000, damageStage: 0 } },
    { timeMs: 10, type: 'environment-damage', data: { id: 'crate-a', health: -10, damageStage: 8 } },
  ], 10)[0];
  assert.equal(state.health, 0); assert.equal(state.damageStage, 3); assert.equal(state.destroyed, true);
});

test('indexed environmental replay streams restore only registered props and support backward seeks', () => {
  const system = new EnvironmentalDamageSystem();
  system.register('crate-a', 'crate');
  system.register('crate-b', 'crate');
  const streams = Object.create(null);
  streams['crate-a'] = [
    { timeMs: 10, type: 'environment-damage', data: { id: 'crate-a', health: 30, damageStage: 2 } },
    { timeMs: 20, type: 'environment-destroyed', data: { id: 'crate-a' } },
  ];
  streams['crate-b'] = [
    { timeMs: 15, type: 'environment-damage', data: { id: 'crate-b', health: 60, damageStage: 1 } },
  ];
  assert.equal(system.setReplayState(streams, 25, true).find(state => state.id === 'crate-a').destroyed, true);
  const rewound = system.setReplayState(streams, 12, true);
  assert.equal(rewound.find(state => state.id === 'crate-a').health, 30);
  assert.equal(rewound.find(state => state.id === 'crate-b').health, 80);
});
