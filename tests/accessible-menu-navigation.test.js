import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('menu panel focus excludes disabled and hidden controls and always includes Back', () => {
  const menu = read('menu.js');
  assert.match(menu, /function panelFocusables\(\)/);
  assert.match(menu, /!element\.disabled/);
  assert.match(menu, /!element\.closest\('\[hidden\], \[inert\], \[aria-hidden="true"\]'\)/);
  assert.match(menu, /element\.getAttribute\('aria-disabled'\) !== 'true'/);
  assert.match(menu, /elements\.push|elements\.push/);
  assert.match(menu, /elements\.push\(backButton\)/);
});

test('keyboard navigation preserves text editing while providing panel focus and range adjustment', () => {
  const menu = read('menu.js');
  assert.match(menu, /const editingText = active\?\.matches/);
  assert.match(menu, /event\.key === 'ArrowDown' && !editingText/);
  assert.match(menu, /event\.key === 'ArrowUp' && !editingText/);
  assert.match(menu, /if \(!editingText && event\.key === 'ArrowLeft'\)/);
  assert.match(menu, /if \(!editingText && event\.key === 'ArrowRight'\)/);
  assert.match(menu, /Math\.max\(min, Math\.min\(max, Number\(active\.value\) \+ delta \* step\)\)/);
  assert.match(menu, /active\.dispatchEvent\(new Event\('change'/);
});

test('controller navigation activates radio controls and adjusts focused ranges', () => {
  const menu = read('menu.js');
  assert.match(menu, /active\?\.type === 'checkbox' \|\| active\?\.type === 'radio'/);
  assert.match(menu, /active\.checked = active\.type === 'radio' \? true : !active\.checked/);
  assert.match(menu, /else if \(active\?\.type === 'range'\) adjustPanelFocus\(1\)/);
  assert.match(menu, /controller\.on\('navigate'/);
  assert.match(menu, /controller\.on\('navigateHorizontal'/);
  assert.match(menu, /action === 'crouch' \|\| action === 'pause'\) back\(\)/);
});

test('all panel controls have visible focus and reduced-motion navigation behavior', () => {
  const css = read('styles.css');
  assert.match(css, /#panel :is\(button, input, select, textarea, \[tabindex\]\):focus-visible/);
  assert.match(css, /\.controller-focus/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /scroll-behavior: auto !important/);
});

test('main menu and panel navigation prompts identify the current stage', () => {
  const menu = read('menu.js');
  assert.match(menu, /CHECKPOINT\.currentStage\.split\(' — '\)/);
  assert.match(menu, /STAGE \$\{CHECKPOINT\.currentStage\.split/);
  assert.match(menu, /function focusMenu/);
  assert.match(menu, /function focusPanel/);
  assert.match(menu, /function ensurePanelControlNames/);
  assert.match(menu, /element\.setAttribute\('aria-label', fallback/);
  assert.match(menu, /reducedMotionRequested\(\) \? 'auto' : 'smooth'/);
});

test('menu keyboard navigation prevents arrow and Enter defaults while selecting sections', () => {
  const menu = fs.readFileSync(new URL('../menu.js', import.meta.url), 'utf8');
  assert.match(menu, /if \(\['ArrowDown', 's', 'S'\]\.includes\(event\.key\)\) \{\s*event\.preventDefault\(\)/);
  assert.match(menu, /if \(\['ArrowUp', 'w', 'W'\]\.includes\(event\.key\)\) \{\s*event\.preventDefault\(\)/);
  assert.match(menu, /if \(event\.key === 'Enter'\) \{\s*event\.preventDefault\(\);\s*select\(index\);/);
});

test('Escape leaves a menu panel even when a native select or embedded control has focus', () => {
  const menu = read('menu.js');
  assert.match(menu, /if \(event\.key !== 'Escape' \|\| !inPanel\) return;[\s\S]*?event\.preventDefault\(\);[\s\S]*?event\.stopImmediatePropagation\(\);[\s\S]*?back\(\);[\s\S]*?\}, true\)/);
});
