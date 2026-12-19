import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('career analytics has a named region and accurately explains its retained-history scope', () => {
  const menu = read('menu.js');
  assert.match(menu, /<section class="career-analytics" aria-labelledby="career-analytics-title">/);
  assert.match(menu, /id="career-analytics-title">CAREER ANALYTICS/);
  assert.match(menu, /Calculated only from the completed matches retained in this 20-record history/);
  assert.match(menu, /Incomplete exits are excluded/);
  assert.match(menu, /RETAINED REPLAYS/);
});

test('summary metrics report N\/A instead of dividing by zero or inventing a zero-history rate', () => {
  const menu = read('menu.js');
  assert.match(menu, /value == null \? 'N\/A' : Math\.round\(value \* 100\) \+ '%'/);
  assert.match(menu, /value == null \? 'N\/A' : value\.toFixed\(2\)/);
  assert.match(menu, /analytics\.ratios\.xpPerMatch == null \? 'N\/A'/);
  assert.match(menu, /NO ANALYTICS AVAILABLE UNTIL A MATCH IS COMPLETED/);
});

test('per-mode breakdown is a semantic table with caption, column headings and row headings', () => {
  const menu = read('menu.js');
  assert.match(menu, /<table class="career-analytics-table">/);
  assert.match(menu, /<caption>Completed match totals by mode<\/caption>/);
  assert.match(menu, /<th scope="col">MODE<\/th>/);
  assert.match(menu, /<th scope="col">MATCHES<\/th>/);
  assert.match(menu, /<th scope="row">/);
});

test('recent trends expose mode, date, eliminations, deaths and XP from actual completed records', () => {
  const analytics = read('career-analytics.js');
  const menu = read('menu.js');
  assert.match(analytics, /trends: recent\.map\(record => \(\{ id: record\.id, mode: record\.mode/);
  assert.match(menu, /RECENT FORM · LAST FIVE COMPLETED MATCHES/);
  assert.match(menu, /item\.mode\.toUpperCase\(\)/);
  assert.match(menu, /item\.kills \+ ' K \/ ' \+ item\.deaths \+ ' D'/);
  assert.match(menu, /item\.xpEarned \+ ' XP'/);
});

test('Zombies figures are explicitly scoped to retained history rather than presented as lifetime bests', () => {
  const menu = read('menu.js');
  assert.match(menu, /ZOMBIES · RETAINED HISTORY/);
  assert.match(menu, /analytics\.zombies\.bestWave/);
  assert.match(menu, /analytics\.zombies\.bestSurvivalSeconds/);
});
