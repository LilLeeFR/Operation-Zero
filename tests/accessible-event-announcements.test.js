import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CombatFeed } from '../ui-system.js';

class FakeElement {
  constructor() {
    this.children = [];
    this.dataset = {};
    this.textContent = '';
    this.classList = {
      values: new Set(),
      add: name => this.classList.values.add(name),
      remove: name => this.classList.values.delete(name),
      contains: name => this.classList.values.has(name),
    };
  }
  append(...nodes) { this.children.push(...nodes); }
  prepend(node) { this.children.unshift(node); }
  replaceChildren(...nodes) { this.children = [...nodes]; }
  remove() { this.removed = true; }
}

function makeFeed() {
  const previous = globalThis.document;
  globalThis.document = { createElement: () => new FakeElement() };
  const feed = new FakeElement();
  const announcement = new FakeElement();
  const system = new CombatFeed({ feed, announcement });
  return {
    system, feed, announcement,
    restore() { if (previous === undefined) delete globalThis.document; else globalThis.document = previous; },
  };
}

function advance(system, seconds) {
  for (let remaining = seconds; remaining > 0; remaining -= .25) system.update(Math.min(.25, remaining));
}

test('combat announcements queue in order instead of overwriting simultaneous objective events', () => {
  const { system, announcement, restore } = makeFeed();
  try {
    assert.equal(system.announce('WAVE START', 'Wave 4 inbound', 'warning', 1), true);
    assert.equal(system.announce('OBJECTIVE COMPLETE', 'Relay restored', 'success', 1), true);
    assert.equal(announcement.children[0].textContent, 'WAVE START');
    assert.equal(system.announcementQueue.length, 1);
    advance(system, 1);
    assert.equal(announcement.children[0].textContent, 'OBJECTIVE COMPLETE');
    assert.equal(system.currentAnnouncement.title, 'OBJECTIVE COMPLETE');
  } finally { restore(); }
});

test('identical current and queued announcements are deduplicated', () => {
  const { system, restore } = makeFeed();
  try {
    assert.equal(system.announce('WAVE START', 'Wave 4 inbound', 'warning'), true);
    assert.equal(system.announce('WAVE START', 'Wave 4 inbound', 'warning'), false);
    assert.equal(system.announce('OBJECTIVE COMPLETE', 'Relay restored', 'success'), true);
    assert.equal(system.announce('OBJECTIVE COMPLETE', 'Relay restored', 'success'), false);
    assert.equal(system.announcementQueue.length, 1);
  } finally { restore(); }
});

test('announcement queue is bounded and protects higher-priority success or warning events', () => {
  const { system, restore } = makeFeed();
  try {
    system.announce('CURRENT', '', 'neutral');
    for (let i = 1; i <= 4; i++) system.announce('NOTICE ' + i, '', 'warning');
    assert.equal(system.announcementQueue.length, 4);
    assert.equal(system.announce('IMPORTANT SUCCESS', '', 'success'), true);
    assert.equal(system.announcementQueue.length, 4);
    assert.deepEqual(system.announcementQueue.map(item => item.title), ['IMPORTANT SUCCESS', 'NOTICE 2', 'NOTICE 3', 'NOTICE 4']);
    assert.equal(system.announce('LOW PRIORITY', '', 'neutral'), false);
  } finally { restore(); }
});

test('announcement content is inserted as text and never interpreted as markup', () => {
  const { system, announcement, restore } = makeFeed();
  try {
    system.announce('<b>HOSTILE</b>', '<img src=x onerror=alert(1)>', 'warning');
    assert.equal(announcement.children[0].textContent, '<b>HOSTILE</b>');
    assert.equal(announcement.children[1].textContent, '<img src=x onerror=alert(1)>');
    assert.equal(announcement.children.length, 2);
  } finally { restore(); }
});

test('clearing the combat feed also cancels current and queued announcements', () => {
  const { system, announcement, restore } = makeFeed();
  try {
    system.announce('CURRENT', 'Now', 'warning');
    system.announce('QUEUED', 'Next', 'success');
    system.clear();
    assert.equal(system.currentAnnouncement, null);
    assert.equal(system.announcementQueue.length, 0);
    assert.equal(system.announcementRemaining, 0);
    assert.equal(announcement.children.length, 0);
    assert.equal(announcement.classList.contains('visible'), false);
  } finally { restore(); }
});

test('objective captures, neutralizations, tag confirmations and hardpoint rotations use concise announcements', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /combatFeed\.announce\(friendly \? 'OBJECTIVE CAPTURED' : 'RIVAL OBJECTIVE CAPTURED'/);
  assert.match(range, /combatFeed\.announce\('OBJECTIVE NEUTRALIZED'/);
  assert.match(range, /combatFeed\.announce\(friendly \? 'DOG TAG CONFIRMED' : 'RIVAL TAG CONFIRMED'/);
  assert.match(range, /combatFeed\.announce\(friendly \? 'DOG TAG DENIED' : 'RIVAL TAG DENIED'/);
  assert.match(range, /combatFeed\.announce\('HARDPOINT ROTATED'/);
});

test('Search and Destroy round and Gun Game tier changes are announced without frame polling', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /combatFeed\.announce\(result\.team === 'blue' \? 'ROUND WON' : 'ROUND LOST'/);
  assert.match(range, /combatFeed\.announce\('GUN GAME TIER ADVANCED'/);
});

test('match and Zombies results expose concise live summaries to assistive technology', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(html, /id="ffa-result-summary" role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(range, /\$\('ffa-result-summary'\)\.textContent = 'CONTAINMENT LOST · ZOMBIES · WAVE '/);
});


test('queued success and warning announcements are promoted ahead of lower-priority updates', () => {
  const { system, restore } = makeFeed();
  try {
    system.announce('CURRENT', '', 'neutral');
    system.announce('LOW PRIORITY', '', 'friendly');
    system.announce('NORMAL PRIORITY', '', 'neutral');
    system.announce('URGENT WARNING', '', 'warning');
    system.announce('SUCCESS', '', 'success');
    assert.deepEqual(system.announcementQueue.map(item => item.title), [
      'SUCCESS', 'URGENT WARNING', 'LOW PRIORITY', 'NORMAL PRIORITY',
    ]);
    advance(system, 2.8);
    assert.equal(system.currentAnnouncement.title, 'SUCCESS');
  } finally { restore(); }
});
