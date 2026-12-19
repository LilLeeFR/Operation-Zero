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
  assert.match(menu, /reducedMotionRequested\(\) \? 'auto' : 'smooth'/);
});

test('keyboard menu and panel navigation retains arrow, tab, enter and escape behavior', () => {
  const menu = read('menu.js');
  assert.match(menu, /event\.key === 'ArrowDown' && !editingText/);
  assert.match(menu, /event\.key === 'ArrowUp' && !editingText/);
  assert.match(menu, /event\.key === 'Escape' \|\| event\.key === 'Backspace'/);
  assert.match(menu, /if \(event\.key === 'Enter'\) \{\s*event\.preventDefault\(\);\s*select\(index\);\s*\}/);
});

test('Xbox menu navigation remains wired to vertical and horizontal panel movement', () => {
  const menu = read('menu.js');
  assert.match(menu, /controller\.on\('navigate', delta =>/);
  assert.match(menu, /controller\.on\('navigateHorizontal', delta =>/);
  assert.match(menu, /controller\.on\('buttonpress', \(\{ action \}\) =>/);
  assert.match(menu, /action === 'jump'/);
  assert.match(menu, /action === 'crouch' \|\| action === 'pause'/);
});

test('navigation prompts report the current Stage 72 controls accurately', () => {
  const menu = read('menu.js');
  assert.match(menu, /CHECKPOINT\.currentStage\.split\(' — '\)/);
  assert.match(menu, /D-PAD \/ LEFT STICK NAVIGATE · A SELECT · B BACK/);
  assert.match(menu, /↑↓ \/ W S NAVIGATE · ENTER SELECT · ESC BACK/);
});

test('keyboard Escape opens and resumes the gameplay pause menu', () => {
  const range = read('range.js');
  assert.match(range, /controller\.on\('pausepress'/);
  assert.match(range, /addEventListener\('keydown', event => \{\s*if \(!running \|\| event\.key !== 'Escape'/);
  assert.match(range, /if \(pauseShown\) resume\(\);\s*else showPause\(true\);/);
  assert.match(range, /event\.preventDefault\(\);\s*if \(pauseShown\) resume\(\)/);
});
