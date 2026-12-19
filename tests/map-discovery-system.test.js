import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MAPS, MULTIPLAYER_MAP_IDS } from '../map-system.js';
import { getMapDiscoveries, getMapDiscovery, MapDiscoverySystem, normalizeMapDiscoveries } from '../map-discovery-system.js';

test('every multiplayer map has one unique, readable intel record within the arena and clear of authored cover', () => {
  const discoveries = getMapDiscoveries();
  assert.equal(discoveries.length, MULTIPLAYER_MAP_IDS.length);
  assert.equal(new Set(discoveries.map(item => item.id)).size, discoveries.length);
  assert.deepEqual(discoveries.map(item => item.mapId).sort(), [...MULTIPLAYER_MAP_IDS].sort());
  for (const item of discoveries) {
    const map = MAPS[item.mapId];
    assert.ok(map, 'Missing map: ' + item.mapId);
    assert.ok(item.name && item.title && item.text.length > 40);
    assert.ok(Math.abs(item.position.x) < 31 && Math.abs(item.position.z) < 31);
    const overlapsCover = map.cover.some(([x, z, width, depth]) =>
      Math.abs(item.position.x - x) < width / 2 + 0.75 &&
      Math.abs(item.position.z - z) < depth / 2 + 0.75);
    assert.equal(overlapsCover, false, item.mapId + ' intel console overlaps authored cover');
  }
});

test('nearest discovery is range-limited and disappears after collection', () => {
  const item = getMapDiscovery('dustline');
  const system = new MapDiscoverySystem('dustline');
  assert.equal(system.nearest({ x: item.position.x + 5, z: item.position.z }, 4.2), null);
  assert.equal(system.nearest(item.position, 4.2).id, item.id);
  assert.equal(system.collect(item.id).id, item.id);
  assert.equal(system.nearest(item.position, 4.2), null);
  assert.deepEqual(system.snapshot(), { mapId: 'dustline', total: 1, found: 1, remaining: 0, discoveryId: item.id });
});

test('a map discovery cannot be collected on a different map or more than once', () => {
  const dustline = getMapDiscovery('dustline');
  const system = new MapDiscoverySystem('floodgate');
  assert.equal(system.collect(dustline.id), null);
  const floodgate = getMapDiscovery('floodgate');
  assert.equal(system.collect(floodgate.id).id, floodgate.id);
  assert.equal(system.collect(floodgate.id), null);
});

test('saved map intel normalization removes duplicates and unknown IDs without losing valid records', () => {
  const valid = getMapDiscoveries().slice(0, 2).map(item => item.id);
  assert.deepEqual(normalizeMapDiscoveries([valid[0], 'unknown-id', valid[0], valid[1], 7]), valid);
  assert.deepEqual(normalizeMapDiscoveries(null), []);
});

test('map consoles persist recovery before changing local discovery state and are omitted from Zombies', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const save = fs.readFileSync(new URL('../saves.js', import.meta.url), 'utf8');
  const index = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const consoleStart = range.indexOf('function collectMapDiscovery');
  const saveWrite = range.indexOf('writeSave(save)', consoleStart);
  const collect = range.indexOf('mapDiscoverySystem.collect(id)', consoleStart);
  assert.ok(consoleStart >= 0 && saveWrite > consoleStart && collect > saveWrite);
  assert.match(range, /new MapDiscoverySystem\(activeMap\.id, loadSave\(\)\.profile\.mapIntelFound\)/);
  assert.match(range, /buildMapDiscoveryConsole\(\)/);
  assert.match(range, /activeMode !== 'zombies' && activeMode !== 'training'/);
  assert.match(range, /mapDiscoverySystem\?\.nearest\(player\.position, 4\.2\)/);
  assert.match(range, /keyboardInteract \|\| controllerInteracting/);
  assert.match(save, /mapIntelFound: \[\]/);
  assert.match(save, /normalizeMapDiscoveries\(data\.profile\.mapIntelFound\)/);
  assert.match(index, /id="map-intel-interaction"[^>]*role="status"/);
});

test('player profile exposes recovered story text and sealed records as an accessible collection', () => {
  const menu = fs.readFileSync(new URL('../menu.js', import.meta.url), 'utf8');
  const styles = fs.readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  assert.match(menu, /getMapDiscoveries/);
  assert.match(menu, /MAP INTEL ARCHIVE/);
  assert.match(menu, /item\.text/);
  assert.match(menu, /role="listitem"/);
  assert.match(styles, /\.map-intel-records/);
});
