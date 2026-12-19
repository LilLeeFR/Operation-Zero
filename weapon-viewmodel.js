import * as THREE from 'three';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function weaponProfile(definition) {
  const type = String(definition.className || '').toLowerCase();
  const id = String(definition.id || '').toLowerCase();
  let hash = 2166136261;
  for (const character of id) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  const variant = (hash >>> 0) % 5;
  const common = { variant, optic: definition.build?.optic === 'flux', expandedCell: definition.build?.cell === 'expanded', pulseModule: definition.build?.module === 'pulse' };
  if (id.includes('blade') || type.includes('melee')) return { ...common, kind: 'melee', width: 0.1, height: 0.09, length: 0.28, barrel: 0.04 };
  if (type.includes('pistol') || type.includes('sidearm')) return { ...common, kind: 'pistol', width: 0.16, height: 0.13, length: 0.34, barrel: 0.12 };
  if (type.includes('shotgun') || type.includes('scatter')) return { ...common, kind: 'scatter', width: 0.23, height: 0.17, length: 0.58, barrel: 0.34 };
  if (type.includes('sniper') || type.includes('marksman') || type.includes('precision') || type.includes('dmr') || type.includes('rail')) return { ...common, kind: 'precision', width: 0.22, height: 0.16, length: 0.68, barrel: 0.42 };
  if (type.includes('lmg') || type.includes('cannon') || type.includes('launcher') || type.includes('support')) return { ...common, kind: 'heavy', width: 0.29, height: 0.2, length: 0.72, barrel: 0.4 };
  if (type.includes('smg')) return { ...common, kind: 'compact', width: 0.19, height: 0.14, length: 0.42, barrel: 0.2 };
  return { ...common, kind: 'carbine', width: 0.22, height: 0.16, length: 0.56, barrel: 0.32 };
}

export function createWeaponViewModel(camera) {
  if (!camera?.add) throw new TypeError('Weapon view model requires a Three.js camera.');
  const group = new THREE.Group();
  group.name = 'operation-zero-first-person-weapon';
  group.position.set(0.34, -0.27, -0.58);
  group.rotation.set(0.015, -0.08, -0.015);
  group.frustumCulled = false;
  camera.add(group);

  const flashMaterial = new THREE.MeshBasicMaterial({ color: 0xffd48a, transparent: true, opacity: 0.95 });
  const muzzleFlash = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), flashMaterial);
  muzzleFlash.position.set(0, 0.025, -0.95);
  muzzleFlash.visible = false;
  group.add(muzzleFlash);

  let weaponId = null;
  let recoil = 0;
  let switchKick = 0;
  let flashRemaining = 0;
  let clock = 0;
  let disposed = false;

  function clearWeapon() {
    for (const child of [...group.children]) {
      if (child === muzzleFlash) continue;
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

  function build(definition) {
    clearWeapon();
    weaponId = definition?.id || 'unknown';
    const profile = weaponProfile(definition || {});
    const energy = /energy|pulse|rail|beam|arc/i.test(String(definition?.className || '') + ' ' + weaponId);
    const shell = new THREE.MeshStandardMaterial({ color: profile.kind === 'melee' ? 0x343b40 : 0x20282d, metalness: 0.76, roughness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x101619, metalness: 0.48, roughness: 0.42 });
    const metal = new THREE.MeshStandardMaterial({ color: 0x78858a, metalness: 0.86, roughness: 0.24 });
    const accentColor = new THREE.Color(energy ? 0x4cbbd0 : 0xd16b2b);
    accentColor.offsetHSL((profile.variant - 2) * 0.012, 0, (profile.variant - 2) * 0.025);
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
    }
    group.userData.weaponKind = profile.kind;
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
    if (snapshot.id !== weaponId) build(snapshot);
    const dt = clamp(Number(deltaSeconds) || 0, 0, 0.1);
    clock += dt;
    recoil = Math.max(0, recoil - dt * 5.8);
    switchKick = Math.max(0, switchKick - dt * 3.8);
    flashRemaining = Math.max(0, flashRemaining - dt);
    muzzleFlash.visible = flashRemaining > 0;
    const moving = clamp(Number(movementSpeed) || 0, 0, 9) / 9;
    const bob = Math.sin(clock * (moving > 0.08 ? 10 : 2.2)) * 0.012 * moving;
    const sway = Math.sin(clock * 2.4) * 0.004;
    const aim = snapshot.aiming ? 1 : 0;
    const reload = snapshot.reloading ? Math.sin(clamp(snapshot.reloadProgress, 0, 1) * Math.PI) : 0;
    group.position.set(
      0.34 - aim * 0.13 + sway,
      -0.27 + bob - reload * 0.085 - recoil * 0.045 + switchKick * 0.025,
      -0.58 + aim * 0.055 + recoil * 0.12 + switchKick * 0.16,
    );
    group.rotation.set(
      0.015 - reload * 0.68 - recoil * 0.18,
      -0.08 + sway * 1.8,
      -0.015 - bob * 1.4 - reload * 0.22,
    );
    return true;
  }

  function setVisible(visible) { group.visible = Boolean(visible); }
  function dispose() {
    if (disposed) return;
    disposed = true;
    clearWeapon();
    camera.remove(group);
    muzzleFlash.geometry.dispose();
    flashMaterial.dispose();
  }

  return { group, update, trigger, setVisible, dispose, get weaponId() { return weaponId; } };
}
