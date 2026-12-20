import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MAP_LIFTS, MapLiftSystem, isInsideLiftFootprint, isOnLiftPlatform, syncLiftPlatformCollider } from '../map-lift-system.js';
import { createReplayEventIndex, getReplayEventStream } from '../replay-system.js';

test('Blacksite and Foundry expose distinct authored lifts with aligned upper landings', () => {
  const lift = new MapLiftSystem('blacksite');
  assert.equal(MAP_LIFTS.length, 2);
  assert.equal(lift.snapshot().liftId, 'blacksite-lab-lift');
  assert.equal(new MapLiftSystem('harbor').snapshot().liftId, null);
  const foundry = new MapLiftSystem('foundry');
  assert.equal(foundry.snapshot().liftId, 'foundry-maintenance-lift');
  assert.equal(foundry.lift.name, 'FOUNDRY MAINTENANCE LIFT');
  assert.notDeepEqual(foundry.lift.position, lift.lift.position);
  assert.equal(MAP_LIFTS[0].upperLanding.y, MAP_LIFTS[0].highY);
  assert.ok(Math.abs(MAP_LIFTS[0].lowY + MAP_LIFTS[0].platformThickness / 2 - 0.09) < 1e-6);
  assert.equal(lift.snapshot().navigationBlocked, true);
});

test('lift proximity and call state distinguish reachable and moving platforms', () => {
  const lift = new MapLiftSystem('blacksite');
  assert.equal(lift.nearest({ x: 4, z: -1 }).canCall, true);
  assert.equal(lift.nearest({ x: 20, z: 20 }), null);
  assert.equal(lift.nearest(null), null);
  const started = lift.call();
  assert.equal(started.state, 'raising');
  assert.equal(lift.nearest({ x: 4, z: -1 }).canCall, false);
  assert.equal(lift.call(), null);
});

test('lift reaches upper and lower landings with bounded updates', () => {
  const lift = new MapLiftSystem('blacksite');
  lift.call();
  let state;
  for (let i = 0; i < Math.ceil(lift.lift.travelSeconds / 0.1) + 1; i++) state = lift.update(0.1);
  assert.equal(state.state, 'raised');
  assert.equal(state.currentY, MAP_LIFTS[0].highY);
  assert.equal(state.completed, true);
  assert.equal(state.navigationBlocked, false);
  lift.call();
  for (let i = 0; i < Math.ceil(lift.lift.travelSeconds / 0.1) + 1; i++) state = lift.update(0.1);
  assert.equal(state.state, 'lowered');
  assert.equal(state.currentY, MAP_LIFTS[0].lowY);
  assert.equal(state.navigationBlocked, true);
});

test('lift pauses while AI or a non-riding player occupies its shaft', () => {
  const lift = new MapLiftSystem('blacksite');
  lift.call();
  const first = lift.update(0.1);
  assert.ok(first.deltaY > 0);
  const paused = lift.update(0.1, { blocked: true });
  assert.equal(paused.blocked, true);
  assert.equal(paused.deltaY, 0);
  assert.equal(paused.currentY, first.currentY);
  const resumed = lift.update(0.1);
  assert.equal(resumed.blocked, false);
  assert.ok(resumed.deltaY > 0);
});

test('AI navigation obstruction changes only when lift crosses actor-clearance height', () => {
  const lift = new MapLiftSystem('blacksite');
  assert.equal(lift.snapshot().navigationBlocked, true);
  lift.call();
  let state;
  let changed = false;
  for (let i = 0; i < Math.ceil(lift.lift.travelSeconds / 0.1) + 1; i++) {
    state = lift.update(0.1);
    changed ||= state.navigationChanged;
  }
  assert.equal(changed, true);
  assert.equal(state.navigationBlocked, false);
  lift.call();
  changed = false;
  for (let i = 0; i < Math.ceil(lift.lift.travelSeconds / 0.1) + 1; i++) {
    state = lift.update(0.1);
    changed ||= state.navigationChanged;
  }
  assert.equal(changed, true);
  assert.equal(state.navigationBlocked, true);
});

test('lift replay seeking reconstructs travel and mid-trip direction changes', () => {
  const lift = new MapLiftSystem('blacksite');
  const events = [
    { timeMs: 0, type: 'map-lift', data: { id: 'blacksite-lab-lift', targetY: MAP_LIFTS[0].highY } },
    { timeMs: MAP_LIFTS[0].travelSeconds * 1000, type: 'map-lift', data: { id: 'blacksite-lab-lift', targetY: MAP_LIFTS[0].lowY } },
  ];
  const ascending = lift.setReplayState(events, MAP_LIFTS[0].travelSeconds * 500);
  assert.ok(Math.abs(ascending.currentY - (MAP_LIFTS[0].lowY + MAP_LIFTS[0].highY) / 2) < 1e-9);
  assert.equal(ascending.targetY, MAP_LIFTS[0].highY);
  const descending = lift.setReplayState(events, MAP_LIFTS[0].travelSeconds * 1500);
  assert.ok(Math.abs(descending.currentY - (MAP_LIFTS[0].lowY + MAP_LIFTS[0].highY) / 2) < 1e-9);
  assert.equal(descending.targetY, MAP_LIFTS[0].lowY);
  assert.equal(lift.setReplayState(null, MAP_LIFTS[0].travelSeconds * 1500), false);
  const beforeInvalidSeek = lift.snapshot();
  assert.equal(lift.setReplayState(events, -1), false);
  assert.deepEqual(lift.snapshot(), beforeInvalidSeek, 'Invalid negative seek must not mutate the active lift state.');
});

test('lift replay preserves blocked pauses instead of inventing uninterrupted travel', () => {
  const lift = new MapLiftSystem('blacksite');
  const events = [
    { timeMs: 0, type: 'map-lift', data: { id: 'blacksite-lab-lift', targetY: MAP_LIFTS[0].highY } },
    { timeMs: 1000, type: 'map-lift-block', data: { id: 'blacksite-lab-lift', blocked: true } },
    { timeMs: 1800, type: 'map-lift-block', data: { id: 'blacksite-lab-lift', blocked: false } },
  ];
  const paused = lift.setReplayState(events, 1500);
  assert.equal(paused.blocked, true);
  assert.ok(Math.abs(paused.currentY - (MAP_LIFTS[0].lowY + (MAP_LIFTS[0].highY - MAP_LIFTS[0].lowY) * (1 / MAP_LIFTS[0].travelSeconds))) < 1e-9);
  const resumed = lift.setReplayState(events, 2400);
  const expected = MAP_LIFTS[0].lowY + (MAP_LIFTS[0].highY - MAP_LIFTS[0].lowY) * (1.6 / MAP_LIFTS[0].travelSeconds);
  assert.equal(resumed.blocked, false);
  assert.ok(Math.abs(resumed.currentY - expected) < 1e-9);
});

test('replay lift pause and resume events preserve the exact stalled travel interval', () => {
  const lift = new MapLiftSystem('blacksite');
  const events = [
    { timeMs: 0, type: 'map-lift', data: { id: 'blacksite-lab-lift', targetY: MAP_LIFTS[0].highY } },
    { timeMs: 800, type: 'map-lift-block', data: { id: 'blacksite-lab-lift', blocked: true } },
    { timeMs: 1800, type: 'map-lift-block', data: { id: 'blacksite-lab-lift', blocked: false } },
  ];
  const paused = lift.setReplayState(events, 1300);
  const expectedPauseY = MAP_LIFTS[0].lowY + lift.speed * 0.8;
  assert.ok(Math.abs(paused.currentY - expectedPauseY) < 1e-6);
  assert.equal(paused.blocked, true);
  const resumed = lift.setReplayState(events, 2300);
  const expectedResumeY = expectedPauseY + lift.speed * 0.5;
  assert.ok(Math.abs(resumed.currentY - expectedResumeY) < 1e-6);
  assert.equal(resumed.blocked, false);
});

test('lift reset returns to the lower landing and clears blocked state', () => {
  const lift = new MapLiftSystem('blacksite');
  lift.call();
  lift.update(0.1, { blocked: true });
  const reset = lift.reset();
  assert.equal(reset.state, 'lowered');
  assert.equal(reset.currentY, MAP_LIFTS[0].lowY);
  assert.equal(reset.targetY, MAP_LIFTS[0].lowY);
  assert.equal(reset.blocked, false);
  assert.equal(reset.navigationBlocked, true);
  assert.equal(new MapLiftSystem('training').call(), null);
});

test('Blacksite roof shaft leaves the lift travel column and upper landing clear', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.ok(range.includes('block([-3.3,4.1,0],[5.4,0.4,10],darkConcrete)'));
  assert.ok(range.includes('block([5.65,4.1,0],[0.7,0.4,10],darkConcrete)'));
  assert.ok(range.includes('block([2.35,4.1,2.6],[5.9,0.4,4.8],darkConcrete)'));
  assert.ok(range.includes('block([2.35,4.1,-3.6],[5.9,0.4,2.8],darkConcrete)'));
  assert.equal(MAP_LIFTS[0].highY, 4.16);
  assert.equal(MAP_LIFTS[0].upperLanding.y, 4.16);
  assert.ok(Math.abs(MAP_LIFTS[0].upperLanding.x - MAP_LIFTS[0].upperLanding.width / 2 + 0.6) < 1e-9);
  assert.ok(Math.abs(MAP_LIFTS[0].upperLanding.x + MAP_LIFTS[0].upperLanding.width / 2 - 2.9) < 1e-9);
});

test('live Blacksite lift carries grounded player riders, pauses for AI and syncs collision/navigation', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.ok(range.includes('new MapLiftSystem(activeMap.id)'));
  assert.ok(range.includes('function buildMapLift()'));
  assert.ok(range.includes('world.addStaticMesh(platform)'));
  assert.ok(range.includes('syncLiftPlatformCollider(mapLiftVisual.platform, mapLiftVisual.collider, currentY)'));
  assert.ok(range.includes('player.grounded'));
  assert.ok(range.includes('player.position.y += state.deltaY'));
  assert.ok(range.includes('aiBlocking = [...enemies.values()]'));
  assert.ok(range.includes('mapLiftSystem.update(dt, { blocked: playerBlocking || aiBlocking })'));
  assert.ok(range.includes("replayRecorder.event('map-lift-block', { id: lift.id, blocked: state.blocked })"));
  assert.ok(range.includes('block([-3.3,4.1,0],[5.4,0.4,10],darkConcrete)'));
  assert.ok(range.includes('block([2.35,4.1,2.6],[5.9,0.4,4.8],darkConcrete)'));
  assert.ok(range.includes('new AINavigationGrid(world.colliders)'));
  assert.ok(range.includes("replayRecorder.event('map-lift'"));
  assert.ok(range.includes("mapLiftSystem.setReplayState(getReplayEventStream(replayPlayback.eventIndex, 'lift', mapLiftSystem.lift.id), timeMs, true)"));
  assert.ok(range.includes('applyReplayMapLiftState(timeMs)'));
  assert.ok(range.includes('nearestMapLift?.canCall'));
  assert.ok(range.includes('updateMapLift(dt)'));
});

test('Foundry maintenance lift has a complete independent travel and replay lifecycle', () => {
  const lift = new MapLiftSystem('foundry');
  assert.equal(lift.nearest({ x: 24, z: 8 }).canCall, true);
  const call = lift.call();
  assert.equal(call.liftId, 'foundry-maintenance-lift');
  let state;
  for (let i = 0; i < Math.ceil(lift.lift.travelSeconds / 0.1) + 1; i++) state = lift.update(0.1);
  assert.equal(state.atTop, true);
  assert.equal(state.navigationBlocked, false);
  const events = [
    { timeMs: 0, type: 'map-lift', data: { id: lift.lift.id, targetY: lift.lift.highY } },
    { timeMs: lift.lift.travelSeconds * 1000, type: 'map-lift', data: { id: lift.lift.id, targetY: lift.lift.lowY } },
  ];
  const replay = lift.setReplayState(events, lift.lift.travelSeconds * 1500);
  assert.equal(replay.targetY, lift.lift.lowY);
  assert.ok(replay.currentY > lift.lift.lowY && replay.currentY < lift.lift.highY);
  assert.equal(lift.reset().atBottom, true);
});

test('Blacksite and Foundry lift replay events are isolated by unique connector ID', () => {
  const blacksite = new MapLiftSystem('blacksite');
  const foundry = new MapLiftSystem('foundry');
  const mixedEvents = [
    { timeMs: 0, type: 'map-lift', data: { id: 'foundry-maintenance-lift', targetY: foundry.lift.highY } },
    { timeMs: 0, type: 'map-lift', data: { id: 'blacksite-lab-lift', targetY: blacksite.lift.highY } },
  ];
  const blacksiteState = blacksite.setReplayState(mixedEvents, 1000);
  const foundryState = foundry.setReplayState(mixedEvents, 1000);
  assert.ok(blacksiteState.currentY > blacksite.lift.lowY);
  assert.ok(foundryState.currentY > foundry.lift.lowY);
  assert.notEqual(blacksiteState.currentY, foundryState.currentY);
  assert.equal(new MapLiftSystem('harbor').setReplayState(mixedEvents, 1000), false);
});

test('map-specific lift instances never share travel, occupancy or reset state', () => {
  const blacksite = new MapLiftSystem('blacksite');
  const foundry = new MapLiftSystem('foundry');
  foundry.call();
  foundry.update(0.1, { blocked: true });
  assert.equal(foundry.snapshot().blocked, true);
  assert.equal(blacksite.snapshot().blocked, false);
  assert.equal(blacksite.snapshot().atBottom, true);
  foundry.reset();
  assert.equal(foundry.snapshot().atBottom, true);
  assert.equal(blacksite.snapshot().atBottom, true);
});

test('both authored lift upper landings meet the platform edge with usable lateral overlap', () => {
  for (const lift of MAP_LIFTS) {
    const platformLeft = lift.position.x - lift.width / 2;
    const platformRight = lift.position.x + lift.width / 2;
    const landingLeft = lift.upperLanding.x - lift.upperLanding.width / 2;
    const landingRight = lift.upperLanding.x + lift.upperLanding.width / 2;
    const xGap = Math.min(
      Math.abs(platformLeft - landingRight),
      Math.abs(platformRight - landingLeft),
    );
    const zOverlap = Math.min(
      lift.position.z + lift.depth / 2,
      lift.upperLanding.z + lift.upperLanding.depth / 2,
    ) - Math.max(
      lift.position.z - lift.depth / 2,
      lift.upperLanding.z - lift.upperLanding.depth / 2,
    );
    assert.ok(xGap <= 0.001, lift.id);
    assert.ok(zOverlap >= lift.depth - 0.001, lift.id);
    assert.equal(lift.upperLanding.y, lift.highY);
  }
});

test('lift occupancy clearance includes nearby shaft actors but rider support requires the platform surface', () => {
  const lift = new MapLiftSystem('foundry').lift;
  const edgePoint = { x: lift.position.x + lift.width / 2 - 0.1, z: lift.position.z };
  const outsidePlatform = { x: lift.position.x + lift.width / 2 + 0.08, z: lift.position.z };
  assert.equal(isInsideLiftFootprint(lift, edgePoint, 0.12), true);
  assert.equal(isOnLiftPlatform(lift, edgePoint, 0.08), true);
  assert.equal(isInsideLiftFootprint(lift, outsidePlatform, 0.12), true);
  assert.equal(isOnLiftPlatform(lift, outsidePlatform, 0.08), false);
  assert.equal(isInsideLiftFootprint(lift, { x: Infinity, z: 8 }, 0.12), false);
  assert.equal(isOnLiftPlatform(null, edgePoint), false);
  assert.equal(isInsideLiftFootprint(null, edgePoint), false);
});

test('live lift occupancy uses full shaft clearance and carries only supported platform riders', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.ok(range.includes("isInsideLiftFootprint(mapLiftSystem?.lift, position, 0.12)"));
  assert.ok(range.includes("isOnLiftPlatform(mapLiftSystem?.lift, position, 0.08)"));
  assert.ok(range.includes('playerInside && isOnMapLiftPlatform(player.position) && player.grounded'));
});

test('lift replay seeking sorts out-of-order events and remains deterministic across reverse seeks', () => {
  const lift = new MapLiftSystem('foundry');
  const id = lift.lift.id;
  const events = [
    { timeMs: 1800, type: 'map-lift-block', data: { id, blocked: false } },
    { timeMs: 4000, type: 'map-lift', data: { id, targetY: lift.lift.lowY } },
    { timeMs: 0, type: 'map-lift', data: { id, targetY: lift.lift.highY } },
    { timeMs: 1000, type: 'map-lift-block', data: { id, blocked: true } },
    { timeMs: 1200, type: 'map-lift', data: { id: 'blacksite-lab-lift', targetY: lift.lift.lowY } },
    { timeMs: 1500, type: 'map-lift-block', data: { id, blocked: 'false' } },
    { timeMs: 1700, type: 'map-lift', data: { id, targetY: Infinity } },
  ];
  const later = lift.setReplayState(events, 6000);
  const expectedLater = new MapLiftSystem('foundry').setReplayState([
    events[2], events[3], events[0], events[1],
  ], 6000);
  assert.equal(later.currentY, expectedLater.currentY);
  assert.equal(later.targetY, expectedLater.targetY);
  assert.equal(later.blocked, expectedLater.blocked);
  const earlier = lift.setReplayState(events, 1200);
  assert.equal(earlier.blocked, true);
  const returned = lift.setReplayState(events, 6000);
  assert.equal(returned.currentY, later.currentY);
  assert.equal(returned.targetY, later.targetY);
  assert.equal(returned.blocked, later.blocked);
});

test('lift replay ignores malformed block flags and unrelated connector IDs', () => {
  const lift = new MapLiftSystem('blacksite');
  const state = lift.setReplayState([
    { timeMs: 0, type: 'map-lift', data: { id: lift.lift.id, targetY: lift.lift.highY } },
    { timeMs: 500, type: 'map-lift-block', data: { id: lift.lift.id, blocked: 'true' } },
    { timeMs: 700, type: 'map-lift-block', data: { id: 'foundry-maintenance-lift', blocked: true } },
  ], 1500);
  assert.equal(state.blocked, false);
  assert.ok(state.currentY > lift.lift.lowY);
});

test('lift collider synchronization updates platform transform before refreshing collision bounds', () => {
  const order = [];
  const platform = {
    position: { y: -0.05 },
    updateMatrixWorld(force) { order.push(['matrix', force, this.position.y]); },
  };
  const collider = {
    setFromObject(object) { order.push(['bounds', object.position.y]); },
  };
  assert.equal(syncLiftPlatformCollider(platform, collider, 3.25), true);
  assert.equal(platform.position.y, 3.25);
  assert.deepEqual(order, [['matrix', true, 3.25], ['bounds', 3.25]]);
  order.length = 0;
  assert.equal(syncLiftPlatformCollider(platform, collider, Infinity), false);
  assert.deepEqual(order, []);
});

test('live and replay lift updates share the validated dynamic collider synchronization path', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.ok(range.includes('syncLiftPlatformCollider(mapLiftVisual.platform, mapLiftVisual.collider, currentY)'));
  assert.ok(range.includes('applyMapLiftVisualState(state.currentY, false)'));
  assert.ok(range.includes('mapLiftSystem?.reset()'));
});

test('both lift maps clear navigation obstruction when rising and restore it when descending', () => {
  for (const mapId of ['blacksite', 'foundry']) {
    const lift = new MapLiftSystem(mapId);
    assert.equal(lift.snapshot().navigationBlocked, true);
    lift.call();
    let changedToClear = false;
    for (let i = 0; i < Math.ceil(lift.lift.travelSeconds / 0.1) + 1; i++) {
      const state = lift.update(0.1);
      if (state.navigationChanged) changedToClear = true;
    }
    assert.equal(changedToClear, true, mapId);
    assert.equal(lift.snapshot().navigationBlocked, false, mapId);
    lift.call();
    let changedToBlocked = false;
    for (let i = 0; i < Math.ceil(lift.lift.travelSeconds / 0.1) + 1; i++) {
      const state = lift.update(0.1);
      if (state.navigationChanged) changedToBlocked = true;
    }
    assert.equal(changedToBlocked, true, mapId);
    assert.equal(lift.snapshot().navigationBlocked, true, mapId);
  }
});

test('lift update safely normalizes malformed delta and occupancy options', () => {
  const lift = new MapLiftSystem('blacksite');
  lift.call();
  for (const delta of [NaN, Infinity, -Infinity, -1, '0.1', null]) {
    const state = lift.update(delta, null);
    assert.equal(state.deltaY, 0);
    assert.equal(Number.isFinite(state.currentY), true);
    assert.equal(state.blocked, false);
  }
  const moving = lift.update(0.1, { blocked: 'false' });
  assert.ok(moving.deltaY > 0);
  assert.equal(moving.blocked, false);
  const paused = lift.update(0.1, { blocked: true });
  assert.equal(paused.deltaY, 0);
  assert.equal(paused.blocked, true);
  assert.equal(lift.update(0.1, []).blocked, false);
  assert.equal(lift.update(0.1, 'blocked').blocked, false);
});

test('lift reset restores canonical lower state after bottom, mid-travel, top, blocked and replay states', () => {
  for (const mapId of ['blacksite', 'foundry']) {
    const lift = new MapLiftSystem(mapId);
    assert.equal(lift.reset().atBottom, true);
    lift.call();
    lift.update(0.1);
    assert.equal(lift.reset().atBottom, true);
    lift.call();
    for (let i = 0; i < Math.ceil(lift.lift.travelSeconds / 0.1) + 1; i++) lift.update(0.1);
    assert.equal(lift.snapshot().atTop, true);
    assert.equal(lift.reset().atBottom, true);
    lift.call();
    lift.update(0.1, { blocked: true });
    assert.equal(lift.snapshot().blocked, true);
    assert.equal(lift.reset().blocked, false);
    const replay = lift.setReplayState([
      { timeMs: 0, type: 'map-lift', data: { id: lift.lift.id, targetY: lift.lift.highY } },
      { timeMs: 500, type: 'map-lift-block', data: { id: lift.lift.id, blocked: true } },
    ], 1000);
    assert.equal(replay.blocked, true);
    const reset = lift.reset();
    assert.equal(reset.atBottom, true);
    assert.equal(reset.blocked, false);
    assert.equal(reset.navigationBlocked, true);
  }
});

test('indexed lift replay stream reconstructs state without rescanning unrelated map events', () => {
  const lift = new MapLiftSystem('blacksite');
  const stream = [
    { timeMs: 100, sequence: 1, type: 'map-lift', data: { id: lift.lift.id, targetY: lift.lift.highY } },
    { timeMs: 500, sequence: 2, type: 'map-lift-block', data: { id: lift.lift.id, blocked: true } },
  ];
  const state = lift.setReplayState(stream, 1000, true);
  assert.equal(state.blocked, true);
  assert.equal(state.targetY, lift.lift.highY);
  assert.equal(lift.setReplayState(stream, 50, true).atBottom, true);
});

test('immutable indexed lift timelines reuse cached motion checkpoints across forward and backward seeks', () => {
  const events = [
    { timeMs: 100, sequence: 1, type: 'map-lift', data: { id: 'blacksite-lab-lift', targetY: MAP_LIFTS[0].highY, mapId: 'blacksite' } },
    { timeMs: 500, sequence: 2, type: 'map-lift-block', data: { id: 'blacksite-lab-lift', blocked: true, mapId: 'blacksite' } },
    { timeMs: 1000, sequence: 3, type: 'map-lift-block', data: { id: 'blacksite-lab-lift', blocked: false, mapId: 'blacksite' } },
    { timeMs: 1500, sequence: 4, type: 'map-lift', data: { id: 'blacksite-lab-lift', targetY: MAP_LIFTS[0].lowY, mapId: 'blacksite' } },
  ];
  const index = createReplayEventIndex(events, { mapId: 'blacksite', durationMs: 2000 });
  const stream = getReplayEventStream(index, 'lift', 'blacksite-lab-lift');
  const indexedLift = new MapLiftSystem('blacksite');
  const referenceLift = new MapLiftSystem('blacksite');
  assert.deepEqual(indexedLift.setReplayState(stream, 750, true), referenceLift.setReplayState(events, 750));
  const cache = indexedLift.replayCache;
  assert.equal(Object.isFrozen(cache.checkpoints), true);
  assert.equal(cache.checkpoints.length, stream.length);
  indexedLift.setReplayState(stream, 1250, true);
  assert.equal(indexedLift.replayCache, cache);
  assert.deepEqual(indexedLift.setReplayState(stream, 250, true), referenceLift.setReplayState(events, 250));
  assert.equal(indexedLift.replayCache, cache);
});
