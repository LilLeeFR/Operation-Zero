import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DynamicWeatherSystem, WEATHER_PROFILES, WEATHER_TYPES } from '../weather-system.js';
import { normalizeGraphicsSettings } from '../settings-system.js';

test('weather profiles allow outdoor weather while keeping indoor facilities clear', () => {
  assert.deepEqual(WEATHER_PROFILES.training, ['clear']);
  assert.deepEqual(WEATHER_PROFILES.blacksite, ['clear']);
  assert.ok(WEATHER_PROFILES.quarry.includes('snow'));
  assert.ok(WEATHER_PROFILES.coastline.includes('heavy-rain'));
  for (const mapId of ['dustline', 'floodgate', 'foundry', 'overpass', 'quarry', 'harbor', 'relay', 'scrapyard']) assert.ok(WEATHER_PROFILES[mapId]?.length > 1);
  assert.deepEqual(WEATHER_TYPES, ['clear', 'clouds', 'rain', 'heavy-rain', 'fog', 'thunderstorm', 'snow']);
});

test('weather transitions blend over time and reach their requested target', () => {
  const weather = new DynamicWeatherSystem({ mapId: 'dustline', seed: 12 });
  assert.equal(weather.setWeather('rain', 10), true);
  let state;
  for (let i = 0; i < 100; i++) state = weather.update(.1);
  assert.equal(state.type, 'rain');
  assert.equal(state.target, 'rain');
  assert.ok(state.wetness > 0);
});

test('weather schedule is deterministic for the same map and match seed', () => {
  const a = new DynamicWeatherSystem({ mapId: 'quarry', seed: 'match-22' });
  const b = new DynamicWeatherSystem({ mapId: 'quarry', seed: 'match-22' });
  const statesA = []; const statesB = [];
  for (let i = 0; i < 700; i++) { statesA.push(a.update(.1).type); statesB.push(b.update(.1).type); }
  assert.deepEqual(statesA, statesB);
});

test('indoor maps reject outdoor weather and do not run weather transitions', () => {
  const weather = new DynamicWeatherSystem({ mapId: 'blacksite' });
  assert.equal(weather.setWeather('rain'), false);
  assert.equal(weather.setWeather('snow'), false);
  for (let i = 0; i < 1000; i++) weather.update(.1);
  assert.equal(weather.snapshot().type, 'clear');
});

test('disabling weather transitions safely back to clear', () => {
  const weather = new DynamicWeatherSystem({ mapId: 'coastline' });
  weather.setWeather('heavy-rain', 4);
  for (let i = 0; i < 40; i++) weather.update(.1);
  weather.setEnabled(false);
  for (let i = 0; i < 130; i++) weather.update(.1);
  assert.equal(weather.snapshot().type, 'clear');
  assert.equal(weather.snapshot().enabled, false);
});

test('weather intensity is clamped and thunderstorms produce lightning events', () => {
  const weather = new DynamicWeatherSystem({ mapId: 'quarry', intensity: 9 });
  assert.equal(weather.intensity, 1.5);
  weather.setWeather('thunderstorm', 4);
  let lightning = false;
  for (let i = 0; i < 120; i++) lightning = weather.update(.1).lightning || lightning;
  assert.equal(lightning, true);
  weather.setIntensity(-2);
  assert.equal(weather.intensity, 0);
});

test('graphics settings persist weather enablement and intensity', () => {
  assert.deepEqual(normalizeGraphicsSettings({ weatherEffects: false, weatherIntensity: 1.4 }).weatherEffects, false);
  assert.equal(normalizeGraphicsSettings({ weatherEffects: true, weatherIntensity: 9 }).weatherIntensity, 1.5);
});

test('range integrates precipitation, fog, wet-surface response and weather ambience', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const menu = fs.readFileSync(new URL('../menu.js', import.meta.url), 'utf8');
  const audio = fs.readFileSync(new URL('../audio-system.js', import.meta.url), 'utf8');
  assert.match(range, /function buildWeatherVisuals/);
  assert.match(range, /function updateWeatherVisuals/);
  assert.match(range, /new THREE\.Points\(geometry, material\)/);
  assert.match(range, /weatherClouds/);
  assert.match(range, /weatherPuddles/);
  assert.match(range, /weatherMaterialBaselines/);
  assert.match(range, /new THREE\.FogExp2/);
  assert.match(range, /audioSystem\.play\('rain-ambience'/);
  assert.match(range, /audioSystem\.play\('thunder-roll'/);
  assert.match(menu, /id="weather-effects"/);
  assert.match(menu, /id="weather-intensity"/);
  assert.match(audio, /'rain-ambience'/);
  assert.match(audio, /'wind-ambience'/);
  assert.match(audio, /'thunder-roll'/);
});


test('weather replay reconstructs a transition at an exact timestamp from recorded state events', () => {
  const events = [{ timeMs: 0, type: 'weather-state', data: { mapId: 'quarry', current: 'clear', target: 'rain', transitionDuration: 10, transitionStartElapsed: 0, elapsed: 0, intensity: 1, enabled: true } }];
  const weather = new DynamicWeatherSystem({ mapId: 'quarry', seed: 'unrelated-seed' });
  const state = weather.setReplayState(events, 5000);
  assert.equal(state.type, 'rain'); assert.equal(state.blend, .5);
  assert.ok(Math.abs(state.wetness - .275) < .000001);
});

test('weather replay seeking backwards restores earlier transitions and ignores events from other maps', () => {
  const events = [
    { timeMs: 0, type: 'weather-state', data: { mapId: 'dustline', current: 'clear', target: 'rain', transitionDuration: 10, transitionStartElapsed: 0, elapsed: 0, intensity: 1, enabled: true } },
    { timeMs: 8000, type: 'weather-state', data: { mapId: 'dustline', current: 'rain', target: 'fog', transitionDuration: 8, transitionStartElapsed: 8, elapsed: 8, intensity: .8, enabled: true } },
    { timeMs: 9000, type: 'weather-state', data: { mapId: 'quarry', current: 'clear', target: 'snow', transitionDuration: 10, transitionStartElapsed: 0, elapsed: 0, intensity: 1, enabled: true } },
  ];
  const weather = new DynamicWeatherSystem({ mapId: 'dustline' });
  let state = weather.setReplayState(events, 10000);
  assert.equal(state.current, 'rain'); assert.equal(state.target, 'fog');
  state = weather.setReplayState(events, 4000);
  assert.equal(state.target, 'rain'); assert.equal(state.blend, .4);
  assert.equal(weather.setReplayState(events, -1), false);
});

test('weather replay restores disabled state and lightning only at its recorded instant', () => {
  const events = [
    { timeMs: 0, type: 'weather-state', data: { mapId: 'quarry', current: 'clear', target: 'clear', transitionDuration: 12, transitionStartElapsed: 0, elapsed: 0, intensity: .7, enabled: false } },
    { timeMs: 2500, type: 'weather-lightning', data: { mapId: 'quarry' } },
  ];
  const weather = new DynamicWeatherSystem({ mapId: 'quarry' });
  assert.equal(weather.setReplayState(events, 2550).lightning, true);
  const state = weather.setReplayState(events, 3000);
  assert.equal(state.lightning, false); assert.equal(state.enabled, false); assert.equal(state.precipitation, 0);
});

test('weather replay rejects malformed state events without mutating the current system', () => {
  const weather = new DynamicWeatherSystem({ mapId: 'quarry', intensity: .65 });
  const before = weather.replaySnapshot();
  assert.equal(weather.setReplayState([
    { timeMs: 0, type: 'weather-state', data: { mapId: 'quarry', current: 'lava', target: 'rain', transitionDuration: 8, transitionStartElapsed: 0, elapsed: 0, intensity: 1, enabled: true } },
    { timeMs: 1, type: 'weather-state', data: { mapId: 'dustline', current: 'clear', target: 'rain', transitionDuration: 8, transitionStartElapsed: 0, elapsed: 0, intensity: 1, enabled: true } },
  ], 1000), false);
  assert.deepEqual(weather.replaySnapshot(), before);
});

test('weather replay snapshots preserve transition origin and duration', () => {
  const weather = new DynamicWeatherSystem({ mapId: 'coastline', seed: 4 });
  weather.update(.1); weather.setWeather('heavy-rain', 12);
  const snapshot = weather.replaySnapshot();
  assert.equal(snapshot.current, 'clear'); assert.equal(snapshot.target, 'heavy-rain');
  assert.equal(snapshot.transitionStartElapsed, .1); assert.equal(snapshot.transitionDuration, 12);
});

test('live weather is recorded as replay state events and replay avoids live simulation and ambience', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /replayRecorder\.event\('weather-state', state\)/);
  assert.match(range, /weatherSystemsetReplayState\\(replayPlayback\\.eventIndex\\.weather, replayPlayback\\.elapsedMs, replayPlayback\\.eventIndex\\.lightning\\) \\|\\| weatherSystem\\.setReplayState\\(\\[\\], replayPlayback\\.elapsedMs, replayPlayback\\.eventIndex\\.lightning\\).setReplayStatesetReplayState\\(replayPlayback\\.eventIndex\\.weather, replayPlayback\\.elapsedMs, replayPlayback\\.eventIndex\\.lightning\\) \\|\\| weatherSystem\\.setReplayState\\(\\[\\], replayPlayback\\.elapsedMs, replayPlayback\\.eventIndex\\.lightning\\)(replayPlaybacksetReplayState\\(replayPlayback\\.eventIndex\\.weather, replayPlayback\\.elapsedMs, replayPlayback\\.eventIndex\\.lightning\\) \\|\\| weatherSystem\\.setReplayState\\(\\[\\], replayPlayback\\.elapsedMs, replayPlayback\\.eventIndex\\.lightning\\).eventIndexsetReplayState\\(replayPlayback\\.eventIndex\\.weather, replayPlayback\\.elapsedMs, replayPlayback\\.eventIndex\\.lightning\\) \\|\\| weatherSystem\\.setReplayState\\(\\[\\], replayPlayback\\.elapsedMs, replayPlayback\\.eventIndex\\.lightning\\).weather, replayPlaybacksetReplayState\\(replayPlayback\\.eventIndex\\.weather, replayPlayback\\.elapsedMs, replayPlayback\\.eventIndex\\.lightning\\) \\|\\| weatherSystem\\.setReplayState\\(\\[\\], replayPlayback\\.elapsedMs, replayPlayback\\.eventIndex\\.lightning\\).elapsedMs, replayPlaybacksetReplayState\\(replayPlayback\\.eventIndex\\.weather, replayPlayback\\.elapsedMs, replayPlayback\\.eventIndex\\.lightning\\) \\|\\| weatherSystem\\.setReplayState\\(\\[\\], replayPlayback\\.elapsedMs, replayPlayback\\.eventIndex\\.lightning\\).eventIndexsetReplayState\\(replayPlayback\\.eventIndex\\.weather, replayPlayback\\.elapsedMs, replayPlayback\\.eventIndex\\.lightning\\) \\|\\| weatherSystem\\.setReplayState\\(\\[\\], replayPlayback\\.elapsedMs, replayPlayback\\.eventIndex\\.lightning\\).lightningsetReplayState\\(replayPlayback\\.eventIndex\\.weather, replayPlayback\\.elapsedMs, replayPlayback\\.eventIndex\\.lightning\\) \\|\\| weatherSystem\\.setReplayState\\(\\[\\], replayPlayback\\.elapsedMs, replayPlayback\\.eventIndex\\.lightning\\))/);
  assert.match(range, /if \(!replayPlayback && weather\.enabled/);
  assert.match(range, /buildWeatherVisuals\(activeMode === 'zombies' \? 'blacksite' : activeMap\.id\)/);
});

test('weather replay restores the deterministic clear baseline before the first recorded state', () => {
  const weather = new DynamicWeatherSystem({ mapId: 'quarry', enabled: false, intensity: .65 });
  weather.setWeather('rain', 8);
  const state = weather.setReplayState([], 5000);
  assert.equal(state.current, 'clear');
  assert.equal(state.target, 'clear');
  assert.equal(state.blend, 1);
  assert.equal(state.enabled, false);
  assert.equal(state.intensity, .65);
  assert.equal(state.precipitation, 0);
});

test('weather replay isolates lightning by map and rejects future or negative lightning events', () => {
  const events = [
    { timeMs: 100, type: 'weather-state', data: { mapId: 'quarry', current: 'clear', target: 'thunderstorm', transitionDuration: 4, transitionStartElapsed: 0, elapsed: 0, intensity: 1, enabled: true } },
    { timeMs: 900, type: 'weather-lightning', data: { mapId: 'dustline' } },
    { timeMs: -1, type: 'weather-lightning', data: { mapId: 'quarry' } },
    { timeMs: 1200, type: 'weather-lightning', data: { mapId: 'quarry' } },
  ];
  const weather = new DynamicWeatherSystem({ mapId: 'quarry' });
  assert.equal(weather.setReplayState(events, 1250).lightning, true);
  assert.equal(weather.setReplayState(events, 1320).lightning, false);
});

test('weather replay resolves equal-time state events by stable sequence rather than input order', () => {
  const events = [
    { timeMs: 100, sequence: 9, type: 'weather-state', data: { mapId: 'quarry', current: 'clear', target: 'fog', transitionDuration: 10, transitionStartElapsed: 0, elapsed: 0, intensity: .4, enabled: true } },
    { timeMs: 100, sequence: 3, type: 'weather-state', data: { mapId: 'quarry', current: 'clear', target: 'rain', transitionDuration: 10, transitionStartElapsed: 0, elapsed: 0, intensity: 1, enabled: true } },
  ];
  const weather = new DynamicWeatherSystem({ mapId: 'quarry' });
  const state = weather.setReplayState(events, 100);
  assert.equal(state.target, 'fog');
  assert.equal(state.intensity, .4);
});

test('weather replay baseline resets after backward seeking before any valid state event', () => {
  const events = [{ timeMs: 5000, type: 'weather-state', data: { mapId: 'quarry', current: 'clear', target: 'rain', transitionDuration: 10, transitionStartElapsed: 0, elapsed: 0, intensity: 1, enabled: true } }];
  const weather = new DynamicWeatherSystem({ mapId: 'quarry', intensity: .8 });
  weather.setReplayState(events, 6000);
  const state = weather.setReplayState(events, 1000);
  assert.equal(state.target, 'clear');
  assert.equal(state.intensity, .8);
  assert.equal(state.precipitation, 0);
});

test('range replay weather never falls back to advancing the live weather simulation', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /setReplayState\(replayPlayback\.eventIndex\.weather, replayPlayback\.elapsedMs\) \|\|setReplayState\\(replayPlayback\\.eventIndex\\.weather, replayPlayback\\.elapsedMs, replayPlayback\\.eventIndex\\.lightning\\) \\|\\| weatherSystem\\.setReplayState\\(\\[\\], replayPlayback\\.elapsedMs, replayPlayback\\.eventIndex\\.lightning\\)/);
  assert.doesNotMatch(range, /setReplayState\(replayPlayback\.eventIndex\.weather, replayPlayback\.elapsedMs\) \|\| weatherSystem\.update\(0\)/);
});

test('weather replay frame snapshots are immutable and baseline resets transition scheduling', () => {
  const weather = new DynamicWeatherSystem({ mapId: 'quarry', intensity: .9 });
  weather.setWeather('rain', 8);
  weather.sequence = 12;
  weather.nextChangeAt = 999;
  const frame = weather.setReplayState([], 4000);
  assert.equal(Object.isFrozen(frame), true);
  assert.equal(weather.sequence, 0);
  assert.equal(weather.nextChangeAt, 48);
  assert.equal(frame.target, 'clear');
});

test('indexed replay weather resolves a large sorted event stream at or before the requested time', () => {
  const states = Array.from({ length: 12000 }, (_, index) => ({
    timeMs: index * 10, sequence: index, type: 'weather-state',
    data: { mapId: 'quarry', current: 'clear', target: index < 6000 ? 'rain' : 'fog',
      transitionDuration: 10, transitionStartElapsed: 0, elapsed: 0, intensity: 1, enabled: true },
  }));
  const lightning = Array.from({ length: 3000 }, (_, index) => ({
    timeMs: index * 40, sequence: index, type: 'weather-lightning', data: { mapId: 'quarry' },
  }));
  const weather = new DynamicWeatherSystem({ mapId: 'quarry' });
  const state = weather.setReplayState(states, 119990, lightning);
  assert.equal(state.target, 'fog');
  assert.equal(state.lightning, true);
  assert.equal(weather.setReplayState(states, 119999, lightning).target, 'fog');
});

test('indexed weather replay skips invalid latest states and restores only validated snapshots', () => {
  const events = [
    { timeMs: 0, sequence: 0, data: { mapId: 'quarry', current: 'clear', target: 'rain', transitionDuration: 10, transitionStartElapsed: 0, elapsed: 0, intensity: 1, enabled: true } },
    { timeMs: 100, sequence: 1, data: { mapId: 'quarry', current: 'not-weather', target: 'rain' } },
  ];
  const weather = new DynamicWeatherSystem({ mapId: 'quarry' });
  const state = weather.setReplayState(events, 100, []);
  assert.equal(state.target, 'rain');
});
