import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MAP_MACHINERY, MapMachinerySystem } from '../map-machinery-system.js';
import { getMapControl } from '../map-control-system.js';

test('Foundry exposes one authored exhaust rotor and other maps remain unaffected', () => {
  assert.equal(MAP_MACHINERY.length, 1);
  assert.equal(MAP_MACHINERY[0].id, 'foundry-exhaust-rotor');
  assert.equal(new MapMachinerySystem('foundry').snapshot().mechanismId, 'foundry-exhaust-rotor');
  assert.equal(new MapMachinerySystem('dustline').snapshot().mechanismId, null);
  assert.match(getMapControl('foundry').effect, /exhaust rotor/i);
});

test('rotor starts and stops deterministically with bounded frame updates', () => {
  const system = new MapMachinerySystem('foundry');
  assert.equal(system.snapshot().active, false);
  assert.equal(system.update(0.1).angle, 0);
  assert.equal(system.setActive(true), true);
  const first = system.update(0.1);
  assert.ok(first.angle > 0);
  assert.equal(system.setActive(true), false);
  const second = system.update(0.1);
  assert.ok(second.angle > first.angle);
  assert.equal(system.setActive(false), true);
  assert.equal(system.snapshot().angle, 0);
  assert.equal(system.update(0.1).angle, 0);
});

test('rotor update ignores invalid delta and caps long frames', () => {
  const system = new MapMachinerySystem('foundry');
  system.setActive(true);
  const capped = system.update(1000);
  assert.ok(Math.abs(capped.angle - 0.24) < 1e-9);
  assert.equal(system.update(NaN).angle, capped.angle);
  assert.equal(system.update(Infinity).angle, capped.angle);
});

test('replay state reconstructs the same rotor angle from activation time', () => {
  const system = new MapMachinerySystem('foundry');
  assert.equal(system.setReplayState(true, 2.5), true);
  const expected = (2.4 * 2.5) % (Math.PI * 2);
  assert.ok(Math.abs(system.snapshot().angle - expected) < 1e-9);
  system.setReplayState(false, 0);
  assert.equal(system.snapshot().angle, 0);
});

test('reset clears the rotor and invalid mechanisms cannot be activated', () => {
  const system = new MapMachinerySystem('foundry');
  system.setActive(true);
  system.update(0.1);
  assert.equal(system.reset().active, false);
  assert.equal(system.snapshot().angle, 0);
  assert.equal(new MapMachinerySystem('training').setActive(true), false);
  assert.equal(new MapMachinerySystem(null).setReplayState(true, 1), false);
});

test('live Foundry rotor is built, animated, switch-controlled and replay-restorable', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.ok(range.includes('new MapMachinerySystem(activeMap.id)'));
  assert.ok(range.includes('function buildMapMachinery()'));
  assert.ok(range.includes('new THREE.TorusGeometry(mechanism.radius'));
  assert.ok(range.includes('rotor.rotation.z = Number.isFinite(angle) ? angle : 0'));
  assert.ok(range.includes('mapMachinerySystem?.setActive(result.active)'));
  assert.ok(range.includes('function updateMapMachinery(dt)'));
  assert.ok(range.includes('mapMachinerySystem?.setReplayState(active, elapsedSeconds)'));
  assert.ok(range.includes('replayPlayback ? mapMachinerySystem?.snapshot() : mapMachinerySystem?.update(dt)'));
  assert.ok(range.includes('mapMachinerySystem?.reset()'));
  assert.ok(range.includes('updateMapMachinery(dt)'));
});
