import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
import { OPERATORS, getSelectedOperator, getOperatorVisualPalette, setSelectedOperator } from '../operator-system.js';

test('operator roster has unique identities and persists a valid selection', () => {
  const store = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => store.has(key) ? store.get(key) : null,
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: key => store.delete(key),
    },
  });
  try {
    assert.equal(OPERATORS.length, 6);
    assert.equal(new Set(OPERATORS.map(operator => operator.id)).size, 6);
    assert.equal(getSelectedOperator().id, 'sentinel');
    assert.equal(setSelectedOperator('wraith'), true);
    assert.equal(getSelectedOperator().id, 'wraith');
    const selectedPalette = getOperatorVisualPalette(getSelectedOperator());
    assert.equal(selectedPalette.id, 'wraith');
    assert.equal(selectedPalette.role, 'STEALTH');
    assert.equal(selectedPalette.accent, '#b79aff');
    assert.equal(setSelectedOperator('unknown-operator'), false);
    assert.equal(getSelectedOperator().id, 'wraith');
  } finally {
    delete globalThis.localStorage;
  }
});
test('operator selection is connected to menu, profile and combat identity', () => {
  const menu = fs.readFileSync(path.join(root, 'menu.js'), 'utf8');
  const range = fs.readFileSync(path.join(root, 'range.js'), 'utf8');
  const checkpoint = fs.readFileSync(path.join(root, 'checkpoint.js'), 'utf8');
  assert.ok(menu.includes("['OPERATORS', operatorHtml]"));
  assert.ok(menu.includes("if (label === 'OPERATORS') bindOperators();"));
  assert.ok(menu.includes('data-operator-id'));
  assert.ok(menu.includes('aria-pressed'));
  assert.ok(menu.includes('operator-profile-summary'));
  assert.ok(range.includes('getSelectedOperator, getOperatorVisualPalette'));
  assert.ok(range.includes('operator-system.js'));
  assert.ok(range.includes("selectedOperator.name"));
  assert.ok(checkpoint.includes("'operator-system.js'"));
  assert.ok(checkpoint.includes("'tests/operator-selection.test.js'"));
});


test('all six operators resolve distinct saved identity accents and role-based kit palettes', () => {
  const palettes = OPERATORS.map(getOperatorVisualPalette);
  assert.equal(palettes.length, 6);
  assert.equal(new Set(palettes.map(palette => palette.id)).size, 6);
  assert.equal(new Set(palettes.map(palette => palette.accent)).size, 6);
  assert.ok(palettes.every(palette => palette.sleeve.startsWith('#') && palette.panel.startsWith('#') && palette.armor.startsWith('#')));
  assert.equal(getOperatorVisualPalette({ id: 'unknown-operator' }).id, 'sentinel');
});
