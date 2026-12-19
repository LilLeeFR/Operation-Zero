import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('player profile exposes all progression achievements as a labelled locked/unlocked collection', () => {
  const menu = read('menu.js');
  assert.match(menu, /const achievementItems = PROGRESSION_REWARDS\.filter\(item => item\.type === 'achievement'\)/);
  assert.match(menu, /achievement-collection" role="region" aria-label="Player achievements"/);
  assert.match(menu, /achievement-list" role="list" aria-label="Achievement unlock states"/);
  assert.match(menu, /role="listitem" aria-label="\$\{item\.name\}, \$\{state\}"/);
  assert.match(menu, /ACHIEVEMENTS UNLOCKED/);
  assert.match(menu, /achievement-progress" role="progressbar"/);
  assert.ok(menu.includes('aria-valuetext="${current} of ${item.level} player levels"'));
});

test('achievement list shows an explicit empty state if a profile version defines no achievements', () => {
  const menu = read('menu.js');
  assert.match(menu, /NO ACHIEVEMENTS ARE DEFINED IN THIS PROFILE VERSION/);
  assert.match(menu, /achievementRows \? '<div class="achievement-list" role="list"/);
});

test('Zombies run challenges use a semantic list with bounded accessible progress and explicit completion state', () => {
  const html = read('index.html');
  const range = read('range.js');
  assert.match(html, /id="zombies-challenges" role="list" aria-label="Current run challenges" aria-live="off"/);
  assert.match(range, /card\.setAttribute\('role', 'listitem'\)/);
  assert.match(range, /card\.setAttribute\('aria-label', item\.title \+ ', ' \+ stateText\)/);
  assert.match(range, /description\.textContent = item\.description \+ ' · ' \+ stateText/);
  assert.match(range, /progress\.setAttribute\('role', 'progressbar'\)/);
  assert.ok(range.includes("progress.setAttribute('aria-valuenow', String(progressValue))"));
  assert.match(range, /progress\.setAttribute\('aria-valuetext', progressValue \+ ' of ' \+ item\.target/);
});

test('challenge HUD only rebuilds when challenge data changes and never live-announces every frame', () => {
  const range = read('range.js');
  assert.match(range, /let zombieChallengeHudKey = ''/);
  assert.match(range, /if \(key === zombieChallengeHudKey\) return/);
  assert.match(range, /zombieChallengeHudKey = key/);
  assert.match(range, /container\.replaceChildren\(fragment\)/);
  assert.match(range, /zombieChallengeHudKey = ''/);
});

test('challenge completion is announced as a meaningful event rather than continuous progress narration', () => {
  const range = read('range.js');
  assert.match(range, /combatFeed\.announce\('CHALLENGE COMPLETE', challenge\.title \+ ' · +' \+ challenge\.xp \+ ' XP'/);
  assert.match(range, /if \(completed\.length\) renderZombiesHud\(\)/);
  assert.match(read('index.html'), /id="zombies-warning" role="status" aria-live="polite"/);
});
