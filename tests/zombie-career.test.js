import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const menu = fs.readFileSync(path.join(root, 'menu.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');

test('Zombies Career is a real main-menu section backed by saved match history', () => {
  assert.match(menu, /\['ZOMBIES CAREER', zombiesCareerHtml\]/);
  assert.match(menu, /function zombiesCareerHtml\(\)/);
  assert.match(menu, /save\.zombieMatchHistory/);
  assert.match(menu, /profile\.zombieBestKills/);
  assert.match(menu, /profile\.zombieBestSurvivalSeconds/);
  assert.match(menu, /profile\.zombieBestPoints/);
});

test('career history displays recent run details and a useful empty state', () => {
  assert.match(menu, /sort\(\(a, b\) => b\.timestamp - a\.timestamp/);
  assert.match(menu, /VIEW FULL RUN DETAILS/);
  for (const field of ['pointsSpent', 'weaponsPurchased', 'routesUnlocked', 'barricadesRepaired', 'specialKills', 'bossesDefeated']) {
    assert.ok(menu.includes('record.' + field), 'Run detail is displayed: ' + field);
  }
  assert.match(menu, /NO COMPLETED ZOMBIES RUNS YET/);
  assert.match(menu, /history\.length} \/ 20 SAVED/);
});

test('career history styles adapt to narrow screens and keep run details readable', () => {
  assert.match(css, /\.zombie-career-bests/);
  assert.match(css, /\.zombie-career-details/);
  assert.match(css, /@media\(max-width:640px\)/);
});
