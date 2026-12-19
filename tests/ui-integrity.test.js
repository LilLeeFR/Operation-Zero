import test from 'node:test';
import assert from 'node:assert/strict';
import { CombatFeed } from '../ui-system.js';

class FakeElement {
  constructor(tag = 'div') {
    this.tagName = tag;
    this.children = [];
    this.dataset = {};
    this.className = '';
    this.textContent = '';
    this.parent = null;
    this.classes = new Set();
    this.classList = {
      add: name => this.classes.add(name),
      remove: name => this.classes.delete(name),
      contains: name => this.classes.has(name),
    };
  }
  append(child) {
    child.parent?.removeChild(child);
    child.parent = this;
    this.children.push(child);
  }
  prepend(child) {
    child.parent?.removeChild(child);
    child.parent = this;
    this.children.unshift(child);
  }
  removeChild(child) {
    const index = this.children.indexOf(child);
    if (index >= 0) this.children.splice(index, 1);
    child.parent = null;
  }
  replaceChildren(...children) {
    for (const child of this.children) child.parent = null;
    this.children = [];
    for (const child of children) this.append(child);
  }
  remove() {
    this.parent?.removeChild(this);
  }
}

function withFakeDocument(run) {
  const previous = globalThis.document;
  globalThis.document = { createElement: tag => new FakeElement(tag) };
  try { run(); }
  finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
}

test('notification feed is bounded and inserts untrusted text as text only', () => {
  withFakeDocument(() => {
    const feedElement = new FakeElement('section');
    const feed = new CombatFeed({ feed: feedElement, announcement: null, limit: 3 });
    feed.push('First');
    feed.push('<img src=x onerror=alert(1)>', '<script>unsafe</script>', 'not-a-tone');
    feed.push('Third');
    feed.push('Fourth');

    assert.equal(feed.entries.length, 3);
    assert.equal(feedElement.children.length, 3);
    assert.equal(feedElement.children[0].children[0].textContent, 'Fourth');
    assert.equal(feedElement.children[1].children[0].textContent, 'Third');
    assert.equal(feedElement.children[2].children[0].textContent, '<img src=x onerror=alert(1)>');
    assert.equal(feedElement.children[2].children[0].tagName, 'strong');
    assert.equal(feedElement.children[2].children[0].children.length, 0);
    assert.equal(feedElement.children[2].children[1].textContent, '<script>unsafe</script>');
    assert.equal(feedElement.children[2].dataset.tone, 'neutral');
  });
});

test('feed durations expire entries and clear removes all generated elements', () => {
  withFakeDocument(() => {
    const feedElement = new FakeElement('section');
    const announcement = new FakeElement('aside');
    const feed = new CombatFeed({ feed: feedElement, announcement });
    feed.push('Temporary', '', 'success', 1.1);
    feed.update(0.25);
    assert.equal(feed.entries.length, 1);
    for (let i = 0; i < 4; i++) feed.update(0.25);
    assert.equal(feed.entries.length, 0);
    assert.equal(feedElement.children.length, 0);

    feed.push('Persistent');
    feed.announce('Status', 'Ready', 'warning', 2);
    assert.equal(announcement.classList.contains('visible'), true);
    assert.equal(announcement.children[0].textContent, 'Status');
    assert.equal(announcement.children[1].textContent, 'Ready');
    feed.clear();
    assert.equal(feed.entries.length, 0);
    assert.equal(feedElement.children.length, 0);
    assert.equal(announcement.children.length, 0);
    assert.equal(announcement.classList.contains('visible'), false);
  });
});

test('announcement duration is bounded and invalid tones are normalized', () => {
  withFakeDocument(() => {
    const announcement = new FakeElement('aside');
    const feed = new CombatFeed({ feed: null, announcement });
    feed.announce('Notice', '', 'not-a-tone', 100);
    assert.equal(announcement.dataset.tone, 'neutral');
    assert.equal(feed.announcementRemaining, 8);
    for (let i = 0; i < 32; i++) feed.update(0.25);
    assert.equal(announcement.classList.contains('visible'), false);
  });
});
