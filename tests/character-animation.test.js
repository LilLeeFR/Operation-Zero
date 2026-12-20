import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { animateCharacter } from '../character-animation.js';

function makeRig() {
  const pivot = () => ({ rotation: { x: 0, y: 0, z: 0 } });
  return {
    legs: [pivot(), pivot()],
    arms: [pivot(), pivot()],
    forearms: [pivot(), pivot()],
    hands: [pivot(), pivot()],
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

test('alert and engage poses blend smoothly without snapping limb or torso rotations', () => {
  const rig = makeRig();
  animateCharacter(rig, 0, 0, 1, 'idle');
  animateCharacter(rig, 0.016, 0, 1, 'engage');
  assert.equal(rig.motionState.pose, 'engage');
  assert.ok(rig.motionState.lean > 0 && rig.motionState.lean < 0.055);
  assert.ok(rig.motionState.armRaise > 0 && rig.motionState.armRaise < 0.13);
  for (let frame = 2; frame <= 35; frame++) animateCharacter(rig, frame / 60, 0, 1, 'engage');
  assert.ok(rig.motionState.lean > 0.05);
  const beforeStagger = rig.motionState.lean;
  animateCharacter(rig, 36 / 60, 0, 1, 'stunned');
  assert.ok(rig.motionState.lean < beforeStagger);
  for (let frame = 37; frame <= 80; frame++) animateCharacter(rig, frame / 60, 0, 1, 'stunned');
  assert.ok(rig.motionState.lean < 0);
  assert.ok(rig.motionState.headTilt > 0);
});

test('invalid character pose values safely return to the neutral auto pose', () => {
  const rig = makeRig();
  animateCharacter(rig, 0, 0, 1, 'unsupported');
  assert.equal(rig.motionState.pose, 'auto');
  assert.equal(rig.motionState.lean, 0);
  assert.equal(rig.motionState.armRaise, 0);
  assert.equal(rig.motionState.headTilt, 0);
});

test('live AI and replay update paths pass explicit presentation states to the shared rig', async () => {
  const fs = await import('node:fs');
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /animateCharacter\(zombie\.animation,[^\n]+zombiePose\)/);
  assert.match(range, /animateCharacter\(enemy\.animation,[^\n]+enemyPose\)/);
  assert.match(range, /animateCharacter\(model\.animation,[^\n]+replayPose\)/);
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


test('operator forearms and glove hands animate with the shared gait and pose state', () => {
  const rig = makeRig();
  animateCharacter(rig, 0, 0, 1, 'idle');
  animateCharacter(rig, 0.4, 3.2, 1, 'engage');
  assert.ok(rig.forearms.some(pivot => Math.abs(pivot.rotation.x) > 0));
  assert.ok(rig.hands.some(pivot => Math.abs(pivot.rotation.z) > 0));
});

test('operator models use block-forward helmets, layered armor, pouches, gloves and wrist pivots', () => {
  const source = fs.readFileSync(new URL('../visual-system.js', import.meta.url), 'utf8');
  assert.match(source, /characterStyle = 'block-forward-premium-operator-v2'/);
  assert.match(source, /characterModelVersion = 2/);
  assert.ok(source.includes('const accentColor = visualPalette?.accent ?? (accent?.color?.isColor ? accent.color : accent) ?? 0xd17632;'));
  assert.ok(source.includes('color: accentColor, roughness: 0.58, metalness: 0.3'));
  assert.match(source, /new THREE\.BoxGeometry\(0\.4, 0\.42, 0\.32\)/);
  assert.match(source, /new THREE\.BoxGeometry\(0\.54, 0\.52, 0\.12\)/);
  assert.match(source, /new THREE\.BoxGeometry\(0\.18, 0\.19, 0\.09\)/);
  assert.match(source, /animation\.forearms\.push\(forearm\)/);
  assert.match(source, /animation\.hands\.push\(hand\)/);
  assert.match(source, /new THREE\.BoxGeometry\(0\.15, 0\.14, 0\.11\)/);
  assert.match(source, /ownedMaterials: \[dark, fabric, webbing, glove, armor, visor, teamMaterial, accentMaterial\]/);
  assert.match(source, /object\.userData\.enemyId = id/);
});


test('AI operator spawns cycle through the six saved roster identities and visual palettes', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const visual = fs.readFileSync(new URL('../visual-system.js', import.meta.url), 'utf8');
  assert.ok(range.includes('id.match(/\\d+$/)'));
  assert.match(range, /const operator = OPERATORS\[operatorIndex\] \|\| OPERATORS\[0\]/);
  assert.match(range, /getOperatorVisualPalette\(operator\)/);
  assert.match(range, /createOperatorModel\(\{ id, team, palette, steel, accent: enemyAccent, operator, visualPalette \}\)/);
  assert.match(visual, /color: visualPalette\?\.sleeve/);
  assert.match(visual, /color: visualPalette\?\.panel/);
  assert.match(visual, /color: visualPalette\?\.armor/);
  assert.match(visual, /group\.userData\.operatorId = operator\?\.id \|\| visualPalette\?\.id/);
});
