import * as THREE from 'three';
import { createWorld } from './rosie/roseblox.js';
import { WeaponSystem } from './weapon-system.js';

const $ = id => document.getElementById(id);

function makeGroundTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext('2d');
  context.fillStyle = '#555a51';
  context.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 8500; i++) {
    const shade = 55 + Math.random() * 50;
    context.fillStyle = `rgba(${shade},${shade + 2},${shade - 4},${Math.random() * 0.18})`;
    context.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3, 1 + Math.random() * 3);
  }
  context.strokeStyle = 'rgba(18,24,22,.35)';
  context.lineWidth = 2;
  for (let i = 0; i <= 8; i++) {
    const point = i * 64;
    context.beginPath(); context.moveTo(point, 0); context.lineTo(point, 512); context.stroke();
    context.beginPath(); context.moveTo(0, point); context.lineTo(512, point); context.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(18, 18);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export async function createTestRange({ canvas, viewport, controller, onReturn }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x111719);
  scene.fog = new THREE.FogExp2(0x111719, 0.012);
  const camera = new THREE.PerspectiveCamera(76, innerWidth / innerHeight, 0.08, 120);

  scene.add(new THREE.HemisphereLight(0xcbd9d2, 0x34372e, 1.5));
  scene.add(new THREE.AmbientLight(0x859080, 0.35));
  const sun = new THREE.DirectionalLight(0xffdfb0, 2.4);
  sun.position.set(-18, 28, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -38;
  sun.shadow.camera.right = 38;
  sun.shadow.camera.top = 38;
  sun.shadow.camera.bottom = -38;
  sun.shadow.bias = -0.00035;
  scene.add(sun);
  sun.target.position.set(0, 0, -5);
  scene.add(sun.target);

  const world = await createWorld({ gravity: [0, -19.62, 0], fixedTimeStep: 1 / 60 });
  const concrete = new THREE.MeshStandardMaterial({ color: 0x778078, roughness: 0.88, metalness: 0.04 });
  const darkConcrete = new THREE.MeshStandardMaterial({ color: 0x424b46, roughness: 0.92 });
  const olive = new THREE.MeshStandardMaterial({ color: 0x536047, roughness: 0.82, metalness: 0.12 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x38464a, roughness: 0.62, metalness: 0.48 });
  const sandbag = new THREE.MeshStandardMaterial({ color: 0x827960, roughness: 1 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xd17632, roughness: 0.72, emissive: 0x281006 });
  const floorMaterial = new THREE.MeshStandardMaterial({ map: makeGroundTexture(), roughness: 0.94, metalness: 0.02 });

  function block(position, size, material, { collision = true, castShadow = true } = {}) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...position);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (collision) world.addStaticMesh(mesh);
    return mesh;
  }

  // Original Stage 2 training compound: boundaries, cover lanes and target bays retained.
  block([0, -0.5, 0], [64, 1, 64], floorMaterial);
  block([0, 2.8, -31.5], [64, 5.6, 1], darkConcrete);
  block([0, 2.8, 31.5], [64, 5.6, 1], darkConcrete);
  block([-31.5, 2.8, 0], [1, 5.6, 64], darkConcrete);
  block([31.5, 2.8, 0], [1, 5.6, 64], darkConcrete);
  block([-20, 1.55, -9], [8, 3.1, 12], olive);
  block([-20, 1.55, 10], [8, 3.1, 10], steel);
  block([20, 1.55, -13], [8, 3.1, 14], steel);
  block([20, 1.55, 8], [8, 3.1, 12], olive);
  block([-8, 0.75, 8], [5.5, 1.5, 1.1], sandbag);
  block([8, 0.75, 5], [5.5, 1.5, 1.1], sandbag);
  block([-10, 0.65, -3], [4, 1.3, 1], concrete);
  block([10, 0.65, -7], [4, 1.3, 1], concrete);
  block([-7, 1.2, -15], [7, 2.4, 1], olive);
  block([7, 1.2, -15], [7, 2.4, 1], olive);
  block([0, 0.7, -22], [9, 1.4, 1], sandbag);
  block([-14, 0.55, 17], [3.2, 1.1, 2.2], steel);
  block([14, 0.55, 18], [3.2, 1.1, 2.2], steel);
  block([-14, 0.5, -20], [2.4, 1, 2.4], sandbag);
  block([14, 0.5, -20], [2.4, 1, 2.4], sandbag);

  for (const x of [-12, -4, 4, 12]) {
    block([x, 1.9, -29.8], [1.4, 3.4, 0.22], steel, { collision: false });
    block([x, 2.15, -29.65], [0.72, 0.72, 0.12], orange, { collision: false });
  }
  for (const z of [13, 10, 7, 4, 1, -2, -5, -8, -11, -14, -17, -20]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.018, 0.72), orange);
    stripe.position.set(0, 0.012, z);
    stripe.receiveShadow = true;
    scene.add(stripe);
  }
  const grid = new THREE.GridHelper(64, 32, 0x829080, 0x5d695d);
  grid.position.y = 0.012;
  grid.material.transparent = true;
  grid.material.opacity = 0.14;
  scene.add(grid);

  const player = await world.addPlayer({
    camera, canvas, feet: [0, 0.08, 22], height: 1.8, radius: 0.32,
    view: 'first', speed: 5.2, runSpeed: 8, jumpSpeed: 6.25,
    sensitivity: 0.0022, touch: false, lockPointer: true,
  });

  const hud = $('game-hud');
  const weaponReadout = $('weapon-readout');
  const ammoReadout = $('ammo-readout');
  const reloadReadout = $('reload-readout');
  const pauseScreen = $('range-pause');
  let running = false;
  let pauseShown = false;
  let pauseFocus = 0;
  let hudClock = 0;
  const pauseButtons = [$('resume-range'), $('exit-range')];
  let mouseFire = false;
  let mouseAim = false;
  let keyboardReload = false;
  let keyboardSwitch = false;
  const weaponSystem = new WeaponSystem({ onEvent: event => {
    if (event.type === 'fire') $('aim-status').textContent = event.weapon.aiming ? 'AIMING' : 'SYSTEMS NOMINAL';
    if (event.type === 'empty') $('aim-status').textContent = 'MAGAZINE EMPTY · RELOAD';
    if (event.type === 'reload-start') $('aim-status').textContent = 'RELOADING';
    if (event.type === 'reload-complete' || event.type === 'switch') $('aim-status').textContent = 'SYSTEMS NOMINAL';
  }});

  function renderWeaponHud(snapshot = weaponSystem.snapshot()) {
    weaponReadout.textContent = snapshot.name;
    ammoReadout.textContent = String(snapshot.magazine).padStart(2, '0') + ' / ' + String(snapshot.reserve).padStart(3, '0');
    reloadReadout.textContent = snapshot.reloading ? 'RELOADING ' + Math.round(snapshot.reloadProgress * 100) + '%' : snapshot.className;
    const targetFov = snapshot.aiming ? snapshot.aimFov : 76;
    if (camera.fov !== targetFov) {
      camera.fov = targetFov;
      camera.updateProjectionMatrix();
    }
  }

  const onMouseDown = event => {
    if (!running || pauseShown) return;
    if (event.button === 0) mouseFire = true;
    if (event.button === 2) mouseAim = true;
  };
  const onMouseUp = event => {
    if (event.button === 0) mouseFire = false;
    if (event.button === 2) mouseAim = false;
  };
  const onContextMenu = event => { if (running) event.preventDefault(); };
  const onWeaponKeyDown = event => {
    if (!running || pauseShown || event.repeat) return;
    if (event.code === 'KeyR') keyboardReload = true;
    if (event.code === 'KeyQ') keyboardSwitch = true;
  };
  const onWeaponKeyUp = event => {
    if (event.code === 'KeyR') keyboardReload = false;
    if (event.code === 'KeyQ') keyboardSwitch = false;
  };
  addEventListener('mousedown', onMouseDown);
  addEventListener('mouseup', onMouseUp);
  addEventListener('contextmenu', onContextMenu);
  addEventListener('keydown', onWeaponKeyDown);
  addEventListener('keyup', onWeaponKeyUp);
  renderWeaponHud();

  function focusPause() {
    pauseFocus = (pauseFocus + pauseButtons.length) % pauseButtons.length;
    pauseButtons[pauseFocus].focus({ preventScroll: true });
  }

  function showPause(show) {
    pauseShown = show;
    pauseScreen.classList.toggle('visible', show);
    $('aim-status').textContent = show ? 'INPUT SUSPENDED' : 'SYSTEMS NOMINAL';
    if (show && player.active) player.stop();
    if (show) {
      pauseFocus = 0;
      pauseButtons[pauseFocus].focus({ preventScroll: true });
    }
  }

  function resume() {
    if (!running) return;
    player.start();
    showPause(false);
    canvas.focus();
  }

  function update(dt) {
    if (!running) return;
    if (player.enabled && !player.active && !pauseShown) showPause(true);
    if (pauseShown) return;
    const gameplayInput = controller.getGameplayInput();
    player.setControllerInput(gameplayInput);
    const weaponState = weaponSystem.update(dt, {
      actions: gameplayInput.actions,
      pressed: gameplayInput.pressed,
      fire: mouseFire,
      aim: mouseAim,
      reloadPressed: keyboardReload,
      switchWeaponPressed: keyboardSwitch,
    });
    keyboardReload = false;
    keyboardSwitch = false;
    world.advance(dt);
    hudClock += dt;
    if (hudClock > 0.12) {
      hudClock = 0;
      renderWeaponHud(weaponState);
      const position = player.position;
      const velocity = player.velocity;
      $('range-readout').textContent = `X ${position.x.toFixed(1)} / Z ${position.z.toFixed(1)} · ${Math.round(Math.hypot(velocity.x, velocity.z) * 10) / 10} M/S`;
    }
  }

  function enter() {
    weaponSystem.syncSavedConfiguration(true);
    renderWeaponHud();
    running = true;
    document.body.classList.add('playing');
    hud.classList.add('visible');
    viewport.setGameView(scene, camera, update);
    showPause(false);
    player.start();
    player.setControllerInput(controller.getGameplayInput());
    renderWeaponHud();
    updatePrompts();
  }

  function returnToMenu() {
    running = false;
    player.stop();
    mouseFire = false; mouseAim = false; keyboardReload = false; keyboardSwitch = false;
    showPause(false);
    hud.classList.remove('visible');
    document.body.classList.remove('playing');
    viewport.showMenu();
    onReturn?.();
  }

  function updatePrompts() {
    const gamepadActive = controller.connected && controller.inputSource === 'controller';
    $('control-prompts').innerHTML = gamepadActive
      ? '<span>LEFT STICK <em>MOVE</em></span><span>RIGHT STICK <em>LOOK</em></span><span>L3 <em>SPRINT</em></span><span>A <em>JUMP</em></span><span>MENU <em>PAUSE</em></span>'
      : '<span>W A S D <em>MOVE</em></span><span>MOUSE <em>LOOK</em></span><span>SHIFT <em>SPRINT</em></span><span>SPACE <em>JUMP</em></span><span>ESC <em>PAUSE</em></span>';
  }
  controller.on('connection', updatePrompts);
  controller.on('inputsource', updatePrompts);
  controller.on('navigate', delta => {
    if (running && pauseShown) {
      pauseFocus = (pauseFocus + delta + pauseButtons.length) % pauseButtons.length;
      pauseButtons[pauseFocus].focus({ preventScroll: true });
    }
  });
  addEventListener('keydown', event => {
    if (!running || !pauseShown) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Tab') {
      event.preventDefault();
      pauseFocus = (pauseFocus + (event.shiftKey || event.key === 'ArrowUp' ? -1 : 1) + pauseButtons.length) % pauseButtons.length;
      pauseButtons[pauseFocus].focus({ preventScroll: true });
    } else if (event.key === 'Enter') {
      event.preventDefault();
      pauseButtons[pauseFocus].click();
    }
  });
  controller.on('pausepress', () => {
    if (!running) return;
    if (pauseShown) resume();
    else showPause(true);
  });
  controller.on('buttonpress', ({ action }) => {
    if (!running || !pauseShown) return;
    if (action === 'jump') pauseButtons[pauseFocus].click();
    if (action === 'crouch') returnToMenu();
  });

  $('resume-range').onclick = resume;
  $('exit-range').onclick = returnToMenu;
  return { enter, returnToMenu, player, world, weaponSystem };
}
