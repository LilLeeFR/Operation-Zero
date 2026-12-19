import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Zombies challenge HUD is a named non-live list to avoid noisy progress announcements', () => {
  const html = read('index.html');
  assert.match(html, /id="zombies-challenges" role="list" aria-label="Current run challenges" aria-live="off"/);
});

test('each Zombies run challenge exposes description, explicit state and a bounded accessible progress value', () => {
  const range = read('range.js');
  const start = range.indexOf('function renderZombieChallengeList()');
  const end = range.indexOf('function renderZombiesHud()', start);
  const source = range.slice(start, end);
  assert.match(source, /card\.setAttribute\('role', 'listitem'\)/);
  assert.match(source, /card\.setAttribute\('aria-label', item\.title \+ ', ' \+ stateText\)/);
  assert.match(source, /description\.textContent = item\.description \+ ' · ' \+ stateText/);
  assert.match(source, /progress\.setAttribute\('role', 'progressbar'\)/);
  assert.match(source, /aria-valuemax/);
  assert.match(source, /aria-valuenow/);
  assert.match(source, /aria-valuetext/);
  assert.match(source, /Math\.min\(item\.target, Math\.max\(0, Number\(item\.progress\) \|\| 0\)\)/);
});

test('challenge completion uses the existing priority-aware announcement feed', () => {
  const range = read('range.js');
  assert.match(range, /combatFeed\.announce\('CHALLENGE COMPLETE'/);
  assert.match(range, /zombieChallengeXP \+= challenge\.xp/);
  assert.match(range, /zombieChallengesCompleted\+\+/);
});

test('completed run records retain challenge completion and XP in career history', () => {
  const progression = read('zombie-progression.js');
  const menu = read('menu.js');
  assert.match(progression, /challengesCompleted: number\(result\.challengesCompleted\)/);
  assert.match(progression, /challengeXP: number\(result\.challengeXP\)/);
  assert.match(menu, /Challenges completed/);
  assert.match(menu, /Challenge XP earned/);
});
