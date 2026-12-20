import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('deployment map picker describes the selected map in a polite status region', () => {
  const menu = read('menu.js');
  assert.ok(menu.includes('for="map-select"'));
  assert.ok(menu.includes('id="map-select" aria-describedby="map-selection-status"'));
  assert.ok(menu.includes('id="map-selection-status" role="status" aria-live="polite" aria-atomic="true"'));
  assert.ok(menu.includes("mapSelect.addEventListener('change', updateMapDescription)"));
});

test('map selection status uses the selected map name and environment theme from map data', () => {
  const menu = read('menu.js');
  assert.ok(menu.includes('MAP_SELECT_OPTIONS.find(item => item.id === mapSelect.value)'));
  assert.ok(menu.includes("selected.name + ' · ' + selected.description"));
  assert.ok(menu.includes('updateMapDescription();'));
});

test('training lesson completion count and station guidance expose polite status semantics', () => {
  const html = read('index.html');
  const range = read('range.js');
  assert.ok(html.includes('id="training-progress-label" role="status" aria-live="polite" aria-atomic="true"'));
  assert.ok(html.includes('id="training-station-prompt" class="training-station-prompt" role="status" aria-live="polite" aria-atomic="true"'));
  assert.match(html, /id="training-control-guide"[^>]*aria-label="Training keyboard and controller controls"/);
  assert.ok(range.includes("setTrainingStatusText('training-station-prompt'"));
});

test('training lesson progress exposes live numeric and text values without repeated status writes', () => {
  const html = read('index.html');
  const range = read('range.js');
  assert.match(html, /role="progressbar" aria-label="Training lesson progress"[^>]*aria-valuemin="0" aria-valuemax="100"/);
  assert.ok(range.includes("setProgressBarValue($('training-progress-fill'), lesson ? state.progress * 100 : 0, 'lesson progress')"));
  const hud = read('hud-accessibility.js');
  assert.ok(hud.includes("progress.setAttribute('aria-valuenow', String(percent))"));
  assert.ok(hud.includes("percent + ' percent ' + String(description || 'progress')"));
  assert.ok(range.includes('if (element && element.textContent !== value) element.textContent = value'));
});

test('map route unlocks and hidden intel discoveries announce meaningful exploration events', () => {
  const range = read('range.js');
  assert.ok(range.includes("combatFeed.announce('SECTOR UNLOCKED', item.name + ' · NEW AREA ACCESSIBLE'"));
  assert.ok(range.includes("combatFeed.announce('HIDDEN INTEL RECOVERED', found.name + ' · +' + found.reward + ' POINTS'"));
  assert.ok(range.includes("item.name + ' UNLOCKED · NEW SECTOR ACCESSIBLE'"));
});

test('training lesson heading, instruction and progress bar provide atomic descriptive status', () => {
  const html = read('index.html');
  const range = read('range.js');
  assert.ok(html.includes('id="training-lesson-title" aria-live="polite" aria-atomic="true"'));
  assert.ok(html.includes('id="training-lesson-instruction" aria-live="polite" aria-atomic="true"'));
  assert.ok(html.includes('aria-describedby="training-lesson-title training-lesson-instruction"'));
  assert.ok(html.includes('aria-valuetext="0 percent lesson progress"'));
  assert.ok(range.includes("setProgressBarValue($('training-progress-fill'), lesson ? state.progress * 100 : 0, 'lesson progress')"));
});

test('training control guidance announces keyboard/controller source changes without frame-by-frame narration', () => {
  const html = read('index.html');
  const range = read('range.js');
  assert.ok(html.includes('id="training-control-guide" role="status" aria-live="polite" aria-atomic="true"'));
  assert.ok(range.includes("controller.on('inputsource', updatePrompts)")); 
  assert.ok(range.includes("controller.on('connection', event =>")); 
  assert.ok(range.includes("'MOVE: WASD · LOOK: MOUSE · SPRINT: SHIFT · JUMP: SPACE")); 
  assert.ok(range.includes("'MOVE: LEFT STICK · LOOK: RIGHT STICK · SPRINT: L3 · JUMP: A")); 
});

test('training stations distinguish first-time lessons from replay and completion is a saved modal result', () => {
  const html = read('index.html');
  const range = read('range.js');
  assert.ok(html.includes('id="training-complete" role="dialog" aria-modal="true"'));
  assert.ok(range.includes("state.completed.includes(nearest.id) ? 'REPLAY ' : 'START '")); 
  assert.ok(range.includes("combatFeed.announce('LESSON COMPLETE'")); 
  assert.ok(range.includes('writeSave(trainingSystem.save)'));
  assert.ok(range.includes('trainingCompletionShown'));
});
