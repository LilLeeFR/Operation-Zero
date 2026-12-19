import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('FFA, Zombies, boss and training progress bars expose accessible progress semantics', () => {
  const html = read('index.html');
  for (const id of ['ffa-health-fill', 'zombies-health-fill', 'zombies-boss-health-fill', 'training-progress-fill']) {
    const index = html.indexOf('id="' + id + '"');
    assert.ok(index >= 0, 'Missing progress fill ' + id);
    const opening = html.slice(Math.max(0, index - 260), index);
    assert.match(opening, /role="progressbar"/, id + ' parent has progressbar role');
    assert.match(opening, /aria-valuemin="0"/);
    assert.match(opening, /aria-valuemax="(?:100)"/);
  }
});

test('live HUD progress values are updated from actual player, boss and lesson state', () => {
  const range = read('range.js');
  assert.match(range, /healthFill\.parentElement\?\.setAttribute\('aria-valuenow'/);
  assert.match(range, /zombies-health-fill'\)\.parentElement\?\.setAttribute\('aria-valuenow'/);
  assert.match(range, /zombies-boss-health-fill'\)\.parentElement\?\.setAttribute\('aria-valuenow'/);
  assert.match(range, /training-progress-fill'\)\.parentElement\?\.setAttribute\('aria-valuenow'/);
});

test('team and objective HUDs expose explicit textual team identity instead of color alone', () => {
  const html = read('index.html');
  assert.match(html, /BLUE 0 — RED 0/);
  assert.match(html, /aria-label="Blue team score and Red team score"/);
  const range = read('range.js');
  assert.match(range, /BLUE \$\{objectiveState\.scores\.blue/);
  assert.match(range, /RED \$\{objectiveState\.scores\.red/);
  assert.match(range, /formatObjectiveScore\\(objectiveState\\.scores\\)/);
  assert.match(range, /formatObjectiveZoneStatus\\(objectiveSystem\\.definition\\.zones, objectiveState\\.zoneOwners\\)/);
  assert.match(range, /BLUE TEAM/);
  assert.match(range, /RED TEAM/);
});

test('training and match status areas expose named interface regions and status announcements', () => {
  const html = read('index.html');
  assert.match(html, /aria-label="Training lesson guidance"/);
  assert.match(html, /id="combat-announcement" role="status" aria-live="polite"/);
  assert.match(html, /id="zombies-warning" role="status" aria-live="polite"/);
  assert.match(html, /id="toast" role="status" aria-live="polite"/);
  assert.match(html, /id="objective-hud"[^>]*role="region"[^>]*aria-labelledby="objective-title"[^>]*aria-describedby="objective-score objective-state objective-time"/);
});

test('progress semantics are bounded and use readable percentage text', () => {
  const range = read('range.js');
  assert.match(range, /Math\.max\(0, Math\.min\(100, playerHealth\)\)/);
  assert.match(range, /percent condition/);
  assert.match(range, /percent operator condition/);
  assert.match(range, /percent boss condition/);
  assert.match(range, /percent lesson progress/);
});
