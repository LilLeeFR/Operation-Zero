import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Match History is a first-class main menu destination with an accessible heading and summary', () => {
  const menu = read('menu.js');
  assert.match(menu, /\['MATCH HISTORY', matchHistoryHtml\]/);
  assert.match(menu, /<section class="match-history" aria-labelledby="match-history-title">/);
  assert.match(menu, /id="match-history-title">MATCH HISTORY/);
  assert.match(menu, /id="match-history-summary" class="range-note" role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(menu, /INCOMPLETE EXITS TRACKED SEPARATELY/);
});

test('history search and mode filter have explicit labels and update a polite result count', () => {
  const menu = read('menu.js');
  assert.match(menu, /label for="match-history-search">SEARCH MATCH HISTORY/);
  assert.match(menu, /id="match-history-search" type="search" data-match-history-search/);
  assert.match(menu, /label for="match-history-mode-filter">FILTER BY MODE/);
  assert.match(menu, /id="match-history-mode-filter" data-match-history-mode-filter/);
  assert.match(menu, /function applyMatchHistoryFilter\(\)/);
  assert.match(menu, /Showing ' \+ visible \+ ' of ' \+ cards\.length \+ ' completed matches\.'/);
  assert.match(menu, /id="match-history-filter-status" role="status" aria-live="polite" aria-atomic="true"/);
});

test('completed match records use list/article/time/details semantics and do not live-announce every card', () => {
  const menu = read('menu.js');
  assert.match(menu, /id="match-history-records" role="list" aria-label="Completed match history"/);
  assert.match(menu, /<article class="match-history-card" role="listitem"/);
  assert.match(menu, /<time datetime="' \+ escapeReplayText\(record\.endedAt\) \+ '">/);
  assert.match(menu, /<dl><div><dt>ELIMINATIONS/);
  assert.match(menu, /<dt>XP EARNED<\/dt>/);
  assert.doesNotMatch(menu, /match-history-card[^\n]*aria-live/);
});

test('empty career history and empty filter results have separate readable states', () => {
  const menu = read('menu.js');
  assert.match(menu, /NO COMPLETED MATCHES RECORDED YET\. FINISH A MATCH TO CREATE A CAREER RECORD/);
  assert.match(menu, /id="match-history-filter-empty" class="match-history-empty" role="status" hidden/);
  assert.match(menu, /NO MATCHES MATCH THE SELECTED FILTERS/);
});

test('saved replay links appear only when the referenced replay is still in the replay library', () => {
  const menu = read('menu.js');
  assert.match(menu, /const replayMap = new Map\(\(Array\.isArray\(save\.replayHistory\) \? save\.replayHistory : \[\]\)\.map\(record => \[record\.id, record\]\)\)/);
  assert.match(menu, /normalizeMatchHistory\(save\.matchHistory, save\.replayHistory\)/);
  assert.match(menu, /const replay = record\.replayId \? replayMap\.get\(record\.replayId\) : null/);
  assert.match(menu, /NO REPLAY SAVED OR RETAINED/);
  assert.match(menu, /data-match-history-replay/);
});

test('opening a history replay rechecks the saved library and reports removed or unavailable records', () => {
  const menu = read('menu.js');
  assert.match(menu, /const historyReplayButton = event\.target\.closest\('\[data-match-history-replay\]'\)/);
  assert.match(menu, /loadSave\(\)\.replayHistory\?\.find\(item => item\.id === historyReplayButton\.dataset\.matchHistoryReplay\)/);
  assert.match(menu, /THIS REPLAY IS NO LONGER AVAILABLE/);
  assert.match(menu, /replayHandler\(replay\)/);
});

test('history data is bounded to twenty records and incomplete exits are never appended as completed matches', () => {
  const history = read('match-history.js');
  const range = read('range.js');
  assert.match(history, /MATCH_HISTORY_LIMIT = 20/);
  assert.match(history, /\.slice\(-MATCH_HISTORY_LIMIT\)/);
  const incompleteStart = range.indexOf('function exitActiveMatch()');
  const incompleteEnd = range.indexOf('function finishMatch()', incompleteStart);
  assert.doesNotMatch(range.slice(incompleteStart, incompleteEnd), /recordMatchHistory/);
  assert.match(range, /save\.profile\.incompleteMatches = Math\.max\(0, Number\(save\.profile\.incompleteMatches\) \|\| 0\) \+ 1/);
});
