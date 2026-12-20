import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MatchReplayRecorder, REPLAY_LIMITS, normalizeReplayRecord, normalizeReplayHistory, storeMatchReplay, interpolateReplayActors, getReplayCameraTarget, resolveReplayScene, normalizeReplayAudioCue, ReplayEventCursor, normalizeReplayEvents, computeReplayIntegrity, resolveReplayTime, advanceReplayTime, getReplayEventWindow, getReplayMovementSpeed, createReplayEventIndex, getReplayEventUpperBound, getReplayEventStream, createReplayPlaybackState, normalizeReplayCameraMode, normalizeReplayPlaybackSpeed, getReplayTimelineBounds, resetReplayPlaybackState, takeReplayPlaybackActors, shouldPlayReplayAudio, createReplayExitPlan, isReplayPlaybackValid, resolveReplayRenderDelta, getReplayPlaybackProgress, removeReplayActor, disposeReplayActors } from '../replay-system.js';

function makeReplay(id = 'test-replay') {
  const recorder = new MatchReplayRecorder({ sampleIntervalMs: 100 });
  recorder.start({ mode: 'ffa', mapId: 'test-map', startedAt: '2026-12-19T00:00:00.000Z' });
  recorder.update(.1, [{ id: 'player', team: 'blue', position: { x: 1.26, y: 0, z: -2.24 }, yaw: 1.236, state: 'active' }]);
  const replay = recorder.finish({ outcome: 'win', kills: 4 });
  replay.id = id;
  replay.integrity = computeReplayIntegrity(replay);
  return replay;
}

test('replay recorder requires valid mode/map and starts a timestamped match timeline', () => {
  const recorder = new MatchReplayRecorder();
  assert.equal(recorder.start({ mode: '', mapId: 'map' }), false);
  assert.equal(recorder.start({ mode: 'ffa', mapId: 'arena' }), true);
  assert.equal(recorder.snapshot().active, true);
  assert.equal(recorder.snapshot().eventCount, 1);
});

test('replay sampling is throttled, compact and records actor transform/state', () => {
  const recorder = new MatchReplayRecorder({ sampleIntervalMs: 100 });
  recorder.start({ mode: 'tdm', mapId: 'foundry' });
  const actors = [{ id: 'player', team: 'blue', position: { x: 1.26, y: 2, z: -2.24 }, yaw: 1.236, state: 'active' }];
  assert.equal(recorder.update(.05, actors), false);
  assert.equal(recorder.update(.05, actors), true);
  const replay = recorder.finish({ outcome: 'draw' });
  assert.deepEqual(replay.samples[0][1][0], ['player', 'blue', 1.3, 2, -2.2, 1.24, 'active', 0]);
  assert.equal(replay.result.outcome, 'draw');
  assert.equal(replay.sampleIntervalMs, 100);
});

test('replay recorder bounds frame and event history while retaining recent samples', () => {
  const recorder = new MatchReplayRecorder({ sampleIntervalMs: 100, maxFrames: 2, maxEvents: 3, maxActorsPerFrame: 2 });
  recorder.start({ mode: 'zombies', mapId: 'blacksite' });
  for (let index = 0; index < 4; index++) {
    recorder.update(.1, [
      { id: 'player', team: 'blue', position: { x: index, y: 0, z: 0 }, yaw: 0, state: 'active' },
      { id: 'warden', team: 'zombies', position: { x: 0, y: 0, z: index }, yaw: 1, state: 'boss' },
      { id: 'extra', team: 'zombies', position: { x: 4, y: 0, z: 4 }, state: 'regular' },
    ]);
    recorder.event('wave', { wave: index + 1 });
  }
  const replay = recorder.finish({ outcome: 'containment-lost' });
  assert.equal(replay.samples.length, 2);
  assert.equal(replay.samples[0][0], 300);
  assert.equal(replay.samples[0][1].length, 2);
  assert.equal(replay.events.length, 3);
  assert.equal(replay.truncated, true);
});

test('finished replay is immutable and recorder can be restarted for a new match', () => {
  const recorder = new MatchReplayRecorder({ sampleIntervalMs: 100 });
  recorder.start({ mode: 'ffa', mapId: 'arena' });
  recorder.update(.1, [{ id: 'player', team: 'blue', position: { x: 0, y: 0, z: 0 } }]);
  const first = recorder.finish({ outcome: 'loss' });
  assert.equal(recorder.event('late-event'), false);
  assert.equal(recorder.start({ mode: 'gun-game', mapId: 'foundry' }), true);
  assert.equal(recorder.snapshot().sampleCount, 0);
  assert.notEqual(first.id, recorder.finish({ outcome: 'draw' })?.id);
});

test('replay normalization rejects malformed records and bounds untrusted arrays and values', () => {
  assert.equal(normalizeReplayRecord(null), null);
  assert.equal(normalizeReplayRecord({ version: 2 }), null);
  assert.equal(normalizeReplayRecord({ version: 1, id: 'empty', mode: 'ffa', mapId: 'arena', samples: [] }), null);
  const replay = normalizeReplayRecord({
    version: 1, id: 'safe', mode: 'ffa', mapId: 'arena', durationMs: 999999999,
    samples: [[4, [{ id: 'player', position: { x: 1, y: 2, z: 3 }, state: 'active' }]]],
    events: [{ timeMs: 2, type: 'objective', data: { text: 'ok', invalid: {} } }],
    result: { outcome: 'win', extra: { unsafe: true } },
  });
  assert.equal(replay.durationMs, REPLAY_LIMITS.maxDurationMs);
  assert.equal(replay.samples[0][0], 4);
  assert.equal(replay.events[0].timeMs, 2);
  assert.deepEqual(replay.events[0].data, { text: 'ok' });
  assert.deepEqual(replay.result, { outcome: 'win', extra: { unsafe: true } });
});

test('replay events preserve bounded nested elimination attribution safely', () => {
  const recorder = new MatchReplayRecorder();
  recorder.start({ mode: 'tdm', mapId: 'foundry' });
  recorder.event('elimination', {
    actorId: 'player', targetId: 'rival-1',
    attribution: {
      killerId: 'player',
      totalDamage: 88,
      assists: [{ actorId: 'rival-2', damage: 28, hits: 2, headshots: 1, weaponId: 'ion-sidearm' }],
      contributions: [{ actorId: 'player', damage: 60, hits: 3, headshots: 1, weaponId: 'longwatch-dmr' }],
      discarded: {},
    },
  });
  recorder.update(.4, [{ id: 'player', team: 'blue', position: { x: 0, y: 0, z: 0 } }]);
  const replay = recorder.finish({ outcome: 'win' });
  const event = replay.events.find(item => item.type === 'elimination');
  assert.equal(event.data.attribution.killerId, 'player');
  assert.equal(event.data.attribution.totalDamage, 88);
  assert.equal(event.data.attribution.assists[0].actorId, 'rival-2');
  assert.equal(event.data.attribution.assists[0].headshots, 1);
  assert.equal(event.data.attribution.contributions[0].weaponId, 'longwatch-dmr');
  assert.equal('discarded' in event.data.attribution, false);
});

test('replay history stores bounded recent records and drops corrupted legacy entries', () => {
  const save = { profile: {}, replayHistory: [null, { version: 99 }] };
  for (let index = 0; index < 6; index++) {
    const result = storeMatchReplay(save, makeReplay('run-' + index));
    assert.equal(result.stored, true);
  }
  assert.equal(save.replayHistory.length, REPLAY_LIMITS.maxRecords);
  assert.deepEqual(save.replayHistory.map(item => item.id), ['run-2', 'run-3', 'run-4', 'run-5']);
  assert.equal(normalizeReplayHistory([null, { version: 1 }, makeReplay('valid')]).length, 1);
});

test('replay storage rejects invalid saves and malformed replay records', () => {
  assert.equal(storeMatchReplay(null, makeReplay()).stored, false);
  assert.equal(storeMatchReplay({ profile: {} }, null).stored, false);
});

test('save migration and live match lifecycle are connected to replay capture and storage', () => {
  const saves = fs.readFileSync(new URL('../saves.js', import.meta.url), 'utf8');
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const checkpoint = fs.readFileSync(new URL('../checkpoint.js', import.meta.url), 'utf8');
  assert.match(saves, /replayHistory: \[\]/);
  assert.match(saves, /normalizeReplayHistory\(data\.replayHistory\)/);
  assert.match(range, /new MatchReplayRecorder\(/);
  assert.match(range, /replayRecorder\.start\(\{ mode: activeMode, mapId: activeMap\.id \}\)/);
  assert.match(range, /replayRecorder\.update\(dt, collectReplayActors\(\)\)/);
  assert.match(range, /storeMatchReplay\(save, replay\)/);
  assert.match(checkpoint, /'replay-system\.js'/);
  assert.match(checkpoint, /'tests\/replay-system\.test\.js'/);
});


test('replay finalization captures a terminal actor frame when the last sample is earlier', () => {
  const recorder = new MatchReplayRecorder({ sampleIntervalMs: 100 });
  recorder.start({ mode: 'ffa', mapId: 'arena' });
  recorder.update(.1, [{ id: 'player', team: 'blue', position: { x: 0, y: 0, z: 0 }, state: 'active' }]);
  recorder.update(.04, [{ id: 'player', team: 'blue', position: { x: 1, y: 0, z: 0 }, state: 'active' }]);
  const replay = recorder.finish({ outcome: 'win' }, [{ id: 'player', team: 'blue', position: { x: 2, y: 0, z: 0 }, state: 'active' }]);
  assert.equal(replay.samples.length, 2);
  assert.equal(replay.samples[1][0], 140);
  assert.equal(replay.samples[1][1][0][2], 2);
});

test('replay finalization bounds terminal actor frames and ignores invalid final actor containers', () => {
  const recorder = new MatchReplayRecorder({ sampleIntervalMs: 100, maxFrames: 1, maxActorsPerFrame: 1 });
  recorder.start({ mode: 'tdm', mapId: 'arena' });
  recorder.update(.1, [{ id: 'player', team: 'blue', position: { x: 0, y: 0, z: 0 } }]);
  recorder.update(.1, [{ id: 'player', team: 'blue', position: { x: 1, y: 0, z: 0 } }]);
  recorder.update(.05, [{ id: 'player', team: 'blue', position: { x: 1.5, y: 0, z: 0 } }]);
  const replay = recorder.finish({ outcome: 'draw' }, [{ id: 'player', team: 'blue', position: { x: 2, y: 0, z: 0 } }, { id: 'extra', team: 'red', position: { x: 3, y: 0, z: 0 } }]);
  assert.equal(replay.samples.length, 1);
  assert.equal(replay.samples[0][1].length, 1);
  assert.equal(replay.samples[0][1][0][2], 2);
  assert.equal(replay.truncated, true);
});


test('replay finalization retains a frame for a match ending before the first sample interval', () => {
  const recorder = new MatchReplayRecorder({ sampleIntervalMs: 100 });
  recorder.start({ mode: 'ffa', mapId: 'arena' });
  const replay = recorder.finish({ outcome: 'loss' }, [{ id: 'player', team: 'blue', position: { x: 4, y: 0, z: 2 }, state: 'downed' }]);
  assert.equal(replay.samples.length, 1);
  assert.equal(replay.samples[0][0], 0);
  assert.equal(replay.samples[0][1][0][2], 4);
});


test('terminal replay snapshots safely filter invalid actors without exceeding actor limits', () => {
  const recorder = new MatchReplayRecorder({ sampleIntervalMs: 100, maxActorsPerFrame: 2 });
  recorder.start({ mode: 'ffa', mapId: 'arena' });
  const replay = recorder.finish({ outcome: 'draw' }, [
    null,
    { id: '', team: 'blue', position: { x: 1, y: 0, z: 0 } },
    { id: 'player', team: 'blue', position: { x: 3, y: 0, z: 0 }, state: 'active' },
    { id: 'rival', team: 'red', position: { x: 4, y: 0, z: 0 }, state: 'active' },
  ]);
  assert.equal(replay.samples[0][1].length, 2);
  assert.deepEqual(replay.samples[0][1].map(actor => actor[0]), ['player', 'rival']);
});

test('live combat and Zombies match completion pass terminal actor snapshots to replay recorder', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /const terminalReplayActors = collectReplayActors\(\)/);
  assert.match(range, /replayRecorder\.finish\([\s\S]*terminalReplayActors\)/);
  assert.match(range, /replayRecorder\.finish\([\s\S]*collectReplayActors\(\)\)/);
});


test('terminal actor snapshot replaces a same-timestamp frame instead of creating duplicate replay times', () => {
  const recorder = new MatchReplayRecorder({ sampleIntervalMs: 100 });
  recorder.start({ mode: 'ffa', mapId: 'arena' });
  recorder.update(.1, [{ id: 'player', team: 'blue', position: { x: 1, y: 0, z: 0 } }]);
  const replay = recorder.finish({ outcome: 'win' }, [{ id: 'player', team: 'blue', position: { x: 9, y: 0, z: 0 } }]);
  assert.equal(replay.samples.length, 1);
  assert.equal(replay.samples[0][0], 100);
  assert.equal(replay.samples[0][1][0][2], 9);
});


test('replay normalization sorts frames, resolves duplicate timestamps and keeps duration consistent', () => {
  const replay = normalizeReplayRecord({
    version: 1, id: 'ordered', mode: 'ffa', mapId: 'arena', durationMs: 50,
    samples: [
      [200, [['player', 'blue', 2, 0, 0, 0, 'active']]],
      [100, [['player', 'blue', 1, 0, 0, 0, 'active']]],
      [200, [['player', 'blue', 9, 0, 0, 0, 'active']]],
    ],
    events: [{ timeMs: 190, type: 'late' }, { timeMs: 10, type: 'early' }],
  });
  assert.deepEqual(replay.samples.map(frame => frame[0]), [100, 200]);
  assert.equal(replay.samples[1][1][0][2], 9);
  assert.equal(replay.durationMs, 200);
  assert.deepEqual(replay.events.map(event => event.type), ['early', 'late']);
  assert.equal(replay.events[1].timeMs, 190);
});

test('replay frame lookup clamps time and interpolates actor position and shortest yaw path', () => {
  const replay = normalizeReplayRecord({
    version: 1, id: 'interpolate', mode: 'ffa', mapId: 'arena', durationMs: 100,
    samples: [
      [0, [['player', 'blue', 0, 0, 0, 3.1, 'active']]],
      [100, [['player', 'blue', 10, 2, -4, -3.1, 'active']]],
    ],
  });
  const actors = interpolateReplayActors(replay, 50);
  assert.equal(actors[0][2], 5);
  assert.equal(actors[0][3], 1);
  assert.equal(actors[0][4], -2);
  assert.ok(Math.abs(Math.abs(actors[0][5]) - Math.PI) < .05);
  assert.equal(interpolateReplayActors(replay, -100)[0][2], 0);
  assert.equal(interpolateReplayActors(replay, 1000)[0][2], 10);
});

test('replay actor presence changes only at recorded frame boundaries', () => {
  const replay = normalizeReplayRecord({
    version: 1, id: 'presence', mode: 'ffa', mapId: 'arena', durationMs: 100,
    samples: [
      [0, [['player', 'blue', 0, 0, 0, 0, 'active'], ['rival', 'red', 4, 0, 0, 0, 'active']]],
      [100, [['player', 'blue', 1, 0, 0, 0, 'active'], ['newcomer', 'red', 8, 0, 0, 0, 'active']]],
    ],
  });
  assert.deepEqual(interpolateReplayActors(replay, 50).map(actor => actor[0]), ['player', 'rival']);
  assert.deepEqual(interpolateReplayActors(replay, 100).map(actor => actor[0]), ['player', 'newcomer']);
});

test('replay frame actor normalization deduplicates IDs before applying actor cap', () => {
  const actors = [['player', 'blue', 1, 0, 0, 0, 'active'], ['player', 'blue', 2, 0, 0, 0, 'active'], ['rival', 'red', 3, 0, 0, 0, 'active']];
  const replay = normalizeReplayRecord({ version: 1, id: 'dedupe', mode: 'ffa', mapId: 'arena', samples: [[0, actors]] });
  assert.deepEqual(replay.samples[0][1].map(actor => actor[0]), ['player', 'rival']);
  assert.equal(replay.samples[0][1][0][2], 2);
});


test('replay camera target prefers the recorded player regardless of actor ordering', () => {
  const actors = [['rival', 'red', 8, 1, 4, 1.2, 'active', .2], ['player', 'blue', 2, 3, 6, -.4, 'active', -.1]];
  assert.deepEqual(getReplayCameraTarget(actors), { x: 2, y: 3, z: 6, yaw: -.4, pitch: -.1 });
});

test('replay camera target safely falls back to the first available actor when player is absent', () => {
  assert.deepEqual(getReplayCameraTarget([['rival', 'red', 8, 1, 4, 1.2, 'active', .2]]), { x: 8, y: 1, z: 4, yaw: 1.2, pitch: .2 });
});

test('replay camera target returns null for empty, malformed or non-finite actor snapshots', () => {
  assert.equal(getReplayCameraTarget(null), null);
  assert.equal(getReplayCameraTarget([]), null);
  assert.equal(getReplayCameraTarget([null, { id: 'rival' }]), null);
  assert.equal(getReplayCameraTarget([['rival', 'red', NaN, 1, 4, 0]]), null);
});

test('replay camera target defaults missing orientation values without corrupting position', () => {
  assert.deepEqual(getReplayCameraTarget([['rival', 'red', 1, 2, 3]]), { x: 1, y: 2, z: 3, yaw: 0, pitch: 0 });
});


test('replay scene resolver routes Zombies records to the dedicated Zombies environment', () => {
  assert.deepEqual(resolveReplayScene({ mode: 'zombies', mapId: 'blacksite' }, ['training', 'blacksite']), { kind: 'zombies', mapId: null, key: 'zombies' });
});

test('replay scene resolver accepts only known multiplayer maps', () => {
  assert.deepEqual(resolveReplayScene({ mode: 'ffa', mapId: 'harbor' }, ['training', 'harbor']), { kind: 'multiplayer', mapId: 'harbor', key: 'map:harbor' });
  assert.equal(resolveReplayScene({ mode: 'ffa', mapId: 'removed-map' }, ['training', 'harbor']), null);
});

test('replay scene resolver rejects incomplete and malformed scene descriptors', () => {
  assert.equal(resolveReplayScene(null, ['training']), null);
  assert.equal(resolveReplayScene([], ['training']), null);
  assert.equal(resolveReplayScene({ mode: 'ffa', mapId: '' }, ['training']), null);
  assert.equal(resolveReplayScene({ mode: '', mapId: 'training' }, ['training']), null);
  assert.equal(resolveReplayScene({ mode: 'ffa', mapId: 'training' }, null), null);
});

test('replay audio cue validation clamps supported numeric controls and rejects malformed cues', () => {
  assert.deepEqual(normalizeReplayAudioCue({ cue: 'weapon-fire', intensity: 2, pan: -2 }), { cue: 'weapon-fire', intensity: 1.5, pan: -1 });
  assert.equal(normalizeReplayAudioCue({ cue: 'bad cue' }), null);
  assert.equal(normalizeReplayAudioCue({ cue: 'shot', intensity: NaN }), null);
});

test('replay event cursor consumes forward events once and never replays events after a backward seek', () => {
  const cursor = new ReplayEventCursor('audio-cue');
  const events = [
    { timeMs: 100, type: 'audio-cue', data: { cue: 'one' } },
    { timeMs: 200, type: 'audio-cue', data: { cue: 'two' } },
    { timeMs: 150, type: 'other', data: {} },
  ];
  cursor.seek(50);
  assert.deepEqual(cursor.consume(events, 150).map(event => event.data.cue), ['one']);
  assert.deepEqual(cursor.consume(events, 250).map(event => event.data.cue), ['two']);
  cursor.seek(100);
  assert.deepEqual(cursor.consume(events, 180), []);
  assert.deepEqual(cursor.consume(events, 220).map(event => event.data.cue), ['two']);
});

test('replay event normalization rejects malformed timestamps and names while preserving stable same-time order', () => {
  const normalized = normalizeReplayEvents([
    { timeMs: 30, type: 'Objective', data: { id: 'first' } },
    { timeMs: NaN, type: 'objective', data: {} },
    { timeMs: 30, type: 'audio cue', data: {} },
    { timeMs: 30, type: 'objective', data: { id: 'second' } },
    null,
    { timeMs: 10, type: 'objective', data: { id: 'earlier' } },
  ], 40);
  assert.deepEqual(normalized.events.map(event => [event.timeMs, event.type, event.data.id]), [
    [10, 'objective', 'earlier'], [30, 'objective', 'first'], [30, 'objective', 'second'],
  ]);
  assert.equal(normalized.truncated, false);
});

test('replay event normalization clamps out-of-range timestamps and enforces the event retention limit', () => {
  const raw = Array.from({ length: REPLAY_LIMITS.maxEvents + 5 }, (_, index) => ({
    timeMs: index === 0 ? -10 : index * 10, type: 'wave', data: { wave: index },
  }));
  const normalized = normalizeReplayEvents(raw, 1000);
  assert.equal(normalized.events.length, REPLAY_LIMITS.maxEvents);
  assert.equal(normalized.truncated, true);
  assert.ok(normalized.events.every(event => event.timeMs >= 0 && event.timeMs <= 1000));
  assert.equal(normalized.events.at(-1).data.wave, raw.at(-1).data.wave);
});

test('recorder reports event-history truncation separately and rejects unsafe event type names', () => {
  const recorder = new MatchReplayRecorder({ maxEvents: 2 });
  recorder.start({ mode: 'ffa', mapId: 'arena' });
  assert.equal(recorder.event('bad event'), false);
  assert.equal(recorder.event('wave', { wave: 1 }), true);
  assert.equal(recorder.event('objective', { id: 'a' }), true);
  assert.equal(recorder.event('audio-cue', { cue: 'shot' }), true);
  assert.equal(recorder.snapshot().eventsTruncated, true);
  const replay = recorder.finish({ outcome: 'win' }, []);
  assert.equal(replay.eventsTruncated, true);
  assert.equal(replay.truncated, true);
  assert.deepEqual(replay.events.map(event => event.type), ['audio-cue', 'match-end']);
});

test('replay event cursor invalidates its sorted cache when the event array grows in place', () => {
  const cursor = new ReplayEventCursor('audio-cue');
  const events = [{ timeMs: 10, type: 'audio-cue', data: { cue: 'first' } }];
  cursor.seek(0);
  assert.equal(cursor.consume(events, 20).length, 1);
  events.push({ timeMs: 30, type: 'audio-cue', data: { cue: 'second' } });
  assert.equal(cursor.consume(events, 40).length, 1);
});

test('replay audio cue names are canonicalized without changing bounded intensity or pan', () => {
  assert.deepEqual(normalizeReplayAudioCue({ cue: 'WEAPON-FIRE', intensity: .5, pan: .25 }), {
    cue: 'weapon-fire', intensity: .5, pan: .25,
  });
  assert.equal(normalizeReplayAudioCue({ cue: '   ' }), null);
});

test('replay records carry a deterministic integrity checksum and detect changed match data', () => {
  const replay = makeReplay('integrity-check');
  assert.match(replay.integrity, /^fnv1a32-[0-9a-f]{8}$/);
  assert.equal(normalizeReplayRecord(replay).integrity, replay.integrity);
  const tampered = structuredClone(replay);
  tampered.events[0].data.mapId = 'changed-map';
  assert.equal(normalizeReplayRecord(tampered), null);
});

test('legacy version-one replay records without checksums remain readable and receive a checksum', () => {
  const replay = makeReplay('legacy-integrity');
  const legacy = { ...replay };
  delete legacy.integrity;
  const normalized = normalizeReplayRecord(legacy);
  assert.ok(normalized);
  assert.match(normalized.integrity, /^fnv1a32-/);
});

test('replay pin metadata does not invalidate match-content integrity', () => {
  const replay = makeReplay('pin-integrity');
  const pinned = { ...replay, pinned: true };
  assert.equal(normalizeReplayRecord(pinned).pinned, true);
});

test('replay event IDs and sequence numbers remain stable for same-time events', () => {
  const normalized = normalizeReplayEvents([
    { timeMs: 10, type: 'objective', data: { id: 'first' } },
    { timeMs: 10, type: 'objective', data: { id: 'second' } },
  ], 20);
  assert.deepEqual(normalized.events.map(event => event.sequence), [0, 1]);
  assert.notEqual(normalized.events[0].eventId, normalized.events[1].eventId);
  assert.deepEqual(normalizeReplayEvents([
    { timeMs: 10, type: 'objective', data: { id: 'first' } },
    { timeMs: 10, type: 'objective', data: { id: 'second' } },
  ], 20).events.map(event => event.eventId), normalized.events.map(event => event.eventId));
});

test('replay normalization rejects negative event timestamps and cross-map scoped events', () => {
  const normalized = normalizeReplayEvents([
    { timeMs: -1, type: 'objective', data: { mapId: 'arena' } },
    { timeMs: 10, type: 'objective', data: { mapId: 'other-map' } },
    { timeMs: 15, type: 'objective', data: { mapId: 'arena' } },
  ], 20, 'arena');
  assert.deepEqual(normalized.events.map(event => event.timeMs), [15]);
});

test('replay actor normalization rejects non-finite world positions instead of fabricating origin coordinates', () => {
  const replay = normalizeReplayRecord({
    version: 1, id: 'bad-actor-position', mode: 'ffa', mapId: 'arena',
    samples: [[0, [
      { id: 'valid', position: { x: 1, y: 2, z: 3 } },
      { id: 'invalid', position: { x: NaN, y: 0, z: 0 } },
      { id: 'missing', position: { x: null, y: 0, z: 0 } },
      { id: 'string', position: { x: '', y: 0, z: 0 } },
    ]]],
  });
  assert.deepEqual(replay.samples[0][1].map(actor => actor[0]), ['valid']);
});

test('normalized replay exposes exact sample timeline bounds', () => {
  const replay = normalizeReplayRecord({
    version: 1, id: 'timeline-bounds', mode: 'ffa', mapId: 'arena', durationMs: 900,
    samples: [[100, [['player', 'blue', 0, 0, 0, 0, 'active']]], [400, [['player', 'blue', 1, 0, 0, 0, 'active']]]],
  });
  assert.equal(replay.timelineStartMs, 100);
  assert.equal(replay.timelineEndMs, 400);
});

test('replay integrity remains stable when normalized out-of-order event records are loaded again', () => {
  const source = {
    version: 1, id: 'out-of-order-integrity', mode: 'ffa', mapId: 'arena', durationMs: 100,
    samples: [[0, [['player', 'blue', 0, 0, 0, 0, 'active']]]],
    events: [
      { timeMs: 80, type: 'objective', data: { id: 'later' } },
      { timeMs: 20, type: 'objective', data: { id: 'earlier' } },
    ],
  };
  const first = normalizeReplayRecord(source);
  const second = normalizeReplayRecord(first);
  assert.ok(second);
  assert.equal(second.integrity, first.integrity);
  assert.deepEqual(second.events.map(event => event.eventId), first.events.map(event => event.eventId));
});


test('negative, non-finite and malformed replay frame timestamps are rejected instead of clamped to zero', () => {
  const record = normalizeReplayRecord({
    version: 1, id: 'frame-time-validation', mode: 'ffa', mapId: 'arena',
    samples: [[-10, [['player', 'blue', 0, 0, 0, 0, 'active']]], [NaN, []], [100, [['player', 'blue', 1, 0, 0, 0, 'active']]]],
  });
  assert.ok(record);
  assert.deepEqual(record.samples.map(frame => frame[0]), [100]);
  assert.equal(record.timelineStartMs, 100);
});

test('recorder stops adding duplicate samples after reaching its duration limit', () => {
  const recorder = new MatchReplayRecorder({ sampleIntervalMs: 100, maxDurationMs: 100 });
  recorder.start({ mode: 'ffa', mapId: 'arena' });
  const actor = [{ id: 'player', team: 'blue', position: { x: 1, y: 0, z: 0 }, state: 'active' }];
  assert.equal(recorder.update(.1, actor), true);
  assert.equal(recorder.update(.1, actor), false);
  assert.equal(recorder.update(.1, actor), false);
  assert.equal(recorder.samples.length, 1);
});

test('very short matches still produce a valid terminal replay frame without final actor input', () => {
  const recorder = new MatchReplayRecorder();
  recorder.start({ mode: 'ffa', mapId: 'arena' });
  const replay = recorder.finish({ outcome: 'draw' });
  assert.ok(replay);
  assert.deepEqual(replay.samples, [[0, []]]);
  assert.equal(normalizeReplayRecord(replay).integrity, replay.integrity);
});

test('duplicate caller-supplied event IDs are made unique deterministically', () => {
  const events = normalizeReplayEvents([
    { timeMs: 10, type: 'objective', eventId: 'evt-shared', data: { id: 'one' } },
    { timeMs: 10, type: 'objective', eventId: 'evt-shared', data: { id: 'two' } },
  ], 20).events;
  assert.equal(new Set(events.map(event => event.eventId)).size, 2);
  assert.deepEqual(events.map(event => event.eventId), ['evt-shared', 'evt-shared-1']);
});

test('event cursor detects in-place edits to cached event timestamps and types', () => {
  const cursor = new ReplayEventCursor('AUDIO-CUE');
  const event = { timeMs: 10, type: 'audio-cue', data: { cue: 'first' } };
  const events = [event];
  cursor.seek(0);
  assert.equal(cursor.consume(events, 20).length, 1);
  event.timeMs = 30;
  assert.equal(cursor.consume(events, 40).length, 1);
  event.type = 'objective';
  assert.equal(cursor.consume(events, 50).length, 0);
});

test('replay history keeps only the latest normalized record when duplicate IDs are present', () => {
  const earlier = makeReplay('duplicate-history-id');
  const later = { ...makeReplay('duplicate-history-id'), result: { outcome: 'loss' } };
  later.integrity = computeReplayIntegrity(later);
  const history = normalizeReplayHistory([earlier, later]);
  assert.equal(history.length, 1);
  assert.equal(history[0].result.outcome, 'loss');
});

test('replay time resolver clamps finite seeks and safely falls back for invalid input', () => {
  const record = normalizeReplayRecord({
    version: 1, id: 'seek-bounds', mode: 'ffa', mapId: 'arena', durationMs: 900,
    samples: [[100, [['player', 'blue', 0, 0, 0, 0, 'active']]], [400, [['player', 'blue', 1, 0, 0, 0, 'active']]]],
  });
  assert.equal(resolveReplayTime(record, -20), 100);
  assert.equal(resolveReplayTime(record, 5000), 900);
  assert.equal(resolveReplayTime(record, NaN, 250), 250);
  assert.equal(resolveReplayTime(null, 10), null);
});

test('replay events with identical timestamps retain explicit sequence order after normalization', () => {
  const events = normalizeReplayEvents([
    { timeMs: 20, sequence: 8, type: 'objective', data: { id: 'later' } },
    { timeMs: 20, sequence: 3, type: 'objective', data: { id: 'earlier' } },
  ], 40).events;
  assert.deepEqual(events.map(event => event.data.id), ['earlier', 'later']);
});


test('replay playback advancement ignores invalid deltas and clamps speed and duration', () => {
  const record = normalizeReplayRecord({ version: 1, id: 'clock-guard', mode: 'ffa', mapId: 'arena', durationMs: 500, samples: [[100, [['player', 'blue', 0, 0, 0, 0, 'active']]]] });
  assert.deepEqual(advanceReplayTime(record, 100, NaN, 1), { timeMs: 100, deltaMs: 0, finished: false });
  assert.deepEqual(advanceReplayTime(record, 100, -1, 1), { timeMs: 100, deltaMs: 0, finished: false });
  assert.deepEqual(advanceReplayTime(record, 100, 1, 99), { timeMs: 500, deltaMs: 400, finished: true });
  assert.equal(advanceReplayTime(null, 100, .1, 1), null);
});

test('replay event window uses the sorted time boundary and returns only the latest bounded events', () => {
  const events = normalizeReplayEvents([
    { timeMs: 5, type: 'objective' }, { timeMs: 10, type: 'objective' },
    { timeMs: 20, type: 'objective' }, { timeMs: 30, type: 'objective' },
    { timeMs: 40, type: 'objective' },
  ], 50).events;
  assert.deepEqual(getReplayEventWindow(events, 30, 2).map(event => event.timeMs), [20, 30]);
  assert.deepEqual(getReplayEventWindow(events, 4, 4), []);
  assert.deepEqual(getReplayEventWindow(events, 40, 0), []);
  assert.deepEqual(getReplayEventWindow(events, NaN, 4), []);
});

test('replay movement speed uses actual render elapsed time and rejects invalid positions', () => {
  assert.equal(getReplayMovementSpeed({ x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }, 1000), 2);
  assert.equal(getReplayMovementSpeed({ x: 0, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }, 0), 0);
  assert.equal(getReplayMovementSpeed({ x: NaN, y: 0, z: 0 }, { x: 2, y: 0, z: 0 }, 100), 0);
});


test('replay event index separates system streams while preserving chronological and stable sequence order', () => {
  const events = normalizeReplayEvents([
    { timeMs: 30, sequence: 3, type: 'weather-lightning', data: { mapId: 'arena' } },
    { timeMs: 10, sequence: 2, type: 'environment-damage', data: { id: 'crate' } },
    { timeMs: 10, sequence: 1, type: 'environment-destroyed', data: { id: 'barrel' } },
    { timeMs: 20, sequence: 1, type: 'audio-cue', data: { cue: 'rain-ambience' } },
    { timeMs: 25, sequence: 1, type: 'weather-state', data: { mapId: 'arena' } },
    { timeMs: 15, sequence: 1, type: 'map-lift', data: { id: 'lift' } },
    { timeMs: 18, sequence: 1, type: 'environment-control', data: { id: 'gate' } },
    { timeMs: 19, sequence: 1, type: 'relay-terminal', data: { id: 'relay' } },
    { timeMs: 40, sequence: 1, type: 'objective', data: {} },
  ], 50);
  const index = createReplayEventIndex(events.events);
  assert.deepEqual(index.environment.map(event => event.type), ['environment-destroyed', 'environment-damage']);
  assert.deepEqual(index.lift.map(event => event.timeMs), [15]);
  assert.deepEqual(index.control.map(event => event.timeMs), [18]);
  assert.deepEqual(index.relay.map(event => event.timeMs), [19]);
  assert.deepEqual(index.audio.map(event => event.timeMs), [20]);
  assert.deepEqual(index.weather.map(event => event.type), ['weather-state']);
  assert.deepEqual(index.lighting, []);
  assert.deepEqual(index.lightning.map(event => event.type), ['weather-lightning']);
  assert.deepEqual(index.debris.map(event => event.type), ['environment-destroyed']);
  assert.deepEqual(createReplayEventIndex(null).environment, []);
});

test('replay event index keeps same-time events in normalized sequence order and does not mutate source events', () => {
  const events = [
    { timeMs: 12, sequence: 8, type: 'environment-damage', data: { id: 'late' } },
    { timeMs: 12, sequence: 2, type: 'environment-damage', data: { id: 'early' } },
  ];
  const original = events.map(event => ({ ...event, data: { ...event.data } }));
  const index = createReplayEventIndex(events);
  assert.deepEqual(index.environment.map(event => event.data.id), ['early', 'late']);
  assert.deepEqual(events, original);
});


test('replay event cursor seeks to the next event boundary without rescanning earlier sorted events', () => {
  const cursor = new ReplayEventCursor('audio-cue');
  const events = Array.from({ length: 500 }, (_, index) => ({
    timeMs: index * 10 + 1, sequence: index, type: 'audio-cue', data: { cue: 'rain-ambience' },
  }));
  cursor.seek(2490);
  const selected = cursor.consume(events, 2525);
  assert.deepEqual(selected.map(event => event.timeMs), [2491, 2501, 2511, 2521]);
  assert.deepEqual(cursor.consume(events, 2540).map(event => event.timeMs), [2531]);
  assert.deepEqual(cursor.consume(events, 2540), []);
});


test('replay event index exposes immutable bucket arrays and an immutable index container', () => {
  const index = createReplayEventIndex([
    { timeMs: 1, type: 'audio-cue', data: { cue: 'rain-ambience' } },
  ]);
  assert.equal(Object.isFrozen(index), true);
  assert.equal(Object.isFrozen(index.audio), true);
  assert.equal(Object.isFrozen(index.environment), true);
  assert.throws(() => index.audio.push({ timeMs: 2, type: 'audio-cue' }), TypeError);
  assert.equal(createReplayEventIndex(null).audio.length, 0);
});


test('replay event index snapshots event records and nested payloads against later source mutation', () => {
  const source = { timeMs: 12, type: 'AUDIO-CUE', sequence: 4, data: { cue: 'rain', tags: ['storm'], detail: { intensity: 2 } } };
  const index = createReplayEventIndex([source]);
  source.timeMs = 99;
  source.type = 'weather-state';
  source.data.cue = 'changed';
  source.data.tags.push('mutated');
  source.data.detail.intensity = 9;
  assert.equal(index.audio[0].timeMs, 12);
  assert.equal(index.audio[0].type, 'audio-cue');
  assert.equal(index.audio[0].data.cue, 'rain');
  assert.deepEqual(index.audio[0].data.tags, ['storm']);
  assert.equal(index.audio[0].data.detail.intensity, 2);
  assert.equal(Object.isFrozen(index.audio[0]), true);
  assert.equal(Object.isFrozen(index.audio[0].data), true);
  assert.equal(Object.isFrozen(index.audio[0].data.tags), true);
  assert.equal(Object.isFrozen(index.audio[0].data.detail), true);
});

test('replay event index canonicalizes event types and uses deterministic fallback sequence ordering', () => {
  const index = createReplayEventIndex([
    { timeMs: 8, type: ' AUDIO-CUE ', data: { cue: 'second' } },
    { timeMs: 8, type: 'audio-cue', data: { cue: 'first' } },
  ]);
  assert.deepEqual(index.audio.map(event => event.type), ['audio-cue', 'audio-cue']);
  assert.deepEqual(index.audio.map(event => event.data.cue), ['second', 'first']);
  assert.deepEqual(index.audio.map(event => event.sequence), [0, 1]);
});

test('replay event index enforces map isolation and recorded duration bounds', () => {
  const index = createReplayEventIndex([
    { timeMs: 10, type: 'weather-state', data: { mapId: 'arena-a' } },
    { timeMs: 20, type: 'weather-state', data: { mapId: 'arena-b' } },
    { timeMs: 101, type: 'weather-state', data: { mapId: 'arena-a' } },
  ], { mapId: 'arena-a', durationMs: 100 });
  assert.deepEqual(index.weather.map(event => event.timeMs), [10]);
});

test('replay event index bounds oversized event inputs and rejects malformed records', () => {
  const events = Array.from({ length: REPLAY_LIMITS.maxEvents + 5 }, (_, index) => ({
    timeMs: index, type: 'audio-cue', data: { cue: 'bounded' },
  }));
  events[events.length - 1] = { timeMs: NaN, type: 'audio-cue' };
  events[events.length - 2] = null;
  const index = createReplayEventIndex(events);
  assert.equal(index.audio.length, REPLAY_LIMITS.maxEvents - 2);
  assert.equal(index.audio[0].timeMs, 5);
  assert.equal(index.audio.at(-1).timeMs, REPLAY_LIMITS.maxEvents + 2);
});


test('replay event index treats invalid options as an empty filter configuration', () => {
  const index = createReplayEventIndex([
    { timeMs: 1, type: 'audio-cue', data: { cue: 'safe' } },
  ], null);
  assert.equal(index.audio.length, 1);
});


test('replay camera mode normalization accepts supported perspectives and rejects unknown modes', () => {
  assert.equal(normalizeReplayCameraMode('CHASE'), 'chase');
  assert.equal(normalizeReplayCameraMode(' tactical '), 'tactical');
  assert.equal(normalizeReplayCameraMode('invalid'), 'first-person');
  assert.equal(normalizeReplayCameraMode('invalid', 'cinematic'), 'cinematic');
  assert.equal(normalizeReplayCameraMode('invalid', 'unknown'), 'first-person');
});

test('replay playback speed normalization clamps unsafe values and preserves supported fractional speeds', () => {
  assert.equal(normalizeReplayPlaybackSpeed(0.5), 0.5);
  assert.equal(normalizeReplayPlaybackSpeed(8), 4);
  assert.equal(normalizeReplayPlaybackSpeed(0.01), 0.25);
  assert.equal(normalizeReplayPlaybackSpeed(NaN), 1);
  assert.equal(normalizeReplayPlaybackSpeed(Infinity, 2), 2);
});

test('replay timeline bounds are derived from the saved sample baseline and match duration', () => {
  const record = makeReplay();
  record.timelineOffsetMs = 100;
  record.durationMs = 900;
  assert.deepEqual(getReplayTimelineBounds(record), { startMs: 100, endMs: 900, spanMs: 800 });
  assert.equal(getReplayTimelineBounds({ samples: [] }), null);
});

test('replay playback state creates isolated actors, scoped event indexes and safe defaults', () => {
  const record = makeReplay();
  const playback = createReplayPlaybackState(record, { cameraMode: 'CHASE', speed: 2, sceneKey: 'map:test-map' });
  assert.equal(playback.record, record);
  assert.equal(playback.cameraMode, 'chase');
  assert.equal(playback.speed, 2);
  assert.equal(playback.paused, false);
  assert.equal(playback.sceneKey, 'map:test-map');
  assert.equal(playback.actors.size, 0);
  assert.equal(playback.lastRenderTimeMs, null);
  assert.equal(Object.isFrozen(playback.eventIndex), true);
  assert.equal(createReplayPlaybackState({ samples: [] }), null);
});

test('replay cinematic playback state uses bounded camera parameters and a deterministic start', () => {
  const record = makeReplay();
  const playback = createReplayPlaybackState(record, { cinematic: true, startTimeMs: 50, cameraDistance: 80, cameraHeight: -4, orbitDirection: -1 });
  assert.equal(playback.cameraMode, 'cinematic');
  assert.equal(playback.cinematic, true);
  assert.equal(playback.cinematicStartMs, playback.elapsedMs);
  assert.equal(playback.cinematicCameraDistance, 30);
  assert.equal(playback.cinematicCameraHeight, 0.5);
  assert.equal(playback.cinematicOrbitDirection, -1);
  assert.ok(playback.cinematicDurationMs >= 1);
});

test('replay seek reset clamps time and clears actor interpolation history', () => {
  const playback = createReplayPlaybackState(makeReplay());
  playback.actors.set('actor', { lastPosition: { x: 4, y: 0, z: 2 } });
  playback.lastRenderTimeMs = 250;
  const end = resetReplayPlaybackState(playback, 1e9, true);
  assert.equal(end, playback.record.durationMs);
  assert.equal(playback.paused, true);
  assert.equal(playback.lastRenderTimeMs, null);
  assert.equal(playback.actors.get('actor').lastPosition, null);
  assert.equal(resetReplayPlaybackState(null, 0), null);
});

test('replay actor cleanup atomically transfers and empties owned actor collections', () => {
  const playback = createReplayPlaybackState(makeReplay());
  const actor = { kind: 'operator', group: {} };
  playback.actors.set('one', actor);
  const owned = takeReplayPlaybackActors(playback);
  assert.deepEqual(owned, [actor]);
  assert.equal(playback.actors.size, 0);
  assert.deepEqual(takeReplayPlaybackActors(playback), []);
});

test('replay audio dispatch only accepts finite positive forward intervals', () => {
  assert.equal(shouldPlayReplayAudio(10, 11), true);
  assert.equal(shouldPlayReplayAudio(10, 10), false);
  assert.equal(shouldPlayReplayAudio(11, 10), false);
  assert.equal(shouldPlayReplayAudio(-1, 10), false);
  assert.equal(shouldPlayReplayAudio(0, Infinity), false);
});

test('replay playback lifecycle helpers are integrated into viewer and cinematic teardown paths', () => {
  const source = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(source, /createReplayPlaybackState\(record, \{ startTimeMs: startMs/);
  assert.match(source, /disposeReplayActors\(playback, actor =>/);
  assert.match(source, /resetReplayPlaybackState\(replayPlayback, timeMs, pause\)/);
  assert.match(source, /shouldPlayReplayAudio\(fromTimeMs, toTimeMs\)/);
  assert.match(source, /normalizeReplayCameraMode\(event\.target\.value, replayPlayback\.cameraMode\)/);
});

test('replay exit plans distinguish menu exits from cinematic completion and release transient state', () => {
  const playback = createReplayPlaybackState(makeReplay(), { cinematic: true });
  const complete = createReplayExitPlan(playback, 'cinematic-complete');
  assert.equal(complete.cinematic, true);
  assert.equal(complete.showResults, true);
  assert.equal(complete.returnToMenu, false);
  assert.equal(complete.clearActors && complete.clearDebris && complete.clearWeather && complete.clearDestruction && complete.resetAudioCursor, true);
  assert.equal(createReplayExitPlan(playback, 'cinematic-skip').showResults, true);
  assert.equal(createReplayExitPlan(playback, 'user-exit').returnToMenu, true);
  assert.equal(createReplayExitPlan(playback, 'unknown').reason, 'user-exit');
  assert.equal(createReplayExitPlan(null), null);
});
test('replay playback validity rejects missing records, empty samples and invalid elapsed time', () => {
  const playback = createReplayPlaybackState(makeReplay());
  assert.equal(isReplayPlaybackValid(playback), true);
  assert.equal(isReplayPlaybackValid(null), false);
  assert.equal(isReplayPlaybackValid({ ...playback, elapsedMs: NaN }), false);
  assert.equal(isReplayPlaybackValid({ ...playback, actors: [] }), false);
  assert.equal(isReplayPlaybackValid({ ...playback, record: { samples: [] } }), false);
});
test('replay render delta ignores backward, duplicate, non-finite and excessive intervals', () => {
  assert.equal(resolveReplayRenderDelta(10, 26), 16);
  assert.equal(resolveReplayRenderDelta(10, 10), 0);
  assert.equal(resolveReplayRenderDelta(26, 10), 0);
  assert.equal(resolveReplayRenderDelta(NaN, 26), 0);
  assert.equal(resolveReplayRenderDelta(10, 900), 0);
  assert.equal(resolveReplayRenderDelta(10, 900, 1000), 890);
});
test('replay progress reports bounded fractions and completion', () => {
  const playback = createReplayPlaybackState(makeReplay());
  const progress = getReplayPlaybackProgress(playback);
  assert.ok(progress && progress.fraction >= 0 && progress.fraction <= 1);
  playback.elapsedMs = 1e9;
  assert.equal(getReplayPlaybackProgress(playback).fraction, 1);
  assert.equal(getReplayPlaybackProgress(null), null);
});
test('replay actor removal deletes ownership before disposal and tolerates errors', () => {
  const playback = createReplayPlaybackState(makeReplay());
  const actor = { id: 'a' }; playback.actors.set('a', actor);
  assert.equal(removeReplayActor(playback, 'a', value => { assert.equal(value, actor); throw new Error('dispose'); }), false);
  assert.equal(playback.actors.has('a'), false);
  assert.equal(removeReplayActor(playback, 'missing', () => {}), false);
});
test('replay actor collection disposal drains all ownership when individual disposals fail', () => {
  const playback = createReplayPlaybackState(makeReplay());
  playback.actors.set('a', { id: 'a' }); playback.actors.set('b', { id: 'b' }); playback.actors.set('c', { id: 'c' });
  const result = disposeReplayActors(playback, actor => { if (actor.id === 'b') throw new Error('dispose'); });
  assert.deepEqual(result, { disposed: 2, failed: 1 });
  assert.equal(playback.actors.size, 0);
  assert.deepEqual(disposeReplayActors(playback, () => {}), { disposed: 0, failed: 0 });
});
test('replay lifecycle cleanup and frame guards are integrated in the game runtime', () => {
  const source = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(source, /createReplayExitPlan\(replayPlayback, 'user-exit'\)/);
  assert.match(source, /skipped \? 'cinematic-skip' : 'cinematic-complete'/);
  assert.match(source, /if \(exitPlan\?\.clearWeather\) clearWeatherVisuals\(\)/);
  assert.match(source, /if \(exitPlan\?\.clearDestruction\) clearEnvironmentalDestruction\(\)/);
  assert.match(source, /disposeReplayActors\(playback, actor =>/);
  assert.match(source, /removeReplayActor\(replayPlayback, id, actor =>/);
  assert.match(source, /resolveReplayRenderDelta\(replayPlayback\.lastRenderTimeMs, timeMs\)/);
});

test('replay event index keeps weather and lightning streams independently time ordered', () => {
  const index = createReplayEventIndex([
    { timeMs: 90, sequence: 1, type: 'weather-lightning', data: { mapId: 'arena' } },
    { timeMs: 30, sequence: 2, type: 'weather-state', data: { mapId: 'arena' } },
    { timeMs: 10, sequence: 1, type: 'weather-lightning', data: { mapId: 'arena' } },
    { timeMs: 20, sequence: 1, type: 'lighting-state', data: { mapId: 'arena' } },
  ], { mapId: 'arena', durationMs: 100 });
  assert.deepEqual(index.weather.map(event => event.timeMs), [30]);
  assert.deepEqual(index.lighting.map(event => event.timeMs), [20]);
  assert.deepEqual(index.lightning.map(event => event.timeMs), [10, 90]);
  assert.ok(Object.isFrozen(index.weather));
  assert.ok(Object.isFrozen(index.lightning));
});

test('replay event index builds immutable per-entity streams with stable ordering and bounded lookups', () => {
  const index = createReplayEventIndex([
    { timeMs: 30, sequence: 2, type: 'environment-damage', data: { id: 'crate-a', health: 40 } },
    { timeMs: 10, sequence: 1, type: 'environment-damage', data: { id: 'crate-b', health: 50 } },
    { timeMs: 20, sequence: 2, type: 'environment-destroyed', data: { id: 'crate-a' } },
    { timeMs: 20, sequence: 1, type: 'environment-control', data: { id: 'gate-a', active: true } },
    { timeMs: 40, sequence: 1, type: 'relay-terminal', data: { id: 'terminal-a', action: 'started' } },
  ]);
  assert.deepEqual(index.environmentById['crate-a'].map(event => event.timeMs), [20, 30]);
  assert.deepEqual(index.environmentById['crate-b'].map(event => event.timeMs), [10]);
  assert.deepEqual(index.controlById['gate-a'].map(event => event.type), ['environment-control']);
  assert.deepEqual(index.relayById['terminal-a'].map(event => event.timeMs), [40]);
  assert.equal(Object.isFrozen(index.environmentById), true);
  assert.equal(Object.isFrozen(index.environmentById['crate-a']), true);
  assert.deepEqual(getReplayEventStream(index, 'environment', 'crate-a'), index.environmentById['crate-a']);
  assert.deepEqual(getReplayEventStream(index, 'environment', '__missing__'), []);
  assert.equal(getReplayEventUpperBound(index.environmentById['crate-a'], 20), 1);
  assert.equal(getReplayEventUpperBound(index.environmentById['crate-a'], 19), 0);
  assert.equal(getReplayEventUpperBound(index.environmentById['crate-a'], 100), 2);
  assert.equal(getReplayEventUpperBound([], NaN), 0);
});

test('runtime replay consumers receive per-entity indexed streams instead of rebuilding event filters each frame', () => {
  const source = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(source, /getReplayEventStream\(replayPlayback\.eventIndex, 'lift', mapLiftSystem\.lift\.id\), timeMs, true/);
  assert.match(source, /getReplayEventStream\(replayPlayback\.eventIndex, 'control', control\.id\)/);
  assert.match(source, /getReplayEventStream\(replayPlayback\.eventIndex, 'relay', relayTerminalSystem\.id\), timeMs, true/);
  assert.match(source, /setReplayState\(replayPlayback\.eventIndex\.environmentById, timeMs, true\)/);
});

test('per-entity replay indexes isolate map IDs and enforce the global retained event cap', () => {
  const events = Array.from({ length: REPLAY_LIMITS.maxEvents + 25 }, (_, index) => ({
    timeMs: index + 1, sequence: index, type: 'environment-damage',
    data: { id: index % 2 ? 'crate-b' : 'crate-a', mapId: index % 3 ? 'blacksite' : 'harbor', health: index },
  }));
  const index = createReplayEventIndex(events, { mapId: 'blacksite', durationMs: 10000 });
  assert.ok(index.environment.length <= REPLAY_LIMITS.maxEvents);
  assert.ok(index.environment.every(event => event.data.mapId === 'blacksite'));
  assert.ok(index.environmentById['crate-a'].every(event => event.data.id === 'crate-a'));
  assert.ok(index.environmentById['crate-b'].every(event => event.data.id === 'crate-b'));
  assert.equal(Object.isFrozen(index.environmentById['crate-a']), true);
});
