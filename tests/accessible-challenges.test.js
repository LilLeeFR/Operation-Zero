import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('player profile exposes all progression achievements as a labelled locked/unlocked collection', () => {
  const menu = read('menu.js');
  assert.ok(menu.includes("const achievementItems = PROGRESSION_REWARDS.filter(item => item.type === 'achievement')"));
  assert.ok(menu.includes('role="listitem" aria-label="${item.name}, ${state}"'));
  assert.ok(menu.includes('achievement-collection" role="region" aria-label="Player achievements"'));
  assert.ok(menu.includes('achievement-list" role="list" aria-label="Achievement unlock states"'));
  assert.ok(menu.includes('aria-valuetext="${current} of ${item.level} player levels"'));
});

test('achievement list has an explicit empty state when no achievement definitions exist', () => {
  const menu = read('menu.js');
  assert.ok(menu.includes('NO ACHIEVEMENTS ARE DEFINED IN THIS PROFILE VERSION'));
  assert.ok(menu.includes('achievementRows ?'));
});

test('Zombies run challenges use a semantic list with individual accessible progress bars', () => {
  const html = read('index.html');
  const range = read('range.js');
  assert.ok(html.includes('id="zombies-challenges" role="list" aria-label="Current run challenges" aria-live="off"'));
  assert.ok(range.includes("card.setAttribute('role', 'listitem')"));
  assert.ok(range.includes("progress.setAttribute('role', 'progressbar')"));
  assert.ok(range.includes("progress.setAttribute('aria-valuenow', String(progressValue))"));
  assert.ok(range.includes("progress.setAttribute('aria-valuetext', progressValue + ' of ' + item.target + ', ' + stateText.toLowerCase())"));
});

test('challenge HUD rebuilds only when challenge state changes, avoiding per-frame DOM churn', () => {
  const range = read('range.js');
  assert.ok(range.includes("let zombieChallengeHudKey = ''"));
  assert.ok(range.includes('if (key === zombieChallengeHudKey) return'));
  assert.ok(range.includes('zombieChallengeHudKey = key'));
  assert.ok(range.includes('container.replaceChildren(fragment)'));
  assert.ok(range.includes("zombieChallengeHudKey = ''"));
});

test('challenge completion uses a concise accessible event announcement', () => {
  const html = read('index.html');
  const range = read('range.js');
  assert.ok(range.includes("combatFeed.announce('CHALLENGE COMPLETE', challenge.title + ' · +' + challenge.xp + ' XP'"));
  assert.ok(range.includes('if (completed.length) renderZombiesHud()'));
  assert.ok(html.includes('id="zombies-warning" role="status" aria-live="polite"'));
});
