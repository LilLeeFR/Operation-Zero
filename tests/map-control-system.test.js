import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MAPS, MULTIPLAYER_MAP_IDS } from '../map-system.js';
import { getMapControl, getMapControls, MapControlSystem } from '../map-control-system.js';

test('each multiplayer map has one unique interactive control with an authored environmental effect', () => {
  const controls = getMapControls();
  assert.equal(controls.length, MULTIPLAYER_MAP_IDS.length);
  assert.equal(new Set(controls.map(item => item.id)).size, controls.length);
  assert.ok(controls.every(item => Number.isInteger(item.color) && item.color >= 0 && item.color <= 0xffffff));
  assert.ok(new Set(controls.map(item => item.color)).size >= 8);
  assert.deepEqual(controls.map(item => item.mapId).sort(), [...MULTIPLAYER_MAP_IDS].sort());
  for (const item of controls) {
    assert.ok(item.name && item.title && item.effect);
    assert.ok(Math.abs(item.position.x) < 31 && Math.abs(item.position.z) < 31);
    const map = MAPS[item.mapId];
    assert.ok(map);
    const overlapsCover = map.cover.some(([x, z, width, depth]) =>
      Math.abs(item.position.x - x) < width / 2 + 0.75 &&
      Math.abs(item.position.z - z) < depth / 2 + 0.75);
    assert.equal(overlapsCover, false, item.mapId + ' control panel overlaps authored cover');
    for (const offset of [-3.5, 0, 3.5]) {
      const lampX = item.position.x + offset;
      const lampZ = item.position.z + (item.effectDirection ?? (item.position.z >= 0 ? 1 : -1)) * 5.5;
      const lampOverlapsCover = map.cover.some(([x, z, width, depth]) => Math.abs(lampX - x) < width / 2 + 0.75 && Math.abs(lampZ - z) < depth / 2 + 0.75);
      assert.equal(lampOverlapsCover, false, item.mapId + ' auxiliary lamp overlaps authored cover');
    }
  }
  assert.match(getMapControl('floodgate').effect, /canal access gate/i);
  assert.match(getMapControl('blacksite').effect, /security shutter/i);
  assert.equal(getMapControl('training'), null);
});

test('each map control has a distinct authored environment-light identity', () => {
  const controls = getMapControls();
  assert.equal(new Set(controls.map(item => item.color)).size, controls.length);
  assert.ok(controls.every(item => Number.isInteger(item.color) && item.color > 0 && item.color <= 0xffffff));
});

test('environment light posts are positioned clear of each map\'s authored cover', () => {
  for (const control of getMapControls()) {
    const map = MAPS[control.mapId];
    const lightZ = control.position.z + (control.effectDirection ?? (control.position.z >= 0 ? 1 : -1)) * 5.5;
    for (const offset of [-3.5, 0, 3.5]) {
      const x = control.position.x + offset;
      const overlapsCover = map.cover.some(([cx, cz, width, depth]) =>
        Math.abs(x - cx) < width / 2 + 0.75 &&
        Math.abs(lightZ - cz) < depth / 2 + 0.75);
      assert.equal(overlapsCover, false, control.mapId + ' effect light overlaps cover');
    }
  }
});

test('control interaction is proximity-limited and ignores invalid positions', () => {
  const control = getMapControl('dustline');
  const system = new MapControlSystem('dustline');
  assert.equal(system.nearest(null), null);
  assert.equal(system.nearest({ x: NaN, z: 0 }), null);
  assert.equal(system.nearest({ x: control.position.x + 5, z: control.position.z }, 3.6), null);
  assert.equal(system.nearest(control.position, 3.6).id, control.id);
});

test('environment switch toggles on and off and rejects controls from another map', () => {
  const dustline = getMapControl('dustline');
  const floodgate = getMapControl('floodgate');
  const system = new MapControlSystem('dustline');
  assert.equal(system.snapshot().active, false);
  assert.equal(system.toggle(floodgate.id), null);
  assert.equal(system.toggle(dustline.id).action, 'activated');
  assert.equal(system.nearest(dustline.position).active, true);
  assert.equal(system.toggle(dustline.id).action, 'deactivated');
  assert.equal(system.snapshot().active, false);
  system.toggle(dustline.id);
  assert.equal(system.reset().active, false);
});

test('live range builds the control panel, applies its visual state and records replay events', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /new MapControlSystem\(activeMap\.id\)/);
  assert.match(range, /buildMapControlConsole\(\)/);
  assert.match(range, /interactMapControl\(nearestMapControl\.id\)/);
  assert.match(range, /replayRecorder\.event\('environment-control'/);
  assert.match(range, /function applyReplayMapControlState\(timeMs\)/);
  assert.match(range, /applyReplayMapControlState\(timeMs\)/);
  assert.match(range, /controlEvent\?\.type === 'environment-control'/);
  assert.match(range, /mapControlSystem\.active !== active/);
  assert.match(range, /nearestMapControl = playerAlive/);
  assert.match(range, /mapControlObjects\.get\(id\)/);
  assert.match(range, /effectLights\.push\(\{ lamp, light: effectLight \}\)/);
  assert.match(range, /visual\.effectMaterial\.emissiveIntensity = active \? 1\.6 : 0\.08/);
  assert.match(range, /effect\.light\.intensity = active \? 1\.25 : 0\.12/);
  assert.match(range, /visual\.effectMaterial\.emissiveIntensity = active \? 1\.6 : 0\.08/);
  assert.match(range, /for \(const effect of visual\.effectLights\)/);
  assert.match(range, /effect\.light\.color\.setHex\(active \? color : 0x657276\)/);
  const resetBlock = range.match(/function resetMapControl\(\)[\s\S]*?\n  }/)?.[0] || '';
  const interactionBlock = range.match(/function interactMapControl\(id\)[\s\S]*?\n  }/)?.[0] || '';
  assert.doesNotMatch(resetBlock, /environmentLamp/);
  assert.doesNotMatch(interactionBlock, /environmentLamp/);
  assert.match(range, /function resetMapControl\(\)/);
  assert.match(range, /applyMapControlVisualState\(false\)/);
  assert.match(range, /function applyReplayMapControlState\(timeMs\)/);
  assert.match(range, /applyMapControlVisualState\(active, control\.id, control\.color\)/);
  assert.match(range, /resetMapControl\(\);/);
  assert.match(range, /includeMapIntel: false/);
});

test('map controls use the shared contextual interaction prompt and keyboard/controller paths', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(range.includes("nearestRelayTerminal ?"));
  assert.ok(range.includes("nearestMapControl ? 'E / X"));
  assert.match(range, /Boolean\(nearestMapDiscovery \|\| nearestMapControl \|\| nearestRelayTerminal\?\.canStart \|\| nearestMapLift\?\.canCall\)/);
  assert.match(range, /keyboardInteract \|\| controllerInteracting/);
  assert.match(html, /id="map-intel-interaction"/);
});
