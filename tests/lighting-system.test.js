import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createLightingSnapshot, resolveReplayLighting, applyLightingSnapshot } from '../lighting-system.js';

const valid = Object.freeze({
  mapId: 'quarry', backgroundColor: 0x8a735d, fogColor: 0x8a735d, fogDensity: .007,
  sunColor: 0xffd2a0, sunIntensity: 2.4, sunPosition: { x: -18, y: 28, z: 14 },
  ambientColor: 0x859080, ambientIntensity: .35, hemisphereSkyColor: 0xcbd9d2,
  hemisphereGroundColor: 0x34372e, hemisphereIntensity: 1.5,
});

test('lighting snapshots validate map atmosphere, colors, light levels and positions', () => {
  assert.deepEqual(createLightingSnapshot(valid), valid);
  assert.equal(createLightingSnapshot({ ...valid, sunIntensity: 99 }), null);
  assert.equal(createLightingSnapshot({ ...valid, fogDensity: -1 }), null);
  assert.equal(createLightingSnapshot({ ...valid, sunPosition: { x: Infinity, y: 0, z: 0 } }), null);
});

test('replay lighting selects the latest valid state for the exact map and timestamp', () => {
  const events = [
    { timeMs: 0, type: 'lighting-state', data: valid },
    { timeMs: 3000, type: 'lighting-state', data: { ...valid, sunIntensity: 1.4 } },
    { timeMs: 4000, type: 'lighting-state', data: { ...valid, mapId: 'dustline', sunIntensity: 3 } },
    { timeMs: 5000, type: 'lighting-state', data: { ...valid, sunIntensity: 99 } },
  ];
  assert.equal(resolveReplayLighting(events, 2000, 'quarry').sunIntensity, 2.4);
  assert.equal(resolveReplayLighting(events, 3500, 'quarry').sunIntensity, 1.4);
  assert.equal(resolveReplayLighting(events, 6000, 'dustline').sunIntensity, 3);
  assert.equal(resolveReplayLighting(events, 6000, 'missing'), null);
});

test('replay lighting restores a short recorded lightning flash only within its event window', () => {
  const events = [
    { timeMs: 0, type: 'lighting-state', data: valid },
    { timeMs: 1000, type: 'weather-lightning', data: { mapId: 'quarry' } },
  ];
  assert.equal(resolveReplayLighting(events, 1050, 'quarry').lightning, true);
  assert.equal(resolveReplayLighting(events, 1200, 'quarry').lightning, false);
  assert.equal(resolveReplayLighting(events, 1050, 'dustline'), null);
});

test('applying a lighting snapshot restores background and every scene light without mutating the snapshot', () => {
  const calls = [];
  const color = name => ({ setHex: value => calls.push([name, value]) });
  const scene = { background: color('background') };
  const sun = { color: color('sun'), position: { set: (...v) => calls.push(['position', ...v]) } };
  const ambient = { color: color('ambient') };
  const hemisphere = { color: color('sky'), groundColor: color('ground') };
  assert.equal(applyLightingSnapshot(valid, { scene, sun, ambient, hemisphere }), true);
  assert.equal(sun.intensity, valid.sunIntensity);
  assert.equal(ambient.intensity, valid.ambientIntensity);
  assert.equal(hemisphere.intensity, valid.hemisphereIntensity);
  assert.ok(calls.some(([name]) => name === 'background'));
  assert.ok(calls.some(([name]) => name === 'position'));
  assert.equal(applyLightingSnapshot(null, { scene, sun, ambient, hemisphere }), false);
});

test('replay lighting restores the map baseline when seeking before its first lighting event', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /let mapLightingBaseline = null/);
  assert.match(range, /mapLightingBaseline = captureLightingReplayState\(\)/);
  assert.match(range, /recordedState \|\| \(mapLightingBaseline\?\.mapId === mapId \? mapLightingBaseline : null\)/);
});

test('replay lighting resolves equal-time snapshots by stable sequence and rejects invalid lightning timestamps', () => {
  const events = [
    { timeMs: 200, sequence: 8, type: 'lighting-state', data: { ...valid, sunIntensity: 1.2 } },
    { timeMs: 200, sequence: 2, type: 'lighting-state', data: { ...valid, sunIntensity: 3.2 } },
    { timeMs: -10, type: 'weather-lightning', data: { mapId: 'quarry' } },
  ];
  const state = resolveReplayLighting(events, 250, 'quarry');
  assert.equal(state.sunIntensity, 1.2);
  assert.equal(state.lightning, false);
});

test('replay lighting does not apply lightning events from another map', () => {
  const events = [
    { timeMs: 0, type: 'lighting-state', data: valid },
    { timeMs: 100, type: 'weather-lightning', data: { mapId: 'dustline' } },
  ];
  assert.equal(resolveReplayLighting(events, 150, 'quarry').lightning, false);
});

test('indexed replay lighting resolves the latest snapshot and lightning without scanning unrelated future events', () => {
  const states = Array.from({ length: 12000 }, (_, index) => ({
    timeMs: index * 10, sequence: index, data: { ...valid, sunIntensity: 1 + (index % 5) * .1 },
  }));
  const lightning = Array.from({ length: 2000 }, (_, index) => ({
    timeMs: index * 60, sequence: index, data: { mapId: 'quarry' },
  }));
  const state = resolveReplayLighting(states, 119990, 'quarry', lightning);
  assert.equal(state.sunIntensity, 1.4);
  assert.equal(state.lightning, true);
  assert.equal(Object.isFrozen(state), true);
});

test('initial map lighting baseline capture does not access the later-initialized active mode', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const start = range.indexOf('function captureLightingReplayState()');
  const end = range.indexOf('function recordLightingReplayState()', start);
  assert.ok(start >= 0 && end > start);
  const capture = range.slice(start, end);
  assert.match(capture, /mapId: activeMap\.id/);
  assert.doesNotMatch(capture, /activeMode/);
});
