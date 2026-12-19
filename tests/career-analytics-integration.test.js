import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('career analytics is integrated into Match History using validated saved records', () => {
  const menu = read('menu.js');
  assert.match(menu, /import \{ buildCareerAnalytics \} from '\.\/career-analytics\.js'/);
  assert.match(menu, /const analytics = buildCareerAnalytics\(history, save\.replayHistory, save\.profile\)/);
  assert.match(menu, /CAREER ANALYTICS/);
  assert.match(menu, /RECENT FORM · LAST FIVE COMPLETED MATCHES/);
  assert.match(menu, /ZOMBIES · RETAINED HISTORY/);
  assert.match(menu, /INCOMPLETE EXITS ARE EXCLUDED/);
  assert.match(menu, /LIFETIME FIGURES USE SAVED CAREER COUNTERS/);
  assert.match(menu, /data-career-mode-filter/);
  assert.match(menu, /career-chart-grid/);
  assert.match(menu, /career-trend-table/);
  assert.match(menu, /data-match-history-replay/);
  assert.match(menu, /RECENT FORM: ' \+ \(analytics\.recentForm \|\| 'N\/A'\)/);
  assert.match(menu, /LIFETIME FIGURES USE SAVED CAREER COUNTERS/);
  assert.match(menu, /data-career-mode-filter/);
  assert.match(menu, /career-chart-grid/);
  assert.match(menu, /career-trend-table/);
  assert.match(menu, /data-match-history-replay/);
});

test('career analytics uses responsive table scrolling and a small-screen summary layout', () => {
  const css = read('styles.css');
  assert.match(css, /\.career-analytics-table-wrap \{ overflow-x: auto/);
  assert.match(css, /\.career-analytics-summary \{ display: grid/);
  assert.match(css, /@media \(max-width: 680px\)/);
  assert.match(css, /\.career-chart-bars \{ display:flex/);
  assert.match(css, /\.career-chart-column/);
});
