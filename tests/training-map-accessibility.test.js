import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('deployment map picker describes the selected map in a polite status region', () => {
  const menu = read('menu.js');
  assert.ok(menu.includes('for="map-select"'));
  assert.ok(menu.includes('id="map-select" aria-describedby="map-selection-description"'));
  assert.ok(menu.includes('id="map-selection-description" role="status" aria-live="polite" aria-atomic="true"'));
  assert.ok(menu.includes("mapSelect?.addEventListener('change', updateMapDescription)"));
});

test('map selection status uses the selected map name and environment theme from map data', () => {
  const menu = read('menu.js');
  assert.ok(menu.includes('MAP_SELECT_OPTIONS.find(item => item.id === mapSelect?.value)'));
  assert.ok(menu.includes("selected.name + ' · ' + selected.type + ' · AVAILABLE FOR THE SELECTED COMBAT MODE'"));
  assert.ok(menu.includes('updateMapDescription();'));
});

test('training lesson completion count and station guidance expose polite status semantics', () => {
  const html = read('index.html');
  const range = read('range.js');
  assert.ok(html.includes('id="training-progress-label" role="status" aria-live="polite" aria-atomic="true"'));
  assert.ok(html.includes('id="training-station-prompt" class="training-station-prompt" role="status" aria-live="polite" aria-atomic="true"'));
  assert.ok(html.includes('id="training-control-guide" aria-label="Training keyboard and controller controls"'));
  assert.ok(range.includes("setTrainingStatusText('training-station-prompt'"));
});

test('training lesson progress exposes live numeric and text values without repeated status writes', () => {
  const html = read('index.html');
  const range = read('range.js');
  assert.ok(html.includes('role="progressbar" aria-label="Training lesson progress" aria-valuemin="0" aria-valuemax="100"'));
  assert.ok(range.includes("parentElement?.setAttribute('aria-valuenow', String(trainingProgress))"));
  assert.ok(range.includes("parentElement?.setAttribute('aria-valuetext', trainingProgress + ' percent lesson progress')"));
  assert.ok(range.includes('if (element && element.textContent !== value) element.textContent = value'));
});

test('map route unlocks and hidden intel discoveries announce meaningful exploration events', () => {
  const range = read('range.js');
  assert.ok(range.includes("combatFeed.announce('SECTOR UNLOCKED', item.name + ' · NEW AREA ACCESSIBLE'"));
  assert.ok(range.includes("combatFeed.announce('HIDDEN INTEL RECOVERED', found.name + ' · +' + found.reward + ' POINTS'"));
  assert.ok(range.includes("item.name + ' UNLOCKED · NEW SECTOR ACCESSIBLE'"));
});
