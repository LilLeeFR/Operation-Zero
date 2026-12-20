import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  normalizeViewportSize,
  normalizeFrameDelta,
  normalizePixelRatio,
  shouldRenderFrame,
  shouldAnimateMenu,
  runFrameUpdate,
  normalizePerformanceSample,
  summarizePerformanceSamples,
  normalizeRendererCounter,
  watchReducedMotionPreference,
} from '../renderer-runtime.js';

test('renderer viewport dimensions stay positive through zero-sized and invalid layout transitions', () => {
  assert.deepEqual(normalizeViewportSize(1280, 720), { width: 1280, height: 720 });
  assert.deepEqual(normalizeViewportSize(0, 0, 900, 600), { width: 900, height: 600 });
  assert.deepEqual(normalizeViewportSize(Number.NaN, -1, 0, Infinity), { width: 1, height: 1 });
  assert.deepEqual(normalizeViewportSize(Symbol('bad'), 720), { width: 1, height: 720 });
});

test('renderer frame deltas reject invalid values and cap long background stalls', () => {
  assert.equal(normalizeFrameDelta(0.016), 0.016);
  assert.equal(normalizeFrameDelta(4), 0.1);
  assert.equal(normalizeFrameDelta(-1), 0);
  assert.equal(normalizeFrameDelta(Number.NaN), 0);
  assert.equal(normalizeFrameDelta(Infinity), 0);
  assert.equal(normalizeFrameDelta(Symbol('bad')), 0);
});

test('renderer pixel ratio is bounded for high-DPI and malformed device values', () => {
  assert.equal(normalizePixelRatio(3), 1.75);
  assert.equal(normalizePixelRatio(1.25), 1.25);
  assert.equal(normalizePixelRatio(0), 1);
  assert.equal(normalizePixelRatio(Number.NaN), 1);
  assert.equal(normalizePixelRatio(Symbol('bad')), 1);
});

test('frame update failures are isolated and successful updates clear the failure state', () => {
  const errors = [];
  let called = false;
  assert.equal(runFrameUpdate(() => { throw new Error('update failure'); }, 0.016, error => errors.push(error.message)), false);
  assert.deepEqual(errors, ['update failure']);
  assert.equal(runFrameUpdate(delta => { called = delta === 0.02; }, 0.02), true);
  assert.equal(called, true);
  assert.equal(runFrameUpdate(null, 0.02), false);
  assert.equal(runFrameUpdate(() => { throw new Error('ignored logger'); }, 0.02, () => { throw new Error('logger failure'); }), false);
});

test('performance samples reject negative and non-finite durations', () => {
  assert.equal(normalizePerformanceSample(2.5), 2.5);
  assert.equal(normalizePerformanceSample(-1), 0);
  assert.equal(normalizePerformanceSample(Number.NaN), 0);
  assert.equal(normalizePerformanceSample(Infinity), 0);
  assert.equal(normalizePerformanceSample('3'), 3);
  assert.equal(normalizePerformanceSample(Symbol('bad')), 0);
});

test('performance summaries report stable percentiles without mutating the ring buffer', () => {
  const values = [9, 1, 5, 3, 7, Number.NaN];
  const before = [...values];
  assert.deepEqual(summarizePerformanceSamples(values, 5), {
    sampleCount: 5, average: 5, minimum: 1, p50: 5, p95: 9, maximum: 9,
  });
  assert.deepEqual(values, before);
  assert.deepEqual(summarizePerformanceSamples([], 4), {
    sampleCount: 0, average: 0, minimum: 0, p50: 0, p95: 0, maximum: 0,
  });
  assert.equal(summarizePerformanceSamples([1, 2, 3], 99).sampleCount, 3);
  assert.deepEqual(summarizePerformanceSamples([1, , 3]), {
    sampleCount: 3, average: 4 / 3, minimum: 0, p50: 1, p95: 3, maximum: 3,
  });
  assert.equal(summarizePerformanceSamples([Number.MAX_VALUE, Number.MAX_VALUE]).average, Number.MAX_VALUE);
  assert.equal(summarizePerformanceSamples([1, 3]).p50, 2);
});

test('renderer counters are finite non-negative integers', () => {
  assert.equal(normalizeRendererCounter(3.9), 3);
  assert.equal(normalizeRendererCounter(-1), 0);
  assert.equal(normalizeRendererCounter(Number.NaN), 0);
  assert.equal(normalizeRendererCounter(Infinity), 0);
  assert.equal(normalizeRendererCounter(Symbol('bad')), 0);
});

test('menu animation is disabled by the live reduced-motion boolean preference', () => {
  assert.equal(shouldAnimateMenu(true), false);
  assert.equal(shouldAnimateMenu(false), true);
  assert.equal(shouldAnimateMenu(undefined), true);
  assert.equal(shouldAnimateMenu(null), true);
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


test('reduced-motion preference watcher follows changes and removes modern listeners once', () => {
  let listener;
  let removed = 0;
  const media = {
    matches: false,
    addEventListener(type, callback) { assert.equal(type, 'change'); listener = callback; },
    removeEventListener(type, callback) { assert.equal(type, 'change'); assert.equal(callback, listener); removed++; },
  };
  const values = [];
  const stop = watchReducedMotionPreference(media, value => values.push(value));
  listener({ matches: true });
  listener({ matches: false });
  assert.deepEqual(values, [true, false]);
  stop();
  stop();
  assert.equal(removed, 1);
});

test('reduced-motion preference watcher supports legacy Safari listeners and safe no-op inputs', () => {
  let listener;
  let removed = 0;
  const media = {
    addListener(callback) { listener = callback; },
    removeListener(callback) { assert.equal(callback, listener); removed++; },
  };
  const values = [];
  const stop = watchReducedMotionPreference(media, value => values.push(value));
  listener({ matches: true });
  stop();
  assert.deepEqual(values, [true]);
  assert.equal(removed, 1);
  assert.doesNotThrow(() => watchReducedMotionPreference(null, null)());
});

test('renderer follows live reduced-motion changes and releases owned resources exactly once', () => {
  const source = fs.readFileSync(new URL('../scene.js', import.meta.url), 'utf8');
  assert.match(source, /watchReducedMotionPreference\(reducedMotionQuery/);
  assert.match(source, /if \(!disposed\) reducedMotion = matches/);
  assert.match(source, /if \(disposed\) return;/);
  assert.match(source, /stopWatchingReducedMotion\(\)/);
  assert.match(source, /grid\.geometry\?\.dispose/);
  assert.match(source, /emberGeometry\.dispose\(\)/);
  assert.match(source, /menuScene\.clear\(\)/);
  assert.match(source, /renderer\.domElement\.parentNode\?\.removeChild/);
  assert.match(source, /function resize\(\) \{\s*if \(disposed\) return;/);
  assert.match(source, /const onContextLost = event => \{\s*if \(disposed\) return;/);
  assert.match(source, /const onContextRestored = \(\) => \{\s*if \(disposed\) return;/);
  assert.match(source, /if \(disposed\) return false/);
  assert.match(source, /reducedMotion: Boolean\(reducedMotion\)/);
  assert.match(source, /shouldAnimateMenu\(reducedMotion\)/);
  assert.match(source, /runFrameUpdate\(activeUpdate, dt/);
  assert.match(source, /summarizePerformanceSamples\(frameSamples, metricCount\)/);
  assert.match(source, /normalizeRendererCounter\(renderer\.info\.render\.calls\)/);
  assert.match(source, /setGraphicsQuality\(quality\)[\s\S]*?resize\(\);\s*return true;/);
  assert.doesNotMatch(source, /reducedMotion\.matches/);
});


test('performance summaries keep stable mean and median semantics for sparse extreme samples', () => {
  const samples = [Number.MAX_VALUE, , Number.MAX_VALUE, 0];
  const summary = summarizePerformanceSamples(samples);
  assert.equal(summary.sampleCount, 4);
  assert.equal(summary.average, Number.MAX_VALUE / 2);
  assert.equal(summary.minimum, 0);
  assert.equal(summary.p50, Number.MAX_VALUE / 2);
  assert.equal(summary.p95, Number.MAX_VALUE);
  assert.equal(summary.maximum, Number.MAX_VALUE);
});
