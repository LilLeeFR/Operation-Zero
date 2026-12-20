import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../range.js', import.meta.url), 'utf8');

test('arena ground uses a textured surface without a visible editor grid', () => {
  assert.match(source, /function makeGroundTexture\(\)/);
  assert.match(source, /texture\.repeat\.set\(4, 4\)/);
  assert.doesNotMatch(source, /new THREE\.GridHelper/);
  assert.doesNotMatch(source, /rgba\(18,24,22,\.35\)/);
});

test('outdoor maps render a gradient sky and containers have authored surface detail', () => {
  assert.match(source, /function buildArenaSky\(map\)/);
  assert.match(source, /operation-zero-arena-sky/);
  assert.match(source, /operation-zero-container-rib/);
  assert.match(source, /operation-zero-container-corner/);
  assert.match(source, /mapOwnedMaterials\.push\(material\)/);
});

test('map lighting updates the dynamic weather baseline consistently', () => {
  assert.match(source, /ambientLight\.intensity = \.48/);
  assert.match(source, /hemisphereLight\.intensity = 1\.75/);
  assert.match(source, /weatherBaseAmbientIntensity = ambientLight\.intensity/);
});
