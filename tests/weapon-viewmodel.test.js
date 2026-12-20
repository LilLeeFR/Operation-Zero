import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getWeaponVisualProfile, WEAPON_VISUAL_KINDS } from '../weapon-visual-profiles.js';
import { WEAPON_CATALOG } from '../weapon-system.js';
import { OPERATORS, getOperatorVisualPalette } from '../operator-system.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = fs.readFileSync(path.join(root, 'weapon-viewmodel.js'), 'utf8');

test('weapon view model attaches a camera-following first-person group', () => {
  assert.match(source, /export function createWeaponViewModel\(camera, selectedOperator = null\)/);
  assert.match(source, /camera\.add\(group\)/);
  assert.match(source, /group\.name = 'operation-zero-first-person-weapon'/);
});

test('weapon visual profile system supports every intended silhouette class', () => {
  assert.deepEqual(WEAPON_VISUAL_KINDS, ['melee', 'pistol', 'scatter', 'precision', 'heavy', 'compact', 'carbine']);
  for (const kind of WEAPON_VISUAL_KINDS) {
    const className = ({ melee: 'MELEE', pistol: 'PISTOL', scatter: 'ENERGY SCATTERGUN', precision: 'PRECISION RIFLE', heavy: 'SUPPORT ENERGY CANNON', compact: 'PULSE SMG', carbine: 'ENERGY RIFLE' })[kind];
    const profile = getWeaponVisualProfile({ id: 'sample-' + kind, className });
    assert.equal(profile.kind, kind);
    assert.ok(profile.width > 0 && profile.height > 0 && profile.length > 0 && profile.barrel > 0);
  }
  assert.match(source, /function build\(definition\)/);
  assert.match(source, /getWeaponVisualProfile\(snapshot, snapshot\.build \|\| \{\}\)/);
});

test('all 45 weapons receive stable individual visual signatures and color/material identities', () => {
  const profiles = WEAPON_CATALOG.map(definition => getWeaponVisualProfile(definition));
  assert.equal(profiles.length, 45);
  assert.equal(new Set(profiles.map(profile => profile.signature)).size, 45);
  assert.equal(new Set(profiles.map(profile => profile.accentColor)).size, 45);
  assert.ok(profiles.every(profile => profile.seed.length === 8 && profile.recoilScale > 0 && profile.bobScale > 0 && profile.swayScale > 0 && profile.reloadScale > 0));
});

test('gunsmith optic, cell and module choices alter the visible weapon build signature', () => {
  const definition = WEAPON_CATALOG[0];
  const base = getWeaponVisualProfile(definition);
  const configured = getWeaponVisualProfile(definition, { optic: 'flux', cell: 'expanded', module: 'pulse' });
  assert.notEqual(base.signature, configured.signature);
  assert.equal(configured.optic, 'flux');
  assert.equal(configured.cell, 'expanded');
  assert.equal(configured.module, 'pulse');
  assert.match(source, /profile\.optic === 'flux'/);
  assert.match(source, /profile\.cell === 'expanded'/);
  assert.match(source, /profile\.module === 'pulse'/);
  assert.match(source, /activeProfile\?\.swayScale/);
  assert.match(source, /activeProfile\?\.reloadScale/);
});

test('weapon view model supports recoil, aiming, reload, switching and movement sway', () => {
  assert.match(source, /function trigger\(type\)/);
  assert.match(source, /type === 'fire'/);
  assert.match(source, /type === 'switch'/);
  assert.match(source, /snapshot\.aiming/);
  assert.match(source, /snapshot\.reloading/);
  assert.match(source, /Math\.sin\(clock/);
});

test('weapon view model hides safely and disposes generated geometry and materials', () => {
  assert.match(source, /function setVisible\(visible\)/);
  assert.match(source, /function dispose\(\)/);
  assert.match(source, /object\.geometry\?\.dispose\(\)/);
  assert.match(source, /camera\.remove\(group\)/);
});


test('first-person view model includes persistent stylized operator arms and hands', () => {
  assert.match(source, /operation-zero-first-person-arms/);
  assert.match(source, /operation-zero-left-support-arm/);
  assert.match(source, /operation-zero-right-grip-arm/);
  assert.match(source, /userData\.handCount = 2/);
  assert.match(source, /child === muzzleFlash \|\| child === armsGroup/);
});

test('first-person arm rig follows weapon presentation and is disposed without leaking resources', () => {
  assert.match(source, /armsGroup\.position\.set\(-0\.10 \+ sway/);
  assert.match(source, /armsGroup\.rotation\.set\(-reload/);
  assert.match(source, /function disposeFirstPersonArms\(\)/);
  assert.match(source, /geometries\.add\(object\.geometry\)/);
  assert.match(source, /materials\.add\(material\)/);
  assert.match(source, /disposeFirstPersonArms\(\);\n    camera\.remove\(group\)/);
});


test('first-person arm rig is positioned inside the camera view around the weapon', () => {
  assert.match(source, /armsGroup\.position\.set\(-0\.10 \+ sway \* 0\.55, 0\.16 \+ bob/);
  assert.match(source, /createArm\('operation-zero-left-support-arm', -0\.05, 0\.04, 0\.15/);
  assert.match(source, /createArm\('operation-zero-right-grip-arm', 0\.1, 0\.04, 0\.15/);
});


test('first-person arm rig uses compact forearms and keeps the gloves close to the weapon', () => {
  assert.match(source, /addBox\(arm, \[0\.12, 0\.26, 0\.13\]/);
  assert.match(source, /addBox\(arm, \[0\.12, 0\.085, 0\.13\]/);
  assert.match(source, /armsGroup\.position\.set\(-0\.10 \+ sway \* 0\.55, 0\.16 \+ bob/);
  assert.match(source, /createArm\('operation-zero-left-support-arm', -0\.05, 0\.04, 0\.15/);
});


test('first-person arms are scaled to a restrained screen-space size', () => {
  assert.match(source, /armsGroup\.scale\.setScalar\(0\.62\)/);
});


test('first-person glove meshes sit forward of the weapon body for visible grip contact', () => {
  assert.match(source, /\[handDirection \* 0\.025, -0\.28, 0\.05\]/);
  assert.match(source, /\[handDirection \* 0\.025, -0\.27, 0\.015\]/);
});


test('first-person operator rig has layered fabric, armor, glove detail and articulated finger joints', () => {
  assert.match(source, /operation-zero-first-person-arms/);
  assert.match(source, /forearm\.name = name \+ '-forearm-joint'/);
  assert.match(source, /hand\.name = name \+ '-articulated-hand'/);
  assert.match(source, /articulatedFingerCount = 8/);
  assert.match(source, /new THREE\.MeshStandardMaterial\(\{ color: operatorPalette\.armor/);
  assert.match(source, /new THREE\.MeshStandardMaterial\(\{ color: operatorPalette\.accent/);
  assert.match(source, /name \+ '-finger-'/);
  assert.match(source, /name \+ '-articulated-thumb'/);
});

test('first-person hand and finger joints animate during reload, recoil and movement', () => {
  assert.match(source, /rig\.forearm\.rotation\.x = -handLoad/);
  assert.match(source, /rig\.hand\.rotation\.x = handLoad/);
  assert.match(source, /finger\.base\.rotation\.x = curl/);
  assert.match(source, /finger\.tip\.rotation\.x = 0\.12/);
  assert.match(source, /rig\.thumb\.rotation\.x = 0\.08/);
});

test('operator rig resources remain owned by the existing idempotent disposal path', () => {
  assert.match(source, /function disposeFirstPersonArms\(\)/);
  assert.match(source, /armsGroup\.traverse\(object => \{/);
  assert.match(source, /for \(const geometry of geometries\) geometry\.dispose\(\)/);
  assert.match(source, /for \(const material of materials\) material\.dispose\(\)/);
  assert.match(source, /disposeFirstPersonArms\(\);\n    camera\.remove\(group\)/);
});


test('articulated hand pivot is aligned to the forearm wrist instead of being double-offset', () => {
  assert.match(source, /forearm\.position\.set\(0, -0\.16, 0\)/);
  assert.match(source, /hand\.position\.set\(handDirection \* 0\.025, -0\.12, 0\.05\)/);
});


test('first-person view model uses the saved operator palette on sleeves, armor, seams and insignia', () => {
  const range = fs.readFileSync(path.join(root, 'range.js'), 'utf8');
  assert.match(range, /createWeaponViewModel\(camera, getSelectedOperator\(\)\)/);
  assert.match(source, /getOperatorVisualPalette\(selectedOperator\)/);
  assert.match(source, /armsGroup\.userData\.operatorId = operatorPalette\.id/);
  assert.match(source, /armsGroup\.userData\.operatorAccent = operatorPalette\.accent/);
  assert.match(source, /color: operatorPalette\.sleeve/);
  assert.match(source, /color: operatorPalette\.panel/);
  assert.match(source, /color: operatorPalette\.armor/);
  assert.match(source, /color: operatorPalette\.accent/);
  assert.equal(new Set(OPERATORS.map(operator => getOperatorVisualPalette(operator).accent)).size, 6);
});
