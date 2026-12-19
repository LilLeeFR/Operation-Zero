import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('objective match HUD has a named region, readable state description and non-live score/time values', () => {
  const html = read('index.html');
  assert.ok(html.includes('id="objective-hud" role="region" aria-label="Objective match status" aria-labelledby="objective-title" aria-describedby="objective-score objective-state objective-time"'));
  assert.ok(html.includes('id="objective-score" aria-label="Blue team score and Red team score" aria-live="off"'));
  assert.ok(html.includes('id="objective-state" aria-label="Current objective state" aria-live="off"'));
  assert.ok(html.includes('id="objective-time" aria-label="Objective match time remaining" aria-live="off"'));
});

test('Free-for-All timer does not repeatedly announce its changing value', () => {
  const html = read('index.html');
  assert.ok(html.includes('id="ffa-hud" aria-label="Free for All match status"'));
  assert.ok(html.includes('id="ffa-time" aria-label="Free for All time remaining" aria-live="off"'));
});

test('Zombies countdown phase avoids noisy live updates while boss phase changes are announced', () => {
  const html = read('index.html');
  assert.ok(html.includes('id="zombies-phase" aria-label="Current Zombies wave phase" aria-live="off"'));
  assert.ok(html.includes('id="zombies-boss-phase" role="status" aria-live="polite" aria-atomic="true"'));
  assert.ok(html.includes('id="zombies-warning" role="status" aria-live="polite"'));
});

test('objective zone, tag and hardpoint transitions have meaningful event announcements', () => {
  const range = read('range.js');
  assert.ok(range.includes("combatFeed.announce(friendly ? 'OBJECTIVE CAPTURED' : 'RIVAL OBJECTIVE CAPTURED'"));
  assert.ok(range.includes("combatFeed.announce('OBJECTIVE NEUTRALIZED'"));
  assert.ok(range.includes("combatFeed.announce(friendly ? 'DOG TAG CONFIRMED' : 'RIVAL TAG CONFIRMED'"));
  assert.ok(range.includes("combatFeed.announce(friendly ? 'DOG TAG DENIED' : 'RIVAL TAG DENIED'"));
  assert.ok(range.includes("combatFeed.announce('HARDPOINT ROTATED'"));
});

test('round-based and tier-based modes announce meaningful match progression', () => {
  const range = read('range.js');
  assert.ok(range.includes("combatFeed.announce(result.team === 'blue' ? 'ROUND WON' : 'ROUND LOST'"));
  assert.ok(range.includes("combatFeed.announce('GUN GAME TIER ADVANCED'"));
  assert.ok(range.includes("combatFeed.announce('SECTOR UNLOCKED'"));
});
