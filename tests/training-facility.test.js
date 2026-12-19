import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TrainingFacilitySystem, TRAINING_LESSONS } from '../training-system.js';

function makeSystem() {
  const save = { profile: { trainingLessons: {}, trainingCompleted: false } };
  return { save, system: new TrainingFacilitySystem(save) };
}

test('training facility defines five distinct guided lessons and physical station locations', () => {
  assert.equal(TRAINING_LESSONS.length, 5);
  assert.deepEqual(TRAINING_LESSONS.map(item => item.id), ['movement', 'camera', 'controller', 'interface', 'objective']);
  assert.ok(TRAINING_LESSONS.every(item => Number.isFinite(item.station.x) && Number.isFinite(item.station.z)));
});

test('movement lesson tracks distance and persists completion', () => {
  const { save, system } = makeSystem();
  system.startLesson('movement', { x: -12, z: -10 }, 0);
  const result = system.update({ position: { x: -4, z: -10 }, yaw: 0, dt: .016 });
  assert.equal(result.completed, true);
  assert.equal(result.newlyCompleted, true);
  assert.equal(save.profile.trainingLessons.movement, true);
});

test('camera lesson accumulates wrapped yaw movement', () => {
  const { system } = makeSystem();
  system.startLesson('camera', { x: 0, z: 0 }, 3.0);
  system.update({ yaw: -3.0, dt: .016 });
  const result = system.update({ yaw: 0, dt: .016 });
  assert.equal(result.completed, true);
});

test('controller lesson requires both jump and crouch actions', () => {
  const { system } = makeSystem();
  system.startLesson('controller');
  system.recordAction('jump');
  assert.equal(system.update().completed, false);
  system.recordAction('crouch');
  assert.equal(system.update().completed, true);
});

test('interface lesson requires pause and resume actions', () => {
  const { system } = makeSystem();
  system.startLesson('interface');
  system.recordAction('pause-open');
  assert.equal(system.update().completed, false);
  system.recordAction('pause-resume');
  assert.equal(system.update().completed, true);
});

test('objective lesson resets hold progress when the player leaves the zone', () => {
  const { system } = makeSystem();
  system.startLesson('objective');
  for (let i = 0; i < 20; i++) system.update({ dt: .1, objectiveInside: true });
  const reset = system.update({ dt: .1, objectiveInside: false });
  assert.equal(reset.progress, 0);
  let result;
  for (let i = 0; i < 51; i++) result = system.update({ dt: .1, objectiveInside: true });
  assert.equal(result.completed, true);
});

test('completed lessons can be replayed without erasing saved completion', () => {
  const { save, system } = makeSystem();
  system.startLesson('movement', { x: -12, z: -10 });
  system.update({ position: { x: -4, z: -10 }, dt: .016 });
  system.startLesson('movement', { x: -12, z: -10 });
  const result = system.update({ position: { x: -4, z: -10 }, dt: .016 });
  assert.equal(result.completed, true);
  assert.equal(result.newlyCompleted, false);
  assert.equal(save.profile.trainingLessons.movement, true);
});

test('all five lesson completions set the persistent training certification flag', () => {
  const { save, system } = makeSystem();
  system.startLesson('movement', { x: -12, z: -10 }); system.update({ position: { x: -4, z: -10 } });
  system.startLesson('camera'); system.update({ yaw: 2.2 });
  system.startLesson('controller'); system.recordAction('jump'); system.recordAction('crouch'); system.update();
  system.startLesson('interface'); system.recordAction('pause-open'); system.recordAction('pause-resume'); system.update();
  system.startLesson('objective');
  let result;
  for (let i = 0; i < 51; i++) result = system.update({ dt: .1, objectiveInside: true });
  assert.equal(result.allCompleted, true);
  assert.equal(save.profile.trainingCompleted, true);
  assert.equal(system.snapshot().completedCount, 5);
});

test('training range integrates physical stations, HUD, keyboard/controller inputs and saved completion', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const saves = fs.readFileSync(new URL('../saves.js', import.meta.url), 'utf8');
  assert.match(range, /function buildTrainingStations/);
  assert.match(range, /function startTrainingLesson/);
  assert.match(range, /function updateTrainingFacility/);
  assert.match(range, /nearestTrainingStation/);
  assert.match(range, /trainingSystem\.recordAction\(show \? 'pause-open' : 'pause-resume'\)/);
  assert.match(range, /trainingSystem\.recordAction\('jump'\)/);
  assert.match(range, /writeSave\(trainingSystem\.save\)/);
  assert.match(html, /id="training-hud"/);
  assert.match(html, /id="training-complete"/);
  assert.match(saves, /trainingLessons: \{\}, trainingCompleted: false/);
});
