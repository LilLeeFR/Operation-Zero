import * as THREE from 'three';
import { getWeaponVisualProfile } from './weapon-visual-profiles.js';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createWeaponViewModel(camera) {
  if (!camera?.add) throw new TypeError('Weapon view model requires a Three.js camera.');
  const group = new THREE.Group();
  group.name = 'operation-zero-first-person-weapon';
  group.position.set(0.34, -0.27, -0.58);
  group.rotation.set(0.015, -0.08, -0.015);
  group.frustumCulled = false;
  camera.add(group);

  const armsGroup = new THREE.Group();
  armsGroup.name = 'operation-zero-first-person-arms';
  armsGroup.userData.visualStyle = 'original-premium-block-proportions';
  armsGroup.scale.setScalar(0.62);
  group.add(armsGroup);

  const flashMaterial = new THREE.MeshBasicMaterial({ color: 0xffd48a, transparent: true, opacity: 0.95 });
  const muzzleFlash = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), flashMaterial);
  muzzleFlash.position.set(0, 0.025, -0.95);
  muzzleFlash.visible = false;
  group.add(muzzleFlash);

  let weaponId = null;
  let weaponSignature = null;
  let activeProfile = null;
  let recoil = 0;
  let switchKick = 0;
  let flashRemaining = 0;
  let clock = 0;
  let disposed = false;

  function clearWeapon() {
    for (const child of [...group.children]) {
      if (child === muzzleFlash || child === armsGroup) continue;
      group.remove(child);
      child.traverse(object => {
        object.geometry?.dispose();
        if (Array.isArray(object.material)) object.material.forEach(material => material.dispose());
        else object.material?.dispose();
      });
    }
  }

  function addBox(parent, size, position, material, rotation = [0, 0, 0]) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...position);
    mesh.rotation.set(...rotation);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    parent.add(mesh);
    return mesh;
  }

  function addBarrel(parent, radius, length, position, material) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.08, length, 12), material);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set(...position);
    parent.add(mesh);
    return mesh;
  }

  function buildFirstPersonArms() {
    const sleeve = new THREE.MeshStandardMaterial({ color: 0x46543a, roughness: 0.92, metalness: 0.04 });
    const sleeveDark = new THREE.MeshStandardMaterial({ color: 0x303a2e, roughness: 0.88, metalness: 0.08 });
    const glove = new THREE.MeshStandardMaterial({ color: 0x171d1c, roughness: 0.94, metalness: 0.02 });
    const glovePanel = new THREE.MeshStandardMaterial({ color: 0x2a3430, roughness: 0.82, metalness: 0.08 });
    const seam = new THREE.MeshStandardMaterial({ color: 0x78805a, roughness: 0.9, metalness: 0.04 });

    const createArm = (name, x, y, z, angle, handDirection) => {
      const arm = new THREE.Group();
      arm.name = name;
      arm.position.set(x, y, z);
      arm.rotation.z = angle;
      armsGroup.add(arm);

      addBox(arm, [0.12, 0.26, 0.13], [0, -0.09, 0], sleeve, [0.02, 0, 0]);
      addBox(arm, [0.13, 0.05, 0.14], [0, -0.21, -0.005], sleeveDark);
      addBox(arm, [0.135, 0.015, 0.145], [0, -0.215, -0.005], seam);
      addBox(arm, [0.12, 0.085, 0.13], [handDirection * 0.025, -0.28, -0.045], glove, [-0.08, 0, 0]);
      addBox(arm, [0.085, 0.025, 0.095], [handDirection * 0.025, -0.27, -0.085], glovePanel);

      for (let finger = 0; finger < 4; finger++) {
        const offset = (finger - 1.5) * 0.034;
        addBox(arm, [0.023, 0.05 - Math.abs(finger - 1.5) * 0.004, 0.045], [
          handDirection * 0.035 + offset,
          -0.32,
          -0.12,
        ], glove, [-0.12, 0, 0]);
      }
      addBox(arm, [0.035, 0.055, 0.05], [handDirection * 0.085, -0.28, -0.07], glove, [0.04, 0, handDirection * -0.38]);
      addBox(arm, [0.045, 0.065, 0.02], [-handDirection * 0.055, -0.12, -0.075], sleeveDark);
      addBox(arm, [0.05, 0.02, 0.02], [-handDirection * 0.055, -0.12, -0.086], seam);
      return arm;
    };

    createArm('operation-zero-left-support-arm', -0.12, 0.04, 0.08, -0.32, 1);
    createArm('operation-zero-right-grip-arm', 0.14, 0.04, 0.08, 0.32, -1);
    armsGroup.userData.rigReady = true;
    armsGroup.userData.handCount = 2;
  }

  function disposeFirstPersonArms() {
    const geometries = new Set();
    const materials = new Set();
    armsGroup.traverse(object => {
      if (object.geometry) geometries.add(object.geometry);
      const owned = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of owned) if (material) materials.add(material);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    armsGroup.clear();
  }

  buildFirstPersonArms();

  function build(definition) {
    clearWeapon();
    weaponId = definition?.id || 'unknown';
    const profile = getWeaponVisualProfile(definition || {}, definition?.build || {});
    activeProfile = profile;
    weaponSignature = profile.signature;
    const energy = profile.energy;
    const shell = new THREE.MeshStandardMaterial({ color: profile.shellColor, metalness: 0.76, roughness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x101619, metalness: 0.48, roughness: 0.42 });
    const metal = new THREE.MeshStandardMaterial({ color: 0x78858a, metalness: 0.86, roughness: 0.24 });
    const accentColor = new THREE.Color(profile.accentColor);
    const accent = new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: energy ? accentColor.clone().multiplyScalar(0.28) : accentColor.clone().multiplyScalar(0.12),
      emissiveIntensity: energy ? 0.42 : 0.12,
      metalness: 0.62,
      roughness: 0.28,
    });

    if (profile.kind === 'melee') {
      addBox(group, [0.065, 0.045, 0.58], [0, 0.02, -0.39], metal, [0.02, 0, 0]);
      addBox(group, [0.105, 0.075, 0.15], [0, -0.015, -0.02], shell);
      addBox(group, [0.12, 0.035, 0.045], [0, 0.02, -0.07], accent);
      addBox(group, [0.075, 0.14, 0.11], [0, -0.105, 0.03], dark, [-0.22, 0, 0]);
    } else {
      const { width, height, length, barrel } = profile;
      addBox(group, [width, height, length], [0, 0, -0.12], shell);
      addBox(group, [width * 0.82, height * 0.36, length * 0.54], [0, height * 0.54, -0.15], dark);
      addBox(group, [width * 0.88, 0.025, length * 0.52], [0, height * 0.72, -0.15], accent);
      addBarrel(group, profile.kind === 'heavy' ? 0.055 : 0.034, barrel, [0, 0.015, -length * 0.52 - barrel * 0.5], metal);
      addBarrel(group, profile.kind === 'scatter' ? 0.05 : 0.043, 0.045, [0, 0.015, -length * 0.52 - barrel - 0.018], dark);
      addBox(group, [width * 0.48, 0.19, 0.14], [0, -height * 0.9, -0.01], dark, [-0.18, 0, 0]);
      addBox(group, [width * 0.8, 0.13, 0.16], [0, -height * 0.72, 0.12], shell, [-0.24, 0, 0]);
      addBox(group, [0.045, 0.035, length * 0.7], [0, height * 0.75, -0.11], metal);
      if (profile.kind === 'precision') {
        addBox(group, [0.105, 0.105, 0.2], [0, height * 1.18, -0.2], shell);
        addBox(group, [0.07, 0.07, 0.1], [0, height * 1.18, -0.34], accent);
        addBarrel(group, 0.06, 0.12, [0, height * 1.18, -0.08], metal);
      }
      if (profile.kind === 'heavy') {
        addBox(group, [width * 0.78, 0.13, 0.25], [0, -height * 1.12, -0.22], dark);
        addBox(group, [width * 0.9, 0.06, 0.28], [0, height * 0.95, -0.32], accent);
      }
      if (profile.kind === 'scatter') {
        addBarrel(group, 0.045, barrel * 0.9, [-0.065, 0.055, -length * 0.52 - barrel * 0.45], metal);
        addBox(group, [0.07, 0.12, 0.25], [0, -height * 1.05, -0.18], dark);
      }
      if (profile.kind === 'pistol') {
        addBox(group, [width * 0.58, 0.14, 0.16], [0, -height * 0.95, 0.01], dark, [-0.3, 0, 0]);
      } else {
        addBox(group, [width * 0.56, 0.16, 0.22], [0, -height * 1.08, 0.15], dark, [-0.2, 0, 0]);
      }
      addBox(group, [0.025, 0.035, 0.12], [0, height * 0.9, -length * 0.32], accent);
      const sideOffset = width * 0.52;
      addBox(group, [0.025, height * 0.42, length * 0.42], [-sideOffset, 0, -0.14], metal);
      addBox(group, [0.025, height * 0.42, length * 0.42], [sideOffset, 0, -0.14], metal);
      for (let vent = 0; vent < 2 + profile.detailVariant; vent++) {
        const ventZ = -0.34 + vent * 0.055;
        addBox(group, [0.012, 0.018, 0.032], [-sideOffset - 0.014, height * 0.2, ventZ], dark);
        addBox(group, [0.012, 0.018, 0.032], [sideOffset + 0.014, height * 0.2, ventZ], dark);
      }
      if (profile.optic === 'flux') {
        addBox(group, [0.12, 0.035, 0.16], [0, height * 1.08, -0.24], dark);
        addBox(group, [0.085, 0.085, 0.12], [0, height * 1.28, -0.24], accent);
        addBarrel(group, 0.036, 0.018, [0, height * 1.28, -0.31], metal);
      }
      if (profile.cell === 'expanded') {
        addBox(group, [width * 0.44, height * 0.5, 0.18], [sideOffset * 0.82, -height * 0.45, -0.1], dark);
        addBox(group, [width * 0.3, 0.025, 0.12], [sideOffset * 0.82, -height * 0.18, -0.1], accent);
      }
      if (profile.module === 'pulse') {
        addBox(group, [width * 0.22, height * 0.3, 0.2], [-sideOffset * 0.88, height * 0.04, -0.2], accent);
      } else if (profile.module === 'cycle') {
        addBox(group, [width * 0.18, height * 0.22, 0.24], [sideOffset * 0.9, height * 0.08, -0.18], metal);
      }
    }
    group.userData.weaponKind = profile.kind;
    group.userData.weaponVisualProfile = {
      signature: profile.signature,
      detailVariant: profile.detailVariant,
      optic: profile.optic,
      cell: profile.cell,
      module: profile.module,
    };
  }

  function trigger(type) {
    if (disposed) return;
    if (type === 'fire') {
      recoil = Math.min(1, recoil + 0.72);
      flashRemaining = 0.045;
      muzzleFlash.visible = true;
    }
    if (type === 'switch') switchKick = 1;
    if (type === 'reload-start') switchKick = Math.max(switchKick, 0.22);
  }

  function update(deltaSeconds, snapshot, movementSpeed = 0) {
    if (disposed || !snapshot) return false;
    const nextProfile = getWeaponVisualProfile(snapshot, snapshot.build || {});
    if (nextProfile.signature !== weaponSignature) build(snapshot);
    const dt = clamp(Number(deltaSeconds) || 0, 0, 0.1);
    clock += dt;
    recoil = Math.max(0, recoil - dt * 5.8);
    switchKick = Math.max(0, switchKick - dt * 3.8);
    flashRemaining = Math.max(0, flashRemaining - dt);
    muzzleFlash.visible = flashRemaining > 0;
    const moving = clamp(Number(movementSpeed) || 0, 0, 9) / 9;
    const bob = Math.sin(clock * (moving > 0.08 ? 10 : 2.2)) * 0.012 * moving * (activeProfile?.bobScale || 1);
    const sway = Math.sin(clock * 2.4) * 0.004 * (activeProfile?.swayScale || 1);
    const aim = snapshot.aiming ? 1 : 0;
    const reload = snapshot.reloading ? Math.sin(clamp(snapshot.reloadProgress, 0, 1) * Math.PI) : 0;
    armsGroup.position.set(-0.10 + sway * 0.55, 0.16 + bob * 0.7 - reload * 0.035 - recoil * 0.012, -0.12);
    armsGroup.rotation.set(-reload * 0.11 - recoil * 0.035, sway * 0.65, -bob * 0.75 - reload * 0.045);
    group.position.set(
      0.34 - aim * 0.13 + sway,
      -0.27 + bob - reload * 0.085 * (activeProfile?.reloadScale || 1) - recoil * 0.045 * (activeProfile?.recoilScale || 1) + switchKick * 0.025,
      -0.58 + aim * 0.055 + recoil * 0.12 * (activeProfile?.recoilScale || 1) + switchKick * 0.16,
    );
    group.rotation.set(
      0.015 - reload * 0.68 * (activeProfile?.reloadScale || 1) - recoil * 0.18 * (activeProfile?.recoilScale || 1),
      -0.08 + sway * 1.8,
      -0.015 - bob * 1.4 - reload * 0.22 * (activeProfile?.reloadScale || 1),
    );
    return true;
  }

  function setVisible(visible) { group.visible = Boolean(visible); }
  function dispose() {
    if (disposed) return;
    disposed = true;
    clearWeapon();
    disposeFirstPersonArms();
    camera.remove(group);
    muzzleFlash.geometry.dispose();
    flashMaterial.dispose();
  }

  return { group, update, trigger, setVisible, dispose, get weaponId() { return weaponId; } };
}
