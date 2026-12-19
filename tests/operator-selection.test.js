import test from 'node:test';
import assert from 'node:assert/strict';
import { OPERATORS, getSelectedOperator, setSelectedOperator } from '../operator-system.js';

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
    assert.equal(setSelectedOperator('unknown-operator'), false);
    assert.equal(getSelectedOperator().id, 'wraith');
  } finally {
    delete globalThis.localStorage;
  }
});