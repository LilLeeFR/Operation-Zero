import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('operator roster exposes semantic selection state and accessible role filters', () => {
  const menu = read('menu.js');
  const start = menu.indexOf('function operatorHtml()');
  const end = menu.indexOf('function bindGunsmith()', start);
  const source = menu.slice(start, end);
  assert.match(source, /aria-labelledby="operator-section-title"/);
  assert.match(source, /role="group" aria-label="Filter operators by role"/);
  assert.match(source, /data-operator-filter/);
  assert.match(source, /aria-pressed=/);
  assert.match(source, /id="operator-roster-list" role="list" aria-label="Available operators"/);
  assert.match(source, /role="listitem" class="operator-card/);
  assert.match(source, /aria-controls="operator-roster-list"/);
  assert.match(source, /aria-live="polite" aria-atomic="true"/);
});

test('operator filters update visibility, selected state and a concise live status', () => {
  const menu = read('menu.js');
  const start = menu.indexOf('function bindOperators()');
  const end = menu.indexOf('function bindGunsmith()', start);
  const source = menu.slice(start, end);
  assert.match(source, /activeFilter = 'all'/);
  assert.match(source, /card\.hidden = !shown/);
  assert.match(source, /filter\.setAttribute\('aria-pressed', String\(active\)\)/);
    assert.match(source, /visible \+ ' OPERATORS SHOWN · SELECTED: '/);
  assert.match(source, /filter\.addEventListener\('click'/);
});

test('operator selection continues to save through the existing operator system', () => {
  const menu = read('menu.js');
  const system = read('operator-system.js');
  assert.match(menu, /setSelectedOperator\(card\.dataset\.operatorId\)/);
  assert.match(menu, /getSelectedOperator\(\)/);
  assert.match(system, /save\.operatorId = operatorId/);
  assert.match(system, /writeSave\(save\)/);
  assert.match(system, /OPERATORS\.some\(operator => operator\.id === operatorId\)/);
});

test('Annex cosmetic collection always presents all four rewards with explicit locked and unlocked states', () => {
  const menu = read('menu.js');
  const start = menu.indexOf('const annexCosmeticNames');
  const end = menu.indexOf('const bests =', start);
  const data = menu.slice(start, end);
  const careerStart = menu.indexOf('function zombiesCareerHtml()');
  const careerEnd = menu.indexOf('function escapeReplayText', careerStart);
  const career = menu.slice(careerStart, careerEnd);
  assert.match(data, /annex-command-patch/);
  assert.match(data, /vent-warden-emblem/);
  assert.match(data, /annex-strategist-crest/);
  assert.match(data, /quarantine-legend-banner/);
  assert.match(career, /Object\.entries\(annexCosmeticNames\)/);
  assert.match(career, /LOCKED · COSMETIC ONLY/);
  assert.match(career, /UNLOCKED · COSMETIC ONLY/);
  assert.match(career, /aria-label="Unlocked and locked Annex cosmetic rewards"/);
  assert.match(career, /COLLECTION PROGRESS/);
});

test('operator filters and locked cosmetic states retain visible keyboard focus', () => {
  const css = read('styles.css');
  assert.match(css, /\.operator-filter:focus-visible, \.operator-card:focus-visible/);
  assert.match(css, /\.operator-card\[hidden\]/);
  assert.match(css, /\.zombie-career-milestone\.locked/);
});
