import test from 'node:test';
import assert from 'node:assert/strict';
import { AccessibleDialogFocus } from '../accessible-dialogs.js';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

function makeElement(documentRef, { visible = true, disabled = false } = {}) {
  return {
    visible, disabled, tabIndex: 0, isConnected: true, focused: false, clicks: 0,
    getClientRects() { return this.visible ? [{}] : []; },
    closest(selector) { return (selector.includes('[hidden]') && this.hiddenAncestor) ||
      (selector.includes('[inert]') && this.inertAncestor) ||
      (selector.includes('[aria-hidden="true"]') && this.ariaHiddenAncestor) ? {} : null; },
    matches(selector) { return selector === ':disabled' && this.disabled; },
    focus() { documentRef.activeElement = this; this.focused = true; },
    click() { this.clicks++; },
  };
}

function makeDialogDocument() {
  const documentRef = {
    activeElement: null, listeners: {}, body: {},
    defaultView: {
      getComputedStyle: element => ({ display: element.visible ? 'block' : 'none', visibility: 'visible' }),
      MutationObserver: class { constructor(callback) { this.callback = callback; } observe() {} disconnect() {} },
    },
    addEventListener(name, callback) { this.listeners[name] = callback; },
    removeEventListener(name) { delete this.listeners[name]; },
    querySelectorAll() { return [dialog]; },
  };
  const previous = makeElement(documentRef);
  documentRef.activeElement = previous;
  const first = makeElement(documentRef);
  const last = makeElement(documentRef);
  const escape = makeElement(documentRef);
  const dialog = {
    visible: false, isConnected: true,
    getClientRects() { return this.visible ? [{}] : []; },
    querySelectorAll() { return [first, last]; },
    querySelector(selector) { return selector.includes('data-dialog-escape') ? escape : null; },
    contains(element) { return element === first || element === last || element === escape; },
    focus() { documentRef.activeElement = this; },
  };
  return { documentRef, dialog, previous, first, last, escape };
}

function keyEvent(key, { shiftKey = false } = {}) {
  return { key, shiftKey, prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; } };
}

test('accessible dialog manager focuses the first control and restores focus after closing', () => {
  const env = makeDialogDocument();
  const manager = new AccessibleDialogFocus(env.documentRef);
  assert.equal(manager.install(), true);
  env.dialog.visible = true;
  manager.syncActiveDialog();
  assert.equal(env.documentRef.activeElement, env.first);
  env.dialog.visible = false;
  manager.syncActiveDialog();
  assert.equal(env.documentRef.activeElement, env.previous);
  manager.dispose();
});

test('accessible dialog manager traps forward and reverse keyboard focus', () => {
  const env = makeDialogDocument();
  const manager = new AccessibleDialogFocus(env.documentRef);
  manager.install();
  env.dialog.visible = true;
  manager.syncActiveDialog();
  env.documentRef.activeElement = env.last;
  const forward = keyEvent('Tab');
  manager.handleKeyDown(forward);
  assert.equal(forward.prevented, true);
  assert.equal(env.documentRef.activeElement, env.first);
  env.documentRef.activeElement = env.first;
  const reverse = keyEvent('Tab', { shiftKey: true });
  manager.handleKeyDown(reverse);
  assert.equal(reverse.prevented, true);
  assert.equal(env.documentRef.activeElement, env.last);
  manager.dispose();
});

test('Escape invokes the dialog-specific close or cancel action', () => {
  const env = makeDialogDocument();
  const manager = new AccessibleDialogFocus(env.documentRef);
  manager.install();
  env.dialog.visible = true;
  manager.syncActiveDialog();
  const escape = keyEvent('Escape');
  manager.handleKeyDown(escape);
  assert.equal(escape.prevented, true);
  assert.equal(escape.stopped, true);
  assert.equal(env.escape.clicks, 1);
  manager.dispose();
});

test('all modal overlays provide labelled dialog semantics and explicit escape actions', () => {
  const html = read('index.html');
  const main = read('main.js');
  assert.match(main, /installAccessibleDialogFocus\(\)/);
  for (const id of ['training-complete', 'zombies-operation-board', 'zombies-campaign-archive', 'ffa-result', 'range-pause', 'confirm-overlay', 'match-cinematic', 'replay-viewer']) {
    const match = html.match(new RegExp('<section id="' + id + '"[^>]*>'));
    assert.ok(match, 'Missing dialog ' + id);
    assert.match(match[0], /role="dialog"/);
    assert.match(match[0], /aria-modal="true"/);
    assert.match(match[0], /aria-labelledby=/);
    assert.match(match[0], /tabindex="-1"/);
  }
  for (const id of ['training-complete-return', 'zombies-operation-close', 'zombies-campaign-archive-close', 'ffa-menu', 'resume-range', 'confirm-no', 'match-cinematic-skip', 'replay-exit']) {
    assert.match(html, new RegExp('id="' + id + '" data-dialog-escape'));
  }
});

test('focus manager avoids duplicate installation and removes listeners on dispose', () => {
  const env = makeDialogDocument();
  const manager = new AccessibleDialogFocus(env.documentRef);
  assert.equal(manager.install(), true);
  assert.equal(manager.install(), false);
  assert.equal(typeof env.documentRef.listeners.keydown, 'function');
  manager.dispose();
  assert.equal(env.documentRef.listeners.keydown, undefined);
});

test('dialog focus candidates exclude hidden, inert, aria-hidden and disabled descendants', () => {
  const env = makeDialogDocument();
  env.first.inertAncestor = true;
  env.last.disabled = true;
  const manager = new AccessibleDialogFocus(env.documentRef);
  manager.install();
  env.dialog.visible = true;
  manager.syncActiveDialog();
  assert.equal(manager.getFocusable().length, 0);
  assert.equal(env.documentRef.activeElement, env.dialog);
  manager.dispose();
});

test('preferred initial focus falls back when its target is hidden or inert', () => {
  const env = makeDialogDocument();
  const preferred = makeElement(env.documentRef);
  preferred.hiddenAncestor = true;
  env.dialog.querySelector = selector => selector.includes('data-dialog-initial-focus') ? preferred :
    selector.includes('data-dialog-escape') ? env.escape : null;
  const manager = new AccessibleDialogFocus(env.documentRef);
  manager.install();
  env.dialog.visible = true;
  manager.syncActiveDialog();
  assert.equal(env.documentRef.activeElement, env.first);
  manager.dispose();
});

test('focus moved programmatically outside the active modal is returned inside', () => {
  const env = makeDialogDocument();
  const outside = makeElement(env.documentRef);
  const manager = new AccessibleDialogFocus(env.documentRef);
  manager.install();
  env.dialog.visible = true;
  manager.syncActiveDialog();
  env.documentRef.activeElement = outside;
  manager.handleFocusIn({ target: outside });
  assert.equal(env.documentRef.activeElement, env.first);
  manager.dispose();
});

test('closing a nested modal restores focus to the control that opened it in the parent modal', () => {
  const env = makeDialogDocument();
  const parentControl = env.first;
  const nestedControl = makeElement(env.documentRef);
  const nested = {
    visible: false, isConnected: true,
    getClientRects() { return this.visible ? [{}] : []; },
    querySelectorAll() { return [nestedControl]; },
    querySelector() { return null; },
    contains(element) { return element === nestedControl; },
    focus() { env.documentRef.activeElement = this; },
  };
  env.documentRef.querySelectorAll = () => [env.dialog, nested];
  const manager = new AccessibleDialogFocus(env.documentRef);
  manager.install();
  env.dialog.visible = true;
  manager.syncActiveDialog();
  env.documentRef.activeElement = parentControl;
  nested.visible = true;
  manager.syncActiveDialog();
  assert.equal(env.documentRef.activeElement, nestedControl);
  nested.visible = false;
  manager.syncActiveDialog();
  assert.equal(env.documentRef.activeElement, parentControl);
  manager.dispose();
});

test('focus-in listener is installed once and removed during disposal', () => {
  const env = makeDialogDocument();
  const manager = new AccessibleDialogFocus(env.documentRef);
  manager.install();
  assert.equal(typeof env.documentRef.listeners.focusin, 'function');
  manager.dispose();
  assert.equal(env.documentRef.listeners.focusin, undefined);
});

test('negative-tabindex controls are not included in sequential dialog navigation', () => {
  const env = makeDialogDocument();
  env.first.tabIndex = -2;
  const manager = new AccessibleDialogFocus(env.documentRef);
  manager.install();
  env.dialog.visible = true;
  manager.syncActiveDialog();
  assert.deepEqual(manager.getFocusable(), [env.last]);
  manager.dispose();
});

test('aria-hidden ancestors exclude descendants even when their layout boxes remain visible', () => {
  const env = makeDialogDocument();
  env.first.ariaHiddenAncestor = true;
  const manager = new AccessibleDialogFocus(env.documentRef);
  manager.install();
  env.dialog.visible = true;
  manager.syncActiveDialog();
  assert.deepEqual(manager.getFocusable(), [env.last]);
  assert.equal(env.documentRef.activeElement, env.last);
  manager.dispose();
});

test('a preferred initial-focus target with negative tabindex is rejected', () => {
  const env = makeDialogDocument();
  const preferred = makeElement(env.documentRef);
  preferred.tabIndex = -1;
  env.dialog.querySelector = selector => selector.includes('data-dialog-initial-focus') ? preferred :
    selector.includes('data-dialog-escape') ? env.escape : null;
  const manager = new AccessibleDialogFocus(env.documentRef);
  manager.install();
  env.dialog.visible = true;
  manager.syncActiveDialog();
  assert.equal(env.documentRef.activeElement, env.first);
  manager.dispose();
});

test('programmatic focus inside an inert or aria-hidden modal descendant is redirected', () => {
  const env = makeDialogDocument();
  const hiddenChild = makeElement(env.documentRef);
  hiddenChild.ariaHiddenAncestor = true;
  env.dialog.contains = element => element === env.first || element === env.last ||
    element === env.escape || element === hiddenChild;
  const manager = new AccessibleDialogFocus(env.documentRef);
  manager.install();
  env.dialog.visible = true;
  manager.syncActiveDialog();
  env.documentRef.activeElement = hiddenChild;
  manager.handleFocusIn({ target: hiddenChild });
  assert.equal(env.documentRef.activeElement, env.first);
  manager.dispose();
});

test('replay viewer is hidden by default and only enters the modal stack when opened', () => {
  const css = read('styles.css');
  assert.match(css, /#replay-viewer\s*\{[^}]*display:\s*none/s);
  assert.match(css, /#replay-viewer\.visible\s*\{\s*display:\s*flex/s);
});


test('active modal isolates outside content and restores exact prior inert and aria-hidden state', () => {
  const env = makeDialogDocument();
  const body = makeElement(env.documentRef), app = makeElement(env.documentRef);
  const outside = makeElement(env.documentRef), outsideRoot = makeElement(env.documentRef);
  for (const element of [body, app, outside, outsideRoot]) {
    element.attributes = new Map();
    element.hasAttribute = name => element.attributes.has(name);
    element.getAttribute = name => element.attributes.get(name) ?? null;
    element.setAttribute = (name, value) => element.attributes.set(name, String(value));
    element.removeAttribute = name => element.attributes.delete(name);
    element.children = [];
  }
  outside.attributes.set('aria-hidden', 'false');
  outside.attributes.set('inert', '');
  outside.inert = true;
  env.documentRef.body = body;
  body.children = [app, outsideRoot];
  app.parentElement = body;
  app.children = [env.dialog, outside];
  env.dialog.parentElement = app;
  outside.parentElement = app;
  outsideRoot.parentElement = body;
  const manager = new AccessibleDialogFocus(env.documentRef);
  manager.install();
  env.dialog.visible = true;
  manager.syncActiveDialog();
  assert.equal(outside.inert, true);
  assert.equal(outside.getAttribute('aria-hidden'), 'true');
  assert.equal(outsideRoot.inert, true);
  assert.equal(outsideRoot.getAttribute('aria-hidden'), 'true');
  env.dialog.visible = false;
  manager.syncActiveDialog();
  assert.equal(outside.inert, true);
  assert.equal(outside.getAttribute('aria-hidden'), 'false');
  assert.equal(outsideRoot.inert, false);
  assert.equal(outsideRoot.hasAttribute('inert'), false);
  assert.equal(outsideRoot.hasAttribute('aria-hidden'), false);
  manager.dispose();
});

test('disposing an open modal focus manager restores background isolation state', () => {
  const env = makeDialogDocument();
  const body = makeElement(env.documentRef), outside = makeElement(env.documentRef);
  for (const element of [body, outside]) {
    element.attributes = new Map();
    element.hasAttribute = name => element.attributes.has(name);
    element.getAttribute = name => element.attributes.get(name) ?? null;
    element.setAttribute = (name, value) => element.attributes.set(name, String(value));
    element.removeAttribute = name => element.attributes.delete(name);
    element.children = [];
  }
  const parent = { children: [env.dialog, outside], parentElement: body };
  body.children = [parent];
  env.dialog.parentElement = parent;
  outside.parentElement = parent;
  const manager = new AccessibleDialogFocus(env.documentRef);
  manager.install();
  env.dialog.visible = true;
  manager.syncActiveDialog();
  assert.equal(outside.inert, true);
  manager.dispose();
  assert.equal(outside.inert, false);
  assert.equal(outside.hasAttribute('aria-hidden'), false);
});

test('the game interface exposes one named main landmark for menu, HUD and overlays', () => {
  const html = read('index.html');
  assert.equal((html.match(/role="main"/g) || []).length, 1);
  assert.ok(html.includes('id="ui-container" role="main" aria-label="Operation Zero game interface"'));
  assert.ok(html.includes('id="game-container" role="region" aria-label="3D game world"'));
});

test('global reduced-motion and keyboard focus rules cover dynamically rendered game controls', () => {
  const css = read('styles.css');
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'));
  assert.ok(css.includes('#ui-container *,'));
  assert.ok(css.includes('#ui-container :where(button, input, select, textarea, a[href], [tabindex]):focus-visible'));
  assert.ok(css.includes('outline: 3px solid #9ae6d3'));
});



test('browser accessibility acceptance explicitly rejects content outside named landmark regions', () => {
  const browserQa = read('scripts/browser-qa.mjs');
  assert.ok(browserQa.includes("const regionViolations = violations.filter(item => item.id === 'region');"));
  assert.ok(browserQa.includes('contains content outside a named landmark region.'));
});

