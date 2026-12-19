import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('main menu exposes the selected destination through aria-current', () => {
  const menu = read('menu.js');
  assert.match(menu, /button\.setAttribute\('aria-current', selected \? 'page' : 'false'\)/);
  assert.match(menu, /button\.classList\.toggle\('sel', selected\)/);
});

test('panel focus order excludes disabled, hidden, inert and non-rendered controls', () => {
  const menu = read('menu.js');
  assert.match(menu, /element\.disabled/);
  assert.match(menu, /element\.hidden/);
  assert.match(menu, /element\.closest\('\[hidden\], \[inert\], \[aria-hidden="true"\]'\)/);
  assert.match(menu, /element\.getClientRects\(\)\.length > 0/);
});

test('menu panel focus scrolling respects the reduced-motion accessibility preference', () => {
  const menu = read('menu.js');
  assert.match(menu, /getAccessibilitySettings\(\)\.reducedMotion \? 'auto' : 'smooth'/);
});

test('keyboard menu and panel navigation retains arrow, tab, enter and escape behavior', () => {
  const menu = read('menu.js');
  assert.match(menu, /event\.key === 'ArrowDown' \|\| event\.key === 'Tab' && !event\.shiftKey/);
  assert.match(menu, /event\.key === 'ArrowUp' \|\| event\.key === 'Tab' && event\.shiftKey/);
  assert.match(menu, /event\.key === 'Escape' \|\| event\.key === 'Backspace'/);
  assert.match(menu, /if \(event\.key === 'Enter'\) select\(index\)/);
});

test('Xbox menu navigation remains wired to vertical and horizontal panel movement', () => {
  const menu = read('menu.js');
  assert.match(menu, /controller\.on\('navigate', delta =>/);
  assert.match(menu, /controller\.on\('navigateHorizontal', delta =>/);
  assert.match(menu, /controller\.on\('buttonpress', \(\{ action \}\) =>/);
  assert.match(menu, /action === 'jump'/);
  assert.match(menu, /action === 'crouch' \|\| action === 'pause'/);
});

test('navigation prompts report the current Stage 59 controls accurately', () => {
  const menu = read('menu.js');
  assert.match(menu, /STAGE 59 · D-PAD \/ LEFT STICK NAVIGATE · A SELECT · B BACK/);
  assert.match(menu, /STAGE 59 · ↑↓ \/ W S NAVIGATE · ENTER SELECT · ESC BACK/);
});
