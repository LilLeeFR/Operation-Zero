import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('player level progress exposes a human-readable value and hides decorative fill from assistive technology', () => {
  const menu = read('menu.js');
  assert.match(menu, /role="progressbar" aria-label="Player level progress"/);
  assert.match(menu, /aria-valuetext="\$\{progression\.maxLevel/);
  assert.match(menu, /<i aria-hidden="true" style="width:/);
});

test('upcoming progression rewards are a named list with explicit locked prerequisites and an empty state', () => {
  const menu = read('menu.js');
  assert.match(menu, /aria-label="Locked upcoming rewards"/);
  assert.match(menu, /role="listitem" aria-label="\$\{item\.name\}, locked until player level/);
  assert.match(menu, /All progression rewards have been earned/);
  assert.match(menu, /role="status">All progression rewards have been earned/);
});

test('achievement collection identifies earned and locked rewards with meaningful level progress', () => {
  const menu = read('menu.js');
  assert.match(menu, /aria-label="Player achievements"/);
  assert.match(menu, /ACHIEVEMENTS UNLOCKED/);
  assert.match(menu, /UNLOCKED · AUTO-AWARDED/);
  assert.match(menu, /LOCKED · REACH LEVEL/);
  assert.match(menu, /role="progressbar" aria-label="\$\{item\.name\} unlock progress"/);
  assert.match(menu, /aria-valuetext="\$\{current\} of \$\{item\.level\} player levels"/);
});

test('achievement progress derives only from defined progression rewards and saved unlocks', () => {
  const progression = read('progression-system.js');
  const menu = read('menu.js');
  assert.match(progression, /export const PROGRESSION_REWARDS = Object\.freeze/);
  assert.match(menu, /PROGRESSION_REWARDS\.filter\(item => item\.type === 'achievement'\)/);
  assert.match(menu, /save\.achievements\.includes\(item\.id\)/);
});
