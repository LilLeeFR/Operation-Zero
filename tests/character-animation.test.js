import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { animateCharacter } from '../character-animation.js';

function makeRig() {
  const pivot = () => ({ rotation: { x: 0, y: 0, z: 0 } });
  return {
    legs: [pivot(), pivot()],
    arms: [pivot(), pivot()],
    torso: pivot(),
    head: pivot(),
  };
}

test('character gait eases into movement instead of snapping to full stride', () => {
  const rig = makeRig();
  assert.equal(animateCharacter(rig, 0, 0), 0);
  const first = animateCharacter(rig, 0.016, 3.2);
  const second = animateCharacter(rig, 0.032, 3.2);
  assert.ok(first > 0 && first < 0.3);
  assert.ok(second > first && second < 0.5);
  assert.ok(Math.abs(rig.legs[0].rotation.x) < 0.25);
});

test('character gait eases back to idle after movement stops', () => {
  const rig = makeRig();
  animateCharacter(rig, 0, 0);
  for (let frame = 1; frame <= 20; frame++) animateCharacter(rig, frame / 60, 3.2);
  const movingGait = rig.motionState.gait;
  const firstStop = animateCharacter(rig, 21 / 60, 0);
  assert.ok(firstStop < movingGait);
  assert.ok(firstStop > 0);
  for (let frame = 22; frame <= 100; frame++) animateCharacter(rig, frame / 60, 0);
  assert.ok(rig.motionState.gait < 0.01);
});

test('leg and arm pivots use opposing gait phases and the torso/head add subtle idle breathing', () => {
  const rig = makeRig();
  animateCharacter(rig, 0, 0);
  animateCharacter(rig, 0.4, 3.2);
  assert.ok(Math.abs(rig.legs[0].rotation.x + rig.legs[1].rotation.x) < 1e-9);
  assert.notEqual(rig.arms[0].rotation.x, rig.arms[1].rotation.x);
  const idle = makeRig();
  animateCharacter(idle, 0, 0);
  animateCharacter(idle, 1.1, 0);
  assert.notEqual(idle.torso.rotation.x, 0);
  assert.ok(Math.abs(idle.head.rotation.x - idle.torso.rotation.x * (-0.8 / 0.55)) < 1e-12);
});

test('animation handles missing rigs and invalid time/speed/stride values safely', () => {
  assert.equal(animateCharacter(null, 0, 1), undefined);
  const rig = makeRig();
  assert.equal(animateCharacter(rig, NaN, Infinity, NaN), 0);
  assert.ok(Number.isFinite(rig.motionState.gait));
  assert.ok(Number.isFinite(rig.torso.rotation.x));
});

test('operator and zombie model builders attach their head to the shared animation rig', async () => {
  const source = fs.readFileSync(new URL('../visual-system.js', import.meta.url), 'utf8');
  const animation = fs.readFileSync(new URL('../character-animation.js', import.meta.url), 'utf8');
  assert.match(source, /animation\.head = head;/g);
  assert.match(source, /export \{ animateCharacter \}/);
  assert.match(animation, /state\.gait \+= \(targetGait - state\.gait\) \* blend/);
  assert.match(animation, /Math\.exp\(-delta \* 10\)/);
});
