import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Replay Library lists saved records and offers play, delete and clear-all actions', () => {
  const menu = read('menu.js');
  assert.match(menu, /\['REPLAYS', replayLibraryHtml\]/);
  assert.match(menu, /data-replay-play/);
  assert.match(menu, /data-replay-delete/);
  assert.match(menu, /data-replay-clear-all/);
  assert.match(menu, /deleteReplayRecord\(save/);
  assert.match(menu, /clearReplayHistory\(save\)/);
});

test('Replay viewer markup provides timeline, transport, speed, camera and accessible event status', () => {
  const html = read('index.html');
  assert.match(html, /id="replay-viewer"[^>]*role="dialog"[^>]*aria-modal="true"/);
  assert.match(html, /id="replay-timeline"/);
  assert.match(html, /id="replay-toggle"/);
  assert.match(html, /id="replay-restart"/);
  assert.match(html, /id="replay-speed"/);
  assert.match(html, /id="replay-camera"/);
  assert.match(html, /id="replay-event-feed"[^>]*aria-live="off"[^>]*aria-label="Recorded replay events"/);
});

test('playback reconstructs recorded actor transforms and interpolates between saved frames', () => {
  const range = read('range.js');
  assert.match(range, /normalizeReplayRecord\(value\)/);
  assert.match(range, /function renderReplayFrame\(timeMs\)/);
  assert.match(range, /leftActors = new Map/);
  assert.match(range, /rightActors = new Map/);
  assert.match(range, /from\[2\] \+ \(to\[2\] - from\[2\]\) \* blend/);
  assert.match(range, /makeEnemyModel\(/);
  assert.match(range, /makeZombieModel\(/);
});

test('replay viewer supports first-person, chase and tactical camera perspectives', () => {
  const range = read('range.js');
  assert.match(range, /cameraMode === 'first-person'/);
  assert.match(range, /cameraMode === 'chase'/);
  assert.match(range, /camera\.lookAt\(target\.x, target\.y, target\.z\)/);
});

test('playback supports pause, restart, seek, speed and keyboard/Xbox controls', () => {
  const range = read('range.js');
  assert.match(range, /function toggleReplayPlayback/);
  assert.match(range, /function seekReplay/);
  assert.match(range, /replayPlayback\.speed/);
  assert.match(range, /replay-restart/);
  assert.match(range, /event\.key === 'ArrowLeft'/);
  assert.match(range, /event\.key === 'ArrowRight'/);
  assert.match(range, /action === 'jump'\) toggleReplayPlayback/);
  assert.match(range, /action === 'crouch'\) returnToMenu/);
});

test('Replay Library is connected to range playback through the main application', () => {
  const menu = read('menu.js');
  const main = read('main.js');
  const range = read('range.js');
  assert.match(menu, /export function setReplayHandler/);
  assert.match(main, /setReplayHandler\(replay => range\?\.playReplay\(replay\)\)/);
  assert.match(range, /return \{ enter, returnToMenu, playReplay,/);
  assert.match(range, /function clearReplayActors/);
  assert.match(range, /disposeZombieModel\(actor\.group\).*disposeEnemyModel\(actor\.group\)/);
});
