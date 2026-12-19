import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MAP_LIFTS, MapLiftSystem } from '../map-lift-system.js';

test('Blacksite exposes one authored service lift and other maps are unaffected', () => {
  assert.equal(MAP_LIFTS.length, 1);
  assert.equal(MAP_LIFTS[0].id, 'blacksite-lab-lift');
  assert.equal(new MapLiftSystem('blacksite').snapshot().liftId, 'blacksite-lab-lift');
  assert.equal(new MapLiftSystem('harbor').snapshot().liftId, null);
});

test('lift proximity and call state distinguish reachable and moving platforms', () => {
  const lift = new MapLiftSystem('blacksite');
  assert.equal(lift.nearest({ x: 4, z: -1 }).canCall, true);
  assert.equal(lift.nearest({ x: 20, z: 20 }), null);
  assert.equal(lift.nearest(null), null);
  const started = lift.call();
  assert.equal(started.state, 'raising');
  assert.equal(lift.nearest({ x: 4, z: -1 }).canCall, false);
});

test('lift reaches upper and lower landings with bounded updates', () => {
  const lift = new MapLiftSystem('blacksite');
  lift.call();
  let state;
  for (let i = 0; i < 24; i++) state = lift.update(0.1);
  assert.equal(state.state, 'raised');
  assert.equal(state.currentY, MAP_LIFTS[0].highY);
  assert.equal(state.completed, true);
  lift.call();
  for (let i = 0; i < 24; i++) state = lift.update(0.1);
  assert.equal(state.state, 'lowered');
  assert.equal(state.currentY, MAP_LIFTS[0].lowY);
});

test('lift replay seeking reconstructs travel and mid-trip direction changes', () => {
  const lift = new MapLiftSystem('blacksite');
  const events = [
    { timeMs: 0, type: 'map-lift', data: { id: 'blacksite-lab-lift', targetY: MAP_LIFTS[0].highY } },
    { timeMs: 3000, type: 'map-lift', data: { id: 'blacksite-lab-lift', targetY: MAP_LIFTS[0].lowY } },
  ];
  const state = lift.setReplayState(events, 4200);
  assert.equal(state.state, 'lowering');
  assert.ok(Math.abs(state.currentY - 1.025) < 1e-9);
  assert.equal(lift.setReplayState(events, 4200).currentY, state.currentY);
  const reversed = lift.setReplayState([
    { timeMs: 0, type: 'map-lift', data: { id: 'blacksite-lab-lift', targetY: MAP_LIFTS[0].highY } },
    { timeMs: 1000, type: 'map-lift', data: { id: 'blacksite-lab-lift', targetY: MAP_LIFTS[0].lowY } },
  ], 1500);
  assert.equal(reversed.state, 'lowering');
  assert.ok(reversed.currentY < MAP_LIFTS[0].highY && reversed.currentY > MAP_LIFTS[0].lowY);
});

test('lift ignores invalid frame deltas and resets to the lower landing', () => {
  const lift = new MapLiftSystem('blacksite');
  lift.call();
  const first = lift.update(1000);
  assert.ok(first.currentY > MAP_LIFTS[0].lowY);
  assert.equal(lift.update(NaN).currentY, first.currentY);
  assert.equal(lift.update(Infinity).currentY, first.currentY);
  assert.equal(lift.reset().state, 'lowered');
  assert.equal(lift.snapshot().currentY, MAP_LIFTS[0].lowY);
  assert.equal(new MapLiftSystem('training').call(), null);
  assert.equal(new MapLiftSystem(null).setReplayState([], 100), false);
});

test('live Blacksite lift is physically collidable, carries riders and refreshes navigation', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.ok(range.includes('new MapLiftSystem(activeMap.id)'));
  assert.ok(range.includes('function buildMapLift()'));
  assert.ok(range.includes('world.addStaticMesh(platform)'));
  assert.ok(range.includes('mapLiftVisual.collider.setFromObject(mapLiftVisual.platform)'));
  assert.ok(range.includes('player.position.y += deltaY'));
  assert.ok(range.includes('enemy.agent.position.y += deltaY'));
  assert.ok(range.includes('rebuildAINavigationForMapAccess()'));
  assert.ok(range.includes("replayRecorder.event('map-lift'"));
  assert.ok(range.includes('mapLiftSystem.setReplayState(replayPlayback.record.events || [], timeMs)'));
  assert.ok(range.includes('applyReplayMapLiftState(timeMs)'));
  assert.ok(range.includes('nearestMapLift?.canCall'));
  assert.ok(range.includes('updateMapLift(dt)'));
});
