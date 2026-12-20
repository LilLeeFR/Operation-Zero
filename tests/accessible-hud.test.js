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
  assert.match(range, /setProgressBarValue\(healthFill, playerHealth, 'player condition'\)/);
  assert.match(range, /setProgressBarValue\(\$\('zombies-health-fill'\), playerHealth, 'operator condition'\)/);
  assert.match(range, /setProgressBarValue\(\$\('zombies-boss-health-fill'\), bossHealthPercent, 'boss condition'\)/);
  assert.match(range, /setProgressBarValue\(\$\('training-progress-fill'\), lesson \? state\.progress \* 100 : 0, 'lesson progress'\)/);
});

test('team and objective HUDs expose explicit textual team identity instead of color alone', () => {
  const html = read('index.html');
  assert.match(html, /BLUE 0 — RED 0/);
  assert.match(html, /aria-label="Blue team score and Red team score"/);
  const range = read('range.js');
  assert.match(range, /formatObjectiveScore\(objectiveState\.scores\)/);
  assert.match(range, /formatObjectiveZoneStatus\(objectiveSystem\.definition\.zones, objectiveState\.zoneOwners\)/);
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
  const hud = read('hud-accessibility.js');
  assert.match(hud, /Math\.max\(0, Math\.min\(100, numeric\)\)/);
  assert.match(hud, /aria-valuetext', percent \+ ' percent ' \+ String\(description/);
  assert.match(range, /'player condition'/);
  assert.match(range, /'operator condition'/);
  assert.match(range, /'boss condition'/);
  assert.match(range, /'lesson progress'/);
});


test('HUD progress normalization is finite, rounded and bounded for visual and assistive output', async () => {
  const { normalizeHudPercent, setProgressBarValue } = await import('../hud-accessibility.js');
  assert.equal(normalizeHudPercent(54.6), 55);
  assert.equal(normalizeHudPercent(-10), 0);
  assert.equal(normalizeHudPercent(140), 100);
  assert.equal(normalizeHudPercent(Number.NaN), 0);
  assert.equal(normalizeHudPercent(Number.POSITIVE_INFINITY), 0);
  const attributes = new Map([['role', 'progressbar']]);
  const parent = { getAttribute: key => attributes.get(key), setAttribute: (key, value) => attributes.set(key, value) };
  const fill = { style: {}, parentElement: parent };
  assert.equal(setProgressBarValue(fill, 42.7, 'operator condition'), 43);
  assert.equal(fill.style.width, '43%');
  assert.equal(attributes.get('aria-valuemin'), '0');
  assert.equal(attributes.get('aria-valuemax'), '100');
  assert.equal(attributes.get('aria-valuenow'), '43');
  assert.equal(attributes.get('aria-valuetext'), '43 percent operator condition');
  assert.equal(setProgressBarValue(null, 200), 100);
});

test('HUD clock and ammunition formatters handle malformed, negative and oversized values', async () => {
  const { formatHudClock, formatAmmoReadout } = await import('../hud-accessibility.js');
  assert.equal(formatHudClock(61.1), '1:02');
  assert.equal(formatHudClock(61.9, 'floor'), '1:01');
  assert.equal(formatHudClock(-10), '0:00');
  assert.equal(formatHudClock(Number.NaN), '0:00');
  assert.equal(formatHudClock(Number.POSITIVE_INFINITY), '0:00');
  assert.deepEqual(formatAmmoReadout(4.8, 27), {
    text: '04 / 027',
    label: 'Magazine: 4 rounds. Reserve ammunition: 27 rounds.',
  });
  assert.deepEqual(formatAmmoReadout(-3, Number.NaN), {
    text: '00 / 000',
    label: 'Magazine: 0 rounds. Reserve ammunition: 0 rounds.',
  });
});

test('live gameplay HUD uses shared finite-safe progress, clock and ammunition formatters', () => {
  const range = read('range.js');
  const html = read('index.html');
  assert.match(range, /setProgressBarValue\(healthFill, playerHealth, 'player condition'\)/);
  assert.match(range, /setProgressBarValue\(\$\('zombies-health-fill'\), playerHealth, 'operator condition'\)/);
  assert.match(range, /setProgressBarValue\(\$\('zombies-boss-health-fill'\), bossHealthPercent, 'boss condition'\)/);
  assert.match(range, /setProgressBarValue\(\$\('training-progress-fill'\), lesson \? state\.progress \* 100 : 0, 'lesson progress'\)/);
  assert.match(range, /formatHudClock\(matchRemaining\)/);
  assert.match(range, /formatHudClock\(zombieElapsed, 'floor'\)/);
  assert.match(range, /formatAmmoReadout\(snapshot\.magazine, snapshot\.reserve\)/);
  assert.match(html, /id="ammo-readout" aria-label="Magazine: 24 rounds\. Reserve ammunition: 96 rounds\." aria-live="off"/);
});
