import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('Replay Library lists saved records and offers play, delete and clear-all actions', () => {
  const menu = read('menu.js');
  assert.match(menu, /\['REPLAYS', replayLibraryHtml\]/);
  assert.match(menu, /data-replay-play/);
  assert.match(menu, /data-replay-delete/);
  assert.match(menu, /data-replay-clear-all/);
  assert.match(menu, /deleteReplayRecord\(save/);
  assert.match(menu, /clearReplayHistory\(save\)/);
});

test('Replay viewer markup provides timeline, transport, speed, camera and accessible event status', () => {
  const html = read('index.html');
  assert.match(html, /id="replay-viewer"[^>]*role="dialog"[^>]*aria-modal="true"/);
  assert.match(html, /id="replay-timeline"/);
  assert.match(html, /id="replay-toggle"/);
  assert.match(html, /id="replay-restart"/);
  assert.match(html, /id="replay-speed"/);
  assert.match(html, /id="replay-camera"/);
  assert.match(html, /id="replay-event-feed"[^>]*aria-live="off"[^>]*aria-label="Recorded replay events"/);
});

test('playback reconstructs recorded actor transforms and interpolates between saved frames', () => {
  const range = read('range.js');
  assert.match(range, /normalizeReplayRecord\(value\)/);
  assert.match(range, /function renderReplayFrame\(timeMs\)/);
  assert.match(range, /interpolateReplayActors\(replayPlayback\.record, timeMs\)/);
  assert.match(range, /removeReplayActor\(replayPlayback, id, actor =>/);
  assert.match(range, /disposeZombieModel\(actor\.group\).*disposeEnemyModel\(actor\.group\)/s);
  assert.match(range, /makeEnemyModel\(/);
  assert.match(range, /makeZombieModel\(/);
});

test('replay viewer supports first-person, chase and tactical camera perspectives', () => {
  const range = read('range.js');
  assert.match(range, /cameraMode === 'first-person'/);
  assert.match(range, /cameraMode === 'chase'/);
  assert.match(range, /camera\.lookAt\(target\.x, target\.y, target\.z\)/);
});

test('playback supports pause, restart, seek, speed and keyboard/Xbox controls', () => {
  const range = read('range.js');
  assert.match(range, /function toggleReplayPlayback/);
  assert.match(range, /function seekReplay/);
  assert.match(range, /replayPlayback\.speed/);
  assert.match(range, /replay-restart/);
  assert.match(range, /event\.key === 'ArrowLeft'/);
  assert.match(range, /event\.key === 'ArrowRight'/);
  assert.match(range, /action === 'jump'\) toggleReplayPlayback/);
  assert.match(range, /action === 'crouch'\) returnToMenu/);
});

test('Replay Library is connected to range playback through the main application', () => {
  const menu = read('menu.js');
  const main = read('main.js');
  const range = read('range.js');
  assert.match(menu, /export function setReplayHandler/);
  assert.match(main, /setReplayHandler\(replay => range\?\.playReplay\(replay\)\)/);
  assert.match(range, /return \{ enter, returnToMenu, playReplay,/);
  assert.match(range, /function clearReplayActors/);
  assert.match(range, /disposeZombieModel\(actor\.group\).*disposeEnemyModel\(actor\.group\)/);
});


test('replay timeline normalization and interpolation helpers are used by the live viewer', () => {
  const replay = read('replay-system.js');
  assert.match(replay, /export function getReplayFrameAtTime/);
  assert.match(replay, /export function interpolateReplayActors/);
  assert.match(replay, /\.sort\(\(a, b\) => a\.frame\[0\] - b\.frame\[0\]/);
  assert.match(replay, /new Map\(\)/);
});

test('replay viewer releases actor models as recorded actors leave the timeline', () => {
  const range = read('range.js');
  const render = range.slice(range.indexOf('  function renderReplayFrame(timeMs)'), range.indexOf('  function announceReplayStatus'));
  assert.match(render, /if \(visible\.has\(id\)\) continue/);
  assert.match(render, /removeReplayActor\(replayPlayback, id, actor =>/);
  assert.match(render, /disposeZombieModel\(actor\.group\)/);
  assert.match(render, /disposeEnemyModel\(actor\.group\)/);
});


test('replay camera fallback uses a validated actor target when the player is absent', () => {
  const range = read('range.js');
  const replay = read('replay-system.js');
  assert.match(range, /getReplayCameraTarget\(actors\)/);
  assert.match(replay, /export function getReplayCameraTarget\(actors\)/);
  assert.doesNotMatch(range, /\[\.\.\.ids\]\[0\]/);
  assert.doesNotMatch(range, /leftActors\.get\(actorId\) \|\| rightActors\.get\(actorId\)/);
});


test('replay playback validates its scene before leaving the current view and records an explicit scene key', () => {
  const range = read('range.js');
  const start = range.indexOf('  function playReplay(value)');
  const end = range.indexOf('  function ', start + 10);
  const play = range.slice(start, end);
  assert.ok(play.indexOf('resolveReplayScene(record, Object.keys(MAPS))') < play.indexOf('returnToMenu()'));
  assert.match(play, /if \(!replayScene\) return false/);
  assert.match(play, /buildMapGeometry\(replayScene\.mapId\)/);
  assert.match(play, /if \(replayScene\.kind === 'zombies'\)/);
  assert.match(play, /sceneKey: replayScene\.key/);
});

test('replay scene resolution is wired to the canonical map registry', () => {
  const range = read('range.js');
  const maps = read('map-system.js');
  assert.match(range, /import \{ getMapDefinition, MAP_SELECT_OPTIONS, MAPS \}/);
  assert.match(maps, /export const MAPS = Object\.freeze\(/);
});


test('replay timeline reconstructs destructible prop damage, destruction and collision changes from recorded events', () => {
  const range = read('range.js'); const damage = read('environment-destruction.js');
  assert.match(range, /applyReplayEnvironmentalState\(timeMs\)/);
  assert.match(range, /environmentDamageSystem\.setReplayState\(replayPlayback\.eventIndex\.environmentById, timeMs, true\)/);
  assert.match(range, /getReplayEventUpperBound\(controlEvents, timeMs\)/);
  assert.match(range, /replayRecorder\.event\('environment-damage'/);
  assert.match(range, /createDestructibleProps\(\);[\s\S]*replayPlayback = createReplayPlaybackState/);
  assert.match(damage, /setReplayState\(events, timeMs, indexed = false\)/);
});

test('replay environmental reconstruction clears transient debris and refreshes AI collision navigation only on changes', () => {
  const range = read('range.js');
  const start = range.indexOf('  function applyReplayEnvironmentalState(timeMs)');
  const end = range.indexOf('  function updateEnvironmentalDebris', start);
  const apply = range.slice(start, end);
  assert.match(apply, /environmentalDebris\.length = 0/);
  assert.match(apply, /collisionChanged && aiSystem/);
  assert.match(apply, /world\.addStaticMesh\(prop\.mesh\)/);
  assert.match(apply, /world\.colliders\.splice\(index, 1\)/);
});


test('replay playback rebuilds the recorded weather timeline without live weather simulation or ambience', () => {
  const range = read('range.js'); const weather = read('weather-system.js');
  assert.match(range, /recordWeatherReplayState\(\)/);
  assert.match(range, /weatherSystem\.setReplayState\(replayPlayback\.eventIndex\.weather, replayPlayback\.elapsedMs, replayPlayback\.eventIndex\.lightning\)/);
  assert.match(range, /if \(!replayPlayback && weather\.enabled/);
  assert.match(weather, /setReplayState\(events, timeMs, lightningEvents = null\)/);
  assert.match(weather, /weather-lightning/);
});


test('replay rendering applies recorded map lighting and weather on every frame and seek', () => {
  const range = read('range.js'); const lighting = read('lighting-system.js');
  const start = range.indexOf('  function renderReplayFrame(timeMs)');
  const end = range.indexOf('  function announceReplayStatus', start);
  const render = range.slice(start, end);
  assert.ok(render.indexOf('applyReplayLightingState(timeMs)') < render.indexOf('updateWeatherVisuals(0)'));
  assert.match(range, /recordLightingReplayState/);
  assert.match(range, /replayRecorder\.event\('lighting-state', state\)/);
  assert.match(lighting, /resolveReplayLighting\(events, timeMs, mapId, lightningEvents = null\)/);
  assert.match(lighting, /applyLightingSnapshot\(snapshot, targets\)/);
});

test('replay lighting is captured after map-specific and Zombies lighting is built', () => {
  const range = read('range.js');
  assert.match(range, /recordWeatherReplayState\(\); recordLightingReplayState\(\)/);
  assert.match(range, /weatherBaseSunIntensity = sun\.intensity; weatherBaseAmbientIntensity = ambientLight\.intensity/);
  assert.match(range, /const hemisphereLight = new THREE\.HemisphereLight/);
});


test('map changes clear stale weather fog and restore baseline sun, ambient and hemisphere lighting', () => {
  const range = read('range.js');
  assert.match(range, /weatherSystem = null; weatherFog = null/);
  assert.match(range, /clearWeatherVisuals\(\);\s*sun\.intensity = 2\.4; ambientLight\.intensity = \.48; hemisphereLight\.intensity = 1\.75;/);
  assert.match(range, /weatherBaseSunIntensity = sun\.intensity; weatherBaseAmbientIntensity = ambientLight\.intensity/);
});


test('replay environmental debris is reconstructed from destruction timestamps and is not frame-integrated', () => {
  const range = read('range.js'); const effects = read('replay-effects.js');
  assert.match(range, /getReplayDebrisParticles\(replayPlayback\.eventIndex\.debris/);
  assert.match(range, /applyReplayEnvironmentalDebris\(timeMs\)/);
  assert.match(range, /if \(replayPlayback\) return/);
  assert.match(range, /position: \{ x: prop\.mesh\.position\.x, y: prop\.mesh\.position\.y, z: prop\.mesh\.position\.z \}/);
  assert.match(effects, /export function getReplayDebrisParticles/);
});

test('replay audio cues are recorded and played only during forward playback, never during seeking', () => {
  const range = read('range.js'); const replay = read('replay-system.js');
  assert.match(range, /recordReplayAudioCue\('rain-ambience'/);
  assert.match(range, /recordReplayAudioCue\('wind-ambience'/);
  assert.match(range, /if \(step\.deltaMs > 0\) playReplayAudioEvents\(previousReplayTime, step\.timeMs\)/);
  assert.match(range, /replayAudioCursor\.seek\(replayPlayback\.elapsedMs\)/);
  assert.match(replay, /export class ReplayEventCursor/);
  assert.match(replay, /normalizeReplayAudioCue/);
});


test('replay event normalization preserves event truncation metadata and bounds untrusted event payloads', () => {
  const replay = read('replay-system.js');
  assert.match(replay, /export function normalizeReplayEvents/);
  assert.match(replay, /eventsTruncated: Boolean\(value\.eventsTruncated\) \|\| normalizedEvents\.truncated/);
  assert.match(replay, /Number\.isFinite\(item\.timeMs\)/);
  assert.match(replay, /this\.cachedLength !== events\.length/);
});


test('replay audio playback respects the forward frame interval and reports only valid played cues', () => {
  const range = read('range.js');
  assert.match(range, /Math\.abs\(replayAudioCursor\.timeMs - fromTimeMs\) > 1/);
  assert.match(range, /event\.timeMs <= fromTimeMs \|\| event\.timeMs > toTimeMs/);
  assert.match(range, /let played = 0/);
  assert.match(range, /return played/);
});


test('replay records expose integrity metadata and reject cross-map event contamination', () => {
  const replay = read('replay-system.js');
  assert.match(replay, /export function computeReplayIntegrity/);
  assert.match(replay, /value\.integrity != null/);
  assert.match(replay, /normalizeReplayEvents\(value\.events, durationMs, mapId\)/);
  assert.match(replay, /timelineStartMs: samples\[0\]\[0\]/);
  assert.match(replay, /timelineEndMs: samples\[samples\.length - 1\]\[0\]/);
});


test('replay seeking and rendering share the validated replay timeline clamp', () => {
  const range = read('range.js');
  assert.match(range, /resetReplayPlaybackState\(replayPlayback, timeMs, pause\)/);
  assert.match(read('replay-system.js'), /resolveReplayTime\(playback\.record, requestedTimeMs, playback\.elapsedMs\)/);
});

test('replay event announcements distinguish same-time events by stable event identity', () => {
  const range = read('range.js');
  assert.match(range, /latestEvent\.eventId \|\| latestEvent\.sequence \|\| latestEvent\.timeMs/);
});


test('replay playback uses guarded clock advancement and resets actor motion history on seeks', () => {
  const range = read('range.js');
  assert.match(range, /advanceReplayTime\(replayPlayback\.record, previousReplayTime, dt, replayPlayback\.speed\)/);
  assert.match(range, /resetReplayPlaybackState\(replayPlayback, timeMs, pause\)/);
  assert.match(read('replay-system.js'), /playback\.lastRenderTimeMs = null;[\s\S]*actor\.lastPosition = null/);
  assert.match(range, /getReplayMovementSpeed\(model\.lastPosition/);
});

test('replay viewer timeline exposes bounded and current accessible slider values', () => {
  const range = read('range.js');
  assert.match(range, /timeline\.setAttribute\('aria-valuemin'/);
  assert.match(range, /timeline\.setAttribute\('aria-valuemax'/);
  assert.match(range, /timeline\.setAttribute\('aria-valuenow'/);
  assert.match(range, /getReplayEventWindow\(record\.events, replayPlayback\.elapsedMs, 4\)/);
});


test('replay lifecycle builds typed event indexes once and routes subsystem reconstruction through them', () => {
  const range = read('range.js');
  assert.match(range, /createReplayPlaybackState\(record, \{ startTimeMs:/);
  assert.match(read('replay-system.js'), /eventIndex: createReplayEventIndex\(record\.events, \{ mapId: record\.mapId, durationMs: record\.durationMs \}\)/);
  assert.match(range, /environmentDamageSystem\.setReplayState\(replayPlayback\.eventIndex\.environmentById, timeMs, true\)/);
  assert.match(range, /mapLiftSystem\.setReplayState\(getReplayEventStream\(replayPlayback\.eventIndex, 'lift', mapLiftSystem\.lift\.id\), timeMs, true\)/);
  assert.match(range, /weatherSystem\.setReplayState\(replayPlayback\.eventIndex\.weather, replayPlayback\.elapsedMs, replayPlayback\.eventIndex\.lightning\)/);
  assert.match(range, /replayAudioCursor\.consume\(replayPlayback\.eventIndex\.audio, toTimeMs\)/);
  assert.match(range, /resolveReplayLighting\(replayPlayback\.eventIndex\.lighting, timeMs, mapId, replayPlayback\.eventIndex\.lightning\)/);
});

test('replay timeline UI uses validated progress bounds rather than raw elapsed values', () => {
  const range = read('range.js');
  assert.match(range, /const progress = getReplayPlaybackProgress\(replayPlayback\)/);
  assert.match(range, /const timelineValue = Math.max\(timelineStart, Math.min\(timelineEnd, progress\.elapsedMs\)\)/);
  assert.match(range, /const timelineEnd = Math.max\(timelineStart \+ 1, progress\.endMs\)/);
});
test('replay frame and update loops reject invalid playback state before rendering', () => {
  const range = read('range.js');
  assert.match(range, /function renderReplayFrame\(timeMs\) \{\s*if \(!isReplayPlaybackValid\(replayPlayback\)\) return;/);
  assert.match(range, /function updateReplayPlayback\(dt\) \{\s*if \(!isReplayPlaybackValid\(replayPlayback\)\) return;/);
});
