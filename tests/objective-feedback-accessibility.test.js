import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('objective HUD exposes labelled context while frame-updated score, state and time remain non-live', () => {
  const html = read('index.html');
  assert.match(html, /id="objective-hud" role="region" aria-label="Objective match status" aria-labelledby="objective-title" aria-describedby="objective-score objective-state objective-time"/);
  assert.match(html, /id="objective-score"[^>]*aria-live="off"/);
  assert.match(html, /id="objective-state"[^>]*aria-live="off"/);
  assert.match(html, /id="objective-time"[^>]*aria-live="off"/);
  assert.match(html, /id="combat-announcement" role="status" aria-live="polite" aria-atomic="true"/);
});

test('Domination and King of the Hill capture/neutralization changes use event-only announcements', () => {
  const objective = read('objective-modes.js');
  const range = read('range.js');
  assert.match(objective, /_updateDomination/);
  assert.match(objective, /_updateSinglePoint/);
  assert.match(objective, /type: 'zone-captured'/);
  assert.match(objective, /type: 'zone-neutralized'/);
  assert.match(range, /event\.type === 'zone-captured'/);
  assert.match(range, /event\.type === 'zone-neutralized'/);
  assert.match(range, /combatFeed\.announce\(friendly \? 'OBJECTIVE CAPTURED'/);
  assert.match(range, /combatFeed\.announce\('OBJECTIVE NEUTRALIZED'/);
});

test('Hardpoint rotation and Kill Confirmed tag confirmation/denial announce meaningful events', () => {
  const objective = read('objective-modes.js');
  const range = read('range.js');
  assert.match(objective, /type: 'point-rotated'/);
  assert.match(objective, /type: 'tag-confirmed'/);
  assert.match(objective, /type: 'tag-denied'/);
  assert.match(range, /combatFeed\.announce\('HARDPOINT ROTATED'/);
  assert.match(range, /combatFeed\.announce\(friendly \? 'DOG TAG CONFIRMED'/);
  assert.match(range, /combatFeed\.announce\(friendly \? 'DOG TAG DENIED'/);
});

test('Search and Destroy announces round starts, planted-objective transitions and round results only', () => {
  const range = read('range.js');
  assert.match(range, /combatFeed\.announce\('ROUND START'/);
  assert.match(range, /beforeBombState !== 'planted' && state\.bombState === 'planted'/);
  assert.match(range, /combatFeed\.announce\('OBJECTIVE PLANTED'/);
  assert.match(range, /combatFeed\.announce\(result\.team === 'blue' \? 'ROUND WON' : 'ROUND LOST'/);
  assert.match(range, /function beginNextSearchDestroyRound/);
});

test('Gun Game tier changes are announced only when the player advances', () => {
  const range = read('range.js');
  assert.match(range, /if \(attackerId === 'player'\)[\s\S]*?combatFeed\.announce\('GUN GAME TIER ADVANCED'/);
  assert.match(range, /function renderGunGameHud/);
});

test('map secrets and Zombies sector/objective discoveries use the same accessible event feed', () => {
  const range = read('range.js');
  assert.match(range, /combatFeed\.announce\('HIDDEN INTEL RECOVERED'/);
  assert.match(range, /combatFeed\.announce\('SECTOR UNLOCKED'/);
  assert.match(range, /combatFeed\.announce\('SECTOR DEFENSE INITIATED'/);
  assert.match(range, /combatFeed\.announce\('RELAY DEFENSE SUCCESSFUL'/);
  assert.match(range, /combatFeed\.announce\('ANNEX OPERATION COMPLETE'/);
});
