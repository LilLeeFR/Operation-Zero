import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('career analytics has a named region and explains lifetime versus retained-history scope', () => {
  const menu = read('menu.js');
  assert.match(menu, /<section class="career-analytics" aria-labelledby="career-analytics-title">/);
  assert.match(menu, /id="career-analytics-title">CAREER ANALYTICS/);
  assert.match(menu, /Lifetime figures use saved career counters/);
  assert.match(menu, /latest 20 validated completed match records/);
  assert.match(menu, /Incomplete exits are excluded/);
  assert.match(menu, /RETAINED REPLAYS/);
});

test('undefined summary metrics use N\/A instead of dividing by zero', () => {
  const menu = read('menu.js');
  assert.match(menu, /value == null \? 'N\/A' : Math\.round\(value \* 100\) \+ '%'/);
  assert.match(menu, /value == null \? 'N\/A' : value\.toFixed\(2\)/);
  assert.match(menu, /analytics\.ratios\.xpPerMatch == null \? 'N\/A'/);
  assert.match(menu, /NO ANALYTICS AVAILABLE UNTIL A COMPLETED MATCH IS SAVED/);
});

test('per-mode breakdown is a semantic table with caption and scoped headings', () => {
  const menu = read('menu.js');
  assert.match(menu, /<table class="career-analytics-table">/);
  assert.match(menu, /<caption>Completed match totals by mode<\/caption>/);
  assert.match(menu, /<th scope="col">MODE<\/th>/);
  assert.match(menu, /<th scope="col">MATCHES<\/th>/);
  assert.match(menu, /<th scope="row">/);
});

test('recent trends expose actual outcomes, replay links and accessible exact-value table', () => {
  const analytics = read('career-analytics.js');
  const menu = read('menu.js');
  assert.match(analytics, /trends: recent\.map\(record => \(\{ id: record\.id, mode: record\.mode, outcome: record\.outcome/);
  assert.match(menu, /RECENT PERFORMANCE · LAST FIVE COMPLETED MATCHES/);
  assert.match(menu, /RECENT FORM: ' \+ escapeReplayText\(analytics\.recentForm \|\| 'N\/A'\)/);
  assert.match(menu, /OPEN REPLAY/);
  assert.match(menu, /Exact values for recent performance charts/);
});

test('mode filtering updates both analytics tables and their chart columns with a polite status', () => {
  const menu = read('menu.js');
  assert.match(menu, /function applyCareerAnalyticsFilter\(\)/);
  assert.match(menu, /data-career-mode-filter/);
  assert.match(menu, /data-career-mode-row/);
  assert.match(menu, /data-career-mode-column/);
  assert.match(menu, /career-analytics-filter-status/);
});

test('Zombies bests use saved lifetime profile records and distinguish them from retained mode history', () => {
  const analytics = read('career-analytics.js');
  const menu = read('menu.js');
  assert.match(analytics, /bestWave: Math\.max\(safeCount\(safeProfile\.highestWave\)/);
  assert.match(analytics, /bestSurvivalSeconds: Math\.max\(safeCount\(safeProfile\.zombieBestSurvivalSeconds\)/);
  assert.match(menu, /ZOMBIES PERSONAL BESTS · SAVED CAREER RECORDS/);
});
