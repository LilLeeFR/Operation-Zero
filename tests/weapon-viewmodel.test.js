import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWeaponViewModel } from '../weapon-viewmodel.js';

function snapshot(id = 'arc-carbine', className = 'ENERGY CARBINE', options = {}) {
  return { id, className, aiming: false, reloading: false, reloadProgress: 0, ...options };
}

test('weapon view model attaches a custom procedural model to the camera', () => {
  const camera = new THREE.PerspectiveCamera();
  const view = createWeaponViewModel(camera);
  view.update(1 / 60, snapshot(), 0);
  assert.equal(camera.children.includes(view.group), true);
  assert.equal(view.weaponId, 'arc-carbine');
  assert.ok(view.group.children.length >= 8);
  view.dispose();
  assert.equal(camera.children.includes(view.group), false);
});

test('weapon view model changes silhouette when weapon class changes', () => {
  const camera = new THREE.PerspectiveCamera();
  const view = createWeaponViewModel(camera);
  view.update(1 / 60, snapshot('precision-rifle', 'PRECISION RIFLE'), 0);
  assert.equal(view.group.userData.weaponKind, 'precision');
  const precisionParts = view.group.children.length;
  view.update(1 / 60, snapshot('pulse-smg', 'PULSE SMG'), 0);
  assert.equal(view.group.userData.weaponKind, 'compact');
  assert.notEqual(view.group.children.length, precisionParts);
  view.dispose();
});

test('weapon view model animates recoil, aiming, reload and movement sway', () => {
  const camera = new THREE.PerspectiveCamera();
  const view = createWeaponViewModel(camera);
  const base = snapshot();
  view.update(0.016, base, 0);
  const baseZ = view.group.position.z;
  view.trigger('fire');
  view.update(0.016, base, 0);
  assert.ok(view.group.position.z > baseZ);
  view.update(0.016, snapshot('arc-carbine', 'ENERGY CARBINE', { aiming: true, reloading: true, reloadProgress: 0.5 }), 5);
  assert.ok(view.group.rotation.x < 0);
  assert.ok(view.group.position.x < 0.34);
  view.dispose();
});

test('weapon view model visibility and disposal are safe', () => {
  const camera = new THREE.PerspectiveCamera();
  const view = createWeaponViewModel(camera);
  view.setVisible(false);
  assert.equal(view.group.visible, false);
  view.setVisible(true);
  assert.equal(view.group.visible, true);
  view.dispose();
  view.dispose();
  assert.equal(camera.children.length, 0);
});
