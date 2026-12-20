import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MAP_SELECT_OPTIONS } from '../map-system.js';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('every deployment map has a unique id, readable theme and authored description', () => {
  assert.equal(MAP_SELECT_OPTIONS.length, 11);
  assert.equal(new Set(MAP_SELECT_OPTIONS.map(map => map.id)).size, MAP_SELECT_OPTIONS.length);
  assert.ok(MAP_SELECT_OPTIONS.every(map => map.name && map.type && map.description && map.description.length >= 24));
  assert.equal(MAP_SELECT_OPTIONS[0].id, 'harbor');
  assert.notEqual(MAP_SELECT_OPTIONS[0].type, 'TRAINING ONLY');
  assert.equal(MAP_SELECT_OPTIONS[1].id, 'training');
  assert.equal(MAP_SELECT_OPTIONS[1].type, 'TRAINING ONLY');
});

test('map picker is labelled and its selected map description is announced on user changes', () => {
  const menu = read('menu.js');
  assert.match(menu, /id="map-select" aria-describedby="map-selection-status"/);
  assert.match(menu, /id="map-selection-status" role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(menu, /mapSelect\.addEventListener\('change', updateMapDescription\)/);
  assert.match(menu, /selected\.name \+ ' · ' \+ selected\.description/);
});

test('each game mode remains an immediate launch action with its own accessible explanation', () => {
  const menu = read('menu.js');
  const start = menu.indexOf('const DEPLOY_MODE_OPTIONS');
  const end = menu.indexOf('const mapOptionsHtml', start);
  const modes = menu.slice(start, end);
  const expected = ['training', 'ffa', 'tdm', 'domination', 'hardpoint', 'kill-confirmed', 'king-of-hill', 'search-destroy', 'gun-game', 'zombies'];
  for (const id of expected) {
    assert.ok(modes.includes("id: '" + id + "'"));
    assert.ok(menu.includes('id="mode-description-${mode.id}"'));
  }
  assert.match(menu, /aria-label="Launch \$\{mode\.label\.toLowerCase\(\)\}" aria-describedby="mode-description-\$\{mode\.id\}"/);
  assert.match(menu, /role="group" aria-label="Available game modes"/);
  assert.match(menu, /data-deploy-mode/);
});

test('deployment callback forwards the selected mode, map and Zombies modifier to the existing play handler', () => {
  const menu = read('menu.js');
  assert.match(menu, /const selectedMap = mode === 'training' \? 'training' : \(\$\('map-select'\)\?\.value \|\| 'harbor'\);/);
  assert.match(menu, /playHandler\(mode, selectedMap, mode === 'zombies'/);
  assert.match(menu, /\$\('zombie-modifier'\)\?\.value \|\| 'standard'/);
  assert.match(menu, /modifierSelect\.addEventListener\('change'/);
  assert.match(menu, /aria-describedby="zombie-modifier-description"/);
  assert.match(menu, /zombie-modifier-description" role="status" aria-live="polite"/);
});

test('screen-reader-only descriptions are visually hidden and mode controls retain visible focus', () => {
  const css = read('styles.css');
  assert.match(css, /\.sr-only \{ position:absolute !important/);
  assert.match(css, /\.deployment-mode-group \.btn:focus-visible/);
  assert.match(css, /\.map-selection-status/);
});

test('keyboard and controller panel navigation include the map selector and all enabled launch buttons in DOM order', () => {
  const menu = read('menu.js');
  assert.match(menu, /button:not\(\[disabled\]\).*select:not\(\[disabled\]\)/);
  assert.match(menu, /function panelFocusables\(\)/);
  assert.match(menu, /if \(active\?\.tagName === 'SELECT'\)/);
  assert.match(menu, /active\.dispatchEvent\(new Event\('change', \{ bubbles: true \}\)\)/);
  assert.match(menu, /element\.getClientRects\(\)\.length > 0/);
});
