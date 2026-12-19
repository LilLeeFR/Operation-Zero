import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MAP_ACCESS_MECHANISMS, MapAccessSystem, isAccessThresholdOccupied } from '../map-access-system.js';

test('Floodgate and Blacksite have distinct authored access mechanisms', () => {
  assert.equal(MAP_ACCESS_MECHANISMS.length, 2);
  assert.equal(MAP_ACCESS_MECHANISMS[0].id, 'floodgate-canal-gate');
  assert.equal(MAP_ACCESS_MECHANISMS[1].id, 'blacksite-security-door');
  assert.equal(MAP_ACCESS_MECHANISMS[1].position.z, 5.3);
  assert.equal(MAP_ACCESS_MECHANISMS[0].openOffsetY, -3.85);
  assert.equal(MAP_ACCESS_MECHANISMS[1].openOffsetY, 3.5);
  assert.equal(MAP_ACCESS_MECHANISMS[1].width, 4.8);
  assert.equal(new MapAccessSystem('floodgate').snapshot().mechanismId, 'floodgate-canal-gate');
  assert.equal(new MapAccessSystem('blacksite').snapshot().mechanismId, 'blacksite-security-door');
  assert.equal(new MapAccessSystem('dustline').snapshot().mechanismId, null);
});

test('access gate opens and closes with explicit state and idempotent set operations', () => {
  const gate = new MapAccessSystem('floodgate');
  assert.equal(gate.snapshot().open, false);
  assert.equal(gate.setOpen(true).changed, true);
  assert.equal(gate.snapshot().open, true);
  assert.equal(gate.setOpen(true).changed, false);
  assert.equal(gate.toggle().open, false);
  assert.equal(gate.toggle().open, true);
  assert.equal(gate.reset().open, false);
});

test('invalid access state requests are rejected without changing the gate', () => {
  const gate = new MapAccessSystem('floodgate');
  assert.equal(gate.setOpen('open'), null);
  assert.equal(gate.setOpen(null), null);
  assert.equal(gate.snapshot().open, false);
  assert.equal(new MapAccessSystem(null).setOpen(true), null);
});

test('gate threshold occupancy detects players and AI agents without false positives', () => {
  assert.equal(isAccessThresholdOccupied([{ x: 0, z: 0 }]), true);
  assert.equal(isAccessThresholdOccupied([{ x: 0, z: 5.3 }], { centerX: 0, centerZ: 5.3, halfWidth: 2.55, halfDepth: 0.72 }), true);
  assert.equal(isAccessThresholdOccupied([{ x: 6.2, z: 0 }, { x: 0, z: 0.8 }]), false);
  assert.equal(isAccessThresholdOccupied([{ x: NaN, z: 0 }, null, { x: 7, z: 1 }]), false);
  assert.equal(isAccessThresholdOccupied(null), false);
  assert.equal(isAccessThresholdOccupied([{ x: 1, z: 1 }], { halfWidth: 0.5, halfDepth: 0.5 }), false);
});

test('map access mechanisms are physically built, collision-aware and controlled by their map switches', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /new MapAccessSystem\(activeMap\.id\)/);
  assert.match(range, /buildMapAccessMechanism\(\)/);
  assert.match(range, /block\(\[-5\.8,2\.1,0\],\[0\.4,3\.6,9\.6\],darkConcrete\)/);
  assert.match(range, /block\(\[5\.8,2\.1,0\],\[0\.4,3\.6,9\.6\],darkConcrete\)/);
  assert.match(range, /block\(\[-4\.2,2\.1,4\.8\],\[3\.6,3\.6,0\.4\],darkConcrete\)/);
  assert.match(range, /block\(\[4\.2,2\.1,4\.8\],\[3\.6,3\.6,0\.4\],darkConcrete\)/);
  assert.match(range, /block\(\[0,3\.3,4\.8\],\[4\.8,1\.2,0\.4\],darkConcrete\)/);
  assert.match(range, /block\(\[-4\.2,2\.1,4\.8\],\[3\.6,3\.6,0\.4\],darkConcrete\)/);
  assert.match(range, /block\(\[4\.2,2\.1,4\.8\],\[3\.6,3\.6,0\.4\],darkConcrete\)/);
  assert.match(range, /world\.addStaticMesh\(panel\)/);
  assert.match(range, /world\.addStaticMesh\(mapAccessVisual\.panel\)/);
  assert.match(range, /rebuildAINavigationForMapAccess\(\)/);
  assert.match(range, /duration: 0\.85/);
  assert.match(range, /world\.colliders\.splice\(index, 1\)/);
  assert.match(range, /applyMapAccessMechanismState\(result\.active\)/);
  assert.match(range, /updateMapAccessAnimation\(dt\)/);
  assert.match(range, /mapAccessVisual\.panel\.position\.y/);
  assert.match(range, /applyReplayMapControlState\(timeMs\)/);
  assert.match(range, /applyMapAccessMechanismState\(active, false, true\)/);
});

test('gate close is refused while a player or AI agent occupies the canal threshold', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /function isMapAccessThresholdOccupied\(\)/);
  assert.match(range, /isAccessThresholdOccupied\(/);
  assert.match(range, /mapAccessSystem\?\.mechanism\?\.threshold/);
  assert.match(range, /player\.position/);
  assert.match(range, /enemy\.agent\.position/);
  assert.match(range, /ACCESS CLOSURE BLOCKED/);
});
