import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MAPS } from '../map-system.js';
import { MapDiscoverySystem, getMapDiscovery, normalizeMapDiscoveries } from '../map-discovery-system.js';
import { loadSave } from '../saves.js';

test('each original multiplayer map has one unique authored environmental intel discovery', () => {
  const mapIds = Object.keys(MAPS).filter(id => id !== 'training');
  const discoveries = mapIds.map(id => getMapDiscovery(id));
  assert.equal(mapIds.length, 10);
  assert.ok(discoveries.every(Boolean));
  assert.equal(new Set(discoveries.map(item => item.id)).size, 10);
  assert.ok(discoveries.every(item => item.name && item.title && item.text && Number.isFinite(item.position.x) && Number.isFinite(item.position.z)));
  assert.equal(getMapDiscovery('training'), null);
});

test('map discovery proximity is bounded and ignores invalid positions', () => {
  const item = getMapDiscovery('dustline');
  const system = new MapDiscoverySystem('dustline');
  assert.equal(system.nearest(null), null);
  assert.equal(system.nearest({ x: NaN, z: 0 }), null);
  assert.equal(system.nearest({ x: item.position.x + 5, z: item.position.z }, 4.2), null);
  assert.equal(system.nearest({ x: item.position.x + 2, z: item.position.z }, 1), null);
  assert.equal(system.nearest({ x: item.position.x + 2, z: item.position.z }, 2).id, item.id);
});

test('map intel can be collected exactly once and snapshot reflects completion', () => {
  const item = getMapDiscovery('harbor');
  const system = new MapDiscoverySystem('harbor');
  assert.equal(system.snapshot().remaining, 1);
  assert.equal(system.collect('not-harbor-intel'), null);
  assert.equal(system.collect(item.id).id, item.id);
  assert.equal(system.collect(item.id), null);
  assert.deepEqual(system.snapshot(), { mapId: 'harbor', total: 1, found: 1, remaining: 0, discoveryId: item.id });
  assert.equal(system.nearest(item.position), null);
});

test('saved discovery IDs are deduplicated and unknown or malformed entries are discarded', () => {
  const known = getMapDiscovery('relay').id;
  const second = getMapDiscovery('observatory').id;
  assert.deepEqual(normalizeMapDiscoveries([known, known, 'unknown', null, 4, second]), [known, second]);
  assert.deepEqual(normalizeMapDiscoveries('invalid'), []);
  assert.deepEqual(normalizeMapDiscoveries(null), []);
});

test('map discovery terminals, contextual prompts and input paths are integrated into the existing range', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const saves = fs.readFileSync(new URL('../saves.js', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const menu = fs.readFileSync(new URL('../menu.js', import.meta.url), 'utf8');
  assert.match(range, /new MapDiscoverySystem\(activeMap\.id, loadSave\(\)\.profile\.mapIntelFound\)/);
  assert.match(range, /buildMapDiscoveryConsole\(\)/);
  assert.match(range, /collectMapDiscovery\(nearestMapDiscovery\.id\)/);
  assert.match(range, /combatFeed\.announce\(found\.title, found\.text, 'success', 6\)/);
  assert.match(range, /gameplayInput\.pressed\.reload\);/);
  assert.match(range, /includeMapIntel: false/);
  assert.match(range, /writeSave\(save\)/);
  const collectStart = range.indexOf('function collectMapDiscovery');
  assert.ok(range.indexOf('if (!writeSave(save))', collectStart) < range.indexOf('mapDiscoverySystem.collect(id)', collectStart));
  assert.match(saves, /normalizeMapDiscoveries\(data\.profile\.mapIntelFound\)/);
  assert.match(html, /id="map-intel-interaction"/);
  assert.match(menu, /getMapDiscoveries\(\)/);
  assert.match(menu, /MAP INTEL ARCHIVE/);
  assert.match(menu, /mapIntel\.length/);
});

test('legacy profile saves initialize and persist a validated map intel collection', () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: key => store.has(key) ? store.get(key) : null,
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: key => store.delete(key),
  };
  try {
    store.set('operation-zero-save', JSON.stringify({
      version: 3,
      profile: { mapIntelFound: ['dustline-ledger', 'dustline-ledger', 'not-a-real-file'] },
    }));
    const loaded = loadSave();
    assert.deepEqual(loaded.profile.mapIntelFound, ['dustline-ledger']);
    const persisted = JSON.parse(store.get('operation-zero-save'));
    assert.deepEqual(persisted.profile.mapIntelFound, ['dustline-ledger']);
  } finally {
    delete globalThis.localStorage;
  }
});
