import { animateCharacter } from './character-animation.js';
export { animateCharacter };

import * as THREE from 'three';

function tagMesh(mesh, id, isHead = false) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.enemyId = id;
  if (isHead) mesh.userData.isHead = true;
  return mesh;
}

function addPart(group, geometry, material, position, id, isHead = false, rotation = null) {
  const mesh = tagMesh(new THREE.Mesh(geometry, material), id, isHead);
  mesh.position.set(...position);
  if (rotation) mesh.rotation.set(...rotation);
  group.add(mesh);
  return mesh;
}

function makePivot(group, x, y, z) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  group.add(pivot);
  return pivot;
}

export function createOperatorModel({ id, team, palette, steel, accent, operator = null, visualPalette = null }) {
  const group = new THREE.Group();
  const animation = { legs: [], arms: [], forearms: [], hands: [], torso: null, head: null };
  const dark = new THREE.MeshStandardMaterial({ color: 0x182126, roughness: 0.82, metalness: 0.18 });
  const fabric = new THREE.MeshStandardMaterial({ color: visualPalette?.sleeve ?? '#343d3a', roughness: 0.96, metalness: 0.02 });
  const webbing = new THREE.MeshStandardMaterial({ color: visualPalette?.panel ?? '#242f2d', roughness: 0.9, metalness: 0.08 });
  const glove = new THREE.MeshStandardMaterial({ color: 0x111819, roughness: 0.94, metalness: 0.02 });
  const armor = new THREE.MeshStandardMaterial({ color: visualPalette?.armor ?? '#59635e', roughness: 0.72, metalness: 0.28 });
  const visor = new THREE.MeshStandardMaterial({
    color: team === 'blue' ? 0x4d9ec0 : 0xb66b4f,
    roughness: 0.25,
    metalness: 0.72,
    emissive: team === 'blue' ? 0x123d58 : 0x48190e,
    emissiveIntensity: 0.28,
  });
  const teamMaterial = team === 'blue'
    ? new THREE.MeshStandardMaterial({ color: 0x4b9bd0, roughness: 0.42, metalness: 0.35, emissive: 0x123e78, emissiveIntensity: 0.45 })
    : new THREE.MeshStandardMaterial({ color: 0xd65c48, roughness: 0.42, metalness: 0.35, emissive: 0x641a16, emissiveIntensity: 0.45 });
  const accentColor = visualPalette?.accent ?? (accent?.color?.isColor ? accent.color : accent) ?? 0xd17632;
  const accentMaterial = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.58, metalness: 0.3 });

  group.userData.characterStyle = 'block-forward-premium-operator-v2';
  group.userData.characterModelVersion = 2;
  group.userData.operatorId = operator?.id || visualPalette?.id || id;
  group.userData.operatorRole = operator?.role || visualPalette?.role || null;
  group.userData.operatorAccent = accentColor;
  group.userData.team = team;

  // Squared-off torso and helmet establish a readable Roblox-inspired silhouette.
  const torso = addPart(group, new THREE.BoxGeometry(0.62, 0.72, 0.34), palette, [0, 1.04, 0], id);
  animation.torso = torso;
  addPart(group, new THREE.BoxGeometry(0.54, 0.52, 0.12), armor, [0, 1.1, 0.2], id);
  addPart(group, new THREE.BoxGeometry(0.68, 0.15, 0.36), armor, [0, 1.43, 0], id);
  addPart(group, new THREE.BoxGeometry(0.3, 0.12, 0.27), dark, [0, 1.49, 0.02], id);
  addPart(group, new THREE.BoxGeometry(0.58, 0.13, 0.35), webbing, [0, 0.7, 0], id);
  addPart(group, new THREE.BoxGeometry(0.18, 0.19, 0.09), fabric, [-0.18, 0.89, 0.24], id);
  addPart(group, new THREE.BoxGeometry(0.18, 0.19, 0.09), fabric, [0, 0.89, 0.24], id);
  addPart(group, new THREE.BoxGeometry(0.18, 0.19, 0.09), fabric, [0.18, 0.89, 0.24], id);
  addPart(group, new THREE.BoxGeometry(0.13, 0.1, 0.025), teamMaterial, [-0.19, 1.31, 0.27], id);
  addPart(group, new THREE.BoxGeometry(0.12, 0.07, 0.025), accentMaterial, [0.18, 1.29, 0.27], id);
  addPart(group, new THREE.BoxGeometry(0.32, 0.38, 0.16), dark, [0, 1.15, -0.25], id);
  addPart(group, new THREE.BoxGeometry(0.22, 0.16, 0.18), steel, [0.2, 1.18, -0.25], id);

  // A squared helmet/head assembly retains a readable face plane under the visor.
  addPart(group, new THREE.CylinderGeometry(0.105, 0.12, 0.16, 10), dark, [0, 1.49, 0], id);
  const head = addPart(group, new THREE.BoxGeometry(0.4, 0.42, 0.32), palette, [0, 1.73, 0.015], id, true);
  animation.head = head;
  addPart(group, new THREE.BoxGeometry(0.46, 0.16, 0.4), armor, [0, 1.97, -0.015], id, true);
  addPart(group, new THREE.BoxGeometry(0.35, 0.055, 0.07), accentMaterial, [0, 1.9, 0.19], id, true);
  addPart(group, new THREE.BoxGeometry(0.33, 0.095, 0.035), visor, [0, 1.8, 0.185], id, true);
  addPart(group, new THREE.BoxGeometry(0.29, 0.14, 0.09), dark, [0, 1.63, 0.15], id, true);
  addPart(group, new THREE.BoxGeometry(0.09, 0.18, 0.18), steel, [-0.23, 1.75, 0], id, true);
  addPart(group, new THREE.BoxGeometry(0.09, 0.18, 0.18), steel, [0.23, 1.75, 0], id, true);

  for (const side of [-1, 1]) {
    const leg = makePivot(group, side * 0.17, 0.72, 0);
    animation.legs.push(leg);
    addPart(leg, new THREE.BoxGeometry(0.24, 0.4, 0.24), fabric, [0, -0.2, 0], id);
    addPart(leg, new THREE.BoxGeometry(0.26, 0.15, 0.28), armor, [0, -0.38, 0.1], id);
    addPart(leg, new THREE.BoxGeometry(0.22, 0.36, 0.22), palette, [0, -0.58, 0], id);
    addPart(leg, new THREE.BoxGeometry(0.24, 0.14, 0.34), dark, [0, -0.81, 0.08], id);

    const arm = makePivot(group, side * 0.38, 1.38, 0.015);
    animation.arms.push(arm);
    addPart(arm, new THREE.BoxGeometry(0.22, 0.34, 0.24), palette, [0, -0.18, 0], id);
    addPart(arm, new THREE.BoxGeometry(0.25, 0.18, 0.27), armor, [0, -0.035, 0.025], id);

    const forearm = makePivot(arm, 0, -0.35, 0.04);
    animation.forearms.push(forearm);
    addPart(forearm, new THREE.BoxGeometry(0.18, 0.34, 0.2), fabric, [0, -0.16, 0.03], id);
    addPart(forearm, new THREE.BoxGeometry(0.19, 0.2, 0.055), armor, [0, -0.15, 0.14], id);
    addPart(forearm, new THREE.BoxGeometry(0.19, 0.075, 0.21), webbing, [0, -0.32, 0.03], id);

    const hand = makePivot(forearm, 0, -0.39, 0.04);
    animation.hands.push(hand);
    addPart(hand, new THREE.BoxGeometry(0.15, 0.14, 0.11), glove, [0, -0.05, 0.01], id);
    addPart(hand, new THREE.BoxGeometry(0.16, 0.04, 0.12), dark, [0, -0.1, 0.01], id);
    addPart(hand, new THREE.BoxGeometry(0.13, 0.04, 0.1), accentMaterial, [0, -0.05, 0.065], id);
    addPart(hand, new THREE.BoxGeometry(0.045, 0.09, 0.08), glove, [side * -0.095, -0.07, 0.025], id);
  }

  const rifle = new THREE.Group();
  addPart(rifle, new THREE.BoxGeometry(0.13, 0.13, 0.66), dark, [0, 0, 0], id);
  addPart(rifle, new THREE.BoxGeometry(0.18, 0.17, 0.24), steel, [0, 0.045, -0.1], id);
  addPart(rifle, new THREE.CylinderGeometry(0.035, 0.035, 0.34, 8), accent, [0, 0, 0.43], id, false, [Math.PI / 2, 0, 0]);
  addPart(rifle, new THREE.BoxGeometry(0.09, 0.22, 0.12), fabric, [0, -0.14, -0.08], id);
  rifle.position.set(0.28, 1.06, 0.36);
  rifle.rotation.x = -0.08;
  group.add(rifle);

  group.traverse(object => { if (object.isMesh) object.userData.enemyId = id; });
  return {
    group,
    animation,
    ownedMaterials: [dark, fabric, webbing, glove, armor, visor, teamMaterial, accentMaterial],
    healthBack: null,
    healthBar: null,
    reconMarker: null,
    head,
  };
}

export function createZombieModel({ id, type, torsoMaterial, skinMaterial, bruteMaterial, eyesMaterial, screamerMaterial, bossMaterial, scale = 1 }) {
  const group = new THREE.Group();
  const animation = { legs: [], arms: [], torso: null };
  const tornCloth = new THREE.MeshStandardMaterial({ color: type === 'runner' ? 0x554638 : 0x343b36, roughness: 1 });
  const strap = new THREE.MeshStandardMaterial({ color: 0x1d2827, roughness: 0.92, metalness: 0.12 });
  const jointMaterial = new THREE.MeshStandardMaterial({ color: 0x52645a, roughness: 0.98 });
  const torso = addPart(group, new THREE.CapsuleGeometry(type === 'boss' ? 0.48 : 0.34, type === 'boss' ? 0.92 : 0.66, 5, 10), torsoMaterial, [0, 1.02, 0], id);
  animation.torso = torso;
  addPart(group, new THREE.BoxGeometry(type === 'boss' ? 0.82 : 0.62, 0.48, 0.3), tornCloth, [0, 1.08, -0.015], id);
  addPart(group, new THREE.BoxGeometry(0.16, 0.72, 0.1), strap, [0, 1.08, 0.18], id, false, [0, 0, -0.18]);
  const head = addPart(group, new THREE.SphereGeometry(type === 'boss' ? 0.31 : 0.245, 16, 12), skinMaterial, [0, 1.72, 0.035], id, true);
  animation.head = head;
  addPart(group, new THREE.SphereGeometry(type === 'boss' ? 0.34 : 0.26, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), tornCloth, [0, 1.76, -0.005], id);
  const eyeMaterial = type === 'screamer' ? screamerMaterial : eyesMaterial;
  for (const side of [-1, 1]) {
    addPart(group, new THREE.SphereGeometry(type === 'boss' ? 0.06 : 0.04, 8, 6), eyeMaterial, [side * 0.1, 1.74, 0.255], id, true);
    const leg = makePivot(group, side * 0.18, 0.72, 0);
    animation.legs.push(leg);
    addPart(leg, new THREE.CapsuleGeometry(type === 'boss' ? 0.17 : 0.115, type === 'boss' ? 0.5 : 0.42, 4, 8), jointMaterial, [0, -0.27, 0], id);
    addPart(leg, new THREE.BoxGeometry(0.22, 0.17, 0.32), tornCloth, [0, -0.53, 0.04], id);
    const arm = makePivot(group, side * (type === 'boss' ? 0.53 : 0.43), 1.29, 0.04);
    animation.arms.push(arm);
    addPart(arm, new THREE.CapsuleGeometry(type === 'boss' ? 0.16 : 0.12, type === 'boss' ? 0.58 : 0.48, 4, 8), skinMaterial, [0, -0.31, 0.1], id);
    addPart(arm, new THREE.CapsuleGeometry(0.085, 0.22, 3, 6), tornCloth, [side * 0.02, -0.62, 0.13], id);
  }
  if (type === 'brute' || type === 'boss') {
    for (const side of [-1, 1]) addPart(group, new THREE.BoxGeometry(type === 'boss' ? 0.52 : 0.36, 0.42, 0.48), bruteMaterial, [side * 0.39, 1.38, -0.035], id);
  }
  if (type === 'screamer' || type === 'boss') {
    addPart(group, new THREE.SphereGeometry(type === 'boss' ? 0.3 : 0.19, 14, 10), type === 'boss' ? bossMaterial : screamerMaterial, [0, 1.2, 0.31], id);
  }
  if (type === 'runner') {
    addPart(group, new THREE.BoxGeometry(0.08, 0.46, 0.1), tornCloth, [-0.27, 1.13, -0.1], id, false, [0, 0, 0.25]);
  }
  group.scale.setScalar(scale);
  group.position.set(0, 0.08, 0);
  return { group, animation, ownedMaterials: [tornCloth, strap, jointMaterial], head };
}



export function createSurfaceTexture(THREE, kind = 'concrete') {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const palette = kind === 'metal' ? [178, 186, 188] : kind === 'fabric' ? [184, 188, 178] : [190, 194, 186];
  ctx.fillStyle = `rgb(${palette.join(',')})`;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 7200; i++) {
    const v = Math.random() * 34 - 17;
    ctx.fillStyle = `rgba(${Math.max(0,palette[0]+v)},${Math.max(0,palette[1]+v)},${Math.max(0,palette[2]+v)},0.2)`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 4, 1 + Math.random() * 4);
  }
  if (kind === 'metal') {
    ctx.strokeStyle = 'rgba(8,13,15,.5)'; ctx.lineWidth = 5;
    for (let y = 32; y < 512; y += 128) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke(); }
    ctx.fillStyle = 'rgba(205,145,77,.24)';
    for (let y = 0; y < 512; y += 128) for (let x = 0; x < 512; x += 128) ctx.fillRect(x + 8, y + 8, 3, 3);
  } else {
    ctx.strokeStyle = 'rgba(20,25,22,.25)'; ctx.lineWidth = 2;
    for (let y = 0; y < 512; y += 96) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y + 14); ctx.stroke(); }
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = 'rgba(25,30,27,.10)';
      ctx.beginPath(); ctx.ellipse(Math.random()*512, Math.random()*512, 12+Math.random()*48, 4+Math.random()*16, Math.random(), 0, Math.PI*2); ctx.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(kind === 'fabric' ? 2 : 3, kind === 'fabric' ? 2 : 3);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
