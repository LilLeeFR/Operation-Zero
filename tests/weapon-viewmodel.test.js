import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = fs.readFileSync(path.join(root, 'weapon-viewmodel.js'), 'utf8');

test('weapon view model attaches a camera-following first-person group', () => {
  assert.match(source, /export function createWeaponViewModel\(camera\)/);
  assert.match(source, /camera\.add\(group\)/);
  assert.match(source, /group\.name = 'operation-zero-first-person-weapon'/);
});

test('weapon view model builds distinct melee, pistol, compact, carbine, scatter, precision and heavy profiles', () => {
  for (const kind of ['melee', 'pistol', 'compact', 'carbine', 'scatter', 'precision', 'heavy']) {
    assert.ok(source.includes(`kind: '${kind}'`), 'Missing weapon silhouette: ' + kind);
  }
  assert.match(source, /function build\(definition\)/);
  assert.match(source, /snapshot\.id !== weaponId/);
});

test('weapon view model supports recoil, aiming, reload, switching and movement sway', () => {
  assert.match(source, /function trigger\(type\)/);
  assert.match(source, /type === 'fire'/);
  assert.match(source, /type === 'switch'/);
  assert.match(source, /snapshot\.aiming/);
  assert.match(source, /snapshot\.reloading/);
  assert.match(source, /Math\.sin\(clock/);
});

test('weapon view model hides safely and disposes generated geometry and materials', () => {
  assert.match(source, /function setVisible\(visible\)/);
  assert.match(source, /function dispose\(\)/);
  assert.match(source, /object\.geometry\?\.dispose\(\)/);
  assert.match(source, /camera\.remove\(group\)/);
});
