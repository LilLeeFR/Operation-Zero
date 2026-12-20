import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAP_SELECT_OPTIONS, MULTIPLAYER_MAP_IDS, getMapDefinition } from '../map-system.js';

test('Harbor is the default combat map and all ten multiplayer maps remain selectable', () => {
  assert.equal(MAP_SELECT_OPTIONS[0].id, 'harbor');
  assert.equal(MULTIPLAYER_MAP_IDS.length, 10);
  assert.ok(MAP_SELECT_OPTIONS.some(option => option.id === 'training'));
  assert.ok(getMapDefinition('harbor').cover.length >= 10);
  assert.deepEqual(getMapDefinition('harbor').blueSpawn, { x: -10, y: 0.08, z: 10 });
  assert.deepEqual(getMapDefinition('harbor').redSpawn, { x: 10, y: 0.08, z: -10 });
});

test('Training deployments retain the dedicated Training Compound map', () => {
  const menuSource = readFileSync(new URL('../menu.js', import.meta.url), 'utf8');
  assert.ok(menuSource.includes("const selectedMap = mode === 'training' ? 'training' : ($('map-select')?.value || 'harbor');"));
});
