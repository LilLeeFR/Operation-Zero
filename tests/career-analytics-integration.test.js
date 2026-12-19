import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('career analytics is integrated into Match History using validated saved records', () => {
  const menu = read('menu.js');
  assert.match(menu, /import \{ buildCareerAnalytics \} from '\.\/career-analytics\.js'/);
  assert.match(menu, /const analytics = buildCareerAnalytics\(history, save\.replayHistory, save\.profile\)/);
  assert.match(menu, /CAREER ANALYTICS/);
  assert.match(menu, /RECENT PERFORMANCE · LAST FIVE COMPLETED MATCHES/);
  assert.match(menu, /ZOMBIES PERSONAL BESTS · SAVED CAREER RECORDS/);
  assert.match(menu, /incomplete exits are excluded/i);
  assert.match(menu, /lifetime figures use saved career counters/i);
  assert.match(menu, /data-career-mode-filter/);
  assert.match(menu, /no matches for this mode appear in the latest five-match trend/);
  assert.match(menu, /style="height:' \+ Math\.round\(item\.kills \/ maxKills \* 100\) \+ '%"/);
  assert.match(menu, /career-chart-grid/);
  assert.match(menu, /career-trend-table/);
  assert.match(menu, /data-match-history-replay/);
  assert.match(menu, /RECENT FORM: ' \+ escapeReplayText\(analytics\.recentForm \|\| 'N\/A'\)/);
  assert.match(menu, /RETAINED REPLAYS/);
  assert.match(menu, /AVG XP \/ RETAINED MATCH/);
});

test('career analytics uses responsive table scrolling and a small-screen summary layout', () => {
  const css = read('styles.css');
  assert.match(css, /\.career-analytics-table-wrap \{ overflow-x: auto/);
  assert.match(css, /\.career-analytics-summary \{ display: grid/);
  assert.match(css, /@media \(max-width: 680px\)/);
  assert.match(css, /\.career-chart-bars \{ display:flex/);
  assert.match(css, /\.career-chart-column/);
});
