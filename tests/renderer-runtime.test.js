import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  normalizeViewportSize,
  normalizeFrameDelta,
  normalizePixelRatio,
  shouldRenderFrame,
} from '../renderer-runtime.js';

test('renderer viewport dimensions stay positive through zero-sized and invalid layout transitions', () => {
  assert.deepEqual(normalizeViewportSize(1280, 720), { width: 1280, height: 720 });
  assert.deepEqual(normalizeViewportSize(0, 0, 900, 600), { width: 900, height: 600 });
  assert.deepEqual(normalizeViewportSize(Number.NaN, -1, 0, Infinity), { width: 1, height: 1 });
});

test('renderer frame deltas reject invalid values and cap long background stalls', () => {
  assert.equal(normalizeFrameDelta(0.016), 0.016);
  assert.equal(normalizeFrameDelta(4), 0.1);
  assert.equal(normalizeFrameDelta(-1), 0);
  assert.equal(normalizeFrameDelta(Number.NaN), 0);
  assert.equal(normalizeFrameDelta(Infinity), 0);
});

test('renderer pixel ratio is bounded for high-DPI and malformed device values', () => {
  assert.equal(normalizePixelRatio(3), 1.75);
  assert.equal(normalizePixelRatio(1.25), 1.25);
  assert.equal(normalizePixelRatio(0), 1);
  assert.equal(normalizePixelRatio(Number.NaN), 1);
});

test('renderer skips drawing when hidden or WebGL context is lost', () => {
  assert.equal(shouldRenderFrame(), true);
  assert.equal(shouldRenderFrame({ visible: false }), false);
  assert.equal(shouldRenderFrame({ contextLost: true }), false);
  assert.equal(shouldRenderFrame({ visible: false, contextLost: true }), false);
});

test('Three.js renderer wires resize, context restoration, cleanup and reduced motion guards', () => {
  const source = fs.readFileSync(new URL('../scene.js', import.meta.url), 'utf8');
  assert.match(source, /new ResizeObserver\(resize\)/);
  assert.match(source, /webglcontextlost/);
  assert.match(source, /webglcontextrestored/);
  assert.match(source, /shouldRenderFrame\(/);
  assert.match(source, /prefers-reduced-motion: reduce/);
  assert.match(source, /resizeObserver\?\.disconnect\(\)/);
});
