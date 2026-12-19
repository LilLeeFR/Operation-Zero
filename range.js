import * as THREE from 'three';
import { createWorld } from './rosie/roseblox.js';
import { WeaponSystem } from './weapon-system.js';
import { AISystem, AINavigationGrid, AI_STATES, selectEnemyTarget } from './ai-system.js';
import { AIObjectiveCoordinator } from './ai-coordination.js';
import { loadSave, writeSave } from './saves.js';
import { recordMatchHistory } from './match-history.js';
import { ObjectiveModeSystem, OBJECTIVE_DEFINITIONS } from './objective-modes.js';
import { SearchDestroyMatch, GunGameProgression } from './round-modes.js';
import { getMapDefinition, MAP_SELECT_OPTIONS } from './map-system.js';
import { getActiveLoadout, hasPerk } from './loadout-system.js';
import { ZombieWaveSystem, ZOMBIE_WAVE_CONFIG } from './zombie-system.js';
import { ZombieProgressionSystem, ZOMBIE_WALL_BUYS, ZOMBIE_AMMO_STATION, ZOMBIE_ROUTE_GATES, ZOMBIE_BARRICADES, ZOMBIE_MAP_SECRETS, ZOMBIE_MAP_SECTORS, ZOMBIE_SECTOR_OBJECTIVES, ZOMBIE_SECTOR_DEFENSE, ZOMBIE_SECTOR_ENCOUNTERS, ZOMBIE_SECTOR_BOSS, ZombieSectorBossEncounter, ZOMBIE_ANNEX_UPGRADES, ZombieAnnexRecoverySystem, ZombieAnnexMissionSystem, ZombieAnnexOperationChainSystem, ZombieAnnexContainmentEventSystem, ZOMBIE_ANNEX_SURGE, ZombieAnnexFormationDirector, ZOMBIE_ANNEX_FORMATIONS, ZombieAnnexWaveDirector, ZombieAnnexEventContractSystem, ZOMBIE_ANNEX_EVENT_CONTRACTS, ZombieAnnexTacticalOperationSystem, ZOMBIE_ANNEX_TACTICAL_OPERATIONS, getZombieSectorEncounter, recordZombieMatch, createZombieRunChallenges, updateZombieRunChallenges, snapshotZombieRunChallenges, getZombieMatchModifier, calculateZombieModifierXP, addZombieModifierXP, ZOMBIE_ANNEX_OPERATION_VARIANTS, getZombieAnnexCampaignChapters } from './zombie-progression.js';
import { getZombieSpawnProfile, getZombieBossPhase, ZombieBossController } from './zombie-specials.js';
import { awardProgressionXP } from './progression-system.js';
import { createOperatorModel, createZombieModel, animateCharacter, createSurfaceTexture } from './visual-system.js';
import { audioSystem } from './audio-system.js';
import { CombatFeed } from './ui-system.js';
import { getSelectedOperator } from './operator-system.js';
import { getAIDifficultySettings } from './ai-settings.js';
import { getKeyboardBindings } from './keyboard-settings.js';
import { createWeaponViewModel } from './weapon-viewmodel.js';
import { MatchReplayRecorder, storeMatchReplay, normalizeReplayRecord } from './replay-system.js';
import { TrainingFacilitySystem, TRAINING_LESSONS } from './training-system.js';
import { DynamicWeatherSystem } from './weather-system.js';
import { EnvironmentalDamageSystem } from './environment-destruction.js';
import { MapDiscoverySystem, normalizeMapDiscoveries } from './map-discovery-system.js';
import { MapControlSystem } from './map-control-system.js';
import { DamageAttributionLedger } from './combat-attribution.js';
import { getGraphicsSettings, getAccessibilitySettings, onAccessibilitySettingsChange } from './settings-system.js';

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
  const combatFeed = new CombatFeed({ feed: $('combat-feed'), announcement: $('combat-announcement'), limit: 4 });
  let audioCueUnsubscribe = null;
  let audioCueTimer = null;
  let lastAudioCueId = '';
  let lastAudioCueAt = 0;
  function showAudioCueCaption(cue) {
    const caption = $('audio-cue-caption');
    if (!caption || !cue?.label) return;
    const now = Date.now();
    if (cue.id === lastAudioCueId && now - lastAudioCueAt < 1200) return;
    lastAudioCueId = cue.id;
    lastAudioCueAt = now;
    caption.textContent = cue.label + ' · ' + (cue.detail || '');
    caption.classList.add('visible');
    if (audioCueTimer) clearTimeout(audioCueTimer);
    audioCueTimer = setTimeout(() => {
      caption.classList.remove('visible');
      caption.textContent = '';
      audioCueTimer = null;
    }, 3200);
  }
  function attachAudioCueCaptions() {
    if (!audioCueUnsubscribe) audioCueUnsubscribe = audioSystem.onCue(showAudioCueCaption);
  }
  function detachAudioCueCaptions() {
    audioCueUnsubscribe?.();
    audioCueUnsubscribe = null;
    if (audioCueTimer) clearTimeout(audioCueTimer);
    audioCueTimer = null;
    const caption = $('audio-cue-caption');
    if (caption) { caption.classList.remove('visible'); caption.textContent = ''; }
  }
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x111719);
  scene.fog = new THREE.FogExp2(0x111719, 0.012);
  let weatherBaseFog = scene.fog;
  let weatherFog = null;
  let weatherSystem = null;
  let weatherParticles = null;
  let weatherParticlePositions = null;
  let weatherClouds = [];
  let weatherCloudMaterial = null;
  let weatherPuddles = [];
  let weatherPuddleMaterial = null;
  let weatherAudioClock = 0;
  const weatherMaterialBaselines = new Map();
  const camera = new THREE.PerspectiveCamera(76, innerWidth / innerHeight, 0.08, 120);
  scene.add(camera);
  const weaponViewModel = createWeaponViewModel(camera);
  weaponViewModel.setVisible(false);

  scene.add(new THREE.HemisphereLight(0xcbd9d2, 0x34372e, 1.5));
  const ambientLight = new THREE.AmbientLight(0x859080, 0.35); scene.add(ambientLight);
  const sun = new THREE.DirectionalLight(0xffdfb0, 2.4);
  const weatherBaseSunIntensity = sun.intensity;
  const weatherBaseAmbientIntensity = ambientLight.intensity;
  sun.position.set(-18, 28, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -38;
  sun.shadow.camera.right = 38;
  sun.shadow.camera.top = 38;
  sun.shadow.camera.bottom = -38;
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 2;
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 90;
  sun.shadow.camera.updateProjectionMatrix();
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
  concrete.map = createSurfaceTexture(THREE, 'concrete');
  darkConcrete.map = createSurfaceTexture(THREE, 'concrete');
  olive.map = createSurfaceTexture(THREE, 'fabric');
  steel.map = createSurfaceTexture(THREE, 'metal');
  sandbag.map = createSurfaceTexture(THREE, 'fabric');
  for (const material of [concrete, darkConcrete, olive, steel, sandbag]) material.needsUpdate = true;
  const environmentTrim = new THREE.MeshStandardMaterial({ color: 0x273236, roughness: 0.68, metalness: 0.62 });
  const environmentLamp = new THREE.MeshStandardMaterial({ color: 0xffbd78, emissive: 0xff8736, emissiveIntensity: 1.35, roughness: 0.3, metalness: 0.1 });


  const mapObjects = [];
  const mapOwnedMaterials = [];
  const trainingStations = new Map();
  const mapDiscoveryObjects = new Map();
  const mapControlObjects = new Map();
  let mapDiscoverySystem = null;
  let mapControlSystem = null;
  let nearestMapDiscovery = null;
  let nearestMapControl = null;
  let lastMapDiscoveryPrompt = '';
  let trainingSystem = null;
  let environmentDamageSystem = new EnvironmentalDamageSystem();
  const destructibleProps = new Map();
  const environmentalDebris = [];
  let trainingHudClock = 0;
  let trainingCompletionShown = false;
  const zombieDoorMeshes = new Map();
  const zombieDoorColliders = new Map();
  const zombieBarricadeObjects = new Map();
  const zombieBarricadeColliders = new Map();
  const zombieStationObjects = [];
  const zombieSecretObjects = new Map();
  const zombieSectorObjects = new Map();
  const zombieObjectiveObjects = new Map();
  let zombieRecoveryObject = null;
  let zombieOperationBoardObject = null;
  let zombieCampaignArchiveObject = null;
  let zombieAnnexOperationBoardOpen = false;
  let zombieCampaignArchiveOpen = false;
  let zombieAnnexRecovery = new ZombieAnnexRecoverySystem();
  let zombieAnnexMissions = new ZombieAnnexMissionSystem();
  let zombieAnnexOperationChain = new ZombieAnnexOperationChainSystem();
  let zombieAnnexContainmentEvents = new ZombieAnnexContainmentEventSystem();
  let zombieSurgeVisual = null;
  let zombieAnnexFormations = new ZombieAnnexFormationDirector();
  let zombieAnnexWaveDirector = new ZombieAnnexWaveDirector();
  let zombieAnnexEventContracts = new ZombieAnnexEventContractSystem();
  let zombieAnnexTacticalOperations = new ZombieAnnexTacticalOperationSystem();
  let activeMap = getMapDefinition('training');
  let zombieArenaBuilt = false;
  let activeFloorMaterial = null;
  function addMapObject(mesh) { scene.add(mesh); mapObjects.push(mesh); return mesh; }

  function block(position, size, material, { collision = true, castShadow = true } = {}) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...position);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    addMapObject(mesh);
    if (collision) world.addStaticMesh(mesh);
    return mesh;
  }

  function buildTrainingStations() {
    trainingStations.clear();
    const colors = [0x63d8c3, 0x6aa9e8, 0xe4bd65, 0xb78ce8, 0x79d28e];
    TRAINING_LESSONS.forEach((lesson, index) => {
      const color = colors[index % colors.length];
      const baseMaterial = new THREE.MeshStandardMaterial({ color: 0x283638, roughness: .5, metalness: .65 });
      const terminalMaterial = new THREE.MeshStandardMaterial({ color: 0x344448, roughness: .48, metalness: .62 });
      const screenMaterial = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .75, roughness: .25 });
      const beaconMaterial = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .5, roughness: .35 });
      mapOwnedMaterials.push(baseMaterial, terminalMaterial, screenMaterial, beaconMaterial);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.2, .28, 20), baseMaterial); base.position.set(lesson.station.x, .14, lesson.station.z); addMapObject(base);
      const terminal = new THREE.Mesh(new THREE.BoxGeometry(.85, 1.35, .42), terminalMaterial); terminal.position.set(lesson.station.x, .92, lesson.station.z); addMapObject(terminal);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(.62, .42, .055), screenMaterial); screen.position.set(lesson.station.x, 1.13, lesson.station.z + .24); addMapObject(screen);
      const beacon = new THREE.Mesh(new THREE.TorusGeometry(1.55, .065, 8, 32), beaconMaterial); beacon.rotation.x = -Math.PI / 2; beacon.position.set(lesson.station.x, .1, lesson.station.z); addMapObject(beacon);
      const light = new THREE.PointLight(color, 1.1, 8, 2); light.position.set(lesson.station.x, 2.1, lesson.station.z); addMapObject(light);
      trainingStations.set(lesson.id, { base, terminal, screen, beacon, light, lesson });
    });
    const targetMaterial = new THREE.MeshStandardMaterial({ color: 0x5be8d2, emissive: 0x2b9e8e, emissiveIntensity: 1.2 });
    const objectiveMaterial = new THREE.MeshStandardMaterial({ color: 0xe4bd65, emissive: 0x8d6526, emissiveIntensity: .8 });
    mapOwnedMaterials.push(targetMaterial, objectiveMaterial);
    const movementBeacon = new THREE.Mesh(new THREE.TorusGeometry(2.1, .09, 10, 48), targetMaterial); movementBeacon.rotation.x = -Math.PI / 2; movementBeacon.position.set(-4, .12, -10); addMapObject(movementBeacon);
    const objectiveZone = new THREE.Mesh(new THREE.TorusGeometry(3.2, .12, 10, 48), objectiveMaterial); objectiveZone.rotation.x = -Math.PI / 2; objectiveZone.position.set(10, .12, 10); addMapObject(objectiveZone);
    const objectiveLight = new THREE.PointLight(0xe4bd65, 1.4, 10, 2); objectiveLight.position.set(10, 1.4, 10); addMapObject(objectiveLight);
  }

  function buildMapDiscoveryConsole() {
    const discovery = mapDiscoverySystem?.discovery;
    if (!discovery) return;
    const baseMaterial = new THREE.MeshStandardMaterial({ color: 0x26363a, metalness: 0.72, roughness: 0.42 });
    const terminalMaterial = new THREE.MeshStandardMaterial({ color: 0x3b4a4d, metalness: 0.58, roughness: 0.38 });
    const screenMaterial = new THREE.MeshStandardMaterial({ color: 0x4bbed0, emissive: 0x1b7180, emissiveIntensity: 0.9, metalness: 0.2, roughness: 0.24 });
    const beaconMaterial = new THREE.MeshStandardMaterial({ color: 0x4bbed0, emissive: 0x1b7180, emissiveIntensity: 0.65, metalness: 0.4, roughness: 0.3 });
    mapOwnedMaterials.push(baseMaterial, terminalMaterial, screenMaterial, beaconMaterial);
    const base = new THREE.CylinderGeometry(0.62, 0.72, 0.2, 16);
    const platform = new THREE.Mesh(base, baseMaterial);
    platform.position.set(discovery.position.x, 0.1, discovery.position.z);
    addMapObject(platform);
    const terminal = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.05, 0.36), terminalMaterial);
    terminal.position.set(discovery.position.x, 0.68, discovery.position.z);
    terminal.userData.mapDiscoveryId = discovery.id;
    addMapObject(terminal);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.32, 0.035), screenMaterial);
    screen.position.set(discovery.position.x, 0.82, discovery.position.z + 0.2);
    screen.userData.mapDiscoveryId = discovery.id;
    addMapObject(screen);
    const beacon = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.045, 7, 28), beaconMaterial);
    beacon.rotation.x = -Math.PI / 2;
    beacon.position.set(discovery.position.x, 0.12, discovery.position.z);
    addMapObject(beacon);
    const light = new THREE.PointLight(0x4bbed0, 0.9, 6, 2);
    light.position.set(discovery.position.x, 1.45, discovery.position.z);
    addMapObject(light);
    const alreadyFound = mapDiscoverySystem.snapshot().found > 0;
    if (alreadyFound) {
      screenMaterial.color.setHex(0x4c9b73);
      screenMaterial.emissive.setHex(0x173d2a);
      beaconMaterial.color.setHex(0x4c9b73);
      beaconMaterial.emissive.setHex(0x173d2a);
      light.color.setHex(0x4c9b73);
      light.intensity = 0.3;
    }
    mapDiscoveryObjects.set(discovery.id, { platform, terminal, screen, beacon, light, screenMaterial, beaconMaterial });
  }

  function buildMapControlConsole() {
    const control = mapControlSystem?.control;
    if (!control) return;
    const housingMaterial = new THREE.MeshStandardMaterial({ color: 0x263236, metalness: 0.7, roughness: 0.46 });
    const panelMaterial = new THREE.MeshStandardMaterial({ color: 0x465256, metalness: 0.62, roughness: 0.36 });
    const statusMaterial = new THREE.MeshStandardMaterial({ color: 0xd18b42, emissive: 0x6a3c12, emissiveIntensity: 0.55, metalness: 0.42, roughness: 0.3 });
    const leverMaterial = new THREE.MeshStandardMaterial({ color: 0xa6b3ad, metalness: 0.84, roughness: 0.24 });
    mapOwnedMaterials.push(housingMaterial, panelMaterial, statusMaterial, leverMaterial);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.2, 0.42), housingMaterial);
    housing.position.set(control.position.x, 0.62, control.position.z);
    addMapObject(housing);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.3, 0.035), panelMaterial);
    panel.position.set(control.position.x, 0.9, control.position.z + 0.23);
    addMapObject(panel);
    const indicator = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.045), statusMaterial);
    indicator.position.set(control.position.x, 0.9, control.position.z + 0.255);
    addMapObject(indicator);
    const lever = new THREE.Group();
    lever.position.set(control.position.x, 0.42, control.position.z + 0.26);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.42, 8), leverMaterial);
    shaft.position.y = 0.18;
    lever.add(shaft);
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), statusMaterial);
    handle.position.set(0, 0.39, 0);
    lever.add(handle);
    addMapObject(lever);
    const light = new THREE.PointLight(0xd18b42, 0.25, 7, 2);
    light.position.set(control.position.x, 1.5, control.position.z + 0.4);
    addMapObject(light);
    mapControlObjects.set(control.id, { housing, panel, indicator, lever, light, statusMaterial });
  }

  function interactMapControl(id) {
    const result = mapControlSystem?.toggle(id);
    if (!result) return false;
    const visual = mapControlObjects.get(result.id);
    if (visual) {
      visual.lever.rotation.z = result.active ? -0.42 : 0;
      visual.statusMaterial.color.setHex(result.active ? 0x66d69b : 0xd18b42);
      visual.statusMaterial.emissive.setHex(result.active ? 0x174f32 : 0x6a3c12);
      visual.statusMaterial.emissiveIntensity = result.active ? 1.1 : 0.55;
      visual.light.color.setHex(result.active ? 0x66d69b : 0xd18b42);
      visual.light.intensity = result.active ? 1.45 : 0.25;
    }
    $('aim-status').textContent = result.title + ' · ' + (result.active ? 'ACTIVE' : 'STANDBY');
    combatFeed.announce(result.title, result.effect + ' · ' + (result.active ? 'ACTIVE' : 'STANDBY'), result.active ? 'success' : 'neutral', 4);
    audioSystem.play('ui-select', { intensity: .7 });
    if (matchActive) replayRecorder.event('environment-control', { id: result.id, active: result.active });
    nearestMapControl = null;
    updateMapDiscoveryPrompt();
    return true;
  }

  function updateMapDiscoveryPrompt() {
    const prompt = $('map-intel-interaction');
    if (!prompt) return;
    const message = nearestMapControl ? 'E / X  ·  ' + (nearestMapControl.active ? 'DEACTIVATE ' : 'ACTIVATE ') + nearestMapControl.name : nearestMapDiscovery ? 'E / X  ·  RECOVER ' + nearestMapDiscovery.name : '';
    if (message !== lastMapDiscoveryPrompt) {
      lastMapDiscoveryPrompt = message;
      prompt.textContent = message;
      prompt.classList.toggle('visible', Boolean(message));
    }
  }

  function collectMapDiscovery(id) {
    const discovery = mapDiscoverySystem?.discovery;
    if (!discovery || discovery.id !== id || mapDiscoverySystem.snapshot().found) return false;
    const save = loadSave();
    save.profile.mapIntelFound = normalizeMapDiscoveries([...(save.profile.mapIntelFound || []), discovery.id]);
    if (!writeSave(save)) {
      $('aim-status').textContent = 'SAVE UNAVAILABLE · MAP INTEL NOT RECORDED';
      combatFeed.announce('MAP INTEL NOT SAVED', 'Storage is unavailable. The discovery remains available to recover.', 'warning', 4);
      return false;
    }
    const found = mapDiscoverySystem.collect(id);
    if (!found) return false;
    const visual = mapDiscoveryObjects.get(found.id);
    if (visual) {
      visual.screenMaterial.color.setHex(0x4c9b73);
      visual.screenMaterial.emissive.setHex(0x173d2a);
      visual.beaconMaterial.color.setHex(0x4c9b73);
      visual.beaconMaterial.emissive.setHex(0x173d2a);
      visual.light.color.setHex(0x4c9b73);
      visual.light.intensity = 0.3;
    }
    const snapshot = mapDiscoverySystem.snapshot();
    $('aim-status').textContent = 'MAP INTEL RECOVERED · ' + found.title;
    combatFeed.push('MAP INTEL RECOVERED', found.name + ' · ' + snapshot.found + '/1 FILE RECOVERED', 'success', 6);
    combatFeed.announce(found.title, found.text, 'success', 6);
    audioSystem.play('purchase-confirm', { intensity: .75 });
    nearestMapDiscovery = null;
    updateMapDiscoveryPrompt();
    return true;
  }

  function clearEnvironmentalDestruction() {
    for (const prop of destructibleProps.values()) { scene.remove(prop.mesh); prop.mesh.geometry.dispose(); prop.material.dispose(); const index = world.colliders.indexOf(prop.collider); if (index >= 0) world.colliders.splice(index, 1); }
    destructibleProps.clear(); environmentDamageSystem = new EnvironmentalDamageSystem();
    for (const debris of environmentalDebris) { scene.remove(debris.mesh); debris.mesh.geometry.dispose(); debris.mesh.material.dispose(); }
    environmentalDebris.length = 0;
  }

  function createDestructibleProps() {
    clearEnvironmentalDestruction();
    if (activeMode === 'training') return;
    const offset = (activeMap.id.length % 3) - 1;
    const definitions = [
      { id: 'supply-crate', type: 'crate', position: [-6 + offset, .72, -8], size: [1.35, 1.35, 1.35], color: 0x66704b },
      { id: 'glass-screen', type: 'glass', position: [7 - offset, 1.45, -10], size: [2.6, 2.45, .14], color: 0x6db8c6 },
      { id: 'ceiling-fixture', type: 'light', position: [12 + offset, 2.8, 5], size: [.8, .32, .8], color: 0x9aab9f },
      { id: 'field-barrier', type: 'barrier', position: [-14 - offset, .78, 8], size: [3.4, 1.55, .72], color: 0x777d73 },
    ];
    for (const definition of definitions) {
      const material = new THREE.MeshStandardMaterial({ color: definition.color, roughness: definition.type === 'glass' ? .18 : .76, metalness: definition.type === 'light' ? .62 : .18, transparent: definition.type === 'glass', opacity: definition.type === 'glass' ? .62 : 1 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...definition.size), material); mesh.position.set(...definition.position); mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.destructibleId = definition.id; scene.add(mesh);
      world.addStaticMesh(mesh);
      const collider = world.colliders[world.colliders.length - 1];
      environmentDamageSystem.register(definition.id, definition.type);
      destructibleProps.set(definition.id, { ...definition, mesh, material, collider, originalColor: material.color.clone() });
    }
    if (aiSystem) aiSystem.navigation = new AINavigationGrid(world.colliders);
  }

  function spawnEnvironmentalDebris(prop, count) {
    for (let i = 0; i < count; i++) {
      if (environmentalDebris.length >= 40) { const old = environmentalDebris.shift(); scene.remove(old.mesh); old.mesh.geometry.dispose(); old.mesh.material.dispose(); }
      const size = .09 + (i % 4) * .035;
      const material = new THREE.MeshStandardMaterial({ color: prop.material.color, roughness: .8, metalness: .15 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), material); mesh.position.copy(prop.mesh.position); scene.add(mesh);
      const velocity = new THREE.Vector3(Math.sin(i * 7.1) * (1.2 + i % 3), 1.5 + (i % 5) * .35, Math.cos(i * 4.7) * (1.1 + i % 4));
      environmentalDebris.push({ mesh, velocity, life: 1.8 + (i % 4) * .2 });
    }
  }

  function damageEnvironmentalProp(id, shot, distance) {
    const prop = destructibleProps.get(id); if (!prop) return false;
    if (shot.id === 'closeout-blade' && distance > 3.5) return true;
    const damage = ({ 'ion-sidearm': 34, 'vanguard-burst': 31, 'vector-pulse': 24, 'breaker-shot': 48, 'longwatch-dmr': 56, 'sentinel-rail': 70, 'closeout-blade': 55 })[shot.id] || 28;
    const result = environmentDamageSystem.applyDamage(id, damage); if (!result.applied) return true;
    const state = result.state;
    if (result.destroyed) {
      prop.mesh.visible = false; const index = world.colliders.indexOf(prop.collider); if (index >= 0) world.colliders.splice(index, 1);
      if (aiSystem) aiSystem.navigation = new AINavigationGrid(world.colliders);
      const debrisCount = ({ crate: 9, glass: 14, light: 7, barrier: 12 })[prop.type] || 8; spawnEnvironmentalDebris(prop, debrisCount);
      audioSystem.play(prop.type === 'glass' ? 'glass-break' : prop.type === 'light' ? 'metal-break' : 'prop-break', { intensity: .9 });
      replayRecorder.event('environment-destroyed', { id, type: prop.type });
      combatFeed.announce('ENVIRONMENTAL PROP DESTROYED', prop.type.toUpperCase().replaceAll('-', ' '), 'info', 2.5);
    } else {
      const tint = state.damageStage === 2 ? 0x4c3530 : state.damageStage === 1 ? 0x77624a : 0x9a9a8a;
      const damageRatio = 1 - state.health / state.maxHealth;
      prop.material.color.copy(prop.originalColor).lerp(new THREE.Color(tint), Math.min(.58, .12 + damageRatio * .46));
      if (prop.material.emissive) { prop.material.emissive.setHex(0x351c15); prop.material.emissiveIntensity = damageRatio * .22; }
      if (prop.type === 'glass') prop.material.opacity = Math.max(.12, .62 - damageRatio * .35);
      audioSystem.play('prop-damaged', { intensity: .45 });
    }
    return true;
  }

  function updateEnvironmentalDebris(dt) {
    for (let i = environmentalDebris.length - 1; i >= 0; i--) {
      const debris = environmentalDebris[i]; debris.life -= dt; debris.velocity.y -= 7.5 * dt; debris.mesh.position.addScaledVector(debris.velocity, dt); debris.mesh.rotation.x += dt * 3; debris.mesh.rotation.z += dt * 2.4;
      if (debris.life <= 0) { scene.remove(debris.mesh); debris.mesh.geometry.dispose(); debris.mesh.material.dispose(); environmentalDebris.splice(i, 1); }
    }
  }

  function clearWeatherVisuals() {
    if (weatherParticles) { scene.remove(weatherParticles); weatherParticles.geometry.dispose(); weatherParticles.material.dispose(); weatherParticles = null; weatherParticlePositions = null; }
    for (const cloud of weatherClouds) { scene.remove(cloud); cloud.geometry.dispose(); } weatherClouds = []; weatherCloudMaterial?.dispose(); weatherCloudMaterial = null;
    for (const puddle of weatherPuddles) { scene.remove(puddle); puddle.geometry.dispose(); } weatherPuddles = []; weatherPuddleMaterial?.dispose(); weatherPuddleMaterial = null;
    weatherSystem = null; weatherMaterialBaselines.clear(); weatherAudioClock = 0; scene.fog = weatherBaseFog; sun.intensity = weatherBaseSunIntensity; ambientLight.intensity = weatherBaseAmbientIntensity;
  }

  function buildWeatherVisuals(mapId = activeMap.id) {
    const settings = getGraphicsSettings();
    weatherSystem = new DynamicWeatherSystem({ mapId, seed: String(mapId) + '-' + (loadSave().profile.matchesPlayed || 0), enabled: settings.weatherEffects, intensity: settings.weatherIntensity });
    weatherMaterialBaselines.clear();
    if (weatherSystem.profile.length < 2) return;
    const count = 520; weatherParticlePositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { weatherParticlePositions[i * 3] = (Math.sin(i * 12.9898) * .5 + .5) * 42 - 21; weatherParticlePositions[i * 3 + 1] = 3 + (i % 31) * .72; weatherParticlePositions[i * 3 + 2] = (Math.sin(i * 7.233) * .5 + .5) * 42 - 21; }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(weatherParticlePositions, 3));
    const material = new THREE.PointsMaterial({ color: 0xa8c9dc, size: .055, transparent: true, opacity: .35, depthWrite: false, sizeAttenuation: true });
    weatherParticles = new THREE.Points(geometry, material); weatherParticles.frustumCulled = false; scene.add(weatherParticles);
    weatherCloudMaterial = new THREE.MeshStandardMaterial({ color: 0x89949a, roughness: 1, transparent: true, opacity: 0, depthWrite: false });
    for (let i = 0; i < 4; i++) { const cloud = new THREE.Mesh(new THREE.SphereGeometry(4, 8, 6), weatherCloudMaterial); cloud.scale.set(3.4 + i * .35, .28, 1.8 + (i % 2) * .4); cloud.position.set(-20 + i * 13, 23 + (i % 2) * 2, -18 + i * 11); cloud.castShadow = false; cloud.receiveShadow = false; weatherClouds.push(cloud); scene.add(cloud); }
    weatherPuddleMaterial = new THREE.MeshStandardMaterial({ color: 0x2c424a, roughness: .1, metalness: .58, transparent: true, opacity: 0, depthWrite: false });
    for (const [x, z, scale] of [[-15, -7, 1.1], [-5, 13, .8], [9, -13, 1.25], [17, 8, .95], [1, 4, .75]]) { const puddle = new THREE.Mesh(new THREE.CircleGeometry(1.45, 20), weatherPuddleMaterial); puddle.rotation.x = -Math.PI / 2; puddle.position.set(x, .045, z); puddle.scale.set(scale, scale * .72, 1); weatherPuddles.push(puddle); scene.add(puddle); }
    for (const item of mapOwnedMaterials) if (item?.isMaterial && !weatherMaterialBaselines.has(item.uuid)) weatherMaterialBaselines.set(item.uuid, { material: item, roughness: item.roughness, metalness: item.metalness });
  }

  function updateWeatherVisuals(dt) {
    if (!weatherSystem) return;
    const settings = getGraphicsSettings(); weatherSystem.setEnabled(settings.weatherEffects); weatherSystem.setIntensity(settings.weatherIntensity);
    const weather = weatherSystem.update(dt);
    const waveState = activeMode === 'zombies' ? zombieWaves.snapshot() : null;
    const nearbyThreats = activeMode === 'zombies' ? Math.min(1, ((waveState?.active || 0) + (waveState?.pending || 0)) / 12) : 0;
    const weatherThreat = weather.type === 'thunderstorm' ? .28 : weather.type === 'heavy-rain' ? .18 : weather.type === 'rain' ? .1 : 0;
    audioSystem.setAdaptiveState({ intensity: Math.max(nearbyThreats, weatherThreat), weather: weather.type, precipitation: weather.precipitation, wave: waveState?.wave || 0, boss: Boolean(zombieSectorBossSpawned) });
    const rainTypes = ['rain', 'heavy-rain', 'thunderstorm'];
    const hasRain = rainTypes.includes(weather.current) || rainTypes.includes(weather.target);
    const hasSnow = weather.current === 'snow' || weather.target === 'snow';
    const rain = hasRain && (!hasSnow || weather.blend < .5) && weather.precipitation > .02;
    const snow = hasSnow && (!hasRain || weather.blend >= .5) && weather.precipitation > .02;
    if (weatherParticles) {
      weatherParticles.visible = weather.enabled && settings.weatherEffects && weather.intensity > 0 && (rain || snow);
      weatherParticles.material.color.setHex(snow ? 0xf2f5ff : 0xa8c9dc); weatherParticles.material.size = snow ? .11 : .055; weatherParticles.material.opacity = Math.min(.75, weather.precipitation * .65);
      if (weatherParticles.visible) {
        const fall = snow ? 2.2 : weather.type === 'heavy-rain' || weather.type === 'thunderstorm' ? 22 : 14;
        for (let i = 0; i < weatherParticlePositions.length; i += 3) {
          weatherParticlePositions[i + 1] -= fall * dt;
          if (snow) weatherParticlePositions[i] += Math.sin(weatherSystem.elapsed + i) * .35 * dt;
          if (weatherParticlePositions[i + 1] < .15) { weatherParticlePositions[i] = player.position.x + Math.sin(i * .017) * 20; weatherParticlePositions[i + 1] = 16 + (i % 9); weatherParticlePositions[i + 2] = player.position.z + Math.cos(i * .013) * 20; }
        }
        weatherParticles.geometry.attributes.position.needsUpdate = true;
      }
    }
    const cloudiness = weather.cloudiness || 0;
    if (weatherCloudMaterial) { weatherCloudMaterial.opacity = Math.min(.62, cloudiness * .7); for (const cloud of weatherClouds) { cloud.visible = cloudiness > .04; cloud.position.x += dt * .32; if (cloud.position.x > 25) cloud.position.x = -25; } }
    if (weatherPuddleMaterial) { weatherPuddleMaterial.opacity = Math.min(.48, weather.wetness * .48); for (const puddle of weatherPuddles) puddle.visible = weather.wetness > .06; }
    sun.intensity = weatherBaseSunIntensity * (1 - cloudiness); ambientLight.intensity = weatherBaseAmbientIntensity * (1 - cloudiness * .35);
    if (weather.fog > 0) { if (!weatherFog) weatherFog = new THREE.FogExp2(0x8999a1, weather.fog); weatherFog.density = weather.fog; scene.fog = weatherFog; } else scene.fog = weatherBaseFog;
    for (const baseline of weatherMaterialBaselines.values()) { baseline.material.roughness = Math.max(.08, baseline.roughness - weather.wetness * .55); baseline.material.metalness = Math.min(1, baseline.metalness + weather.wetness * .18); }
    weatherAudioClock += dt;
    if (weather.enabled && weather.intensity > 0 && rain && weatherAudioClock >= 4.5) { audioSystem.play('rain-ambience', { intensity: .2 + weather.precipitation * .25 }); weatherAudioClock = 0; }
    else if (weather.enabled && weather.intensity > 0 && (weather.type === 'clouds' || weather.type === 'fog' || snow)) { if (weatherAudioClock >= 8) { audioSystem.play('wind-ambience', { intensity: .12 + weather.intensity * .08 }); weatherAudioClock = 0; } }
    if (weather.lightning) { sun.intensity = 4.2; audioSystem.play('thunder-roll', { intensity: .9 }); }
  }

  function buildMapGeometry(mapId = 'training', { includeMapIntel = true } = {}) {
    clearWeatherVisuals();
    for (const object of mapObjects) { scene.remove(object); object.traverse?.(child => child.geometry?.dispose()); }
    for (const material of mapOwnedMaterials) material.dispose?.();
    zombieDoorMeshes.clear(); zombieDoorColliders.clear(); zombieBarricadeObjects.clear(); zombieBarricadeColliders.clear(); zombieStationObjects.length = 0; zombieSecretObjects.clear(); zombieSectorObjects.clear(); zombieObjectiveObjects.clear(); zombieCampaignArchiveObject = null;
    mapDiscoveryObjects.clear(); mapControlObjects.clear(); nearestMapDiscovery = null; nearestMapControl = null; lastMapDiscoveryPrompt = '';
    mapOwnedMaterials.length = 0;
    mapObjects.length = 0;
    world.colliders.length = 0;
    activeFloorMaterial?.dispose();
    activeMap = getMapDefinition(mapId);
    mapDiscoverySystem = includeMapIntel ? new MapDiscoverySystem(activeMap.id, loadSave().profile.mapIntelFound) : null;
    mapControlSystem = includeMapIntel ? new MapControlSystem(activeMap.id) : null;
    activeFloorMaterial = floorMaterial.clone();
    activeFloorMaterial.color.setHex(activeMap.groundColor);
    block([0,-0.5,0],[64,1,64],activeFloorMaterial);
    block([0,2.8,-31.5],[64,5.6,1],darkConcrete);
    block([0,2.8,31.5],[64,5.6,1],darkConcrete);
    block([-31.5,2.8,0],[1,5.6,64],darkConcrete);
    block([31.5,2.8,0],[1,5.6,64],darkConcrete);
    if (activeMap.id === 'training') {
      const pieces=[
        [-20,1.55,-9,8,3.1,12,'olive'],[-20,1.55,10,8,3.1,10,'steel'],[20,1.55,-13,8,3.1,14,'steel'],[20,1.55,8,8,3.1,12,'olive'],
        [-8,.75,8,5.5,1.5,1.1,'sandbag'],[8,.75,5,5.5,1.5,1.1,'sandbag'],[-10,.65,-3,4,1.3,1,'concrete'],[10,.65,-7,4,1.3,1,'concrete'],
        [-7,1.2,-15,7,2.4,1,'olive'],[7,1.2,-15,7,2.4,1,'olive'],[0,.7,-22,9,1.4,1,'sandbag'],
        [-14,.55,17,3.2,1.1,2.2,'steel'],[14,.55,18,3.2,1.1,2.2,'steel'],[-14,.5,-20,2.4,1,2.4,'sandbag'],[14,.5,-20,2.4,1,2.4,'sandbag']
      ];
      const mats={concrete,darkConcrete,olive,steel,sandbag};
      for(const [x,y,z,w,h,d,m] of pieces) block([x,y,z],[w,h,d],mats[m]);
      for(const x of [-12,-4,4,12]) {
        block([x,1.9,-29.8],[1.4,3.4,.22],steel,{collision:false});
        block([x,2.15,-29.65],[.72,.72,.12],orange,{collision:false});
      }
      for(const z of [13,10,7,4,1,-2,-5,-8,-11,-14,-17,-20]) {
        const stripe=new THREE.Mesh(new THREE.BoxGeometry(.055,.018,.72),orange);
        stripe.position.set(0,.012,z);stripe.receiveShadow=true;addMapObject(stripe);
      }
    } else {
      const mats={concrete,darkConcrete,olive,steel,sandbag};
      for(const [x,z,w,d,h,m] of activeMap.cover) block([x,h/2,z],[w,h,d],mats[m]||concrete);
      const landmark=(x,y,z,w,h,d,m=steel,collision=false)=>block([x,y,z],[w,h,d],m,{collision});
      if(activeMap.id==='dustline'){
        landmark(-23,3.2,-8,2,6.4,2); landmark(-23,6.6,-8,8,.3,8,orange,false); landmark(0,2.7,25,14,.3,7,sandbag,false);
      } else if(activeMap.id==='floodgate'){
        const water=new THREE.Mesh(new THREE.PlaneGeometry(12,56),new THREE.MeshStandardMaterial({color:0x245d68,roughness:.22,metalness:.28,transparent:true,opacity:.82}));
        mapOwnedMaterials.push(water.material); water.rotation.x=-Math.PI/2; water.position.y=.025; addMapObject(water);
        for(const z of [-17,17]){landmark(-7,1.5,z,1.2,3,24);landmark(7,1.5,z,1.2,3,24);} landmark(0,3.1,0,16,.5,5,concrete,false);
      } else if(activeMap.id==='blacksite'){
        landmark(0,2.2,0,12,4.4,10,darkConcrete,false); landmark(0,4.7,0,7,.6,6,orange,false);
        landmark(-27,2.5,0,2,5,16,steel,false); landmark(27,2.5,0,2,5,16,steel,false);
      } else if(activeMap.id==='foundry'){
        for(const x of [-25,25]){landmark(x,6,-8,3,12,3,darkConcrete,false);landmark(x,12.2,-8,4,.35,4,orange,false);}
        landmark(0,3.5,0,9,7,8,steel,false); landmark(0,7.2,0,10,.4,9,orange,false);
      } else if(activeMap.id==='overpass'){
        landmark(0,4.2,0,18,.7,9,darkConcrete,false);
        for(const x of [-8,8])for(const z of [-3,3])landmark(x,2,z,1,4,1);
      } else if(activeMap.id==='quarry'){
        landmark(-27,1.5,0,4,3,54,sandbag); landmark(27,1.5,0,4,3,54,sandbag);
        landmark(0,3,-25,10,6,2,olive,false); landmark(0,3,25,10,6,2,olive,false);
      } else if(activeMap.id==='harbor'){
        landmark(-25,5,-8,2,10,2,orange,false); landmark(-17,5,-8,2,10,2,orange,false);
        landmark(-21,10,-8,10,.5,1,orange,false); landmark(21,2.4,24,9,4.8,5,steel,false);
      } else if(activeMap.id==='relay'){
        for(const [x,z] of [[-24,-22],[24,-22],[-24,22],[24,22]]){
          const mast=new THREE.Mesh(new THREE.CylinderGeometry(.18,.3,13,8),steel);mast.position.set(x,6.5,z);addMapObject(mast);
          const dish=new THREE.Mesh(new THREE.SphereGeometry(2,12,8,0,Math.PI*2,0,Math.PI/2),orange);dish.position.set(x,12,z);addMapObject(dish);
        }
        landmark(0,2,0,8,4,8,darkConcrete,false);
      } else if(activeMap.id==='observatory'){
        const dome=new THREE.Mesh(new THREE.SphereGeometry(6,20,12,0,Math.PI*2,0,Math.PI/2),steel);dome.position.set(0,0,0);addMapObject(dome);
        landmark(0,.6,0,12,1.2,12,darkConcrete,false); landmark(-24,2.8,0,3,5.6,3,orange,false); landmark(24,2.8,0,3,5.6,3,orange,false);
      } else if(activeMap.id==='scrapyard'){
        for(const [x,z] of [[-24,-23],[24,-23],[-24,23],[24,23]]){landmark(x,.9,z,7,1.8,3,steel);landmark(x+1,1.9,z,3,.5,3,olive,false);}
        landmark(0,3,0,10,6,4,darkConcrete,false); landmark(0,6.2,0,8,.3,3,orange,false);
      }
    }
    // Repeated industrial structure and light fixtures give every arena a consistent scale and visual finish.
    for (const y of [0.42, 5.02]) {
      block([0,y,-30.86],[62,0.12,0.18],environmentTrim,{collision:false});
      block([0,y,30.86],[62,0.12,0.18],environmentTrim,{collision:false});
      block([-30.86,y,0],[0.18,0.12,62],environmentTrim,{collision:false});
      block([30.86,y,0],[0.18,0.12,62],environmentTrim,{collision:false});
    }
    for (const offset of [-24,-12,0,12,24]) {
      for (const side of [-1,1]) {
        block([side*30.78,2.8,offset],[0.2,5.1,0.32],environmentTrim,{collision:false});
        block([offset,2.8,side*30.78],[0.32,5.1,0.2],environmentTrim,{collision:false});
      }
    }
    for (const [x,z,rotation] of [[0,-30.55,0],[0,30.55,0],[-30.55,0,Math.PI/2],[30.55,0,Math.PI/2]]) {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(3.2,0.22,0.42),environmentTrim);
      housing.position.set(x,4.72,z); housing.rotation.y=rotation; addMapObject(housing);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.35,0.08,0.22),environmentLamp);
      lamp.position.set(x,4.58,z); lamp.rotation.y=rotation; addMapObject(lamp);
    }
    const grid=new THREE.GridHelper(64,32,0x829080,0x5d695d);
    mapOwnedMaterials.push(grid.material); grid.position.y=.012;grid.material.transparent=true;grid.material.opacity=.14;addMapObject(grid);
    scene.background.setHex(activeMap.fogColor);
    scene.fog=new THREE.FogExp2(activeMap.fogColor,activeMap.fogDensity); weatherBaseFog = scene.fog;
    sun.position.set(-18,28,activeMap.id==='dustline'?4:14);
    sun.color.setHex(['dustline','quarry'].includes(activeMap.id)?0xffd2a0:activeMap.id==='blacksite'?0x9cb5d8:0xffdfb0);
    if (activeMap.id === 'training') buildTrainingStations();
    else if (includeMapIntel) { buildMapDiscoveryConsole(); buildMapControlConsole(); }
  }
  buildMapGeometry('training');

  function buildZombieArena() {
    buildMapGeometry('blacksite', { includeMapIntel: false });
    const quarantine = new THREE.MeshStandardMaterial({ color: 0x34423f, roughness: 0.86, metalness: 0.18 });
    const hazard = new THREE.MeshStandardMaterial({ color: 0x8e4b27, roughness: 0.7, emissive: 0x351307 });
    mapOwnedMaterials.push(quarantine, hazard);
    block([-15, 1.7, -5], [1.2, 3.4, 23], quarantine);
    block([15, 1.7, -5], [1.2, 3.4, 23], quarantine);
    // Route openings are controlled by the progression gates below.
    for (const x of [-23, 23]) for (const z of [-16, 0, 16]) {
      block([x, 1.4, z], [4.5, 2.8, 5.5], quarantine);
      block([x, 2.9, z], [4.8, .18, 5.8], hazard, { collision: false });
    }
    for (const x of [-10, 10]) {
      const alarm = new THREE.PointLight(0xff5538, 2.1, 17, 2);
      alarm.position.set(x, 4.5, -2);
      addMapObject(alarm);
    }
    const core = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.6, 3.6, 12), quarantine);
    core.position.set(0, 1.8, -4);
    core.castShadow = true;
    addMapObject(core);
    world.addStaticMesh(core);
    for (const gate of ZOMBIE_ROUTE_GATES) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(12, 4.4, .85), hazard);
      mesh.position.set(gate.position.x, 2.2, gate.position.z);
      mesh.castShadow = true; mesh.receiveShadow = true;
      addMapObject(mesh);
      world.addStaticMesh(mesh);
      zombieDoorMeshes.set(gate.id, mesh);
      zombieDoorColliders.set(gate.id, world.colliders[world.colliders.length - 1]);
    }
    const stationSpecs = [
      ...ZOMBIE_WALL_BUYS.map(item => ({ id: item.id, position: item.position, color: 0x7ab4c7 })),
      { id: ZOMBIE_AMMO_STATION.id, position: ZOMBIE_AMMO_STATION.position, color: 0xe6b45d },
    ];
    for (const station of stationSpecs) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(.72, .88, .42, 12), steel);
      base.position.set(station.position.x, .22, station.position.z); base.castShadow = true; addMapObject(base);
      const ringMaterial = new THREE.MeshBasicMaterial({ color: station.color });
      mapOwnedMaterials.push(ringMaterial);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.62, .065, 6, 24), ringMaterial);
      ring.rotation.x = Math.PI / 2; ring.position.set(station.position.x, .48, station.position.z); addMapObject(ring);
      zombieStationObjects.push({ id: station.id, base, ring });
    }
    for (const secret of ZOMBIE_MAP_SECRETS) {
      const cacheMaterial = new THREE.MeshStandardMaterial({ color: 0x91b7a1, emissive: 0x1b4932, emissiveIntensity: 1.1, metalness: .58, roughness: .38 });
      const beaconMaterial = new THREE.MeshBasicMaterial({ color: 0x6dffb0, transparent: true, opacity: .82 });
      mapOwnedMaterials.push(cacheMaterial, beaconMaterial);
      const cache = new THREE.Mesh(new THREE.BoxGeometry(.72, .48, .58), cacheMaterial);
      cache.position.set(secret.position.x, .42, secret.position.z);
      cache.castShadow = true; addMapObject(cache);
      const beacon = new THREE.Mesh(new THREE.TorusGeometry(.62, .045, 6, 20), beaconMaterial);
      beacon.rotation.x = Math.PI / 2; beacon.position.set(secret.position.x, .08, secret.position.z); addMapObject(beacon);
      const light = new THREE.PointLight(0x58e69a, 1.15, 5, 2);
      light.position.set(secret.position.x, 1.1, secret.position.z); addMapObject(light);
      const isLockedSectorSecret = Boolean(secret.routeId);
      cache.visible = !isLockedSectorSecret; beacon.visible = !isLockedSectorSecret; light.visible = !isLockedSectorSecret;
      zombieSecretObjects.set(secret.id, { cache, beacon, light });
    }
    for (const sector of ZOMBIE_MAP_SECTORS) {
      const sectorMaterial = new THREE.MeshStandardMaterial({ color: 0x4a5350, roughness: .78, metalness: .42 });
      const archiveGlow = new THREE.MeshBasicMaterial({ color: 0x78c9b7, transparent: true, opacity: .7 });
      mapOwnedMaterials.push(sectorMaterial, archiveGlow);
      const props = [];
      for (const x of [-9.5, 9.5]) {
        const cabinet = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.5, 1.4), sectorMaterial);
        cabinet.position.set(x, 1.25, -27.7); cabinet.castShadow = true; addMapObject(cabinet); world.addStaticMesh(cabinet); props.push(cabinet);
        for (let y = .55; y <= 2.05; y += .75) {
          const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.35, .09, 1.55), steel);
          shelf.position.set(x, y, -27.7); addMapObject(shelf); world.addStaticMesh(shelf); props.push(shelf);
        }
      }
      const terminal = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.25, .7), steel);
      terminal.position.set(0, .65, -29.1); terminal.castShadow = true; addMapObject(terminal); world.addStaticMesh(terminal); props.push(terminal);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(1.55, .68, .08), archiveGlow);
      screen.position.set(0, 1.45, -29.48); addMapObject(screen); props.push(screen);
      const archiveBeaconMaterial = new THREE.MeshBasicMaterial({ color: 0x64d8c2, transparent: true, opacity: .78 });
      mapOwnedMaterials.push(archiveBeaconMaterial);
      const archiveBeacon = new THREE.Mesh(new THREE.TorusGeometry(1.25, .065, 7, 32), archiveBeaconMaterial);
      archiveBeacon.rotation.x = Math.PI / 2; archiveBeacon.position.set(0, .1, -29.1); addMapObject(archiveBeacon); props.push(archiveBeacon);
      if (sector.id === 'records-annex') zombieCampaignArchiveObject = { base: terminal, screen, beacon: archiveBeacon };
      const lamp = new THREE.PointLight(0x62c9b5, 1.35, 13, 2);
      lamp.position.set(0, 3.8, -26.7); addMapObject(lamp); props.push(lamp);
      for (const object of props) object.visible = false;
      const encounter = ZOMBIE_SECTOR_ENCOUNTERS.find(item => item.sectorId === sector.id);
      let hazardVisual = null;
      if (encounter) {
        const gasMaterial = new THREE.MeshBasicMaterial({ color: 0x74d99a, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false });
        const hazardRingMaterial = new THREE.MeshBasicMaterial({ color: 0x9bffad, transparent: true, opacity: .62 });
        mapOwnedMaterials.push(gasMaterial, hazardRingMaterial);
        const gas = new THREE.Mesh(new THREE.CircleGeometry(encounter.hazard.radius, 32), gasMaterial);
        gas.rotation.x = -Math.PI / 2; gas.position.set(encounter.hazard.center.x, .055, encounter.hazard.center.z); addMapObject(gas);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(encounter.hazard.radius, .12, 7, 40), hazardRingMaterial);
        ring.rotation.x = Math.PI / 2; ring.position.set(encounter.hazard.center.x, .12, encounter.hazard.center.z); addMapObject(ring);
        const warningLamp = new THREE.PointLight(0x74ff9c, 1.5, 10, 2);
        warningLamp.position.set(encounter.hazard.center.x, 2.5, encounter.hazard.center.z); addMapObject(warningLamp);
        for (const object of [gas, ring, warningLamp]) object.visible = false;
        hazardVisual = { gas, ring, warningLamp };
      }
      const recoveryBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, .9, .65), steel);
    recoveryBase.position.set(-5.2, .65, -25.2); recoveryBase.castShadow = true; addMapObject(recoveryBase);
    const recoveryScreenMaterial = new THREE.MeshBasicMaterial({ color: 0x5d6970 }); mapOwnedMaterials.push(recoveryScreenMaterial);
    const recoveryScreen = new THREE.Mesh(new THREE.BoxGeometry(1.05, .48, .06), recoveryScreenMaterial);
    recoveryScreen.position.set(-5.2, 1.35, -25.56); addMapObject(recoveryScreen);
    const recoveryBeaconMaterial = new THREE.MeshBasicMaterial({ color: 0x75838a }); mapOwnedMaterials.push(recoveryBeaconMaterial);
    const recoveryBeacon = new THREE.Mesh(new THREE.TorusGeometry(.72, .05, 6, 24), recoveryBeaconMaterial);
    recoveryBeacon.rotation.x = Math.PI / 2; recoveryBeacon.position.set(-5.2, .08, -25.2); addMapObject(recoveryBeacon);
    zombieRecoveryObject = { base: recoveryBase, screen: recoveryScreen, beacon: recoveryBeacon };
    const operationBoardBase = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.15, .7), steel);
    operationBoardBase.position.set(7.2, .72, -25.2); operationBoardBase.castShadow = true; addMapObject(operationBoardBase);
    const operationBoardScreenMaterial = new THREE.MeshBasicMaterial({ color: 0x6c9caa, emissive: 0x214956 });
    mapOwnedMaterials.push(operationBoardScreenMaterial);
    const operationBoardScreen = new THREE.Mesh(new THREE.BoxGeometry(1.34, .72, .06), operationBoardScreenMaterial);
    operationBoardScreen.position.set(7.2, 1.38, -25.58); addMapObject(operationBoardScreen);
    const operationBoardBeaconMaterial = new THREE.MeshBasicMaterial({ color: 0x6c9caa });
    mapOwnedMaterials.push(operationBoardBeaconMaterial);
    const operationBoardBeacon = new THREE.Mesh(new THREE.TorusGeometry(.82, .055, 6, 24), operationBoardBeaconMaterial);
    operationBoardBeacon.rotation.x = Math.PI / 2; operationBoardBeacon.position.set(7.2, .08, -25.2); addMapObject(operationBoardBeacon);
    zombieOperationBoardObject = { base: operationBoardBase, screen: operationBoardScreen, beacon: operationBoardBeacon };
    const surgeBase = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.2, .38, 16), steel);
    surgeBase.position.set(ZOMBIE_ANNEX_SURGE.hazardCenter.x, .22, ZOMBIE_ANNEX_SURGE.hazardCenter.z); addMapObject(surgeBase);
    const surgeRingMaterial = new THREE.MeshBasicMaterial({ color: 0x8c9b86, transparent: true, opacity: .78 });
    const surgeBeaconMaterial = new THREE.MeshBasicMaterial({ color: 0x8c9b86, transparent: true, opacity: .72 });
    mapOwnedMaterials.push(surgeRingMaterial, surgeBeaconMaterial);
    const surgeRing = new THREE.Mesh(new THREE.TorusGeometry(ZOMBIE_ANNEX_SURGE.hazardRadius, .12, 8, 48), surgeRingMaterial);
    surgeRing.rotation.x = Math.PI / 2; surgeRing.position.set(ZOMBIE_ANNEX_SURGE.hazardCenter.x, .09, ZOMBIE_ANNEX_SURGE.hazardCenter.z); addMapObject(surgeRing);
    const surgeBeacon = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 3.2, 8), surgeBeaconMaterial);
    surgeBeacon.position.set(ZOMBIE_ANNEX_SURGE.hazardCenter.x, 1.8, ZOMBIE_ANNEX_SURGE.hazardCenter.z); addMapObject(surgeBeacon);
    const surgeLight = new THREE.PointLight(0x8c9b86, .2, 11, 2);
    surgeLight.position.set(ZOMBIE_ANNEX_SURGE.hazardCenter.x, 2.2, ZOMBIE_ANNEX_SURGE.hazardCenter.z); addMapObject(surgeLight);
    zombieSurgeVisual = { ring: surgeRing, beacon: surgeBeacon, light: surgeLight };
    for (const objective of ZOMBIE_SECTOR_OBJECTIVES) {
        const terminalMaterial = new THREE.MeshStandardMaterial({ color: 0x334d50, roughness: .42, metalness: .72, emissive: 0x102a2b });
        const screenMaterial = new THREE.MeshBasicMaterial({ color: 0x64d8c2, emissive: 0x237e70 });
        mapOwnedMaterials.push(terminalMaterial, screenMaterial);
        const terminal = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.55, .72), terminalMaterial);
        terminal.position.set(objective.position.x, .78, objective.position.z); terminal.castShadow = true; addMapObject(terminal); props.push(terminal);
        const screen = new THREE.Mesh(new THREE.BoxGeometry(.86, .48, .06), screenMaterial);
        screen.position.set(objective.position.x, 1.05, objective.position.z + .39); addMapObject(screen); props.push(screen);
        const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x64d8c2, transparent: true, opacity: .88 });
        mapOwnedMaterials.push(ringMaterial);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(.82, .055, 6, 24), ringMaterial);
        ring.rotation.x = Math.PI / 2; ring.position.set(objective.position.x, .09, objective.position.z); addMapObject(ring); props.push(ring);
        for (const object of [terminal, screen, ring]) object.visible = false;
        zombieObjectiveObjects.set(objective.id, { terminal, screen, ring, objective });
      }
      zombieSectorObjects.set(sector.id, { props, name: sector.name, hazardVisual });
    }
    for (const barricade of ZOMBIE_BARRICADES) refreshZombieBarricadeVisual(barricade.id, 2, false);
    activeMap.name = 'QUARANTINE YARD';
    scene.background.setHex(0x111a1a);
    scene.fog = new THREE.FogExp2(0x111a1a, 0.018); weatherBaseFog = scene.fog;
    sun.color.setHex(0x9db8b1);
    sun.intensity = 1.25;
    zombieArenaBuilt = true;
  }

  const player = await world.addPlayer({
    camera, canvas, feet: [activeMap.blueSpawn.x, activeMap.blueSpawn.y, activeMap.blueSpawn.z], height: 1.8, radius: 0.32,
    view: 'first', speed: 5.2, runSpeed: 8, jumpSpeed: 6.25,
    sensitivity: 0.0022, touch: false, lockPointer: true, keyboardBindings: getKeyboardBindings(),
  });
  player.lookSensitivityMultiplier = getAccessibilitySettings().reducedCameraMotion ? 0.65 : 1;
  const unsubscribeAccessibility = onAccessibilitySettingsChange(settings => { player.lookSensitivityMultiplier = settings.reducedCameraMotion ? 0.65 : 1; });
  const basePlayerSpeed = player.walkSpeed;
  const basePlayerRunSpeed = player.runSpeed;
  const replayRecorder = new MatchReplayRecorder();
  let replayPlayback = null;


  // Free-For-All runtime state. AI is instantiated only for an FFA deployment.
  let activeMode = 'training';
  let aiSystem = null;
  const aiObjectiveCoordinator = new AIObjectiveCoordinator();
  let objectiveSystem = null;
  let searchDestroy = null;
  let gunGame = null;
  let playerAlive = true;
  let roundIntermission = 0;
  let lastRoundHud = 0;
  let lastObjectiveTargetId = null;
  const objectiveMarkerGroup = new THREE.Group();
  const objectiveMarkers = new Map();
  const objectiveTagMeshes = new Map();
  scene.add(objectiveMarkerGroup);
  const enemies = new Map();
  const zombies = new Map();
  let zombieWaves = null;
  let zombieMatchModifier = getZombieMatchModifier('standard');
  let zombieProgression = null;
  let zombieMatchKills = 0;
  let zombieElapsed = 0;
  let zombieAttackGrace = 0;
  let zombieBarricadeDamageGrace = 0;
  let zombieSectorHazardCooldown = 0;
  let zombieSpecialKills = 0;
  let zombieBossesDefeated = 0;
  let zombieRunChallenges = [];
  let zombieChallengeHudKey = '';
  let zombieChallengeXP = 0;
  let zombieChallengesCompleted = 0;
  let zombieBossWarning = '';
  let zombieBossWarningRemaining = 0;
  let zombieHudRefreshRemaining = 0;
  const botRecords = new Map();
  const respawnTimers = new Map();
  const playerSpawn = new THREE.Vector3(activeMap.blueSpawn.x, activeMap.blueSpawn.y, activeMap.blueSpawn.z);
  let searchSites = activeMap.searchSites.map(site => ({ ...site }));
  let enemySpawns = activeMap.rivals.slice(0, 5);
  const enemyMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x8c4b3c, roughness: 0.7, metalness: 0.28, emissive: 0x210804 }),
    new THREE.MeshStandardMaterial({ color: 0x596c78, roughness: 0.68, metalness: 0.34, emissive: 0x07131a }),
    new THREE.MeshStandardMaterial({ color: 0x77704d, roughness: 0.78, metalness: 0.2, emissive: 0x191405 }),
    new THREE.MeshStandardMaterial({ color: 0x5d6258, roughness: 0.8, metalness: 0.25, emissive: 0x0c100a }),
  ];
  const enemyAccent = new THREE.MeshStandardMaterial({ color: 0xff813d, emissive: 0x8b2d08, emissiveIntensity: 1.4, metalness: 0.35, roughness: 0.4 });
  const zombieSkin = new THREE.MeshStandardMaterial({ color: 0x718477, roughness: 0.94, metalness: 0.02 });
  const zombieCloth = new THREE.MeshStandardMaterial({ color: 0x283733, roughness: 0.96 });
  const zombieEyes = new THREE.MeshBasicMaterial({ color: 0xff6a43 });
  const zombieRunnerAccent = new THREE.MeshStandardMaterial({ color: 0xd68b36, emissive: 0x6b2e08, emissiveIntensity: 0.9, metalness: 0.18, roughness: 0.55 });
  const zombieBruteAccent = new THREE.MeshStandardMaterial({ color: 0x394b4a, emissive: 0x101d1b, emissiveIntensity: 0.65, metalness: 0.68, roughness: 0.42 });
  const zombieScreamerAccent = new THREE.MeshStandardMaterial({ color: 0x4b9d9c, emissive: 0x145e63, emissiveIntensity: 1.5, metalness: 0.32, roughness: 0.4 });
  const zombieBossAccent = new THREE.MeshStandardMaterial({ color: 0x633c37, emissive: 0x9c2f1f, emissiveIntensity: 1.25, metalness: 0.52, roughness: 0.38 });
  const zombieTelegraphMaterial = new THREE.MeshBasicMaterial({ color: 0xffa34d, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false });
  const zombieBoardMaterial = new THREE.MeshStandardMaterial({ color: 0x8a7251, roughness: .95 });
  const blueTeamAccent = new THREE.MeshStandardMaterial({ color: 0x55aaff, emissive: 0x123e78, emissiveIntensity: 1.1, metalness: 0.42, roughness: 0.38 });
  const redTeamAccent = new THREE.MeshStandardMaterial({ color: 0xff6659, emissive: 0x761b19, emissiveIntensity: 1.1, metalness: 0.42, roughness: 0.38 });
  const playerTeam = 'blue';
  const enemyHealthBack = new THREE.MeshBasicMaterial({ color: 0x151a18, side: THREE.DoubleSide });
  const enemyHealthFill = new THREE.MeshBasicMaterial({ color: 0x9ac078, side: THREE.DoubleSide });
  const reconMarkerMaterial = new THREE.MeshBasicMaterial({ color: 0x62d8ff, transparent: true, opacity: 0.95 });
  const raycaster = new THREE.Raycaster();
  const screenCenter = new THREE.Vector2(0, 0);
  let pendingPlayerShot = null;
  let matchActive = false;
  let matchOver = false;
  let matchRecorded = false;
  let matchStartedAt = null;
  let matchRemaining = 240;
  let playerHealth = 100;
  let playerKills = 0;
  let playerDeaths = 0;
  const combatAttribution = new DamageAttributionLedger();
  let blueTeamScore = 0;
  let redTeamScore = 0;
  let playerInvulnerable = 0;
  let matchShots = 0;
  let matchHits = 0;
  let matchHeadshots = 0;
  let hudClockFfa = 0;
  let visualClock = 0;
  let footstepTimer = 0;
  let wasGrounded = Boolean(player.grounded);
  let resultFocus = 0;

  function disposeEnemyModel(group) {
    scene.remove(group);
    group.traverse(object => object.geometry?.dispose());
    group.userData.ownedMaterials?.forEach(material => material.dispose());
  }

  function makeEnemyModel(id, spawn, team = 'red') {
    const palette = enemyMaterials[Number(id.slice(-2)) % enemyMaterials.length];
    const visual = createOperatorModel({ id, team, palette, steel, accent: enemyAccent });
    const group = visual.group;
    group.userData.ownedMaterials = visual.ownedMaterials;
    const healthBack = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.1), enemyHealthBack);
    healthBack.position.y = 2.22; healthBack.visible = false; healthBack.userData.enemyId = id; group.add(healthBack);
    const healthBar = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.055), enemyHealthFill);
    healthBar.position.set(0, 2.22, 0.006); healthBar.visible = false; healthBar.userData.enemyId = id; group.add(healthBar);
    const teamAccent = team === 'blue' ? blueTeamAccent : redTeamAccent;
    const reconMarker = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 6, 18), reconMarkerMaterial);
    reconMarker.position.y = 2.62; reconMarker.rotation.x = Math.PI / 2; reconMarker.visible = false; group.add(reconMarker);
    group.position.set(spawn.x, spawn.y ?? 0.08, spawn.z);
    scene.add(group);
    return { group, animation: visual.animation, healthBack, healthBar, reconMarker, reconRemaining: 0, disruptedRemaining: 0, health: 100, fireCooldown: 0.8 + (Number(id.slice(-2)) % 3) * 0.3, deaths: 0, kills: 0 };
  }

  const zombieSpawnPoints = [
    { x: -27, z: -25 }, { x: 27, z: -25 }, { x: -27, z: 25 }, { x: 27, z: 25 },
    { x: -27, z: 1 }, { x: 27, z: 1 }, { x: 1, z: -27 }, { x: -1, z: 27 },
  ];

  function refreshZombieBarricadeVisual(id, boards, rebuildNavigation = true) {
    const previous = zombieBarricadeObjects.get(id) || [];
    const previousColliders = zombieBarricadeColliders.get(id) || [];
    for (const collider of previousColliders) {
      const colliderIndex = world.colliders.indexOf(collider); if (colliderIndex >= 0) world.colliders.splice(colliderIndex, 1);
    }
    for (const mesh of previous) {
      scene.remove(mesh);
      const index = mapObjects.indexOf(mesh); if (index >= 0) mapObjects.splice(index, 1);
      mesh.geometry.dispose();
    }
    const definition = ZOMBIE_BARRICADES.find(item => item.id === id);
    if (!definition) return;
    const meshes = [];
    const colliders = [];
    for (let index = 0; index < boards; index++) {
      const horizontal = id === 'south-window';
      const geometry = new THREE.BoxGeometry(horizontal ? 7 : .18, .18, horizontal ? .18 : 10.8);
      const mesh = new THREE.Mesh(geometry, zombieBoardMaterial);
      mesh.position.set(definition.position.x, .55 + index * .43, definition.position.z);
      mesh.castShadow = true; mesh.receiveShadow = true;
      addMapObject(mesh); meshes.push(mesh);
      world.addStaticMesh(mesh); colliders.push(world.colliders[world.colliders.length - 1]);
    }
    zombieBarricadeObjects.set(id, meshes);
    zombieBarricadeColliders.set(id, colliders);
    if (aiSystem && rebuildNavigation) {
      aiSystem.navigation = new AINavigationGrid(world.colliders);
      for (const agent of aiSystem.agents.values()) agent.goalCell = null;
    }
  }

  function openZombieRoute(id) {
    const mesh = zombieDoorMeshes.get(id);
    const collider = zombieDoorColliders.get(id);
    if (!mesh) return false;
    scene.remove(mesh);
    const mapIndex = mapObjects.indexOf(mesh); if (mapIndex >= 0) mapObjects.splice(mapIndex, 1);
    mesh.geometry.dispose();
    const colliderIndex = world.colliders.indexOf(collider); if (colliderIndex >= 0) world.colliders.splice(colliderIndex, 1);
    zombieDoorMeshes.delete(id); zombieDoorColliders.delete(id);
    for (const sector of ZOMBIE_MAP_SECTORS.filter(entry => entry.routeId === id)) {
      const visual = zombieSectorObjects.get(sector.id);
      if (visual) { for (const object of visual.props) object.visible = true; if (visual.hazardVisual) Object.values(visual.hazardVisual).forEach(object => { object.visible = true; });
      for (const objective of ZOMBIE_SECTOR_OBJECTIVES) { const marker = zombieObjectiveObjects.get(objective.id); if (marker) marker.terminal.visible = marker.screen.visible = marker.ring.visible = true; } }
      for (const secret of ZOMBIE_MAP_SECRETS.filter(entry => entry.routeId === id)) {
        const cache = zombieSecretObjects.get(secret.id);
        if (cache) { cache.cache.visible = true; cache.beacon.visible = true; cache.light.visible = true; }
      }
      combatFeed.announce('NEW SECTOR OPEN', sector.name + ' · ' + sector.description, 'success', 4);
    }
    if (aiSystem) {
      aiSystem.navigation = new AINavigationGrid(world.colliders);
      for (const agent of aiSystem.agents.values()) agent.goalCell = null;
    }
    return true;
  }

  function applyAnnexOperationChainEvents(events) {
    if (!Array.isArray(events)) return false;
    for (const event of events) {
      zombieProgression?.award(event.reward, event.type === 'operation-complete' ? 'annex-operation-complete' : 'annex-operation-phase');
      if (event.type === 'phase-complete') {
        if (event.phase.id === 'contract') spawnAnnexFormation('operation-sweep', zombieWaves?.snapshot().wave || 1);
        combatFeed.announce('OPERATION PHASE COMPLETE', event.phase.name + ' · +' + event.reward + ' POINTS', 'success', 4);
        $('aim-status').textContent = event.phase.name + ' COMPLETE · +' + event.reward + ' POINTS';
      } else if (event.type === 'operation-complete') {
        combatFeed.announce('ANNEX OPERATION COMPLETE', 'Containment recovery sequence secured · +' + event.reward + ' bonus points', 'success', 5);
        $('aim-status').textContent = 'ANNEX OPERATION COMPLETE · +' + event.reward + ' BONUS POINTS';
      }
    }
    renderZombiesHud();
    return true;
  }

  function getAnnexEventContractStats() {
    return {
      annexSurgesCompleted: zombieAnnexContainmentEvents.surgesCompleted,
      annexFormationsCleared: zombieAnnexFormations.formationsCleared,
      annexOperationsCompleted: zombieAnnexOperationChain.runsCompleted,
      annexAdaptiveChallengesCompleted: zombieAnnexWaveDirector.challengesCompleted,
    };
  }

  function updateAnnexEventContract() {
    const result = zombieAnnexEventContracts.update(getAnnexEventContractStats());
    if (result?.completed) {
      zombieProgression?.award(result.reward, 'annex-event-contract');
      $('aim-status').textContent = 'ANNEX EVENT CONTRACT COMPLETE · +' + result.reward + ' POINTS';
      combatFeed.announce('EVENT CONTRACT COMPLETE', result.name + ' · +' + result.reward + ' POINTS', 'success', 5);
    }
  }

  function getAnnexTacticalOperationStats() {
    return {
      annexEventContractsCompleted: zombieAnnexEventContracts.completed,
      annexOperationsCompleted: zombieAnnexOperationChain.runsCompleted,
      annexSurgesCompleted: zombieAnnexContainmentEvents.surgesCompleted,
      annexFormationsCleared: zombieAnnexFormations.formationsCleared,
      annexAdaptiveChallengesCompleted: zombieAnnexWaveDirector.challengesCompleted,
    };
  }

  function updateAnnexTacticalOperation() {
    const result = zombieAnnexTacticalOperations.update(getAnnexTacticalOperationStats());
    if (result?.completed) {
      zombieProgression?.award(result.reward, 'annex-tactical-operation');
      $('aim-status').textContent = 'TACTICAL OPERATION COMPLETE · +' + result.reward + ' POINTS';
      combatFeed.announce('TACTICAL OPERATION COMPLETE', result.name + ' · +' + result.reward + ' POINTS', 'success', 5);
    }
  }

  function startAnnexTacticalOperation(id) {
    const accepted = zombieAnnexTacticalOperations.accept(id, getAnnexTacticalOperationStats());
    if (!accepted) return false;
    $('zombies-operation-board').classList.remove('visible');
    zombieAnnexOperationBoardOpen = false;
    const operation = accepted.snapshot.activeOperation;
    combatFeed.announce('TACTICAL OPERATION ACCEPTED', operation.name + ' · ' + operation.description, 'success', 4);
    $('aim-status').textContent = 'TACTICAL OPERATION ACCEPTED · ' + operation.name;
    return true;
  }

  function startAnnexEventContract(id) {
    const accepted = zombieAnnexEventContracts.accept(id, getAnnexEventContractStats());
    if (!accepted) return false;
    $('zombies-operation-board').classList.remove('visible');
    zombieAnnexOperationBoardOpen = false;
    const contract = accepted.snapshot.activeContract;
    combatFeed.announce('ANNEX EVENT CONTRACT ACCEPTED', contract.name + ' · ' + contract.description, 'success', 4);
    $('aim-status').textContent = 'EVENT CONTRACT ACCEPTED · ' + contract.name;
    return true;
  }

  function startAnnexOperationChain() {
    if (zombieAnnexOperationChain.status === 'active') return false;
    const accepted = zombieAnnexOperationChain.accept(zombieAnnexRecovery.upgrades.size, zombieAnnexMissions.variantId);
    if (!accepted) return false;
    $('zombies-operation-board').classList.remove('visible');
    zombieAnnexOperationBoardOpen = false;
    applyAnnexOperationChainEvents(accepted.events);
    $('aim-status').textContent = 'ANNEX OPERATION CHAIN ACCEPTED · ' + (zombieAnnexOperationChain.phase?.name || 'SYSTEMS CHECK COMPLETE');
    combatFeed.announce('OPERATION CHAIN ACCEPTED', 'Containment Recovery Sequence · ' + (zombieAnnexOperationChain.phase?.name || 'FINALIZING'), 'success', 4);
    return true;
  }

  function launchAnnexOperationVariant(variantId) {
    const variant = ZOMBIE_ANNEX_OPERATION_VARIANTS.find(item => item.id === variantId);
    if (!variant || zombieAnnexMissions.activeId || zombieSectorBossEncounter.status !== 'secured') return false;
    const accepted = zombieAnnexMissions.acceptNext(zombieAnnexRecovery.upgrades.size, variant.id);
    if (!accepted) return false;
    $('zombies-operation-board').classList.remove('visible');
    zombieAnnexOperationBoardOpen = false;
    if (accepted.completed) completeAnnexMission(accepted);
    else {
      $('aim-status').textContent = 'ANNEX OPERATION ACCEPTED · ' + variant.name;
      combatFeed.announce('OPERATION ACCEPTED', accepted.mission.name + ' · ' + variant.name + ' · ' + accepted.mission.target + ' target · +' + accepted.mission.reward + ' points', 'success', 4);
    }
    audioSystem.play('purchase-confirm');
    renderZombiesHud();
    return true;
  }

  function openAnnexOperationBoard() {
    if (zombieSectorBossEncounter.status !== 'secured') return false;
    const panel = $('zombies-operation-board');
    const cards = $('zombies-operation-options');
    const active = zombieAnnexMissions.activeMission;
    cards.innerHTML = active
      ? '<p class="operation-board-active">ACTIVE: ' + active.name + ' · ' + active.variantName + ' · ' + Math.floor(zombieAnnexMissions.progress) + '/' + active.target + '</p><p>Complete the active objective before selecting another operation.</p>'
      : ZOMBIE_ANNEX_OPERATION_VARIANTS.map(variant => '<button type="button" class="operation-variant" data-annex-variant="' + variant.id + '"><strong>' + variant.name + '</strong><span>' + variant.description + '</span><small>Next objective scales with elite cycle · reward multiplier ×' + variant.rewardMultiplier.toFixed(2) + '</small><b>SELECT OPERATION</b></button>').join('');
    const chain = zombieAnnexOperationChain.snapshot();
    $('zombies-operation-chain').innerHTML = chain.status === 'active'
      ? '<div class="operation-chain-state"><strong>ACTIVE CHAIN · ' + chain.phase.name + '</strong><span>' + chain.progress + ' / ' + chain.phase.target + ' · ' + chain.phase.description + '</span></div>'
      : '<div class="operation-chain-state"><strong>' + (chain.status === 'completed' ? 'LAST CHAIN COMPLETE' : 'MULTI-PHASE OPERATION') + '</strong><span>Systems stabilization → recovery contract → Annex hostile sweep. Rewards scale with repeat completions.</span><button type="button" class="operation-chain-start" data-annex-chain-start>' + (chain.status === 'completed' ? 'START NEXT OPERATION CHAIN' : 'START CONTAINMENT RECOVERY SEQUENCE') + '</button></div>';
    const eventContract = zombieAnnexEventContracts.snapshot();
    $('zombies-event-contracts').innerHTML = eventContract.status === 'active'
      ? '<div class="operation-chain-state"><strong>ACTIVE CONTRACT · ' + eventContract.activeContract.name + '</strong>' + Object.entries(eventContract.activeContract.requirements).map(([key, target]) => '<span>' + key.replaceAll('annex', 'Annex ').replaceAll(/([A-Z])/g, ' $1').toUpperCase() + ' · ' + (eventContract.progress[key] || 0) + '/' + target + '</span>').join('') + '</div>'
      : ZOMBIE_ANNEX_EVENT_CONTRACTS.map(contract => '<button type="button" class="operation-variant" data-annex-contract="' + contract.id + '"><strong>' + contract.name + '</strong><span>' + contract.description + '</span><small>Reward · ' + contract.reward.toLocaleString() + ' points</small><b>ACCEPT EVENT CONTRACT</b></button>').join('');
    const tacticalOperation = zombieAnnexTacticalOperations.snapshot();
    $('zombies-tactical-operations').innerHTML = tacticalOperation.status === 'active'
      ? '<div class="operation-chain-state"><strong>ACTIVE TACTICAL OPERATION · ' + tacticalOperation.activeOperation.name + '</strong>' + Object.entries(tacticalOperation.activeOperation.requirements).map(([key, target]) => '<span>' + key.replaceAll('annex', 'Annex ').replaceAll(/([A-Z])/g, ' $1').toUpperCase() + ' · ' + (tacticalOperation.progress[key] || 0) + '/' + target + '</span>').join('') + '</div>'
      : ZOMBIE_ANNEX_TACTICAL_OPERATIONS.map(operation => '<button type="button" class="operation-variant" data-annex-operation="' + operation.id + '"><strong>' + operation.name + '</strong><span>' + operation.description + '</span><small>Final reward · ' + operation.reward.toLocaleString() + ' points</small><b>ACCEPT TACTICAL OPERATION</b></button>').join('');
    panel.classList.add('visible');
    zombieAnnexOperationBoardOpen = true;
    const first = cards.querySelector('button');
    first?.focus({ preventScroll: true });
    return true;
  }

  function renderAnnexCampaignArchiveChapter(chapterId) {
    const save = loadSave();
    const chapters = getZombieAnnexCampaignChapters(save);
    const chapter = chapters.find(item => item.id === chapterId) || chapters.find(item => !item.completed) || chapters[0];
    if (!chapter) return false;
    const totals = save.profile?.zombieCareerTotals || {};
    const completedIds = new Set(Array.isArray(save.profile?.zombieAnnexCampaignChapters) ? save.profile.zombieAnnexCampaignChapters : []);
    const ready = Object.entries(chapter.requirements).every(([key, target]) => Math.max(0, Number(totals[key]) || 0) >= target);
    const prerequisiteMet = !chapter.requiresChapter || completedIds.has(chapter.requiresChapter);
    const status = chapter.completed ? 'CHAPTER COMPLETE' : ready && prerequisiteMet ? 'READY · AWARDS AT MATCH RECORD' : 'IN PROGRESS';
    const objectiveRows = Object.entries(chapter.requirements).map(([key, target]) => {
      const value = Math.max(0, Math.floor(Number(totals[key]) || 0));
      const label = key.replace(/([A-Z])/g, ' $1').replaceAll('_', ' ').toUpperCase();
      return '<div><span>' + label + '</span><strong>' + Math.min(target, value) + ' / ' + target + '</strong></div>';
    }).join('');
    $('zombies-campaign-archive-detail').innerHTML = '<header><span>' + status + '</span><b>+' + chapter.rewardXP.toLocaleString() + ' XP</b></header><h3>' + chapter.title + '</h3><p>' + chapter.description + '</p><div class="campaign-archive-objectives">' + objectiveRows + '</div><article class="campaign-archive-intel"><strong>' + (chapter.intelRecovered ? 'RECOVERED STORY INTEL' : 'STORY INTEL SEALED') + '</strong><p>' + (chapter.intelRecovered ? chapter.intel : 'This record is sealed. Complete the chapter objectives and all earlier chapters to recover its contents.') + '</p></article>';
    if (zombieCampaignArchiveObject) { const color = chapter.completed ? 0x72ffb2 : chapter.intelRecovered ? 0x64d8c2 : 0xe6a85c; zombieCampaignArchiveObject.screen.material.color.setHex(color); zombieCampaignArchiveObject.beacon.material.color.setHex(color); }
    for (const button of $('zombies-campaign-archive-tabs').querySelectorAll('[data-campaign-chapter]')) button.setAttribute('aria-pressed', String(button.dataset.campaignChapter === chapter.id));
    return true;
  }

  function openAnnexCampaignArchive() {
    if (activeMode !== 'zombies' || !matchActive || !playerAlive || !zombieProgression?.unlockedDoors.has('north-gate')) return false;
    const save = loadSave();
    const chapters = getZombieAnnexCampaignChapters(save);
    $('zombies-campaign-archive-tabs').innerHTML = chapters.map((chapter, index) => { const totals = save.profile?.zombieCareerTotals || {}; const ready = Object.entries(chapter.requirements).every(([key, target]) => Math.max(0, Number(totals[key]) || 0) >= target); const prior = !chapter.requiresChapter || (Array.isArray(save.profile?.zombieAnnexCampaignChapters) && save.profile.zombieAnnexCampaignChapters.includes(chapter.requiresChapter)); const state = chapter.completed ? 'COMPLETE' : ready && prior ? 'READY' : prior ? 'IN PROGRESS' : 'LOCKED'; return '<button type="button" class="campaign-archive-tab" data-campaign-chapter="' + chapter.id + '" aria-pressed="false"><span>CHAPTER ' + String(index + 1).padStart(2, '0') + ' · ' + state + '</span><strong>' + chapter.title.split('·').slice(1).join('·').trim() + '</strong><small>' + (chapter.intelRecovered ? 'INTEL RECOVERED' : 'INTEL SEALED') + '</small></button>'; }).join('');
    $('zombies-campaign-archive-tabs').onclick = event => { const button = event.target.closest('[data-campaign-chapter]'); if (button) renderAnnexCampaignArchiveChapter(button.dataset.campaignChapter); };
    const active = chapters.find(item => !item.completed) || chapters[chapters.length - 1];
    renderAnnexCampaignArchiveChapter(active?.id);
    $('zombies-campaign-archive').classList.add('visible');
    zombieCampaignArchiveOpen = true;
    const firstArchiveTab = $('zombies-campaign-archive-tabs').querySelector('button');
    if (firstArchiveTab) firstArchiveTab.focus({ preventScroll: true }); else $('zombies-campaign-archive-close').focus({ preventScroll: true });
    $('aim-status').textContent = 'ANNEX CAMPAIGN ARCHIVE OPEN · ' + chapters.filter(item => item.completed).length + ' OF ' + chapters.length + ' CHAPTERS COMPLETE';
    combatFeed.announce('ANNEX CAMPAIGN ARCHIVE', 'Review campaign objectives and recovered story records.', 'info', 4);
    return true;
  }

  function closeAnnexCampaignArchive() {
    zombieCampaignArchiveOpen = false;
    $('zombies-campaign-archive').classList.remove('visible');
    canvas.focus();
  }

  function interactZombieProgression(item) {
    if (!zombieProgression || !item || !playerAlive || !matchActive) return false;
    if (item.type === 'annex-campaign-archive') { openAnnexCampaignArchive(); return true; }
    if (item.type === 'annex-operation-board') {
      openAnnexOperationBoard();
      $('aim-status').textContent = zombieAnnexMissions.activeId ? 'ANNEX OPERATION BOARD · ACTIVE MISSION IN PROGRESS' : 'ANNEX OPERATION BOARD · SELECT A MISSION VARIANT';
      return true;
    }
    if (item.type === 'annex-upgrade') {
      const upgrade = zombieAnnexRecovery.purchaseUpgrade(item.id, zombieProgression.points);
      if (!upgrade || !zombieProgression.spend(upgrade.cost)) return false;
      $('aim-status').textContent = upgrade.name + ' INSTALLED · ' + upgrade.description;
      combatFeed.announce('ANNEX UPGRADE INSTALLED', upgrade.name + ' · ' + upgrade.description, 'success', 4);
      const missionResult = zombieAnnexMissions.registerUpgrade(zombieAnnexRecovery.upgrades.size);
      if (missionResult?.completed) completeAnnexMission(missionResult);
      const chainUpdate = zombieAnnexOperationChain.registerUpgrade(zombieAnnexRecovery.upgrades.size);
      if (Array.isArray(chainUpdate)) applyAnnexOperationChainEvents(chainUpdate);
      audioSystem.play('purchase-confirm'); renderZombiesHud(); return true;
    }
    if (item.type === 'annex-contract') {
      if (!zombieAnnexRecovery.acceptContract()) return false;
      $('aim-status').textContent = 'RECOVERY CONTRACT ACCEPTED · ELIMINATE 8 ANNEX HOSTILES';
      combatFeed.announce('RECOVERY CONTRACT ACCEPTED', 'Eliminate 8 hostiles inside the Records Annex · 900 points', 'success', 4);
      renderZombiesHud(); return true;
    }
    if (item.type === 'annex-mission') {
      const accepted = zombieAnnexMissions.acceptNext(zombieAnnexRecovery.upgrades.size);
      if (!accepted) return false;
      if (accepted.completed) completeAnnexMission(accepted);
      else { $('aim-status').textContent = 'ANNEX MISSION ACCEPTED · ' + accepted.mission.name; combatFeed.announce('ANNEX MISSION ACCEPTED', accepted.mission.description, 'success', 4); }
      renderZombiesHud(); return true;
    }
    if (item.type === 'boss-recovery') {
      const recovered = zombieSectorBossEncounter.claimRecovery();
      if (!recovered) return false;
      zombieProgression.award(recovered.reward, 'annex-boss-recovery');
      if (zombieRecoveryObject) { zombieRecoveryObject.screen.material.color.setHex(0x72ffb2); zombieRecoveryObject.beacon.material.color.setHex(0x72ffb2); }
      $('aim-status').textContent = 'ANNEX SYSTEMS RESTORED · RECOVERY SUPPLIES +' + recovered.reward + ' POINTS';
      combatFeed.announce('ANNEX RECOVERY COMPLETE', 'Containment systems restored · +' + recovered.reward + ' points', 'success', 5);
      audioSystem.play('purchase-confirm', { intensity: 1 });
      renderZombiesHud();
      return true;
    }
    if (item.type === 'weapon') {
      const purchase = zombieProgression.purchaseWeapon(item.id);
      if (!purchase) { $('aim-status').textContent = 'INSUFFICIENT POINTS · ' + item.cost + ' REQUIRED'; return false; }
      equippedLoadout = { ...equippedLoadout, primary: purchase.weaponId };
      weaponSystem.setLoadout(equippedLoadout);
      applyZombieChallengeEvent('weapon');
      const station = zombieStationObjects.find(entry => entry.id === item.id);
      if (station) station.ring.material.color.setHex(0x394342);
      $('aim-status').textContent = purchase.name + ' ACQUIRED · LOADOUT UPDATED';
      audioSystem.play('purchase-confirm');
      renderWeaponHud();
    } else if (item.type === 'ammo') {
      if (!zombieProgression.purchaseAmmo()) { $('aim-status').textContent = 'INSUFFICIENT POINTS · ' + item.cost + ' REQUIRED'; return false; }
      const activeId = weaponSystem.snapshot().id;
      for (const id of [...new Set([equippedLoadout.primary, equippedLoadout.secondary])]) weaponSystem.selectWeapon(id, { resetAmmo: true });
      weaponSystem.selectWeapon([equippedLoadout.primary, equippedLoadout.secondary].includes(activeId) ? activeId : equippedLoadout.primary);
      $('aim-status').textContent = 'AMMUNITION RESUPPLIED · PRIMARY AND SECONDARY';
      audioSystem.play('purchase-confirm');
      renderWeaponHud();
    } else if (item.type === 'route') {
      if (!zombieProgression.unlockRoute(item.id)) { $('aim-status').textContent = 'INSUFFICIENT POINTS · ' + item.cost + ' REQUIRED'; return false; }
      openZombieRoute(item.id);
      applyZombieChallengeEvent('route');
      $('aim-status').textContent = item.name + ' UNLOCKED · NEW SECTOR ACCESSIBLE';
      combatFeed.announce('SECTOR UNLOCKED', item.name + ' · NEW AREA ACCESSIBLE', 'success', 3.5);
      audioSystem.play('purchase-confirm');
    } else if (item.type === 'barricade') {
      const repaired = zombieProgression.repairBarricade(item.id);
      if (!repaired) { $('aim-status').textContent = 'INSUFFICIENT POINTS OR BARRICADE AT FULL STRENGTH'; return false; }
      refreshZombieBarricadeVisual(item.id, repaired.boards);
      applyZombieChallengeEvent('repair');
      $('aim-status').textContent = item.name + ' REINFORCED · ' + repaired.boards + '/' + repaired.maxBoards + ' BOARDS';
      audioSystem.play('purchase-confirm');
    }
    else if (item.type === 'sector-objective') {
      const completed = zombieProgression.completeSectorObjective(item.id);
      if (!completed) return false;
      const visual = zombieObjectiveObjects.get(item.id);
      if (visual) {
        visual.terminal.material.color.setHex(0x315c48);
        visual.screen.material.color.setHex(0x6cffaa);
        visual.ring.material.color.setHex(0x6cffaa);
        visual.ring.scale.setScalar(1.2);
      }
      if (item.id === 'restore-archive-relay') {
        zombieProgression.startSectorDefense();
        $('aim-status').textContent = 'ARCHIVE RELAY RESTORED · DEFEND THE RELAY FOR 25 SECONDS';
        combatFeed.announce('SECTOR DEFENSE INITIATED', 'Hold the relay zone and repel nearby hostiles.', 'warning', 4);
      } else {
        $('aim-status').textContent = completed.sectorControlled ? 'RECORDS ANNEX SECURED · SECTOR CONTROL REWARD +' + ZOMBIE_SECTOR_DEFENSE.controlReward : 'ARCHIVE INDEX RECOVERED · +' + completed.reward + ' POINTS';
        combatFeed.announce(completed.sectorControlled ? 'RECORDS ANNEX CONTROLLED' : 'ARCHIVE OBJECTIVE COMPLETE', completed.sectorControlled ? 'Sector secured · +' + ZOMBIE_SECTOR_DEFENSE.controlReward + ' control points' : completed.name + ' · +' + completed.reward + ' points', 'success', 4);
      }
      audioSystem.play('purchase-confirm', { intensity: .9 });
    } else if (item.type === 'secret') {
      const found = zombieProgression.collectSecret(item.id);
      if (!found) return false;
      const visual = zombieSecretObjects.get(item.id);
      if (visual) { visual.cache.visible = false; visual.beacon.visible = false; visual.light.visible = false; }
      $('aim-status').textContent = 'INTEL RECOVERED · +' + found.reward + ' POINTS · ' + found.name;
      combatFeed.announce('HIDDEN INTEL RECOVERED', found.name + ' · +' + found.reward + ' POINTS', 'success', 3.5);
      audioSystem.play('purchase-confirm', { intensity: .8 });
    }
    renderZombiesHud();
    return true;
  }

  function makeZombieModel(id, spawn, profile) {
    const type = profile.id;
    const torsoMaterial = type === 'brute' ? zombieBruteAccent : type === 'boss' ? zombieBossAccent : zombieCloth;
    const skinMaterial = type === 'screamer' ? zombieScreamerAccent : zombieSkin;
    const visual = createZombieModel({
      id, type, torsoMaterial, skinMaterial, bruteMaterial: zombieBruteAccent,
      eyesMaterial: zombieEyes, screamerMaterial: zombieScreamerAccent,
      bossMaterial: zombieBossAccent, scale: profile.scale,
    });
    const group = visual.group;
    group.userData.ownedMaterials = visual.ownedMaterials;
    const healthBack = new THREE.Mesh(new THREE.PlaneGeometry(type === 'boss' ? 1.5 : .9, type === 'boss' ? .14 : .09), enemyHealthBack);
    healthBack.position.y = type === 'boss' ? 2.48 : 2.2; healthBack.visible = false; healthBack.userData.enemyId = id; group.add(healthBack);
    const healthBar = new THREE.Mesh(new THREE.PlaneGeometry(type === 'boss' ? 1.42 : .84, type === 'boss' ? .09 : .05), enemyHealthFill);
    healthBar.position.set(0, type === 'boss' ? 2.48 : 2.2, .006); healthBar.visible = false; healthBar.userData.enemyId = id; group.add(healthBar);
    const reconMarker = new THREE.Mesh(new THREE.TorusGeometry(type === 'boss' ? .5 : .36, .045, 6, 18), reconMarkerMaterial);
    reconMarker.position.y = type === 'boss' ? 3.12 : 2.6; reconMarker.rotation.x = Math.PI / 2; reconMarker.visible = false; group.add(reconMarker);
    const telegraphRing = type === 'boss' ? new THREE.Mesh(new THREE.RingGeometry(1, 1.08, 48), zombieTelegraphMaterial) : null;
    if (telegraphRing) { telegraphRing.rotation.x = -Math.PI / 2; telegraphRing.position.y = .13; telegraphRing.visible = false; group.add(telegraphRing); }
    const auraRing = type === 'screamer' ? new THREE.Mesh(new THREE.TorusGeometry(1.1, .055, 6, 32), zombieScreamerAccent) : null;
    if (auraRing) { auraRing.position.y = 1.0; auraRing.rotation.x = Math.PI / 2; auraRing.visible = false; group.add(auraRing); }
    group.traverse(object => { if (object.isMesh && object.userData.enemyId == null) object.userData.enemyId = id; });
    group.position.set(spawn.x, spawn.y ?? .08, spawn.z); scene.add(group);
    return { group, animation: visual.animation, healthBack, healthBar, reconMarker, telegraphRing, auraRing, health: profile.maxHealth, maxHealth: profile.maxHealth, reconRemaining: 0, stunnedRemaining: 0, baseSpeed: profile.speed, attackDamage: profile.damage, attackCooldown: profile.attackCooldown };
  }

  function disposeZombieModel(group) {
    scene.remove(group);
    group.traverse(object => object.geometry?.dispose());
    group.userData.ownedMaterials?.forEach(material => material.dispose());
  }

  function clearZombies() {
    for (const zombie of zombies.values()) disposeZombieModel(zombie.group);
    zombies.clear();
    zombieWaves?.end();
    zombieWaves = null;
    zombieBossWarning = '';
    zombieBossWarningRemaining = 0;
    $('zombies-boss-panel').classList.remove('visible');
    $('zombies-warning').textContent = '';
  }

  let zombieSectorBossEncounter = new ZombieSectorBossEncounter();
  let zombieSectorBossSpawned = false;

  function spawnZombie(event) {
    if (!aiSystem || zombies.has(event.id)) return;
    const unlockedRoutes = zombieProgression ? [...zombieProgression.unlockedDoors] : [];
    const sectorEncounter = getZombieSectorEncounter('records-annex', event.wave, unlockedRoutes);
    const useAnnexSpawn = Boolean(sectorEncounter && event.index % 3 === 0);
    const spawn = event.sectorBoss ? ZOMBIE_SECTOR_BOSS.position : useAnnexSpawn
      ? sectorEncounter.spawnPoints[Math.floor(event.index / 3) % sectorEncounter.spawnPoints.length]
      : zombieSpawnPoints[event.index % zombieSpawnPoints.length];
    let profile = event.profile || getZombieSpawnProfile(event.wave, event.index, event.count || zombieWaves?.countForWave(event.wave) || 6, event.stats);
    if (useAnnexSpawn) profile = { ...profile,
      maxHealth: Math.round(profile.maxHealth * sectorEncounter.healthMultiplier),
      speed: profile.speed * sectorEncounter.speedMultiplier,
      damage: Math.round(profile.damage * sectorEncounter.damageMultiplier),
      name: 'ARCHIVE ' + profile.name,
    };
    const agent = aiSystem.addAgent({
      id: event.id, team: 'zombies',
      position: { x: spawn.x, y: .08, z: spawn.z },
      patrolPoints: [{ x: player.position.x, y: .08, z: player.position.z }], speed: profile.speed, viewDistance: 40, viewAngle: Math.PI * .9,
    });
    agent.forward.set(player.position.x - agent.position.x, 0, player.position.z - agent.position.z).normalize();
    const visual = makeZombieModel(event.id, { x: spawn.x, y: .08, z: spawn.z }, profile);
    const bossController = profile.id === 'boss' ? new ZombieBossController(profile.maxHealth) : null;
    const zombie = { agent, ...visual, formationId: event.formationId || null, formationRewardMultiplier: event.formationRewardMultiplier || 1, archetype: profile.id, archetypeName: profile.name, bonusPoints: profile.bonusPoints, baseSpeed: profile.speed, attackDamage: profile.damage, attackCooldown: profile.attackCooldown, bossController, runnerCooldown: 2.2, runnerBurstRemaining: 0, screamerCooldown: 3.5, buffRemaining: 0 };
    zombies.set(event.id, zombie);
    replayRecorder.event('actor-spawn', { actorId: event.id, team: 'zombies', actorType: profile.id, wave: event.wave });
    if (profile.id === 'boss') {
      audioSystem.play('boss-spawn', { intensity: 1.2 });
      zombieBossWarning = 'WARDEN BREACH · BOSS UNIT DETECTED';
      zombieBossWarningRemaining = 3;
      $('aim-status').textContent = 'WARDEN BREACH · HEAVY CONTAINMENT UNIT';
      combatFeed.announce('WARDEN BREACH', 'HEAVY CONTAINMENT UNIT DETECTED', 'warning', 4);
    } else if (profile.id !== 'regular') {
      audioSystem.play(profile.id === 'screamer' ? 'screamer-pulse' : profile.id === 'brute' ? 'brute-impact' : 'runner-surge', { intensity: .62 });
      $('aim-status').textContent = profile.name + ' DETECTED · PRIORITIZE TARGET';
      combatFeed.push(profile.name.toUpperCase() + ' DETECTED', 'SPECIAL HOSTILE ENTERED THE QUARANTINE ZONE', 'warning');
    }
  }

  function spawnAnnexFormation(type, wave) {
    const formation = zombieAnnexFormations.trigger(type, wave);
    if (!formation) return false;
    combatFeed.announce('FORMATION INBOUND', formation.name + ' · ' + formation.count + ' hostiles · arrival in 2.5 seconds', 'warning', 4);
    $('aim-status').textContent = formation.name + ' TELEGRAPH · PREPARE FOR ' + formation.count + ' HOSTILES';
    return formation;
  }

  function spawnAnnexFormationHostiles(formation) {
    const count = formation.count * 3;
    for (let i = 0; i < formation.count; i++) {
      const index = (i + 1) * 3;
      let profile = getZombieSpawnProfile(formation.wave, index, count);
      if (profile.id === 'boss') profile = { id: 'regular', name: 'Containment Unit', maxHealth: 95, speed: 2.1, damage: 8, attackCooldown: 1.35, bonusPoints: 0 };
      profile = {
        ...profile,
        maxHealth: Math.round(profile.maxHealth * formation.healthMultiplier),
        speed: profile.speed * formation.speedMultiplier,
        damage: Math.round(profile.damage * formation.damageMultiplier),
        name: formation.name + ' · ' + profile.name,
      };
      spawnZombie({
        id: formation.id + '-' + i,
        wave: formation.wave,
        index,
        count,
        profile,
        formationId: formation.id,
        formationRewardMultiplier: formation.rewardMultiplier,
      });
    }
    combatFeed.announce(formation.name, formation.count + ' additional hostiles entered the Records Annex', 'warning', 4);
  }

  function removeZombie(id, { headshot = false } = {}) {
    const zombie = zombies.get(id);
    if (!zombie) return;
    replayRecorder.event('elimination', { actorId: 'player', targetId: id, actorType: zombie.archetype, headshot });
    aiSystem?.removeAgent(id);
    disposeZombieModel(zombie.group);
    zombies.delete(id);
    zombieWaves?.registerKill();
    const pointsMultiplier = (zombieMatchModifier.rewardMultiplier || 1) * zombieAnnexWaveDirector.rewardMultiplier;
    const killAward = zombieProgression?.awardKill({ headshot });
    if (pointsMultiplier > 1 && killAward?.amount) zombieProgression?.award(killAward.amount * (pointsMultiplier - 1), 'modifier-bonus');
    const formationMultiplier = zombie.formationRewardMultiplier || 1;
    const formationBonus = formationMultiplier > 1 && killAward?.amount ? Math.round(killAward.amount * (formationMultiplier - 1)) : 0;
    if (formationBonus) zombieProgression?.award(formationBonus, 'annex-formation-bonus');
    if (zombie.formationId) {
      const formationResult = zombieAnnexFormations.registerElimination(zombie.formationId, formationBonus);
      if (formationResult?.completed) combatFeed.announce('ANNEX FORMATION CLEARED', 'All formation hostiles neutralized', 'success', 4);
    }
    if (zombie.archetype !== 'regular') {
      zombieSpecialKills++;
      if (zombie.bonusPoints) zombieProgression?.award(zombie.bonusPoints * pointsMultiplier * formationMultiplier, 'special-elimination');
    }
    audioSystem.play('elimination', { intensity: zombie.archetype === 'boss' ? 1.1 : .5 });
    combatFeed.push(zombie.archetypeName.toUpperCase() + ' NEUTRALIZED', headshot ? 'PRECISION HIT' : 'HOSTILE CONTAINMENT UNIT', 'success');
    if (zombie.archetype === 'boss') {
      if (id === 'annex-sector-boss') {
        const secured = zombieSectorBossEncounter.defeatBoss();
        if (secured) { zombieProgression?.award(ZOMBIE_SECTOR_BOSS.reward, 'annex-boss'); $('aim-status').textContent = 'ARCHIVE WARDEN DEFEATED · LOCKDOWN ENDED · +' + secured.reward + ' POINTS'; combatFeed.announce('ANNEX LOCKDOWN ENDED', 'Archive Warden defeated · +' + secured.reward + ' points', 'success', 5); }
      }
      audioSystem.play('victory-sting');
      zombieBossesDefeated++;
      zombieBossWarning = '';
      zombieBossWarningRemaining = 0;
      $('aim-status').textContent = 'WARDEN DEFEATED · + ' + (zombie.bonusPoints || 0) + ' BONUS POINTS';
      combatFeed.announce('WARDEN DEFEATED', 'CONTAINMENT PRESSURE REDUCED', 'success', 4);
    } else $('aim-status').textContent = zombie.archetype === 'regular' ? 'HOSTILE CONTAINMENT UNIT NEUTRALIZED' : zombie.archetypeName + ' NEUTRALIZED · BONUS AWARDED';
    zombieMatchKills++;
    if (Math.hypot(zombie.agent.position.x, zombie.agent.position.z + 29) <= 14) {
      const bonus = zombieAnnexRecovery.annexKillBonus;
      if (bonus) zombieProgression?.award(bonus, 'annex-security-grid');
      const missionResult = zombieAnnexMissions.registerKill();
      if (missionResult?.completed) completeAnnexMission(missionResult);
      const contract = zombieAnnexRecovery.registerAnnexKill();
      if (contract && !contract.completed) combatFeed.push('ANNEX CONTRACT PROGRESS', contract.progress + ' / 8 ARCHIVE HOSTILES ELIMINATED', 'info');
      const adaptiveChallenge = zombieAnnexWaveDirector.registerAnnexElimination();
      if (adaptiveChallenge?.completed) {
        zombieProgression?.award(adaptiveChallenge.reward, 'annex-adaptive-challenge');
        combatFeed.announce('ADAPTIVE CHALLENGE COMPLETE', adaptiveChallenge.title + ' · +' + adaptiveChallenge.reward + ' POINTS', 'success', 4);
      }
      const chainKillUpdate = zombieAnnexOperationChain.registerKill();
      if (Array.isArray(chainKillUpdate)) applyAnnexOperationChainEvents(chainKillUpdate);
      if (contract?.completed) {
        zombieProgression?.award(contract.reward, 'annex-recovery-contract');
        combatFeed.announce('RECOVERY CONTRACT COMPLETE', '8 Annex hostiles eliminated · +' + contract.reward + ' points', 'success', 4);
        const chainUpdate = zombieAnnexOperationChain.registerContract();
        if (Array.isArray(chainUpdate)) applyAnnexOperationChainEvents(chainUpdate);
      }
    }
    applyZombieChallengeEvent('kill');
    if (zombie.archetype !== 'regular') applyZombieChallengeEvent('special');
    playerKills++;
  }

  function completeAnnexMission(result) {
    zombieProgression?.award(result.reward, 'annex-mission');
    if (result.mastery) zombieProgression?.award(result.masteryReward, 'annex-mission-mastery');
    const suffix = result.mastery ? ' · ANNEX MASTERY +' + result.masteryReward + ' POINTS · CONTAINMENT CREST UNLOCKED' : result.cycleComplete ? ' · ELITE ROTATION COMPLETE' : result.mission.elite ? ' · ELITE OPERATION CYCLE ' + result.cycle : '';
    $('aim-status').textContent = result.mission.name + ' COMPLETE · +' + result.reward + ' POINTS' + suffix;
    combatFeed.announce(result.mastery ? 'ANNEX MASTERY ACHIEVED' : 'ANNEX MISSION COMPLETE', result.mission.name + ' · +' + (result.reward + (result.masteryReward || 0)) + ' points', 'success', 5);
  }

  function applyZombieChallengeEvent(event, amount = 1) {
    const completed = updateZombieRunChallenges(zombieRunChallenges, event, amount);
    for (const challenge of completed) {
      zombieChallengeXP += challenge.xp;
      zombieChallengesCompleted++;
      combatFeed.announce('CHALLENGE COMPLETE', challenge.title + ' · +' + challenge.xp + ' XP', 'success', 3.5);
      $('aim-status').textContent = 'CHALLENGE COMPLETE · ' + challenge.title + ' · +' + challenge.xp + ' XP';
    }
    if (completed.length) renderZombiesHud();
    return completed;
  }

  function renderZombieChallengeList() {
    const container = $('zombies-challenges');
    if (!container) return;
    const key = zombieRunChallenges.map(item => item.id + ':' + item.progress + '/' + item.target + ':' + Number(item.completed)).join('|');
    if (key === zombieChallengeHudKey) return;
    zombieChallengeHudKey = key;
    const fragment = document.createDocumentFragment();
    for (const item of zombieRunChallenges) {
      const progressValue = Math.min(item.target, Math.max(0, Number(item.progress) || 0));
      const percent = Math.round(progressValue / Math.max(1, item.target) * 100);
      const stateText = item.completed ? 'COMPLETED · XP AWARDED' : 'IN PROGRESS';
      const card = document.createElement('div');
      card.className = 'zombie-run-challenge' + (item.completed ? ' completed' : '');
      card.setAttribute('role', 'listitem');
      card.setAttribute('aria-label', item.title + ', ' + stateText);
      const title = document.createElement('span');
      title.textContent = item.title;
      const value = document.createElement('strong');
      value.textContent = progressValue + ' / ' + item.target;
      const description = document.createElement('small');
      description.textContent = item.description + ' · ' + stateText;
      const progress = document.createElement('div');
      progress.className = 'zombie-run-challenge-progress';
      progress.setAttribute('role', 'progressbar');
      progress.setAttribute('aria-label', item.title + ' challenge progress');
      progress.setAttribute('aria-valuemin', '0');
      progress.setAttribute('aria-valuemax', String(item.target));
      progress.setAttribute('aria-valuenow', String(progressValue));
      progress.setAttribute('aria-valuetext', progressValue + ' of ' + item.target + ', ' + stateText.toLowerCase());
      const fill = document.createElement('i');
      fill.setAttribute('aria-hidden', 'true');
      fill.style.width = percent + '%';
      progress.append(fill);
      card.append(title, value, description, progress);
      fragment.append(card);
    }
    container.replaceChildren(fragment);
  }

  function renderZombiesHud() {
    if (!zombieWaves) return;
    const state = zombieWaves.snapshot();
    $('zombies-wave').textContent = String(state.wave).padStart(2, '0');
    $('zombies-count').textContent = String(state.pending + state.active).padStart(2, '0');
    $('zombies-kills').textContent = String(zombieMatchKills).padStart(3, '0');
    $('zombies-points').textContent = String(zombieProgression?.points || 0).padStart(5, '0');
    const nearbyBase = zombieProgression?.nearestInteractable(player.position, 5.8);
    const recoveryDistance = Math.hypot(player.position.x + 5.2, player.position.z + 25.2);
    const recoveryReady = zombieSectorBossEncounter.status === 'secured' && recoveryDistance <= 5.8;
    const nextUpgrade = ZOMBIE_ANNEX_UPGRADES.find(item => !zombieAnnexRecovery.upgrades.has(item.id));
    const boardDistance = Math.hypot(player.position.x - 7.2, player.position.z + 25.2);
    const operationBoardReady = zombieSectorBossEncounter.status === 'secured' && boardDistance <= 5.8;
    const campaignArchiveDistance = Math.hypot(player.position.x, player.position.z + 29.1);
    const campaignArchiveReady = Boolean(zombieProgression?.unlockedDoors.has('north-gate') && campaignArchiveDistance <= 4.8);
    const campaignArchiveAction = campaignArchiveReady ? { type: 'annex-campaign-archive', name: 'OPEN ANNEX CAMPAIGN ARCHIVE', distance: campaignArchiveDistance } : null;
    const recoveryAction = operationBoardReady
      ? { type: 'annex-operation-board', name: 'OPEN ANNEX OPERATION BOARD', distance: boardDistance }
      : recoveryReady && !zombieSectorBossEncounter.recoveryClaimed
        ? { type: 'boss-recovery', name: 'RESTORE ANNEX SYSTEMS', reward: 1800, distance: recoveryDistance }
        : recoveryReady && nextUpgrade
          ? { ...nextUpgrade, type: 'annex-upgrade', distance: recoveryDistance }
          : recoveryReady && !zombieAnnexRecovery.contract.accepted && zombieAnnexRecovery.contract.completed < 3
            ? { type: 'annex-contract', name: 'ACCEPT ANNEX RECOVERY CONTRACT', distance: recoveryDistance }
            : recoveryReady && !zombieAnnexMissions.activeId
              ? { type: 'annex-mission', name: 'ACCEPT NEXT ANNEX MISSION', distance: recoveryDistance }
              : null;
    const nearby = campaignArchiveAction || recoveryAction || nearbyBase;
    if (zombieRecoveryObject) { const unlocked = zombieSectorBossEncounter.status === 'secured'; zombieRecoveryObject.base.visible = unlocked; zombieRecoveryObject.screen.visible = unlocked; zombieRecoveryObject.beacon.visible = unlocked; }
    if (zombieOperationBoardObject) { const unlocked = zombieSectorBossEncounter.status === 'secured'; zombieOperationBoardObject.base.visible = unlocked; zombieOperationBoardObject.screen.visible = unlocked; zombieOperationBoardObject.beacon.visible = unlocked; }
    if (zombieCampaignArchiveObject) { const unlocked = Boolean(zombieProgression?.unlockedDoors.has('north-gate')); zombieCampaignArchiveObject.base.visible = unlocked; zombieCampaignArchiveObject.screen.visible = unlocked; zombieCampaignArchiveObject.beacon.visible = unlocked; }
    $('zombies-interaction').textContent = nearby
      ? nearby.type === 'annex-campaign-archive' ? 'E / X  ·  ' + nearby.name : nearby.type === 'annex-upgrade' ? 'E / X  ·  INSTALL ' + nearby.name + '  ·  ' + nearby.cost + ' PTS' : nearby.type === 'annex-contract' ? 'E / X  ·  ' + nearby.name : nearby.type === 'annex-mission' || nearby.type === 'annex-operation-board' ? 'E / X  ·  ' + nearby.name : nearby.type === 'boss-recovery' ? 'E / X  ·  ' + nearby.name + '  ·  +' + nearby.reward + ' PTS' : nearby.type === 'secret' ? 'E / X  ·  DISCOVER ' + nearby.name + '  ·  +' + nearby.reward + ' PTS' : nearby.type === 'sector-objective' ? 'E / X  ·  ' + nearby.name + '  ·  +' + nearby.reward + ' PTS' : 'E / X  ·  ' + (nearby.type === 'weapon' ? 'BUY ' : nearby.type === 'route' ? 'UNLOCK ' : nearby.type === 'barricade' ? 'REPAIR ' : '') + nearby.name + '  ·  ' + nearby.cost + ' PTS' + (zombieProgression.points < nearby.cost ? '  ·  NEED MORE POINTS' : '')
      : 'E / X  ·  SEARCH THE QUARANTINE YARD FOR HIDDEN INTEL';
    if (zombieAnnexRecovery.contract.accepted) $('zombies-interaction').textContent = 'ANNEX RECOVERY CONTRACT · ' + zombieAnnexRecovery.contract.progress + '/8 HOSTILES';
    const adaptiveSnapshot = zombieAnnexWaveDirector.snapshot();
    updateAnnexEventContract();
    updateAnnexTacticalOperation();
    const formationSnapshot = zombieAnnexFormations.snapshot();
    const surgeSnapshot = zombieAnnexContainmentEvents.snapshot();
    const surgeStatus = $('zombies-surge-status');
    if (surgeStatus) surgeStatus.textContent = formationSnapshot.formationsTriggered ? 'ANNEX FORMATIONS ' + formationSnapshot.formationsCleared + '/' + formationSnapshot.formationsTriggered + ' CLEARED · ' + formationSnapshot.formationHostilesEliminated + ' ELIMINATED · ' + (surgeSnapshot.status === 'active' ? 'SURGE ACTIVE' : surgeSnapshot.status.toUpperCase()) : surgeSnapshot.status === 'warning'
      ? 'CONTAINMENT SURGE WARNING · ' + Math.ceil(surgeSnapshot.remaining) + 's'
      : surgeSnapshot.status === 'active' ? 'CONTAINMENT SURGE ACTIVE · ' + Math.ceil(surgeSnapshot.remaining) + 's'
      : surgeSnapshot.status === 'cooldown' ? 'VENT STABILIZING · ' + Math.ceil(surgeSnapshot.remaining) + 's'
      : surgeSnapshot.surgesCompleted ? 'SURGES CONTAINED · ' + surgeSnapshot.surgesCompleted : 'ANNEX VENT SYSTEMS STABLE';
    const eventContractSnapshot = zombieAnnexEventContracts.snapshot();
    const contractStatus = $('zombies-event-contract-status');
    if (contractStatus) contractStatus.textContent = eventContractSnapshot.status === 'active'
      ? 'EVENT CONTRACT · ' + eventContractSnapshot.activeContract.name + ' · ' + eventContractSnapshot.completed + ' COMPLETE'
      : eventContractSnapshot.completed ? 'EVENT CONTRACTS COMPLETED · ' + eventContractSnapshot.completed : 'EVENT CONTRACT BOARD · AVAILABLE AFTER ARCHIVE WARDEN DEFEAT';
    const tacticalSnapshot = zombieAnnexTacticalOperations.snapshot();
    const tacticalStatus = $('zombies-tactical-operation-status');
    if (tacticalStatus) tacticalStatus.textContent = tacticalSnapshot.status === 'active'
      ? 'TACTICAL OPERATION · ' + tacticalSnapshot.activeOperation.name + ' · ' + tacticalSnapshot.completed + ' COMPLETE'
      : tacticalSnapshot.completed ? 'TACTICAL OPERATIONS COMPLETE · ' + tacticalSnapshot.completed : 'TACTICAL OPERATIONS · AVAILABLE AFTER ARCHIVE WARDEN DEFEAT';
    const adaptiveStatus = $('zombies-adaptive-status');
    if (adaptiveStatus) adaptiveStatus.textContent = adaptiveSnapshot.challenge && !adaptiveSnapshot.challenge.completed
      ? 'ADAPTIVE CHALLENGE · ' + adaptiveSnapshot.challenge.title + ' · ' + adaptiveSnapshot.challenge.progress + '/' + adaptiveSnapshot.challenge.target
      : adaptiveSnapshot.adaptiveEventsTriggered ? 'ADAPTIVE EVENTS ' + adaptiveSnapshot.adaptiveEventsTriggered + ' · CHALLENGES ' + adaptiveSnapshot.challengesCompleted + '/' + adaptiveSnapshot.adaptiveEventsTriggered
      : 'ADAPTIVE WAVE DIRECTOR · STANDBY';
    const chainSnapshot = zombieAnnexOperationChain.snapshot();
    const chainStatus = $('zombies-operation-chain-status');
    if (chainStatus) chainStatus.textContent = chainSnapshot.status === 'active'
      ? 'ANNEX OPERATION · ' + chainSnapshot.phase.name + ' · ' + chainSnapshot.progress + '/' + chainSnapshot.phase.target
      : chainSnapshot.status === 'completed' ? 'ANNEX OPERATION COMPLETE · ' + chainSnapshot.runsCompleted + ' SECURED'
      : 'ANNEX OPERATION BOARD · AVAILABLE AFTER ARCHIVE WARDEN DEFEAT';
    const activeAnnexMission = zombieAnnexMissions.activeMission;
    if (activeAnnexMission) $('zombies-interaction').textContent = 'ANNEX MISSION · ' + activeAnnexMission.variantName + ' · ' + activeAnnexMission.name + ' · ' + Math.floor(zombieAnnexMissions.progress) + '/' + activeAnnexMission.target + (activeAnnexMission.event === 'hold' ? ' SECONDS' : '');
    const boss = [...zombies.values()].find(item => item.archetype === 'boss');
    $('zombies-boss-panel').classList.toggle('visible', Boolean(boss));
    if (boss) {
      const bossHealthPercent = Math.max(0, Math.min(100, boss.health / boss.maxHealth * 100));
      $('zombies-boss-health-fill').style.width = bossHealthPercent + '%';
      $('zombies-boss-health-fill').parentElement?.setAttribute('aria-valuenow', String(Math.round(bossHealthPercent)));
      $('zombies-boss-health-fill').parentElement?.setAttribute('aria-valuetext', Math.ceil(bossHealthPercent) + ' percent boss condition');
      $('zombies-boss-phase').textContent = boss.bossController?.snapshot().label || 'WARDEN';
    }
    $('zombies-warning').textContent = zombieBossWarning;
    $('zombies-health').textContent = Math.ceil(playerHealth) + '%';
    $('zombies-health-fill').style.width = playerHealth + '%';
    $('zombies-health-fill').parentElement?.setAttribute('aria-valuenow', String(Math.round(Math.max(0, Math.min(100, playerHealth)))));
    $('zombies-health-fill').parentElement?.setAttribute('aria-valuetext', Math.ceil(playerHealth) + ' percent operator condition');
    $('zombies-phase').textContent = state.phase === 'intermission'
      ? 'AREA SECURE · NEXT WAVE IN ' + Math.ceil(state.intermissionRemaining)
      : state.phase === 'spawning' ? 'HOSTILE SIGNALS DETECTED' : 'CONTAINMENT ACTIVE';
    $('zombies-time').textContent = Math.floor(zombieElapsed / 60) + ':' + String(Math.floor(zombieElapsed % 60)).padStart(2, '0');
    renderZombieChallengeList();
  }

  function updateZombies(dt) {
    if (!matchActive || !zombieWaves || !aiSystem) return;
    zombieElapsed += dt;
    zombieAttackGrace = Math.max(0, zombieAttackGrace - dt);
    zombieBarricadeDamageGrace = Math.max(0, zombieBarricadeDamageGrace - dt);
    zombieBossWarningRemaining = Math.max(0, zombieBossWarningRemaining - dt);
    if (zombieBossWarningRemaining <= 0 && zombieBossWarning && ![...zombies.values()].some(item => item.bossController?.snapshot().warningRemaining > 0)) zombieBossWarning = '';
    for (const event of zombieWaves.update(dt)) {
      if (event.type === 'spawn') spawnZombie({ ...event, count: zombieWaves.countForWave(event.wave) });
      if (event.type === 'wave-start') {
        replayRecorder.event('wave-start', { wave: event.wave });
        applyZombieChallengeEvent('wave-reach', event.wave); audioSystem.play('wave-start'); audioSystem.play('zombie-growl', { intensity: .35 });
        const adaptive = zombieAnnexWaveDirector.startWave({
          wave: event.wave,
          surgeActive: zombieAnnexContainmentEvents.status === 'active',
          operationSweep: zombieAnnexOperationChain.phase?.id === 'sweep',
          formationsCleared: zombieAnnexFormations.formationsCleared,
        });
        zombieWaves.config.spawnInterval = ZOMBIE_WAVE_CONFIG.spawnInterval * adaptive.spawnIntervalMultiplier;
        zombieWaves.config.baseAliveLimit = ZOMBIE_WAVE_CONFIG.baseAliveLimit + adaptive.aliveLimitBonus;
        zombieWaves.config.maxAlive = ZOMBIE_WAVE_CONFIG.maxAlive + adaptive.aliveLimitBonus;
        zombieWaves.pending += adaptive.extraHostiles;
        if (adaptive.challenge) combatFeed.announce('ADAPTIVE ANNEX CHALLENGE', adaptive.challenge.title + ' · ELIMINATE ' + adaptive.challenge.target + ' ANNEX HOSTILES · +' + adaptive.challenge.reward + ' POINTS', 'warning', 4);
        const annexEncounter = getZombieSectorEncounter('records-annex', event.wave, zombieProgression ? [...zombieProgression.unlockedDoors] : []);
        $('aim-status').textContent = adaptive.extraHostiles ? 'WAVE ' + event.wave + ' · ADAPTIVE ANNEX PRESSURE' : annexEncounter ? 'WAVE ' + event.wave + ' · ARCHIVE BREACH' : 'WAVE ' + event.wave + ' · HOSTILES INBOUND';
        combatFeed.announce(annexEncounter ? annexEncounter.name : 'WAVE ' + event.wave, annexEncounter ? annexEncounter.description : 'HOSTILES INBOUND · HOLD THE QUARANTINE YARD', 'warning', 3.2);
      }
      if (event.type === 'wave-clear') {
        const bonus = zombieProgression?.awardWaveClear(event.wave);
        const pointsMultiplier = (zombieMatchModifier.rewardMultiplier || 1) * zombieAnnexWaveDirector.rewardMultiplier;
        if (pointsMultiplier > 1 && bonus?.amount) zombieProgression?.award(bonus.amount * (pointsMultiplier - 1), 'modifier-bonus');
        applyZombieChallengeEvent('wave');
        $('aim-status').textContent = 'WAVE ' + event.wave + ' CLEARED · +' + (bonus?.amount || 0) + ' POINTS';
        audioSystem.play('wave-clear');
        combatFeed.announce('WAVE ' + event.wave + ' SECURED', '+' + (bonus?.amount || 0) + ' POINTS · PREPARE FOR THE NEXT WAVE', 'success', 3.2);
      }
    }
    const currentWave = zombieWaves.snapshot().wave;
    for (const formation of zombieAnnexFormations.update(dt)) spawnAnnexFormationHostiles(formation);
    if (!zombieSectorBossSpawned && zombieProgression?.sectorsControlled > 0 && currentWave >= ZOMBIE_SECTOR_BOSS.firstWave) {
      const started = zombieSectorBossEncounter.start({ wave: currentWave, sectorControlled: true });
      if (started) {
        zombieSectorBossSpawned = true;
        spawnZombie({ id: 'annex-sector-boss', wave: currentWave, index: 0, count: 1, sectorBoss: true, profile: { id: 'boss', name: ZOMBIE_SECTOR_BOSS.name, maxHealth: ZOMBIE_SECTOR_BOSS.maxHealth, speed: ZOMBIE_SECTOR_BOSS.speed, damage: ZOMBIE_SECTOR_BOSS.damage, attackCooldown: ZOMBIE_SECTOR_BOSS.attackCooldown, bonusPoints: ZOMBIE_SECTOR_BOSS.bonusPoints } });
        $('aim-status').textContent = 'ANNEX LOCKDOWN · ARCHIVE WARDEN DETECTED · SURVIVE AND ELIMINATE THE BOSS';
        combatFeed.announce('RECORDS ANNEX LOCKDOWN', 'Archive Warden detected · lockdown systems active', 'warning', 5);
      }
    }
    if (zombieSectorBossEncounter.status === 'active') {
      const inSector = Math.hypot(player.position.x, player.position.z + 29) <= ZOMBIE_SECTOR_BOSS.lockdownRadius;
      const bossAlive = zombies.has('annex-sector-boss');
      const lockdown = zombieSectorBossEncounter.update(dt, { playerInSector: inSector, bossAlive });
      if (lockdown.damage && playerAlive) {
        playerHealth = Math.max(0, playerHealth - lockdown.damage);
        audioSystem.play('player-damage', { intensity: .72 });
        combatFeed.push('LOCKDOWN EXPOSURE', '-' + lockdown.damage + ' HEALTH · RETURN TO THE ANNEX', 'warning');
        if (playerHealth <= 0) { replayRecorder.event('player-down', { cause: 'annex-lockdown', wave: currentWave }); playerAlive = false; playerDeaths++; player.enabled = false; player.active = false; player.keys.clear(); player.velocity.set(0, 0, 0); finishMatch(); return; }
      }
      if (lockdown.status === 'breached') {
        $('aim-status').textContent = 'ANNEX LOCKDOWN BREACHED · ARCHIVE WARDEN REMAINS ACTIVE';
        combatFeed.announce('LOCKDOWN BREACHED', 'Containment pressure is escalating', 'danger', 4);
      } else if (lockdown.status === 'active') {
        $('aim-status').textContent = 'ANNEX LOCKDOWN · ' + Math.ceil(lockdown.remaining) + 's · ' + (inSector ? 'ELIMINATE THE ARCHIVE WARDEN' : 'RETURN TO THE ANNEX');
      }
    }
    const surgeDistance = Math.hypot(player.position.x - ZOMBIE_ANNEX_SURGE.hazardCenter.x, player.position.z - ZOMBIE_ANNEX_SURGE.hazardCenter.z);
    const surgeState = zombieAnnexContainmentEvents.update(dt, {
      wave: currentWave,
      sectorSecured: zombieSectorBossEncounter.status === 'secured',
      playerInHazardZone: surgeDistance <= ZOMBIE_ANNEX_SURGE.hazardRadius,
    });
    if (zombieSurgeVisual) {
      const warning = surgeState.status === 'warning';
      const active = surgeState.status === 'active';
      const visible = warning || active;
      zombieSurgeVisual.ring.visible = visible;
      zombieSurgeVisual.beacon.visible = visible;
      zombieSurgeVisual.light.visible = visible;
      const color = active ? 0xff553f : warning ? 0xffbd65 : 0x8c9b86;
      zombieSurgeVisual.ring.material.color.setHex(color);
      zombieSurgeVisual.beacon.material.color.setHex(color);
      zombieSurgeVisual.light.color.setHex(color);
      zombieSurgeVisual.light.intensity = active ? 2.4 : warning ? 1.2 : .2;
    }
    if (surgeState.event === 'active') spawnAnnexFormation('surge-response', currentWave);
    if (surgeState.event === 'warning') {
      $('aim-status').textContent = 'ANNEX CONTAINMENT SURGE IMMINENT · CLEAR THE MARKED VENT ZONE';
      combatFeed.announce('CONTAINMENT SURGE WARNING', 'Archive vent pressure rising · leave the marked hazard zone', 'warning', 5);
    } else if (surgeState.event === 'active') {
      $('aim-status').textContent = 'CONTAINMENT SURGE ACTIVE · AVOID THE RED VENT ZONE';
      combatFeed.announce('CONTAINMENT SURGE ACTIVE', 'Vent hazard live · hostile movement pressure increased', 'danger', 5);
    } else if (surgeState.event === 'complete') {
      zombieProgression?.award(surgeState.reward, 'annex-containment-surge');
      $('aim-status').textContent = 'CONTAINMENT SURGE SURVIVED · +' + surgeState.reward + ' POINTS';
      combatFeed.announce('CONTAINMENT SURGE CONTAINED', 'Annex systems stabilized · +' + surgeState.reward + ' points', 'success', 5);
    } else if (surgeState.event === 'cooled') {
      combatFeed.announce('ANNEX VENT STABLE', 'Containment pressure returned to baseline', 'info', 3);
    }
    if (surgeState.damage && playerAlive) {
      playerHealth = Math.max(0, playerHealth - surgeState.damage);
      audioSystem.play('player-damage', { intensity: .72 });
      $('aim-status').textContent = 'CONTAINMENT VENT EXPOSURE · -' + surgeState.damage + ' HEALTH';
      combatFeed.push('VENT EXPOSURE', '-' + surgeState.damage + ' HEALTH · EXIT THE MARKED ZONE', 'warning');
      if (playerHealth <= 0) {
        replayRecorder.event('player-down', { cause: 'annex-vent' });
        playerAlive = false; playerDeaths++;
        player.enabled = false; player.active = false; player.keys.clear(); player.velocity.set(0, 0, 0);
        finishMatch();
        return;
      }
    }
    const annexEncounter = getZombieSectorEncounter('records-annex', zombieWaves.snapshot().wave, zombieProgression ? [...zombieProgression.unlockedDoors] : []);
    const annexInsideForMission = Math.hypot(player.position.x, player.position.z + 29) <= 14;
    const annexMissionTick = zombieAnnexMissions.update(dt, { insideAnnex: annexInsideForMission });
    if (annexMissionTick?.completed) completeAnnexMission(annexMissionTick);
    if (zombieProgression?.sectorDefense.status === 'active') {
      const defense = ZOMBIE_SECTOR_DEFENSE;
      const hostilesNearby = [...zombies.values()].filter(item => Math.hypot(item.agent.position.x, item.agent.position.z + 26.4) <= defense.radius).length;
      const inZone = Math.hypot(player.position.x, player.position.z + 26.4) <= defense.radius;
      const defenseState = zombieProgression.updateSectorDefense(dt, { playerInZone: playerAlive && inZone, hostilesNearby });
      if (defenseState.status === 'secured') {
        $('aim-status').textContent = 'ARCHIVE RELAY DEFENDED · +' + defense.reward + ' POINTS · ARCHIVE INDEX UNLOCKED';
        combatFeed.announce('RELAY DEFENSE SUCCESSFUL', 'Archive Index terminal is now accessible · +' + defense.reward + ' points', 'success', 4);
      } else {
        $('aim-status').textContent = 'DEFEND ARCHIVE RELAY · ' + Math.ceil(defenseState.remaining) + 's · HOSTILES IN ZONE ' + hostilesNearby + (inZone ? '' : ' · RETURN TO RELAY');
      }
    }
    zombieSectorHazardCooldown = Math.max(0, zombieSectorHazardCooldown - dt);
    if (annexEncounter && playerAlive) {
      const hazard = annexEncounter.hazard;
      const hazardDistance = Math.hypot(player.position.x - hazard.center.x, player.position.z - hazard.center.z);
      if (hazardDistance <= hazard.radius && zombieSectorHazardCooldown <= 0) {
        const filteredDamage = Math.max(1, Math.ceil(hazard.damage * zombieAnnexRecovery.gasDamageMultiplier));
        const damage = hasPerk('fortified', equippedLoadout) ? Math.max(1, Math.ceil(filteredDamage * .8)) : filteredDamage;
        playerHealth = Math.max(0, playerHealth - damage);
        zombieSectorHazardCooldown = hazard.interval;
        audioSystem.play('player-damage', { intensity: .65 });
        $('aim-status').textContent = 'TOXIC ARCHIVE GAS · LEAVE THE GREEN HAZARD ZONE';
        combatFeed.push('CONTAINMENT GAS EXPOSURE', '-' + damage + ' HEALTH · EXIT THE MARKED AREA', 'warning');
        if (playerHealth <= 0) {
          replayRecorder.event('player-down', { cause: 'annex-gas' });
          playerAlive = false; playerDeaths++;
          player.enabled = false; player.active = false; player.keys.clear(); player.velocity.set(0, 0, 0);
          finishMatch();
          return;
        }
      }
    }
    for (const zombie of zombies.values()) {
      if (zombie.agent.patrolPoints[0]) zombie.agent.patrolPoints[0].copy(player.position);
      zombie.stunnedRemaining = Math.max(0, zombie.stunnedRemaining - dt);
      zombie.barricadeAttackCooldown = Math.max(0, (zombie.barricadeAttackCooldown || 0) - dt);
      zombie.buffRemaining = Math.max(0, zombie.buffRemaining - dt);
      zombie.agent.speed = zombie.stunnedRemaining > 0 ? 0 : zombie.baseSpeed * (zombie.buffRemaining > 0 ? 1.2 : 1) * (zombieMatchModifier.id === 'nightmare' ? 1.12 : 1) * zombieAnnexContainmentEvents.hostileSpeedMultiplier;
      if (zombie.archetype === 'runner') {
        zombie.runnerCooldown = Math.max(0, zombie.runnerCooldown - dt);
        zombie.runnerBurstRemaining = Math.max(0, zombie.runnerBurstRemaining - dt);
        if (zombie.runnerCooldown <= 0 && zombie.runnerBurstRemaining <= 0 && zombie.agent.position.distanceTo(player.position) > 7) {
          zombie.runnerBurstRemaining = 1.15;
          zombie.runnerCooldown = 6.2;
          $('aim-status').textContent = 'RUNNER SURGE · FAST HOSTILE APPROACHING';
          audioSystem.play('runner-surge');
        }
        if (zombie.runnerBurstRemaining > 0 && zombie.stunnedRemaining <= 0) zombie.agent.speed = Math.min(4.8, zombie.baseSpeed * 1.42);
      }
      if (zombie.archetype === 'screamer') {
        zombie.screamerCooldown = Math.max(0, zombie.screamerCooldown - dt);
        if (zombie.screamerCooldown <= 0) {
          zombie.screamerCooldown = 8.5;
          zombie.auraRing.visible = true;
          zombie.auraRemaining = 1.5;
          for (const nearby of zombies.values()) {
            if (nearby !== zombie && nearby.agent.position.distanceTo(zombie.agent.position) <= 12) nearby.buffRemaining = Math.max(nearby.buffRemaining, 3.2);
          }
          $('aim-status').textContent = 'SCREAMER PULSE · NEARBY HOSTILES ENERGIZED';
          audioSystem.play('screamer-pulse');
        }
        zombie.auraRemaining = Math.max(0, (zombie.auraRemaining || 0) - dt);
        if (zombie.auraRemaining <= 0) zombie.auraRing.visible = false;
      }
      if (zombie.archetype === 'boss' && zombie.bossController) {
        const phase = getZombieBossPhase(zombie.health, zombie.maxHealth);
        zombie.agent.speed = zombie.stunnedRemaining > 0 ? 0 : zombie.baseSpeed * phase.speed;
      }
    }
    aiSystem.update(dt, playerAlive ? player.position : null);
    for (const [id, zombie] of [...zombies]) {
      if (!zombies.has(id)) continue;
      zombie.group.position.set(zombie.agent.position.x, zombie.agent.position.y, zombie.agent.position.z);
      const zombiePose = zombie.stunnedRemaining > 0 ? 'stunned' : zombie.agent.state === AI_STATES.ENGAGE ? 'engage' : zombie.agent.state === AI_STATES.INVESTIGATE ? 'alert' : 'moving';
      animateCharacter(zombie.animation, visualClock, zombie.agent.speed, zombie.stunnedRemaining > 0 ? 0 : 1, zombiePose);
      zombie.group.rotation.y = Math.atan2(zombie.agent.forward.x, zombie.agent.forward.z);
      zombie.attackCooldown = Math.max(0, zombie.attackCooldown - dt);
      zombie.reconRemaining = Math.max(0, zombie.reconRemaining - dt);
      zombie.reconMarker.visible = zombie.reconRemaining > 0;
      zombie.healthBack.visible = zombie.archetype === 'boss' || zombie.health < zombie.maxHealth;
      zombie.healthBar.visible = zombie.archetype === 'boss' || zombie.health < zombie.maxHealth;
      zombie.healthBar.scale.x = Math.max(.02, zombie.health / zombie.maxHealth);
      zombie.healthBar.position.x = -(1 - zombie.health / zombie.maxHealth) * (zombie.archetype === 'boss' ? .71 : .42);
      if (activeMine && zombie.agent.position.distanceTo(activeMine.position) <= 2.8) {
        const minePosition = activeMine.position.clone();
        scene.remove(activeMine.mesh); activeMine.mesh.geometry.dispose(); activeMine.mesh.material.dispose(); activeMine = null;
        applyAreaDamage(minePosition, 2.8, 76);
        $('aim-status').textContent = 'PULSE MINE TRIGGERED';
      }
      const distance = zombie.agent.position.distanceTo(player.position);
      if (zombie.archetype === 'boss' && zombie.bossController) {
        const bossEvents = zombie.bossController.update(dt, zombie.health, distance);
        const warning = zombie.bossController.snapshot();
        if (zombie.telegraphRing) {
          zombie.telegraphRing.visible = warning.warningRemaining > 0;
          zombie.telegraphRing.scale.setScalar(warning.warningRemaining > 0 ? warning.warningRadius / zombie.group.scale.x : 1);
          zombie.telegraphRing.material.opacity = warning.warningRemaining > 0 ? .42 + .45 * (1 - warning.warningRemaining / Math.max(.01, warning.warningDuration)) : .0;
        }
        for (const event of bossEvents) {
          if (event.type === 'phase-change') { audioSystem.play('phase-change'); $('aim-status').textContent = 'WARDEN ' + event.label; zombieBossWarning = event.label; zombieBossWarningRemaining = 2.5; }
          if (event.type === 'warning') { audioSystem.play('boss-warning', { intensity: 1.1 }); zombieBossWarning = 'WARDEN SLAM · MOVE OUT OF THE WARNING RING'; zombieBossWarningRemaining = event.duration; $('aim-status').textContent = zombieBossWarning; }
          if (event.type === 'slam') {
            audioSystem.play('boss-slam', { intensity: event.hit ? 1.25 : .9 });
            zombieBossWarning = '';
            zombieBossWarningRemaining = 0;
            if (zombie.telegraphRing) zombie.telegraphRing.visible = false;
            if (event.hit && playerAlive && zombieAttackGrace <= 0) {
              const damage = hasPerk('fortified', equippedLoadout) ? Math.ceil(event.damage * .8) : event.damage;
              audioSystem.play('player-damage', { intensity: 1.1 });
              playerHealth = Math.max(0, playerHealth - damage);
              zombieAttackGrace = .65;
              $('aim-status').textContent = 'WARDEN SHOCKWAVE · EVADE THE NEXT WARNING';
              if (playerHealth <= 0) {
                replayRecorder.event('player-down', { cause: 'warden-shockwave' });
                playerAlive = false; playerDeaths++;
                player.enabled = false; player.active = false; player.keys.clear(); player.velocity.set(0, 0, 0);
                finishMatch();
                break;
              }
            } else $('aim-status').textContent = 'WARDEN SHOCKWAVE EVADED';
          }
        }
      }
      if (playerAlive && zombie.stunnedRemaining <= 0 && zombie.barricadeAttackCooldown <= 0 && zombieBarricadeDamageGrace <= 0 && zombieProgression) {
        for (const barricade of ZOMBIE_BARRICADES) {
          const boards = zombieProgression.barricadeBoards.get(barricade.id) || 0;
          if (boards > 0 && Math.hypot(player.position.x - barricade.position.x, player.position.z - barricade.position.z) <= 7 && Math.hypot(zombie.agent.position.x - barricade.position.x, zombie.agent.position.z - barricade.position.z) <= 1.9) {
            const damaged = zombieProgression.damageBarricade(barricade.id);
            if (damaged) { audioSystem.play('barricade-hit', { intensity: .85 }); refreshZombieBarricadeVisual(barricade.id, damaged.boards); zombie.barricadeAttackCooldown = 1.6; zombieBarricadeDamageGrace = .75; $('aim-status').textContent = barricade.name + ' BARRICADE UNDER ATTACK'; }
            break;
          }
        }
      }
      const attackRange = zombie.archetype === 'brute' || zombie.archetype === 'boss' ? 2.35 : 1.75;
      if (playerAlive && zombie.stunnedRemaining <= 0 && zombie.archetype !== 'boss' && distance <= attackRange && zombie.attackCooldown <= 0 && zombieAttackGrace <= 0) {
        zombie.attackCooldown = zombie.archetype === 'brute' ? 1.8 : zombie.attackCooldown;
        zombieAttackGrace = .48;
        audioSystem.play(zombie.archetype === 'brute' ? 'brute-impact' : 'zombie-attack', { intensity: .9 });
        audioSystem.play('player-damage', { intensity: .62 });
        const modifierDamage = zombieMatchModifier.id === 'nightmare' ? 1.25 : 1;
        const incomingDamage = Math.ceil((hasPerk('fortified', equippedLoadout) ? zombie.attackDamage * 0.8 : zombie.attackDamage) * modifierDamage);
        playerHealth = Math.max(0, playerHealth - incomingDamage);
        $('aim-status').textContent = zombie.archetype === 'brute' ? 'BRUTE IMPACT · OPERATOR UNDER ATTACK' : 'CONTAINMENT BREACH · OPERATOR UNDER ATTACK';
        if (playerHealth <= 0) {
          replayRecorder.event('player-down', { cause: 'zombie-attack' });
          playerAlive = false; playerDeaths++;
          player.enabled = false; player.active = false; player.keys.clear(); player.velocity.set(0, 0, 0);
          finishMatch();
          break;
        }
      }
    }
    zombieHudRefreshRemaining -= dt;
    if (zombieHudRefreshRemaining <= 0) {
      renderZombiesHud();
      zombieHudRefreshRemaining = 0.12;
    }
  }

  function startZombiesMatch(modifierId = 'standard') {
    zombieMatchModifier = getZombieMatchModifier(modifierId);
    buildZombieArena();
    resetEquipmentCharges();
    objectiveSystem = null; searchDestroy = null; gunGame = null;
    aiSystem?.dispose();
    for (const enemy of enemies.values()) disposeEnemyModel(enemy.group);
    enemies.clear(); respawnTimers.clear(); botRecords.clear();
    clearZombies();
    objectiveMarkerGroup.visible = false;
    for (const child of [...objectiveMarkerGroup.children]) {
      objectiveMarkerGroup.remove(child);
      child.traverse(object => { object.geometry?.dispose(); if (object.material && !Array.isArray(object.material)) object.material.dispose(); });
    }
    objectiveMarkers.clear();
    for (const mesh of objectiveTagMeshes.values()) { scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); }
    objectiveTagMeshes.clear();
    pendingPlayerShot = null; keyboardReload = false; keyboardSwitch = false; keyboardTactical = false; keyboardLethal = false; keyboardInteract = false;
    aiSystem = new AISystem({ colliders: world.colliders, difficulty: getAIDifficultySettings().difficulty });
    zombieWaves = new ZombieWaveSystem(zombieMatchModifier.waveConfig);
    zombieProgression = new ZombieProgressionSystem();
    zombieWaves.start();
    const careerSave = loadSave();
    zombieRunChallenges = createZombieRunChallenges((careerSave.profile.zombieMatches || 0) + 1);
    zombieChallengeHudKey = '';
    zombieChallengeXP = 0; zombieChallengesCompleted = 0;
    zombieSectorBossEncounter = new ZombieSectorBossEncounter(); zombieAnnexRecovery = new ZombieAnnexRecoverySystem(); zombieAnnexMissions = new ZombieAnnexMissionSystem(); zombieAnnexOperationChain = new ZombieAnnexOperationChainSystem(); zombieAnnexContainmentEvents = new ZombieAnnexContainmentEventSystem(); zombieAnnexFormations = new ZombieAnnexFormationDirector(); zombieAnnexWaveDirector = new ZombieAnnexWaveDirector(); zombieAnnexEventContracts = new ZombieAnnexEventContractSystem(); zombieAnnexTacticalOperations = new ZombieAnnexTacticalOperationSystem(); zombieSectorBossSpawned = false;
    zombieMatchKills = 0; zombieElapsed = 0; zombieAttackGrace = 0; zombieBarricadeDamageGrace = 0; zombieSectorHazardCooldown = 0; zombieSpecialKills = 0; zombieBossesDefeated = 0; zombieBossWarning = ''; zombieBossWarningRemaining = 0;
    for (const barricade of ZOMBIE_BARRICADES) refreshZombieBarricadeVisual(barricade.id, 2, false);
    aiSystem.navigation = new AINavigationGrid(world.colliders);
    playerAlive = true; playerHealth = 100; playerDeaths = 0; playerKills = 0;
    playerInvulnerable = 0; matchActive = true; matchOver = false; matchRecorded = false;
    matchStartedAt = new Date().toISOString();
    replayRecorder.start({ mode: activeMode, mapId: 'quarantine-yard' });
    playerSpawn.set(0, .08, 18);
    player.position.copy(playerSpawn); player.velocity.set(0, 0, 0); player.grounded = true;
    player.yaw = Math.PI; player.pitch = 0; camera.rotation.set(0, Math.PI, 0);
    $('ffa-hud').classList.remove('visible'); $('ffa-hud').classList.remove('team-mode');
    $('objective-hud').classList.remove('visible');
    $('zombies-hud').classList.add('visible');
    $('zombies-boss-panel').classList.remove('visible');
    $('zombies-warning').textContent = '';
    $('ffa-result').classList.remove('visible');
    $('zombies-interaction').textContent = 'E / X  ·  SEARCH THE QUARANTINE YARD FOR HIDDEN INTEL';
    $('aim-status').textContent = 'QUARANTINE YARD · ' + zombieMatchModifier.name + ' · WAVE 01';
    combatFeed.announce(zombieMatchModifier.name, zombieMatchModifier.description, 'warning', 4);
    renderZombiesHud();
  }

  function spawnEnemy(definition) {
    if (!aiSystem || enemies.has(definition.id)) return;
    const team = activeMode === 'ffa' || activeMode === 'gun-game' ? definition.id : definition.team;
    const patrolPoints = definition.patrol.map(point => ({ ...point }));
    if (searchDestroy) {
      const siteIndex = Math.floor(Number(definition.id.slice(-2)) / 2) % searchSites.length;
      const site = searchDestroy.bombState === 'planted' ? searchSites.find(item => item.id === searchDestroy.site) : searchSites[siteIndex];
      if (site) patrolPoints.splice(0, patrolPoints.length, { x: site.x, y: 0.08, z: site.z });
    }
    if (objectiveSystem && activeMode !== 'kill-confirmed') {
      const zones = objectiveSystem.definition.zones;
      if (zones.length) {
        const zone = activeMode === 'hardpoint' || activeMode === 'king-of-hill'
          ? objectiveSystem.activeZone
          : zones[Number(definition.id.slice(-2)) % zones.length];
        patrolPoints.splice(0, patrolPoints.length, { x: zone.x, y: 0.08, z: zone.z });
      }
    }
    const agent = aiSystem.addAgent({
      id: definition.id,
      team,
      position: definition.position,
      patrolPoints,
      speed: 2.55 + (Number(definition.id.slice(-2)) % 3) * 0.22,
      viewDistance: 26,
      viewAngle: Math.PI * 0.68,
    });
    agent.forward.set(playerSpawn.x - agent.position.x, 0, playerSpawn.z - agent.position.z).normalize();
    const visual = makeEnemyModel(definition.id, definition.position, team);
    enemies.set(definition.id, { agent, team, ...visual });
    replayRecorder.event('actor-spawn', { actorId: definition.id, team, actorType: 'operator' });
    if (!botRecords.has(definition.id)) botRecords.set(definition.id, { kills: 0, deaths: 0, team, tier: 0 });
    gunGame?.register(definition.id);
  }

  function awardTeamPoint(team) {
    if (activeMode !== 'tdm') return;
    if (team === 'blue') blueTeamScore = Math.min(30, blueTeamScore + 1);
    if (team === 'red') redTeamScore = Math.min(30, redTeamScore + 1);
  }

  function resolveSearchDestroyRound(result) {
    if (!result) return;
    replayRecorder.event('round-result', { round: searchDestroy.round, team: result.team, reason: result.reason || 'round-complete' });
    $('aim-status').textContent = `${result.team.toUpperCase()} TEAM WON ROUND ${searchDestroy.round}`;
    combatFeed.announce(result.team === 'blue' ? 'ROUND WON' : 'ROUND LOST', result.team.toUpperCase() + ' team won round ' + searchDestroy.round + ' · ' + (result.reason || 'round complete'), result.team === 'blue' ? 'success' : 'hostile', 3.2);
    if (searchDestroy.finished) finishMatch();
    else {
      roundIntermission = 3.5;
      player.enabled = false;
      player.active = false;
      player.keys.clear();
      player.velocity.set(0, 0, 0);
    }
  }

  function beginNextSearchDestroyRound() {
    if (!searchDestroy || searchDestroy.finished) return;
    searchDestroy.startRound();
    matchRemaining = searchDestroy.remaining;
    for (const enemy of enemies.values()) disposeEnemyModel(enemy.group);
    enemies.clear();
    respawnTimers.clear();
    aiSystem?.dispose();
    aiSystem = new AISystem({ colliders: world.colliders, difficulty: getAIDifficultySettings().difficulty });
    playerAlive = true;
    playerHealth = 100;
    resetEquipmentCharges();
    playerSpawn.set(activeMap.blueSpawn.x, activeMap.blueSpawn.y, activeMap.blueSpawn.z);
    player.position.copy(playerSpawn);
    player.velocity.set(0, 0, 0);
    player.grounded = true;
    player.yaw = searchDestroy.attackerTeam === 'blue' ? 0 : Math.PI;
    player.pitch = 0;
    camera.rotation.set(0, player.yaw, 0);
    player.start();
    for (const definition of enemySpawns) spawnEnemy(definition);
    $('aim-status').textContent = `ROUND ${searchDestroy.round} · ${searchDestroy.attackerTeam.toUpperCase()} ATTACK`;
    combatFeed.announce('ROUND START', 'Round ' + searchDestroy.round + ' · ' + searchDestroy.attackerTeam.toUpperCase() + ' attack · ' + searchDestroy.defenderTeam.toUpperCase() + ' defend.', 'info', 2.6);
  }

  function renderGunGameHud() {
    if (!gunGame) return;
    const playerState = gunGame.snapshot('player');
    const leaders = gunGame.standings();
    $('objective-title').textContent = 'GUN GAME';
    $('objective-score').textContent = `YOU ${playerState.tier + 1}/${playerState.total} · LEADER ${leaders[0].tier + 1}/${playerState.total}`;
    $('objective-state').textContent = `CURRENT WEAPON: ${weaponSystem.definition.name} · ELIMINATE TO ADVANCE`;
    const seconds = Math.ceil(matchRemaining);
    $('objective-time').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }

  function updateSearchDestroyObjectives(dt, gameplayInput) {
    if (!searchDestroy || searchDestroy.phase !== 'active') return;
    const nearestSite = position => searchSites
      .map(site => ({ site, distance: Math.hypot(position.x - site.x, position.z - site.z) }))
      .sort((a, b) => a.distance - b.distance)[0];
    let interactionTeam = null;
    let siteId = null;
    if (playerAlive && (gameplayInput?.actions?.reload || keyboardInteract)) {
      const nearest = nearestSite(player.position);
      if (nearest && nearest.distance <= 3.6) {
        interactionTeam = 'blue';
        siteId = nearest.site.id;
      }
    }
    if (!interactionTeam) {
      let bestDistance = Infinity;
      for (const enemy of enemies.values()) {
        const nearest = nearestSite(enemy.agent.position);
        if (!nearest || nearest.distance > 3.2) continue;
        const canInteract = searchDestroy.bombState === 'carried'
          ? enemy.team === searchDestroy.attackerTeam
          : enemy.team === searchDestroy.defenderTeam && nearest.site.id === searchDestroy.site;
        if (canInteract && nearest.distance < bestDistance) {
          bestDistance = nearest.distance;
          interactionTeam = enemy.team;
          siteId = nearest.site.id;
        }
      }
    }
    const beforePhase = searchDestroy.phase;
    const beforeBombState = searchDestroy.bombState;
    const state = searchDestroy.update(dt, { interactionTeam, site: siteId });
    if (beforeBombState !== 'planted' && state.bombState === 'planted') {
      $('aim-status').textContent = 'OBJECTIVE PLANTED · SITE ' + state.site;
      combatFeed.announce('OBJECTIVE PLANTED', 'Site ' + state.site + ' is active. The opposing team must respond before the timer expires.', 'warning', 3.4);
    }
    matchRemaining = state.bombState === 'planted' ? state.bombRemaining : state.remaining;
    if (state.bombState === 'planted' && lastObjectiveTargetId !== `bomb-${state.site}`) {
      lastObjectiveTargetId = `bomb-${state.site}`;
      for (const enemy of enemies.values()) {
        if (enemy.agent.patrolPoints.length) enemy.agent.patrolPoints[0].set(searchSites.find(item => item.id === state.site).x, 0.08, searchSites.find(item => item.id === state.site).z);
        enemy.agent.patrolIndex = 0; enemy.agent.goalCell = null;
      }
    }
    if (beforePhase === 'active' && state.phase === 'intermission') resolveSearchDestroyRound({
      team: state.lastRoundWinner,
      reason: state.bombState === 'defused' ? 'defuse' : state.bombState === 'planted' ? 'plant' : 'round',
    });
    for (const [id, marker] of objectiveMarkers) {
      const planted = state.bombState === 'planted' && state.site === id;
      marker.ring.material.color.setHex(planted ? 0xff5d4f : id === 'A' ? 0xffbd65 : 0x65c5ff);
      marker.beacon.material.color.copy(marker.ring.material.color);
      marker.group.scale.setScalar(planted ? 1.22 : 1);
    }
    $('objective-hud').classList.add('visible');
    $('objective-title').textContent = `SEARCH & DESTROY · ROUND ${state.round}/7`;
    $('objective-score').textContent = `BLUE ${state.roundWins.blue} — RED ${state.roundWins.red} · ALIVE ${state.alive.blue}v${state.alive.red}`;
    const time = Math.ceil(state.bombState === 'planted' ? state.bombRemaining : state.remaining);
    $('objective-time').textContent = `${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`;
    $('objective-state').textContent = state.bombState === 'planted'
      ? `BOMB AT SITE ${state.site} · ${state.defenderTeam.toUpperCase()} DEFUSE / ${state.attackerTeam.toUpperCase()} DEFEND`
      : state.interaction.progress > 0
        ? `${state.interaction.team.toUpperCase()} ${state.interaction.team === state.attackerTeam ? 'PLANTING' : 'DEFUSING'} · ${Math.floor(state.interaction.progress / 3.5 * 100)}%`
        : `${state.attackerTeam.toUpperCase()} ATTACK · ${state.defenderTeam.toUpperCase()} DEFEND · HOLD X / R AT A OR B`;
  }

  function removeEnemy(id, attackerId = 'player') {
    const enemy = enemies.get(id);
    if (!enemy) return;
    const defeatedTeam = enemy.team;
    const attribution = combatAttribution.resolveElimination(id, attackerId);
    replayRecorder.event('elimination', { actorId: attackerId, targetId: id, team: defeatedTeam, attribution });
    if (attribution.assists.length) {
      const names = attribution.assists.map(item => item.actorId.toUpperCase()).join(', ');
      combatFeed.announce('ASSIST' + (attribution.assists.length > 1 ? 'S' : ''), names + ' · ' + id.toUpperCase() + ' · ' + attribution.assists.reduce((sum, item) => sum + item.damage, 0) + ' CONTRIBUTION DAMAGE', 'info', 2.8);
    }
    if (objectiveSystem?.mode === 'kill-confirmed') objectiveSystem.addEliminationTag(defeatedTeam, enemy.agent.position);
    if (attackerId === 'player') {
      audioSystem.play('elimination');
      combatFeed.push('TARGET NEUTRALIZED', id.toUpperCase() + (enemy.team ? ' · ' + enemy.team.toUpperCase() + ' TEAM' : ''), 'success');
      playerKills++;
      awardTeamPoint('blue');
      if (hasPerk('scavenger', equippedLoadout)) weaponSystem.addReserve(8);
    } else if (botRecords.has(attackerId)) {
      botRecords.get(attackerId).kills++;
      combatFeed.push('RIVAL ELIMINATION', attackerId.toUpperCase() + ' NEUTRALIZED ' + id.toUpperCase(), 'hostile');
      const attacker = enemies.get(attackerId);
      if (attacker) awardTeamPoint(attacker.team);
    }
    if (gunGame && (attackerId === 'player' || botRecords.has(attackerId))) {
      const progress = gunGame.advance(attackerId);
      if (attackerId === 'player') {
        weaponSystem.selectWeapon(progress.weaponId, { resetAmmo: true });
        $('aim-status').textContent = `GUN GAME · TIER ${progress.tier + 1}/${progress.total}`;
        combatFeed.announce('GUN GAME TIER ADVANCED', 'Tier ' + (progress.tier + 1) + ' of ' + progress.total, 'success', 2.6);
        renderGunGameHud();
      } else if (botRecords.has(attackerId)) {
        botRecords.get(attackerId).tier = progress.tier;
      }
      if (progress.winner) finishMatch();
    }
    if (botRecords.has(id)) botRecords.get(id).deaths++;
    if (activeMode === 'tdm' && attackerId === 'player' && defeatedTeam === playerTeam) {
      $('aim-status').textContent = 'FRIENDLY FIRE DISABLED';
    }
    aiSystem?.removeAgent(id);
    disposeEnemyModel(enemy.group);
    enemies.delete(id);
    if (searchDestroy) {
      const roundResult = searchDestroy.eliminate(defeatedTeam);
      if (roundResult) resolveSearchDestroyRound(roundResult);
    } else if (activeMode !== 'gun-game') {
      respawnTimers.set(id, 4.5);
    } else {
      gunGame?.register(id);
      respawnTimers.set(id, 4.5);
    }
    renderFfaHud();
  }

  function startCombatMatch() {
    resetEquipmentCharges();
    clearZombies();
    combatAttribution.reset();
    searchDestroy = activeMode === 'search-destroy' ? new SearchDestroyMatch() : null;
    if (searchDestroy) combatFeed.announce('ROUND START', 'Round 1 · ' + searchDestroy.attackerTeam.toUpperCase() + ' attack · ' + searchDestroy.defenderTeam.toUpperCase() + ' defend.', 'info', 2.6);
    gunGame = activeMode === 'gun-game' ? new GunGameProgression({ players: ['player', ...enemySpawns.map(item => item.id)] }) : null;
    if (gunGame) weaponSystem.selectWeapon(gunGame.weapon('player'), { resetAmmo: true });
    playerAlive = true;
    roundIntermission = 0;
    aiSystem?.dispose();
    for (const enemy of enemies.values()) disposeEnemyModel(enemy.group);
    enemies.clear();
    respawnTimers.clear();
    botRecords.clear();
    aiSystem = new AISystem({ colliders: world.colliders, difficulty: getAIDifficultySettings().difficulty });
    objectiveSystem = OBJECTIVE_DEFINITIONS[activeMode]
      ? new ObjectiveModeSystem({ mode: activeMode, zoneOverrides: activeMap.objectives[activeMode], onEvent: event => {
          replayRecorder.event('objective', event);
          const friendly = event.team === 'blue';
          const teamName = friendly ? 'BLUE' : 'RED';
          const tone = friendly ? 'friendly' : 'hostile';
          if (event.type === 'zone-captured') {
            $('aim-status').textContent = `${teamName} CAPTURED ZONE ${event.zone}`;
            combatFeed.announce(friendly ? 'OBJECTIVE CAPTURED' : 'RIVAL OBJECTIVE CAPTURED', teamName + ' team secured zone ' + event.zone, tone, 3);
          } else if (event.type === 'zone-neutralized') {
            $('aim-status').textContent = `${teamName} NEUTRALIZED ZONE ${event.zone}`;
            combatFeed.announce('OBJECTIVE NEUTRALIZED', teamName + ' team neutralized zone ' + event.zone, tone, 2.8);
          } else if (event.type === 'tag-confirmed') {
            $('aim-status').textContent = 'DOG TAG CONFIRMED';
            combatFeed.announce(friendly ? 'DOG TAG CONFIRMED' : 'RIVAL TAG CONFIRMED', friendly ? 'Your team secured an enemy tag.' : 'The rival team secured an enemy tag.', friendly ? 'success' : 'hostile', 2.5);
          } else if (event.type === 'tag-denied') {
            $('aim-status').textContent = 'DOG TAG DENIED';
            combatFeed.announce(friendly ? 'DOG TAG DENIED' : 'RIVAL TAG DENIED', friendly ? 'A friendly tag was recovered safely.' : 'The rival team recovered its tag.', friendly ? 'friendly' : 'hostile', 2.5);
          } else if (event.type === 'point-rotated') {
            $('aim-status').textContent = `HARDPOINT ${event.zone} ACTIVE`;
            combatFeed.announce('HARDPOINT ROTATED', 'New active zone: ' + event.zone, 'info', 2.8);
          }
        } }) : null;
    objectiveMarkerGroup.visible = Boolean(objectiveSystem || searchDestroy);
    lastObjectiveTargetId = null;
    for (const child of [...objectiveMarkerGroup.children]) {
      objectiveMarkerGroup.remove(child);
      child.traverse(object => { object.geometry?.dispose(); if (object.material && !Array.isArray(object.material)) object.material.dispose(); });
    }
    objectiveMarkers.clear();
    if (objectiveSystem) {
      for (const zone of objectiveSystem.definition.zones) {
        const group = new THREE.Group();
        const ring = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.12, 8, 40), new THREE.MeshBasicMaterial({ color: 0xc6c6a8, transparent: true, opacity: 0.9 }));
        ring.rotation.x = Math.PI / 2; ring.position.y = 0.16;
        const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 2.8, 8), new THREE.MeshBasicMaterial({ color: 0xc6c6a8, transparent: true, opacity: 0.48 }));
        beacon.position.y = 1.4;
        const label = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: 0xf0e7c8 }));
        label.position.y = 2.95;
        group.add(ring, beacon, label); group.position.set(zone.x, 0.04, zone.z);
        objectiveMarkerGroup.add(group); objectiveMarkers.set(zone.id, { group, ring, beacon });
      }
    }
    if (searchDestroy) {
      for (const site of searchSites) {
        const group = new THREE.Group();
        const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.13, 8, 36), new THREE.MeshBasicMaterial({ color: 0xffbd65, transparent: true, opacity: 0.9 }));
        ring.rotation.x = Math.PI / 2; ring.position.y = 0.14;
        const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 2.4, 8), new THREE.MeshBasicMaterial({ color: 0xffbd65, transparent: true, opacity: 0.45 }));
        beacon.position.y = 1.2;
        const label = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: 0xffe5b0 }));
        label.position.y = 2.55;
        group.add(ring, beacon, label); group.position.set(site.x, 0.04, site.z);
        objectiveMarkerGroup.add(group); objectiveMarkers.set(site.id, { group, ring, beacon });
      }
    }
    playerSpawn.set(activeMap.blueSpawn.x, activeMap.blueSpawn.y, activeMap.blueSpawn.z);
    for (const mesh of objectiveTagMeshes.values()) { scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); }
    objectiveTagMeshes.clear();
    playerHealth = 100;
    playerAlive = true;
    player.position.copy(playerSpawn);
    player.velocity.set(0, 0, 0);
    player.grounded = true;
    player.yaw = 0;
    player.pitch = 0;
    camera.rotation.set(0, 0, 0);
    playerKills = 0;
    playerDeaths = 0;
    blueTeamScore = 0;
    redTeamScore = 0;
    playerInvulnerable = 0;
    matchRemaining = activeMode === 'search-destroy' ? 90 : 240;
    matchShots = 0;
    matchHits = 0;
    matchHeadshots = 0;
    matchActive = true;
    matchOver = false;
    matchRecorded = false;
    matchStartedAt = new Date().toISOString();
    replayRecorder.start({ mode: activeMode, mapId: activeMap.id });
    mouseFire = false; mouseAim = false; keyboardReload = false; keyboardSwitch = false; keyboardTactical = false; keyboardLethal = false; keyboardInteract = false;
    pendingPlayerShot = null;
    for (const definition of (activeMode === 'ffa' ? enemySpawns.slice(0, 4) : enemySpawns)) spawnEnemy(definition);
    if (gunGame) weaponSystem.selectWeapon(gunGame.weapon('player'), { resetAmmo: true });
    $('ffa-result').classList.remove('visible');
    $('zombies-hud').classList.remove('visible');
    $('ffa-hud').classList.add('visible');
    $('ffa-hud').classList.toggle('team-mode', activeMode === 'tdm' || Boolean(objectiveSystem) || Boolean(searchDestroy));
    $('ffa-kills').previousElementSibling.textContent = activeMode === 'ffa' || activeMode === 'gun-game' ? 'ELIMINATIONS' : 'BLUE TEAM';
    $('ffa-leader').previousElementSibling.textContent = activeMode === 'ffa' || activeMode === 'gun-game' ? 'RIVAL LEAD' : 'RED TEAM';
    $('ffa-deaths').previousElementSibling.textContent = 'PLAYER DEATHS';
    $('objective-hud').classList.toggle('visible', Boolean(objectiveSystem || searchDestroy || gunGame));
    renderFfaHud();
  }

  function renderFfaHud() {
    const healthFill = $('ffa-health-fill');
    if (!healthFill) return;
    healthFill.style.width = playerHealth + '%';
    healthFill.parentElement?.setAttribute('aria-valuenow', String(Math.round(Math.max(0, Math.min(100, playerHealth)))));
    healthFill.parentElement?.setAttribute('aria-valuetext', Math.ceil(playerHealth) + ' percent condition');
    $('ffa-health-value').textContent = Math.ceil(playerHealth) + '%';
    $('ffa-kills').textContent = String(activeMode === 'tdm' || objectiveSystem || searchDestroy ? (searchDestroy?.roundWins.blue ?? objectiveSystem?.scores.blue ?? blueTeamScore) : playerKills).padStart(2, '0');
    $('ffa-deaths').textContent = String(playerDeaths).padStart(2, '0');
    const leader = activeMode === 'tdm' || objectiveSystem || searchDestroy ? (searchDestroy?.roundWins.red ?? objectiveSystem?.scores.red ?? redTeamScore) : Math.max(0, ...[...botRecords.values()].map(record => record.kills));
    $('ffa-leader').textContent = String(leader).padStart(2, '0');
    const seconds = Math.ceil(matchRemaining);
    $('ffa-time').textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }

  function getReplayResultLabel(replay, replayStored, saveSucceeded) {
    if (!replay) return 'NOT RECORDED';
    if (replayStored?.stored) return saveSucceeded ? 'SAVED LOCALLY' : 'CREATED BUT NOT PERSISTED · SAVE FAILED';
    if (replayStored?.reason === 'cleanup-required') return 'NOT SAVED · CLEANUP REQUIRED';
    if (replayStored?.reason === 'storage-unavailable') return 'NOT SAVED · STORAGE UNAVAILABLE';
    return 'NOT SAVED';
  }

  function setMatchResultDetails(entries) {
    $('match-result-announcement').textContent = '';
    const list = $('ffa-result-details');
    if (!list) return;
    const fragment = document.createDocumentFragment();
    for (const [label, value] of entries) {
      if (value === undefined || value === null || value === '') continue;
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = String(label);
      detail.textContent = String(value);
      row.append(term, detail);
      fragment.append(row);
    }
    list.replaceChildren(fragment);
  }

  function finishZombiesMatch() {
    if (matchOver) return;
    matchOver = true; matchActive = false; player.stop();
    audioSystem.setScene('paused');
    audioSystem.play('defeat-sting');
    zombieWaves?.end();
    const state = zombieWaves?.snapshot();
    const save = loadSave();
    const runProgress = zombieProgression?.snapshot();
    save.profile.zombieKills = (save.profile.zombieKills || 0) + zombieMatchKills;
    save.profile.zombiePointsEarned = (save.profile.zombiePointsEarned || 0) + (runProgress?.totalEarned || 0);
    save.profile.zombieWeaponsPurchased = (save.profile.zombieWeaponsPurchased || 0) + (runProgress?.purchasedWeapons.length || 0);
    save.profile.zombieDoorsUnlocked = (save.profile.zombieDoorsUnlocked || 0) + (runProgress?.unlockedDoors.length || 0);
    save.profile.zombieBarricadesRepaired = (save.profile.zombieBarricadesRepaired || 0) + (runProgress?.barricadeRepairs || 0);
    save.profile.zombieSpecialKills = (save.profile.zombieSpecialKills || 0) + zombieSpecialKills;
    save.profile.zombieBossesDefeated = (save.profile.zombieBossesDefeated || 0) + zombieBossesDefeated;
    save.profile.zombieSecretsFound = (save.profile.zombieSecretsFound || 0) + (runProgress?.secretsFound || 0);
    save.profile.zombieSecretPointsEarned = (save.profile.zombieSecretPointsEarned || 0) + (runProgress?.secretPointsEarned || 0);
    save.profile.zombieSectorsUnlocked = (save.profile.zombieSectorsUnlocked || 0) + ZOMBIE_MAP_SECTORS.filter(sector => runProgress?.unlockedDoors?.includes(sector.routeId)).length;
    save.profile.zombieMatches = (save.profile.zombieMatches || 0) + 1;
    const zombieRecord = recordZombieMatch(save, {
      wave: state?.wave || 1,
      kills: zombieMatchKills,
      survivalSeconds: zombieElapsed,
      pointsEarned: runProgress?.totalEarned || 0,
      pointsSpent: runProgress?.totalSpent || 0,
      weaponsPurchased: runProgress?.purchasedWeapons.length || 0,
      routesUnlocked: runProgress?.unlockedDoors.length || 0,
      barricadesRepaired: runProgress?.barricadeRepairs || 0,
      specialKills: zombieSpecialKills,
      bossesDefeated: zombieBossesDefeated,
      modifierId: zombieMatchModifier.id,
      challengesCompleted: zombieChallengesCompleted,
      challengeXP: zombieChallengeXP,
      secretsFound: runProgress?.secretsFound || 0,
      secretPointsEarned: runProgress?.secretPointsEarned || 0,
      sectorObjectivesCompleted: runProgress?.sectorObjectivesCompleted || 0,
      bossRecoveryClaims: zombieSectorBossEncounter.recoveryClaimed ? 1 : 0,
      bossRecoveryPoints: zombieSectorBossEncounter.recoveryClaimed ? 1800 : 0,
      annexUpgradesPurchased: zombieAnnexRecovery.upgrades.size,
      annexContractsCompleted: zombieAnnexRecovery.contract.completed,
      annexContractPoints: zombieAnnexRecovery.contract.rewardPoints,
      annexMissionsCompleted: zombieAnnexMissions.missionsCompleted,
      annexMissionVariants: { ...zombieAnnexMissions.variantRuns },
      annexOperationsStarted: zombieAnnexOperationChain.runsStarted,
      annexOperationsCompleted: zombieAnnexOperationChain.runsCompleted,
      annexOperationPoints: zombieAnnexOperationChain.totalReward,
      annexOperationVariantId: zombieAnnexOperationChain.variantId,
      annexOperationVariants: { ...zombieAnnexOperationChain.variantRuns },
      annexSurgesCompleted: zombieAnnexContainmentEvents.surgesCompleted,
      annexSurgeExposureDamage: zombieAnnexContainmentEvents.exposureDamage,
      annexSurgePoints: zombieAnnexContainmentEvents.pointsEarned,
      annexFormationsTriggered: zombieAnnexFormations.formationsTriggered,
      annexFormationsCleared: zombieAnnexFormations.formationsCleared,
      annexFormationHostilesEliminated: zombieAnnexFormations.formationHostilesEliminated,
      annexFormationBonusPoints: zombieAnnexFormations.bonusPoints,
      annexAdaptiveEvents: zombieAnnexWaveDirector.adaptiveEventsTriggered,
      annexAdaptiveHostiles: zombieAnnexWaveDirector.adaptiveHostilesAdded,
      annexAdaptiveChallengesCompleted: zombieAnnexWaveDirector.challengesCompleted,
      annexAdaptiveChallengesExpired: zombieAnnexWaveDirector.challengesExpired,
      annexAdaptiveRewardPoints: zombieAnnexWaveDirector.challengeRewardPoints,
      annexEventContractsAccepted: zombieAnnexEventContracts.accepted,
      annexEventContractsCompleted: zombieAnnexEventContracts.completed,
      annexEventContractPoints: zombieAnnexEventContracts.pointsEarned,
      annexEventContractCompletions: { ...zombieAnnexEventContracts.completedById },
      annexTacticalOperationsStarted: zombieAnnexTacticalOperations.started,
      annexTacticalOperationsCompleted: zombieAnnexTacticalOperations.completed,
      annexTacticalOperationPoints: zombieAnnexTacticalOperations.pointsEarned,
      annexTacticalOperationCompletions: { ...zombieAnnexTacticalOperations.completedById },
      annexMissionPoints: zombieAnnexMissions.totalReward,
      annexMasteryRewards: zombieAnnexMissions.masteryClaimed ? 2500 : 0,
      annexEliteCycles: zombieAnnexMissions.cyclesCompleted,
      annexElitePoints: zombieAnnexMissions.elitePoints,
      annexMasteryCosmetics: zombieAnnexMissions.masteryClaimed ? 1 : 0,
      bossRecoveryClaims: zombieSectorBossEncounter.recoveryClaimed ? 1 : 0,
      bossRecoveryPoints: zombieSectorBossEncounter.recoveryClaimed ? 1800 : 0,
      sectorDefenseWins: runProgress?.sectorDefenseWins || 0,
      sectorsControlled: runProgress?.sectorsControlled || 0,
      sectorControlPoints: runProgress?.sectorControlPoints || 0,
      secretIds: runProgress?.collectedSecrets || [],
      sectorsUnlocked: ZOMBIE_MAP_SECTORS.filter(sector => runProgress?.unlockedDoors?.includes(sector.routeId)).length,
      challenges: snapshotZombieRunChallenges(zombieRunChallenges),
    });
    if (playerDeaths > 0) save.profile.zombieDeaths = (save.profile.zombieDeaths || 0) + 1;
    const xpEarned = zombieMatchKills * 20 + (state?.wave || 1) * 50 + zombieSpecialKills * 40 + zombieBossesDefeated * 300;
    const milestoneXP = zombieRecord.newMilestones.reduce((total, item) => total + item.xp, 0);
    const chapterXP = zombieRecord.newChapters.reduce((total, item) => total + item.rewardXP, 0);
    const modifierAdjustedXP = calculateZombieModifierXP(xpEarned + milestoneXP + chapterXP + zombieChallengeXP, zombieMatchModifier.id);
    const progression = awardProgressionXP(save, modifierAdjustedXP);
    addZombieModifierXP(save, zombieMatchModifier.id, progression.earned, zombieRecord);
    const replay = replayRecorder.finish({ outcome: 'containment-lost', wave: state?.wave || 1, kills: zombieMatchKills, survivalSeconds: Math.floor(zombieElapsed), modifierId: zombieMatchModifier.id });
    const replayStored = replay ? storeMatchReplay(save, replay) : { stored: false };
    if (replayStored.stored) save.profile.replaysSaved = (save.profile.replaysSaved || 0) + 1;
    const historyResult = recordMatchHistory(save, { mode: activeMode, mapId: 'quarantine-yard', startedAt: matchStartedAt || new Date().toISOString(), endedAt: new Date().toISOString(), outcome: 'containment-lost', scoreLabel: 'WAVE ' + (state?.wave || 1) + ' · SURVIVED ' + Math.floor(zombieElapsed / 60) + ':' + String(Math.floor(zombieElapsed % 60)).padStart(2, '0'), kills: zombieMatchKills, deaths: playerDeaths, xpEarned: progression.earned, replayId: replayStored.stored ? replayStored.replayId : null, modifierId: zombieMatchModifier.id, wave: state?.wave || 1, survivalSeconds: Math.floor(zombieElapsed) });
    const saveSucceeded = writeSave(save);
    const unlockText = progression.unlocked.length ? ' · UNLOCKED ' + progression.unlocked.map(item => item.name).join(', ') : '';
    const progressionText = ' · +' + progression.earned + ' XP · LEVEL ' + progression.level + ' ' + progression.rank + (progression.levelsGained ? ' · LEVEL UP' : '') + unlockText;
    const survivalText = Math.floor(zombieElapsed / 60) + ':' + String(Math.floor(zombieElapsed % 60)).padStart(2, '0');
    const bestSurvivalText = Math.floor(save.profile.zombieBestSurvivalSeconds / 60) + ':' + String(save.profile.zombieBestSurvivalSeconds % 60).padStart(2, '0');
    const replayText = getReplayResultLabel(replay, replayStored, saveSucceeded);
    $('ffa-result-title').textContent = 'CONTAINMENT LOST';
    $('ffa-result-summary').textContent = 'CONTAINMENT LOST · ZOMBIES · WAVE ' + (state?.wave || 1) + ' · ' + zombieMatchKills + ' HOSTILES NEUTRALIZED · SURVIVED ' + survivalText + ' · +' + progression.earned + ' XP';
    setMatchResultDetails([
      ['MODE', 'ZOMBIES · ' + zombieMatchModifier.name],
      ['OUTCOME', 'CONTAINMENT LOST'],
      ['WAVE REACHED', state?.wave || 1],
      ['HOSTILES NEUTRALIZED', zombieMatchKills],
      ['SURVIVAL TIME', survivalText],
      ['CHALLENGES', zombieChallengesCompleted + '/' + zombieRunChallenges.length + ' · +' + zombieChallengeXP + ' XP'],
      ['HIDDEN SECRETS', runProgress?.secretsFound || 0],
      ['SECTOR OBJECTIVES', runProgress?.sectorObjectivesCompleted || 0],
      ['DEFENSE WINS / CONTROLLED SECTORS', (runProgress?.sectorDefenseWins || 0) + ' / ' + (runProgress?.sectorsControlled || 0)],
      ['SECTOR CONTROL / SECRET POINTS', (runProgress?.sectorControlPoints || 0) + ' / ' + (runProgress?.secretPointsEarned || 0)],
      ['CAREER BESTS', 'WAVE ' + save.profile.highestWave + ' · KILLS ' + save.profile.zombieBestKills + ' · SURVIVAL ' + bestSurvivalText],
      ['RUN POINTS', 'EARNED ' + (runProgress?.totalEarned || 0) + ' · SPENT ' + (runProgress?.totalSpent || 0)],
      ['PURCHASES / ROUTES / REPAIRS', (runProgress?.purchasedWeapons.length || 0) + ' / ' + (runProgress?.unlockedDoors.length || 0) + ' / ' + (runProgress?.barricadeRepairs || 0)],
      ['SPECIAL HOSTILES / BOSSES', zombieSpecialKills + ' / ' + zombieBossesDefeated],
      ['NEW MILESTONES', zombieRecord.newMilestones.map(item => item.name + ' +' + item.xp + ' XP').join(', ') || 'NONE'],
      ['NEW CAMPAIGN CHAPTERS', zombieRecord.newChapters.map(item => item.title + ' +' + item.rewardXP + ' XP').join(', ') || 'NONE'],
      ['PROGRESSION', progressionText],
      ['CAREER SAVE', saveSucceeded ? 'SAVED LOCALLY' : 'SAVE FAILED · CAREER UPDATE MAY NOT PERSIST'],
      ['MATCH HISTORY', historyResult.recorded ? 'RECORDED' : 'NOT RECORDED'],
      ['REPLAY', replayText],
    ]);
    $('zombies-hud').classList.remove('visible');
    $('zombies-operation-board').classList.remove('visible'); zombieAnnexOperationBoardOpen = false;
    $('zombies-campaign-archive').classList.remove('visible'); zombieCampaignArchiveOpen = false;
    $('replay-viewer').classList.remove('visible');
    $('ffa-result').classList.add('visible');
    if (!startMatchEndCinematic(replay, 'CONTAINMENT LOST', 'ZOMBIES · ' + zombieMatchModifier.name + ' · WAVE ' + (state?.wave || 1) + ' · ' + zombieMatchKills + ' HOSTILES NEUTRALIZED')) $('ffa-rematch').focus({ preventScroll: true });
  }

  function exitActiveMatch() {
    if (!matchActive || matchOver) { returnToMenu(); return; }
    matchActive = false;
    matchOver = true;
    running = false;
    player.stop();
    player.enabled = false;
    player.active = false;
    replayRecorder.cancel();
    zombieWaves?.end();
    const save = loadSave();
    save.profile.incompleteMatches = Math.max(0, Number(save.profile.incompleteMatches) || 0) + 1;
    const saved = writeSave(save);
    const modeLabel = activeMode.toUpperCase().replaceAll('-', ' ');
    const zombieMode = activeMode === 'zombies';
    const wave = zombieWaves?.snapshot?.().wave || 1;
    const summary = zombieMode
      ? 'ZOMBIES · INCOMPLETE RUN · WAVE ' + wave + ' · ' + zombieMatchKills + ' HOSTILES NEUTRALIZED · NO COMPLETION XP OR SURVIVAL RECORD AWARDED'
      : modeLabel + ' · INCOMPLETE MATCH · ' + playerKills + ' ELIMINATIONS · ' + playerDeaths + ' DEATHS · NO WIN/LOSS OR MATCH XP AWARDED';
    $('ffa-result-title').textContent = 'MATCH INCOMPLETE';
    $('ffa-result-summary').textContent = summary + ' · ' + (saved ? 'INCOMPLETE EXIT RECORDED' : 'INCOMPLETE EXIT NOT SAVED');
    setMatchResultDetails([
      ['MODE', modeLabel],
      ['OUTCOME', 'INCOMPLETE · NO WIN OR LOSS'],
      ...(zombieMode ? [['WAVE REACHED', wave], ['HOSTILES NEUTRALIZED', zombieMatchKills]] : [['ELIMINATIONS / DEATHS', playerKills + ' / ' + playerDeaths]]),
      ['CAREER INCOMPLETE EXITS', save.profile.incompleteMatches],
      ['CAREER SAVE', saved ? 'SAVED LOCALLY' : 'SAVE FAILED · INCOMPLETE EXIT MAY NOT PERSIST'],
      ['PROGRESSION', 'NO MATCH XP AWARDED'],
      ['REPLAY', 'NOT SAVED · MATCH WAS NOT COMPLETED'],
    ]);
    $('range-pause').classList.remove('visible');
    pauseShown = false;
    $('ffa-hud').classList.remove('visible');
    $('objective-hud').classList.remove('visible');
    $('zombies-hud').classList.remove('visible');
    $('zombies-operation-board').classList.remove('visible'); zombieAnnexOperationBoardOpen = false;
    $('zombies-campaign-archive').classList.remove('visible'); zombieCampaignArchiveOpen = false;
    $('ffa-result').classList.add('visible');
    resultFocus = 1;
    $('ffa-menu').focus({ preventScroll: true });
  }

  function finishMatch() {
    if (matchOver) return;
    if (activeMode === 'zombies') { finishZombiesMatch(); return; }
    matchOver = true;
    matchActive = false;
    player.stop();
    audioSystem.setScene('paused');
    const teamScores = searchDestroy?.roundWins || objectiveSystem?.scores || { blue: blueTeamScore, red: redTeamScore };
    const teamMode = activeMode === 'tdm' || Boolean(objectiveSystem) || Boolean(searchDestroy);
    const gunLeader = gunGame ? Math.max(0, ...gunGame.standings().filter(item => item.id !== 'player').map(item => item.tier)) : 0;
    const leader = gunGame ? gunLeader : teamMode ? teamScores.red : Math.max(0, ...[...botRecords.values()].map(record => record.kills));
    const playerTier = gunGame?.tier('player') ?? 0;
    const draw = gunGame ? !gunGame.winner && playerTier === gunLeader : teamMode && teamScores.blue === teamScores.red;
    const won = gunGame ? gunGame.winner === 'player' || (!gunGame.winner && playerTier > gunLeader)
      : teamMode ? teamScores.blue > teamScores.red : playerKills > leader;
    audioSystem.play(draw ? 'ui-select' : won ? 'victory-sting' : 'defeat-sting');
    const save = loadSave();
    save.profile.matches = (save.profile.matches || 0) + 1;
    save.profile.kills = (save.profile.kills || 0) + playerKills;
    save.profile.deaths = (save.profile.deaths || 0) + playerDeaths;
    save.profile.shots = (save.profile.shots || 0) + matchShots;
    save.profile.hits = (save.profile.hits || 0) + matchHits;
    save.profile.headshots = (save.profile.headshots || 0) + matchHeadshots;
    if (activeMode === 'tdm') {
      save.profile.teamMatches = (save.profile.teamMatches || 0) + 1;
      if (won) save.profile.teamWins = (save.profile.teamWins || 0) + 1;
      else if (draw) save.profile.teamDraws = (save.profile.teamDraws || 0) + 1;
      else save.profile.teamLosses = (save.profile.teamLosses || 0) + 1;
    }
    if (searchDestroy) {
      save.profile.searchDestroyMatches = (save.profile.searchDestroyMatches || 0) + 1;
      if (won) save.profile.searchDestroyWins = (save.profile.searchDestroyWins || 0) + 1;
      else if (draw) save.profile.searchDestroyDraws = (save.profile.searchDestroyDraws || 0) + 1;
      else save.profile.searchDestroyLosses = (save.profile.searchDestroyLosses || 0) + 1;
    }
    if (gunGame) {
      save.profile.gunGameMatches = (save.profile.gunGameMatches || 0) + 1;
      if (won) save.profile.gunGameWins = (save.profile.gunGameWins || 0) + 1;
      else if (draw) save.profile.gunGameDraws = (save.profile.gunGameDraws || 0) + 1;
      else save.profile.gunGameLosses = (save.profile.gunGameLosses || 0) + 1;
    }
    if (objectiveSystem) {
      save.profile.objectiveMatches = (save.profile.objectiveMatches || 0) + 1;
      if (won) save.profile.objectiveWins = (save.profile.objectiveWins || 0) + 1;
      else if (draw) save.profile.objectiveDraws = (save.profile.objectiveDraws || 0) + 1;
      else save.profile.objectiveLosses = (save.profile.objectiveLosses || 0) + 1;
    }
    let xpEarned = 0;
    if (won) {
      save.profile.wins = (save.profile.wins || 0) + 1;
      xpEarned = playerKills * 100 + 250;
    } else {
      if (!draw) save.profile.losses = (save.profile.losses || 0) + 1;
      xpEarned = playerKills * 75 + (draw ? 50 : 0);
    }
    const progression = awardProgressionXP(save, xpEarned);
    const replay = replayRecorder.finish({ outcome: draw ? 'draw' : won ? 'win' : 'loss', kills: playerKills, deaths: playerDeaths, score: playerKills, blueScore: teamMode ? teamScores.blue : 0, redScore: teamMode ? teamScores.red : 0 });
    const modeLabel = activeMode.toUpperCase().replaceAll('-', ' ');
    const scoreLabel = searchDestroy ? 'BLUE ' + teamScores.blue + ' ROUNDS · RED ' + teamScores.red + ' ROUNDS'
      : gunGame ? 'YOUR TIER ' + (playerTier + 1) + '/' + gunGame.ladder.length + ' · LEAD TIER ' + (leader + 1) + '/' + gunGame.ladder.length
      : teamMode ? 'BLUE ' + teamScores.blue.toFixed(0) + ' · RED ' + teamScores.red.toFixed(0)
      : 'ELIMINATIONS ' + playerKills + ' · RIVAL LEAD ' + leader;
    const replayStored = replay ? storeMatchReplay(save, replay) : { stored: false };
    if (replayStored.stored) save.profile.replaysSaved = (save.profile.replaysSaved || 0) + 1;
    const historyResult = recordMatchHistory(save, { mode: activeMode, mapId: activeMap.id, startedAt: matchStartedAt || new Date().toISOString(), endedAt: new Date().toISOString(), outcome: draw ? 'draw' : won ? 'win' : 'loss', scoreLabel, kills: playerKills, deaths: playerDeaths, xpEarned: progression.earned, replayId: replayStored.stored ? replayStored.replayId : null });
    const saveSucceeded = writeSave(save);
    const unlockText = progression.unlocked.length ? ' · UNLOCKED ' + progression.unlocked.map(item => item.name).join(', ') : '';
    const progressionText = ' · +' + progression.earned + ' XP · LEVEL ' + progression.level + ' ' + progression.rank + (progression.levelsGained ? ' · LEVEL UP' : '') + unlockText;
    matchRecorded = true;
    const outcomeText = draw ? 'DRAW' : won ? 'VICTORY' : 'DEFEAT';
    const replayText = getReplayResultLabel(replay, replayStored, saveSucceeded);
    $('ffa-result-title').textContent = outcomeText;
    $('ffa-result-summary').textContent = outcomeText + ' · ' + modeLabel + ' · ' + scoreLabel + ' · ' + playerKills + ' ELIMINATIONS · ' + playerDeaths + ' DEATHS · +' + progression.earned + ' XP';
    setMatchResultDetails([
      ['MODE / MAP', modeLabel + ' · ' + activeMap.name],
      ['OUTCOME', outcomeText],
      ['FINAL SCORE', scoreLabel],
      ['ELIMINATIONS / DEATHS', playerKills + ' / ' + playerDeaths],
      ['HEADSHOTS', matchHeadshots],
      ['ACCURACY', Math.round(matchHits / Math.max(1, matchShots) * 100) + '% · ' + matchHits + '/' + matchShots],
      ['OBJECTIVE RESULT', searchDestroy ? 'BLUE ' + teamScores.blue + ' ROUND WINS · RED ' + teamScores.red + ' ROUND WINS' : objectiveSystem ? 'BLUE ' + teamScores.blue + ' · RED ' + teamScores.red : 'NOT APPLICABLE'],
      ['GUN GAME TIER', gunGame ? (playerTier + 1) + '/' + gunGame.ladder.length + ' · LEADER ' + (leader + 1) : 'NOT APPLICABLE'],
      ['PROGRESSION', progressionText],
      ['CAREER SAVE', saveSucceeded ? 'SAVED LOCALLY' : 'SAVE FAILED · CAREER UPDATE MAY NOT PERSIST'],
      ['MATCH HISTORY', historyResult.recorded ? 'RECORDED' : 'NOT RECORDED'],
      ['REPLAY', replayText],
    ]);
    $('ffa-result').classList.add('visible');
    $('ffa-hud').classList.remove('visible');
    $('objective-hud').classList.remove('visible');
    combatFeed.clear();
    resultFocus = 0;
    const modeEndingTitles = { ffa: won ? 'FREE-FOR-ALL VICTORY' : 'MATCH COMPLETE', 'free-for-all': won ? 'FREE-FOR-ALL VICTORY' : 'MATCH COMPLETE', 'team-deathmatch': won ? 'TEAM VICTORY' : 'TEAM DEFEAT', tdm: won ? 'TEAM VICTORY' : 'TEAM DEFEAT', domination: won ? 'SECTOR SECURED' : 'SECTOR LOST', hardpoint: won ? 'POSITION SECURED' : 'POSITION LOST', 'kill-confirmed': won ? 'CONFIRMATION COMPLETE' : 'MATCH COMPLETE', 'search-destroy': won ? 'OPERATION COMPLETE' : 'OPERATION FAILED', 'gun-game': won ? 'ARMS RACE COMPLETE' : 'MATCH COMPLETE', 'king-of-the-hill': won ? 'HILL SECURED' : 'HILL LOST' };
    const cinematicTitle = draw ? 'MATCH DRAW' : (modeEndingTitles[activeMode] || (won ? 'VICTORY' : 'MATCH COMPLETE'));
    if (!startMatchEndCinematic(replay, cinematicTitle, activeMode.toUpperCase().replaceAll('-', ' ') + ' · ' + activeMap.name + ' · ' + playerKills + ' ELIMINATIONS' + (teamMode ? ' · BLUE ' + teamScores.blue : ''))) $('ffa-rematch').focus({ preventScroll: true });
  }

  function resolvePlayerShot() {
    if (!pendingPlayerShot || !matchActive) { pendingPlayerShot = null; return; }
    const shot = pendingPlayerShot;
    pendingPlayerShot = null;
    matchShots++;
    raycaster.setFromCamera(screenCenter, camera);
    scene.updateMatrixWorld(true);
    const intersections = raycaster.intersectObjects(scene.children, true);
    const hit = intersections[0];
    const destructibleId = hit?.object?.userData?.destructibleId || '';
    replayRecorder.event('shot', { weaponId: shot.id, targetId: hit?.object?.userData?.enemyId || destructibleId, hit: Boolean(hit?.object?.userData?.enemyId || destructibleId), targetType: destructibleId ? 'environment' : 'actor' });
    if (destructibleId) { damageEnvironmentalProp(destructibleId, shot, hit.distance); return; }
    if (!hit?.object.userData.enemyId) return;
    if (activeMode === 'zombies') {
      const zombie = zombies.get(hit.object.userData.enemyId);
      if (!zombie) return;
      matchHits++;
      const headshot = Boolean(hit.object.userData.isHead);
      if (headshot) matchHeadshots++;
      audioSystem.play('enemy-hit', { intensity: .72 });
      const baseDamage = ({ 'ion-sidearm': 44, 'vanguard-burst': 38, 'vector-pulse': 27, 'breaker-shot': 52, 'longwatch-dmr': 58, 'sentinel-rail': 76, 'closeout-blade': 100 })[shot.id] || 34;
      if (shot.id === 'closeout-blade' && hit.distance > 3.5) return;
      zombie.health = Math.max(0, zombie.health - (headshot ? Math.min(zombie.maxHealth, baseDamage + 20) : baseDamage));
      $('aim-status').textContent = headshot ? 'CRITICAL HIT · HOSTILE' : 'HOSTILE HIT';
      if (zombie.health <= 0) removeZombie(hit.object.userData.enemyId, { headshot });
      return;
    }
    const enemy = enemies.get(hit.object.userData.enemyId);
    if (!enemy) return;
    if (activeMode !== 'ffa' && enemy.team === playerTeam) {
      $('aim-status').textContent = 'FRIENDLY FIRE DISABLED';
      return;
    }
    matchHits++;
    const headshot = Boolean(hit.object.userData.isHead);
    if (headshot) matchHeadshots++;
    const baseDamage = ({ 'ion-sidearm': 44, 'vanguard-burst': 38, 'vector-pulse': 27, 'breaker-shot': 52, 'longwatch-dmr': 58, 'sentinel-rail': 76, 'closeout-blade': 100 })[shot.id] || 34;
    if (shot.id === 'closeout-blade' && hit.distance > 3.5) return;
    const damage = headshot ? Math.min(100, baseDamage + 20) : baseDamage;
    combatAttribution.recordDamage(hit.object.userData.enemyId, 'player', damage, { weaponId: shot.id, headshot });
    audioSystem.play('enemy-hit', { intensity: .72 });
    enemy.health = Math.max(0, enemy.health - damage);
    enemy.healthBack.visible = true;
    enemy.healthBar.visible = true;
    enemy.healthBar.scale.x = Math.max(0.02, enemy.health / 100);
    enemy.healthBar.position.x = -(1 - enemy.health / 100) * 0.43;
    $('aim-status').textContent = headshot ? 'CRITICAL HIT' : 'TARGET HIT';
    if (enemy.health <= 0) removeEnemy(hit.object.userData.enemyId, 'player');
  }

  function updateCombatMode(dt, gameplayInput = null) {
    if (!matchActive || !aiSystem) return;
    if (searchDestroy && searchDestroy.phase === 'intermission') {
      if (searchDestroy.finished) { finishMatch(); return; }
      roundIntermission = Math.max(0, roundIntermission - dt);
      if (roundIntermission <= 0) beginNextSearchDestroyRound();
      return;
    }
    matchRemaining = Math.max(0, matchRemaining - dt);
    playerInvulnerable = Math.max(0, playerInvulnerable - dt);
    for (const [id, remaining] of [...respawnTimers]) {
      const next = remaining - dt;
      if (next <= 0) {
        respawnTimers.delete(id);
        const definition = enemySpawns.find(item => item.id === id);
        if (definition) spawnEnemy(definition);
      } else respawnTimers.set(id, next);
    }
    if (objectiveSystem && enemies.size) {
      let objectiveTargets = [];
      if (objectiveSystem.mode === 'kill-confirmed') {
        objectiveTargets = objectiveSystem.tags.map(tag => ({
          id: 'tag-' + tag.id,
          team: tag.team,
          position: tag.position,
        }));
      } else if (objectiveSystem.mode === 'hardpoint' || objectiveSystem.mode === 'king-of-hill') {
        if (objectiveSystem.activeZone) objectiveTargets = [objectiveSystem.activeZone];
      } else {
        objectiveTargets = objectiveSystem.definition.zones;
      }
      const assignments = aiObjectiveCoordinator.assign(
        [...enemies.values()].map(enemy => enemy.agent),
        objectiveTargets,
      );
      const assignmentByAgent = new Map(assignments.map(item => [item.agentId, item]));
      const objectiveById = new Map(objectiveTargets.map(item => [item.id, item]));
      for (const enemy of enemies.values()) {
        const assignment = assignmentByAgent.get(enemy.agent.id);
        const objective = assignment ? objectiveById.get(assignment.objectiveId) : null;
        if (assignment && objective) {
          enemy.agent.setObjective(assignment.objectiveId, objective.position || objective, assignment.role);
        } else {
          enemy.agent.clearObjective();
        }
      }
    }
    const targetCandidates = [];
    if (playerAlive) targetCandidates.push({ id: 'player', team: playerTeam, position: player.position });
    for (const [id, enemy] of enemies) targetCandidates.push({ id, team: enemy.team, position: enemy.agent.position });
    const targetForAgent = agent => selectEnemyTarget(
      agent,
      targetCandidates,
      candidate => agent.canSee(candidate.position, world.colliders),
      26
    );
    const visibleTargets = new Map();
    aiSystem.update(dt, agent => {
      const target = targetForAgent(agent);
      visibleTargets.set(agent.id, target);
      return target?.position || null;
    });
    for (const [id, enemy] of [...enemies]) {
      const snapshot = enemy.agent.snapshot();
      enemy.group.position.set(snapshot.position.x, snapshot.position.y, snapshot.position.z);
      const enemyPose = enemy.agent.state === AI_STATES.ENGAGE ? 'engage' : enemy.agent.state === AI_STATES.INVESTIGATE ? 'alert' : 'moving';
      animateCharacter(enemy.animation, visualClock, enemy.agent.speed, enemy.agent.state === AI_STATES.ENGAGE ? 1 : 0.72, enemyPose);
      enemy.group.rotation.y = Math.atan2(enemy.agent.forward.x, enemy.agent.forward.z);
      enemy.fireCooldown = Math.max(0, enemy.fireCooldown - dt);
      enemy.reconRemaining = Math.max(0, enemy.reconRemaining - dt);
      enemy.disruptedRemaining = Math.max(0, enemy.disruptedRemaining - dt);
      enemy.reconMarker.visible = enemy.reconRemaining > 0;
      enemy.healthBack.visible = enemy.health < 100;
      enemy.healthBar.visible = enemy.health < 100;
      if (activeMine && enemy.team !== playerTeam && enemy.agent.position.distanceTo(activeMine.position) <= 2.8) {
        const minePosition = activeMine.position.clone();
        scene.remove(activeMine.mesh); activeMine.mesh.geometry.dispose(); activeMine.mesh.material.dispose(); activeMine = null;
        applyAreaDamage(minePosition, 2.8, 76);
        $('aim-status').textContent = 'PULSE MINE TRIGGERED';
      }
      const target = visibleTargets.get(id);
      if (enemy.disruptedRemaining > 0 || enemy.agent.state !== AI_STATES.ENGAGE || !target || enemy.fireCooldown > 0) continue;
      if (enemy.agent.position.distanceTo(target.position) > 18 || !enemy.agent.canSee(target.position, world.colliders)) continue;
      enemy.fireCooldown = 1.15 + (Number(id.slice(-2)) % 3) * 0.18;
      const soundPan = Math.max(-1, Math.min(1, (enemy.agent.position.x - player.position.x) / 24));
      audioSystem.play('enemy-fire', { pan: soundPan, intensity: .72 });
      if (target.id === 'player') {
        audioSystem.play('player-damage', { pan: soundPan, intensity: .68 });
        if (playerAlive && playerInvulnerable <= 0) {
          const tierDamage = gunGame ? 9 + (gunGame.tier(id) * 2) : 10;
          const incomingDamage = hasPerk('fortified', equippedLoadout) ? Math.ceil(tierDamage * 0.8) : tierDamage;
          playerHealth = Math.max(0, playerHealth - incomingDamage);
          $('aim-status').textContent = 'UNDER FIRE';
          if (playerHealth <= 0) {
            replayRecorder.event('player-down', { cause: 'ai-opponent' });
            playerDeaths++;
            if (objectiveSystem?.mode === 'kill-confirmed') objectiveSystem.addEliminationTag('blue', player.position);
            if (botRecords.has(id)) botRecords.get(id).kills++;
            if (gunGame) {
              const progress = gunGame.advance(id);
              if (botRecords.has(id)) botRecords.get(id).tier = progress.tier;
              if (progress.winner) finishMatch();
            }
            awardTeamPoint('red');
            if (searchDestroy) {
              playerAlive = false;
              player.enabled = false;
              player.active = false;
              player.keys.clear();
              player.velocity.set(0, 0, 0);
              const roundResult = searchDestroy.eliminate('blue');
              $('aim-status').textContent = 'ELIMINATED · SPECTATING';
              if (roundResult) resolveSearchDestroyRound(roundResult);
            } else {
              playerHealth = 100;
              player.position.copy(playerSpawn);
              player.velocity.set(0, 0, 0);
              player.grounded = true;
              playerInvulnerable = 2.5;
              resetEquipmentCharges();
              $('aim-status').textContent = 'RESPAWNED';
            }
          }
        }
      } else {
        const targetEnemy = enemies.get(target.id);
        if (targetEnemy) {
          const botDamage = gunGame ? 16 + gunGame.tier(id) * 2 : 18;
          combatAttribution.recordDamage(target.id, id, botDamage, { weaponId: 'ai-standard' });
          audioSystem.play('enemy-hit', { pan: soundPan, intensity: .5 });
          targetEnemy.health = Math.max(0, targetEnemy.health - botDamage);
          targetEnemy.healthBack.visible = true;
          targetEnemy.healthBar.visible = true;
          targetEnemy.healthBar.scale.x = Math.max(0.02, targetEnemy.health / 100);
          targetEnemy.healthBar.position.x = -(1 - targetEnemy.health / 100) * 0.43;
          if (targetEnemy.health <= 0) removeEnemy(target.id, id);
        }
      }
    }
    if (searchDestroy) updateSearchDestroyObjectives(dt, gameplayInput);
    if (gunGame) {
      renderGunGameHud();
      if (matchRemaining <= 0) finishMatch();
    }
    if (objectiveSystem) {
      const objectiveState = objectiveSystem.update(dt, {
        playerPosition: player.position,
        agents: [...enemies.values()].map(enemy => ({ id: enemy.agent.id, team: enemy.team, position: enemy.agent.position })),
      });
      for (const [id, marker] of objectiveMarkers) {
        const owner = objectiveState.zoneOwners[id];
        const active = objectiveState.activeZone?.id === id;
        const color = owner === 'blue' ? 0x55aaff : owner === 'red' ? 0xff6659 : active ? 0xffa14b : 0xc6c6a8;
        marker.ring.material.color.setHex(color); marker.beacon.material.color.setHex(color);
        marker.group.scale.setScalar(active ? 1.16 : 1);
      }
      const liveTagIds = new Set(objectiveState.tags.map(tag => tag.id));
      for (const [id, mesh] of objectiveTagMeshes) if (!liveTagIds.has(id)) { scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); objectiveTagMeshes.delete(id); }
      for (const tag of objectiveState.tags) if (!objectiveTagMeshes.has(tag.id)) {
        const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshStandardMaterial({ color: tag.team === 'blue' ? 0x55aaff : 0xff6659, emissive: tag.team === 'blue' ? 0x123e78 : 0x761b19, emissiveIntensity: 1.3 }));
        mesh.position.copy(tag.position).add(new THREE.Vector3(0, 0.35, 0)); scene.add(mesh); objectiveTagMeshes.set(tag.id, mesh);
      }
      $('objective-hud').classList.add('visible');
      $('objective-title').textContent = objectiveState.title;
      $('objective-score').textContent = `BLUE ${objectiveState.scores.blue.toFixed(0)}  —  RED ${objectiveState.scores.red.toFixed(0)}`;
      $('objective-state').textContent = activeMode === 'domination'
        ? OBJECTIVE_DEFINITIONS.domination.zones.map(zone => `${zone.id}:${objectiveState.zoneOwners[zone.id] ? objectiveState.zoneOwners[zone.id].toUpperCase() : 'NEUTRAL'}`).join('  ·  ')
        : activeMode === 'kill-confirmed' ? `TAGS ON FIELD: ${objectiveState.tags.length} · CONFIRM OPPONENT / DENY YOUR TEAM'S`
        : `${objectiveState.activeZone?.name || 'OBJECTIVE'}${activeMode === 'hardpoint' ? ` · ROTATES IN ${Math.ceil(objectiveState.rotationRemaining)}s` : ''}`;
      const objectiveSeconds = Math.ceil(objectiveState.remaining);
      $('objective-time').textContent = `${Math.floor(objectiveSeconds / 60)}:${String(objectiveSeconds % 60).padStart(2, '0')}`;
      if (objectiveState.finished) finishMatch();
    } else if (!searchDestroy && ((activeMode === 'tdm' && (blueTeamScore >= 30 || redTeamScore >= 30)) ||
        (activeMode === 'ffa' && (playerKills >= 20 || Math.max(0, ...[...botRecords.values()].map(record => record.kills)) >= 20)) ||
        (activeMode !== 'gun-game' && matchRemaining <= 0))) finishMatch();
    hudClockFfa += dt;
    if (hudClockFfa >= 0.12) { hudClockFfa = 0; renderFfaHud(); }
  }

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
  let keyboardInteract = false;
  let keyboardTactical = false;
  let keyboardLethal = false;
  let equippedLoadout = getActiveLoadout();
  let equipmentState = { tacticalCharges: 1, lethalCharges: 1 };
  let activeMine = null;
  const equipmentEffects = [];
  const weaponSystem = new WeaponSystem({ onEvent: event => {
    weaponViewModel.trigger(event.type);
    if (event.type === 'fire' && (activeMode === 'zombies' || activeMode === 'ffa' || activeMode === 'tdm' || activeMode === 'gun-game' || activeMode === 'search-destroy' || OBJECTIVE_DEFINITIONS[activeMode])) pendingPlayerShot = { id: event.weapon.id };
    if (event.type === 'fire') {
      audioSystem.play('weapon-fire', { weaponId: event.weapon.id, intensity: event.weapon.aiming ? .78 : 1 });
      $('aim-status').textContent = event.weapon.aiming ? 'AIMING' : 'SYSTEMS NOMINAL';
    }
    if (event.type === 'empty') { audioSystem.play('empty'); $('aim-status').textContent = 'MAGAZINE EMPTY · RELOAD'; }
    if (event.type === 'reload-start') { audioSystem.play('reload-start'); $('aim-status').textContent = 'RELOADING'; }
    if (event.type === 'reload-complete') { audioSystem.play('reload-complete'); $('aim-status').textContent = 'SYSTEMS NOMINAL'; }
    if (event.type === 'switch') { audioSystem.play('weapon-switch'); $('aim-status').textContent = 'SYSTEMS NOMINAL'; }
  }});

  function renderEquipmentHud() {
    const tactical = equipmentState.tacticalCharges ? 'READY' : 'USED';
    const lethal = equipmentState.lethalCharges ? 'READY' : 'USED';
    $('equipment-readout').textContent = `TACTICAL ${equippedLoadout.tactical.toUpperCase().replaceAll('-', ' ')} · ${tactical}   LETHAL ${equippedLoadout.lethal.toUpperCase().replaceAll('-', ' ')} · ${lethal}`;
  }

  function resetEquipmentCharges() {
    equipmentState = { tacticalCharges: 1, lethalCharges: 1 };
    for (const effect of equipmentEffects) {
      scene.remove(effect.mesh);
      effect.mesh.geometry.dispose();
      effect.mesh.material.dispose();
    }
    equipmentEffects.length = 0;
    if (activeMine) {
      scene.remove(activeMine.mesh);
      activeMine.mesh.geometry.dispose();
      activeMine.mesh.material.dispose();
      activeMine = null;
    }
    renderEquipmentHud();
  }

  function addEquipmentPulse(position, radius, color = 0x62d8ff) {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.09, 8, 48),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 })
    );
    mesh.rotation.x = Math.PI / 2;
    mesh.position.copy(position);
    mesh.position.y = 0.16;
    scene.add(mesh);
    equipmentEffects.push({ mesh, life: 0.48, maxLife: 0.48 });
  }

  function updateEquipmentEffects(dt) {
    for (let i = equipmentEffects.length - 1; i >= 0; i--) {
      const effect = equipmentEffects[i];
      effect.life -= dt;
      const progress = 1 - Math.max(0, effect.life) / effect.maxLife;
      effect.mesh.scale.setScalar(0.25 + progress * 1.1);
      effect.mesh.material.opacity = Math.max(0, effect.life / effect.maxLife);
      if (effect.life <= 0) {
        scene.remove(effect.mesh);
        effect.mesh.geometry.dispose();
        effect.mesh.material.dispose();
        equipmentEffects.splice(i, 1);
      }
    }
  }

  function applyAreaDamage(position, radius, damage) {
    addEquipmentPulse(position, radius, 0xffa34d);
    for (const [id, zombie] of [...zombies]) {
      if (zombie.agent.position.distanceTo(position) > radius) continue;
      zombie.health = Math.max(0, zombie.health - damage);
      zombie.healthBack.visible = true; zombie.healthBar.visible = true;
      zombie.healthBar.scale.x = Math.max(.02, zombie.health / zombie.maxHealth);
      if (zombie.health <= 0) removeZombie(id);
    }
    for (const [id, enemy] of [...enemies]) {
      if (enemy.team === playerTeam) continue;
      if (enemy.agent.position.distanceTo(position) > radius) continue;
      combatAttribution.recordDamage(id, 'player', damage, { weaponId: 'equipment-area' });
      enemy.health = Math.max(0, enemy.health - damage);
      enemy.healthBack.visible = true;
      enemy.healthBar.visible = true;
      enemy.healthBar.scale.x = Math.max(0.02, enemy.health / 100);
      enemy.healthBar.position.x = -(1 - enemy.health / 100) * 0.43;
      if (enemy.health <= 0) removeEnemy(id, 'player');
    }
  }

  function useTacticalEquipment() {
    if (!matchActive || !playerAlive || equipmentState.tacticalCharges <= 0) return false;
    equipmentState.tacticalCharges--;
    audioSystem.play('equipment-pulse');
    if (activeMode === 'zombies') {
      if (equippedLoadout.tactical === 'recon-pulse') {
        for (const zombie of zombies.values()) { zombie.reconRemaining = 6; zombie.reconMarker.visible = true; }
        $('aim-status').textContent = 'RECON PULSE · HOSTILES MARKED';
      } else {
        for (const zombie of zombies.values()) if (zombie.agent.position.distanceTo(player.position) <= 18) zombie.stunnedRemaining = Math.max(zombie.stunnedRemaining, 3.5);
        $('aim-status').textContent = 'SIGNAL DISRUPTOR · HOSTILES STAGGERED';
      }
    } else if (equippedLoadout.tactical === 'recon-pulse') {
      for (const enemy of enemies.values()) {
        enemy.reconRemaining = 6;
        enemy.reconMarker.visible = true;
      }
      $('aim-status').textContent = 'RECON PULSE · RIVALS MARKED';
    } else if (equippedLoadout.tactical === 'disruptor') {
      let affected = 0;
      for (const enemy of enemies.values()) {
        if (enemy.agent.position.distanceTo(player.position) <= 18) {
          enemy.disruptedRemaining = 4.5;
          enemy.fireCooldown = Math.max(enemy.fireCooldown, 4.5);
          affected++;
        }
      }
      $('aim-status').textContent = affected ? `SIGNAL DISRUPTOR · ${affected} SYSTEMS INTERRUPTED` : 'SIGNAL DISRUPTOR · NO RIVALS IN RANGE';
    }
    renderEquipmentHud();
    return true;
  }

  function useLethalEquipment() {
    if (!matchActive || !playerAlive || equipmentState.lethalCharges <= 0) return false;
    equipmentState.lethalCharges--;
    audioSystem.play('equipment-pulse', { intensity: 1.15 });
    if (equippedLoadout.lethal === 'arc-charge') {
      applyAreaDamage(player.position, 7, 56);
      $('aim-status').textContent = 'ARC CHARGE · AREA PULSE';
    } else if (equippedLoadout.lethal === 'pulse-mine') {
      if (activeMine) {
        scene.remove(activeMine.mesh);
        activeMine.mesh.geometry.dispose();
        activeMine.mesh.material.dispose();
      }
      const mesh = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.12, 8, 20),
        new THREE.MeshStandardMaterial({ color: 0xffa34d, emissive: 0x7a2d08, emissiveIntensity: 1.2 })
      );
      mesh.rotation.x = Math.PI / 2;
      mesh.position.set(player.position.x, 0.16, player.position.z);
      scene.add(mesh);
      activeMine = { mesh, position: new THREE.Vector3(player.position.x, 0.08, player.position.z) };
      $('aim-status').textContent = 'PULSE MINE · DEVICE ARMED';
    }
    renderEquipmentHud();
    return true;
  }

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
    const keys = getKeyboardBindings();
    if (event.code === keys.reload) keyboardReload = true;
    if (event.code === keys.switchWeapon) keyboardSwitch = true;
    if (event.code === keys.interact) keyboardInteract = true;
    if (activeMode === 'training' && event.code === 'Space') trainingSystem?.recordAction('jump');
    if (activeMode === 'training' && event.code === 'KeyC') trainingSystem?.recordAction('crouch');
    if (event.code === keys.tactical) keyboardTactical = true;
    if (event.code === keys.lethal) keyboardLethal = true;
  };
  const onWeaponKeyUp = event => {
    const keys = getKeyboardBindings();
    if (event.code === keys.reload) keyboardReload = false;
    if (event.code === keys.switchWeapon) keyboardSwitch = false;
    if (event.code === keys.interact) keyboardInteract = false;
    if (event.code === keys.tactical) keyboardTactical = false;
    if (event.code === keys.lethal) keyboardLethal = false;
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
    if (activeMode === 'training' && trainingSystem) trainingSystem.recordAction(show ? 'pause-open' : 'pause-resume');
    audioSystem.play(show ? 'ui-back' : 'ui-select', { intensity: .55 });
    audioSystem.setScene(show ? 'paused' : activeMode === 'zombies' ? 'zombies' : 'combat');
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

  function collectReplayActors() {
    const actors = [{ id: 'player', team: 'blue', position: player.position, yaw: player.yaw, pitch: camera.rotation.x, state: playerAlive ? 'active' : 'downed' }];
    if (activeMode === 'zombies') {
      const hostiles = [...zombies.values()].sort((a, b) => (a.archetype === 'boss' ? 0 : a.archetype === 'regular' ? 2 : 1) - (b.archetype === 'boss' ? 0 : b.archetype === 'regular' ? 2 : 1));
      for (const hostile of hostiles) { const forward = hostile.agent.forward; actors.push({ id: hostile.agent.id, team: 'zombies', position: hostile.agent.position, yaw: forward ? Math.atan2(forward.x, forward.z) : hostile.group.rotation.y, state: hostile.archetype }); }
    } else {
      for (const enemy of enemies.values()) { const forward = enemy.agent.forward; actors.push({ id: enemy.agent.id, team: enemy.team, position: enemy.agent.position, yaw: forward ? Math.atan2(forward.x, forward.z) : enemy.group.rotation.y, state: String(enemy.agent.state || 'active') }); }
    }
    return actors.slice(0, 12);
  }

  function clearReplayActors() {
    if (!replayPlayback) return;
    for (const actor of replayPlayback.actors.values()) {
      if (actor.kind === 'zombie') disposeZombieModel(actor.group); else disposeEnemyModel(actor.group);
    }
    replayPlayback = null;
    $('replay-viewer').classList.remove('visible');
  }

  function createReplayActor(actorData, index) {
    const [id, team, x, y, z, yaw, state] = actorData;
    if (team === 'zombies') {
      const allowed = ['regular', 'runner', 'brute', 'screamer', 'boss'];
      const type = allowed.includes(state) ? state : 'regular';
      const profile = getZombieSpawnProfile(1, index, 12);
      profile.id = type; profile.name = type.toUpperCase(); profile.scale = type === 'boss' ? 1.3 : type === 'brute' ? 1.12 : 1;
      profile.maxHealth = type === 'boss' ? 1800 : type === 'brute' ? 260 : 120;
      return { ...makeZombieModel('replay-zombie-' + index, { x, y, z }, profile), kind: 'zombie', sourceId: id };
    }
    const replayId = 'replay-actor-' + String(index).padStart(2, '0');
    return { ...makeEnemyModel(replayId, { x, y, z }, team === 'red' ? 'red' : 'blue'), kind: 'operator', sourceId: id };
  }

  function replayTimeLabel(milliseconds) {
    const seconds = Math.max(0, Math.floor(milliseconds / 1000));
    return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  }

  function updateReplayViewerUi() {
    if (!replayPlayback) return;
    const record = replayPlayback.record;
    const timeline = $('replay-timeline');
    timeline.min = String(record.timelineOffsetMs || 0);
    timeline.max = String(Math.max((record.timelineOffsetMs || 0) + 1, record.durationMs));
    timeline.value = String(Math.min(record.durationMs, replayPlayback.elapsedMs));
    const replayTimeText = replayTimeLabel(replayPlayback.elapsedMs) + ' / ' + replayTimeLabel(record.durationMs);
    if ($('replay-time').textContent !== replayTimeText) $('replay-time').textContent = replayTimeText;
    if (replayPlayback.paused) timeline.setAttribute('aria-valuetext', 'Replay position ' + replayTimeLabel(replayPlayback.elapsedMs) + ' of ' + replayTimeLabel(record.durationMs));
    $('replay-toggle').textContent = replayPlayback.paused ? 'RESUME' : 'PAUSE';
    $('replay-speed').value = String(replayPlayback.speed);
    $('replay-camera').value = replayPlayback.cameraMode;
    $('replay-viewer-title').textContent = (record.mode || 'MATCH').replaceAll('-', ' ').toUpperCase() + ' REPLAY';
    const replayStats = [record.result?.kills != null ? 'KILLS ' + record.result.kills : '', record.result?.deaths != null ? 'DEATHS ' + record.result.deaths : ''].filter(Boolean).join(' · ');
    $('replay-viewer-summary').textContent = (record.mapId || 'UNKNOWN MAP').toUpperCase() + ' · ' + String(record.result?.outcome || 'RECORDED').toUpperCase() + ' · ' + (record.events?.length || 0) + ' EVENTS' + (replayStats ? ' · ' + replayStats : '') + (record.truncated ? ' · LATEST WINDOW ONLY' : '');
    const recent = record.events.filter(item => item.timeMs <= replayPlayback.elapsedMs).slice(-4);
    const eventFeedText = recent.length ? recent.map(item => replayTimeLabel(item.timeMs) + '  ' + item.type.replaceAll('-', ' ').toUpperCase()).join('   ·   ') : 'REPLAY READY · NO RECORDED EVENTS YET';
    if ($('replay-event-feed').textContent !== eventFeedText) $('replay-event-feed').textContent = eventFeedText;
    const latestEvent = recent[recent.length - 1];
    const eventKey = latestEvent ? String(latestEvent.timeMs) + '|' + latestEvent.type : '';
    if (eventKey && replayPlayback.lastAnnouncedEventKey !== eventKey) {
      replayPlayback.lastAnnouncedEventKey = eventKey;
      $('replay-event-announcement').textContent = replayTimeLabel(latestEvent.timeMs) + ' · ' + latestEvent.type.replaceAll('-', ' ').toUpperCase();
    } else if (!eventKey && replayPlayback.lastAnnouncedEventKey) {
      replayPlayback.lastAnnouncedEventKey = '';
      $('replay-event-announcement').textContent = 'No recorded events at this replay position.';
    }
  }

  function renderReplayFrame(timeMs) {
    if (!replayPlayback || !replayPlayback.record.samples.length) return;
    const samples = replayPlayback.record.samples;
    let rightIndex = samples.findIndex(frame => frame[0] >= timeMs);
    if (rightIndex < 0) rightIndex = samples.length - 1;
    const left = samples[Math.max(0, rightIndex - (samples[rightIndex][0] > timeMs ? 1 : 0))];
    const right = samples[rightIndex];
    const span = Math.max(1, right[0] - left[0]);
    const blend = Math.max(0, Math.min(1, (timeMs - left[0]) / span));
    const leftActors = new Map(left[1].map(actor => [actor[0], actor]));
    const rightActors = new Map(right[1].map(actor => [actor[0], actor]));
    const ids = new Set([...leftActors.keys(), ...rightActors.keys()]);
    const visible = new Set();
    let playerActor = null;
    for (const id of ids) {
      const from = leftActors.get(id) || rightActors.get(id);
      const to = rightActors.get(id) || from;
      let model = replayPlayback.actors.get(id);
      if (!model) { model = createReplayActor(from, replayPlayback.actors.size); replayPlayback.actors.set(id, model); }
      const x = from[2] + (to[2] - from[2]) * blend;
      const y = from[3] + (to[3] - from[3]) * blend;
      const z = from[4] + (to[4] - from[4]) * blend;
      const yawDelta = Math.atan2(Math.sin(to[5] - from[5]), Math.cos(to[5] - from[5]));
      const yaw = from[5] + yawDelta * blend;
      const pitch = (from[7] || 0) + ((to[7] || 0) - (from[7] || 0)) * blend;
      model.group.visible = !(id === 'player' && replayPlayback.cameraMode === 'first-person');
      model.group.position.set(x, y, z);
      model.group.rotation.y = yaw;
      model.group.updateMatrixWorld(true);
      const movementSpeed = model.lastPosition ? Math.hypot(x - model.lastPosition.x, y - model.lastPosition.y, z - model.lastPosition.z) / Math.max(.1, replayPlayback.record.sampleIntervalMs / 1000) : 0;
      model.lastPosition = { x, y, z };
      const replayState = to[6] || from[6] || 'idle';
      const replayPose = replayState === 'engage' ? 'engage' : replayState === 'investigate' ? 'alert' : replayState === 'stunned' ? 'stunned' : movementSpeed > 0.12 ? 'moving' : 'idle';
      animateCharacter(model.animation, timeMs / 1000, Math.min(4, movementSpeed), 1, replayPose);
      visible.add(id);
      if (id === 'player') playerActor = { x, y, z, yaw, pitch };
    }
    for (const [id, model] of replayPlayback.actors) if (!visible.has(id)) model.group.visible = false;
    const target = playerActor || (() => { const actorId = [...ids][0]; const value = actorId ? (leftActors.get(actorId) || rightActors.get(actorId)) : null; return value ? { x: value[2], y: value[3], z: value[4], yaw: value[5] } : null; })();
    if (target) {
      player.position.set(target.x, target.y, target.z);
      player.yaw = target.yaw;
      if (replayPlayback.cameraMode === 'first-person') {
        camera.position.set(target.x, target.y + 1.62, target.z); camera.rotation.order = 'YXZ'; camera.rotation.set(target.pitch || 0, target.yaw, 0);
      } else if (replayPlayback.cameraMode === 'chase') {
        camera.position.set(target.x - Math.sin(target.yaw) * 5.5, target.y + 3.1, target.z - Math.cos(target.yaw) * 5.5); camera.lookAt(target.x, target.y + 1.1, target.z);
      } else if (replayPlayback.cameraMode === 'cinematic') {
        const progress = Math.max(0, Math.min(1, (timeMs - replayPlayback.cinematicStartMs) / Math.max(1, replayPlayback.cinematicDurationMs)));
        const orbit = target.yaw + (progress - .5) * 1.8 * (replayPlayback.cinematicOrbitDirection || 1);
        const height = (replayPlayback.cinematicCameraHeight || 2.8) + Math.sin(progress * Math.PI) * 1.5;
        const distance = replayPlayback.cinematicCameraDistance || 6.2;
        camera.position.set(target.x - Math.sin(orbit) * distance, target.y + height, target.z - Math.cos(orbit) * distance);
        camera.lookAt(target.x, target.y + 1.15, target.z);
      } else {
        camera.position.set(target.x, target.y + 18, target.z + 0.1); camera.lookAt(target.x, target.y, target.z);
      }
    }
    updateReplayViewerUi();
  }

  function announceReplayStatus(message) {
    const status = $('replay-event-announcement');
    if (status && status.textContent !== message) status.textContent = message;
  }

  function seekReplay(timeMs, pause = false, announce = true) {
    if (!replayPlayback) return;
    const record = replayPlayback.record;
    replayPlayback.elapsedMs = Math.max(record.timelineOffsetMs || 0, Math.min(record.durationMs, Number(timeMs) || 0));
    if (pause) replayPlayback.paused = true;
    renderReplayFrame(replayPlayback.elapsedMs);
    if (announce) announceReplayStatus('Replay paused at ' + replayTimeLabel(replayPlayback.elapsedMs) + ' of ' + replayTimeLabel(record.durationMs) + '.');
  }

  function toggleReplayPlayback() {
    if (!replayPlayback) return;
    replayPlayback.paused = !replayPlayback.paused;
    updateReplayViewerUi();
    announceReplayStatus(replayPlayback.paused ? 'Replay paused at ' + replayTimeLabel(replayPlayback.elapsedMs) + '.' : 'Replay playing at ' + replayPlayback.speed + ' times speed.');
  }

  function updateReplayPlayback(dt) {
    if (!replayPlayback) return;
    if (!replayPlayback.paused) {
      replayPlayback.elapsedMs += Math.max(0, Math.min(.1, dt)) * 1000 * replayPlayback.speed;
      if (replayPlayback.elapsedMs >= replayPlayback.record.durationMs) {
        replayPlayback.elapsedMs = replayPlayback.record.durationMs;
        if (replayPlayback.cinematic) { finishMatchEndCinematic(); return; }
        replayPlayback.paused = true;
        announceReplayStatus('Replay complete. End of recorded match.');
      }
    }
    renderReplayFrame(replayPlayback.elapsedMs);
  }

  function startMatchEndCinematic(replay, title, subtitle) {
    const record = normalizeReplayRecord(replay);
    if (!record || !record.samples.length) return false;
    clearReplayActors();
    const startMs = Math.max(record.timelineOffsetMs || 0, record.durationMs - 8000);
    const cinematicCamera = record.mode === 'zombies' ? { distance: 8.2, height: 3.8, direction: -1 } : record.mode === 'search-destroy' ? { distance: 7.1, height: 3.2, direction: 1 } : { distance: 6.2, height: 2.8, direction: 1 };
    replayPlayback = { record, elapsedMs: startMs, speed: 1, cameraMode: 'cinematic', paused: false, actors: new Map(), cinematic: true, cinematicStartMs: startMs, cinematicDurationMs: Math.max(1, record.durationMs - startMs), cinematicCameraDistance: cinematicCamera.distance, cinematicCameraHeight: cinematicCamera.height, cinematicOrbitDirection: cinematicCamera.direction };
    player.enabled = false; player.active = false; pauseShown = false; matchActive = false; matchOver = true; running = true;
    $('replay-viewer').classList.remove('visible'); $('match-cinematic-title').textContent = title; $('match-cinematic-subtitle').textContent = subtitle;
    $('ffa-result').classList.remove('visible'); $('match-cinematic').classList.add('visible');
    audioSystem.setScene(record.mode === 'zombies' ? 'zombies' : 'combat');
    audioSystem.play('cinematic-transition', { intensity: .82 });
    renderReplayFrame(startMs);
    $('match-cinematic-skip').focus({ preventScroll: true });
    return true;
  }

  function finishMatchEndCinematic(skipped = false) {
    if (!replayPlayback?.cinematic) return;
    clearReplayActors();
    $('match-cinematic').classList.remove('visible'); $('ffa-result').classList.add('visible');
    if (skipped) $('match-result-announcement').textContent = 'Cinematic skipped. Final match results are ready.';
    running = false; audioSystem.setScene('paused');
    $('ffa-rematch').focus({ preventScroll: true });
  }

  function playReplay(value) {
    const record = normalizeReplayRecord(value);
    if (!record || !record.samples.length) return false;
    returnToMenu();
    activeMode = record.mode;
    if (record.mode === 'zombies') {
      buildZombieArena();
      for (const sector of zombieSectorObjects.values()) { for (const object of sector.props) object.visible = true; if (sector.hazardVisual) Object.values(sector.hazardVisual).forEach(object => { object.visible = true; }); }
      for (const secret of zombieSecretObjects.values()) { secret.cache.visible = true; secret.beacon.visible = true; secret.light.visible = true; }
      for (const objective of zombieObjectiveObjects.values()) { objective.terminal.visible = true; objective.screen.visible = true; objective.ring.visible = true; }
      for (const gate of zombieDoorMeshes.values()) gate.visible = false;
      if (zombieRecoveryObject) for (const object of Object.values(zombieRecoveryObject)) if (object?.isObject3D) object.visible = true;
      if (zombieOperationBoardObject) for (const object of Object.values(zombieOperationBoardObject)) if (object?.isObject3D) object.visible = true;
      if (zombieCampaignArchiveObject) for (const object of Object.values(zombieCampaignArchiveObject)) if (object?.isObject3D) object.visible = true;
    } else buildMapGeometry(record.mapId);
    player.enabled = false; player.active = false; player.keys?.clear?.(); player.velocity?.set?.(0, 0, 0);
    matchActive = false; matchOver = true; pauseShown = false; running = true;
    replayPlayback = { record, elapsedMs: record.timelineOffsetMs || record.samples[0][0], speed: 1, cameraMode: 'first-person', paused: false, actors: new Map() };
    $('menu').classList.remove('active'); $('panel').classList.remove('active');
    $('game-hud').classList.add('visible'); $('ffa-hud').classList.remove('visible'); $('zombies-hud').classList.remove('visible'); $('objective-hud').classList.remove('visible');
    $('match-cinematic').classList.remove('visible');
    $('replay-viewer').classList.add('visible');
    document.body.classList.add('playing');
    audioSystem.setScene(record.mode === 'zombies' ? 'zombies' : 'combat');
    viewport.setGameView(scene, camera, update);
    renderReplayFrame(replayPlayback.elapsedMs);
    $('replay-toggle').focus({ preventScroll: true });
    announceReplayStatus('Replay started. ' + replayTimeLabel(replayPlayback.elapsedMs) + ' of ' + replayTimeLabel(record.durationMs) + '.');
    return true;
  }

  function setTrainingStatusText(id, value) {
    const element = $(id);
    if (element && element.textContent !== value) element.textContent = value;
  }

  function renderTrainingHud(nearest = null) {
    if (!trainingSystem) return;
    const state = trainingSystem.snapshot();
    const lesson = state.activeLesson;
    setTrainingStatusText('training-progress-label', state.completedCount + ' / ' + state.totalLessons + ' COMPLETE');
    setTrainingStatusText('training-lesson-title', lesson ? lesson.name : 'SELECT A TRAINING STATION');
    setTrainingStatusText('training-lesson-instruction', lesson ? lesson.instruction : 'Approach a marked station and press E or X to begin. Completed lessons can be replayed at any time.');
    const trainingProgress = Math.round((lesson ? state.progress : 0) * 100);
    $('training-progress-fill').style.width = trainingProgress + '%';
    $('training-progress-fill').parentElement?.setAttribute('aria-valuenow', String(trainingProgress));
    $('training-progress-fill').parentElement?.setAttribute('aria-valuetext', trainingProgress + ' percent lesson progress');
    setTrainingStatusText('training-station-prompt', lesson ? 'LESSON ACTIVE · FOLLOW THE GUIDANCE ABOVE' : nearest ? 'E / X · ' + (state.completed.includes(nearest.id) ? 'REPLAY ' : 'START ') + nearest.name : 'APPROACH A MARKED STATION TO BEGIN');
  }

  function startTrainingLesson(id) {
    if (!trainingSystem || trainingCompletionShown) return false;
    const state = trainingSystem.startLesson(id, player.position, player.yaw);
    if (!state) return false;
    trainingHudClock = 0;
    renderTrainingHud(trainingSystem.nearestStation(player.position));
    combatFeed.announce('TRAINING LESSON', state.activeLesson.name, 'info', 3.5);
    audioSystem.play('ui-select', { intensity: .7 });
    return true;
  }

  function completeTrainingLesson(result) {
    const station = trainingStations.get(result.lesson.id);
    if (station) { station.screen.material.color.setHex(0x72ffb2); station.screen.material.emissive.setHex(0x2a8c62); station.beacon.material.color.setHex(0x72ffb2); station.light.color.setHex(0x72ffb2); }
    writeSave(trainingSystem.save);
    renderTrainingHud(trainingSystem.nearestStation(player.position));
    combatFeed.announce('LESSON COMPLETE', result.lesson.name + (result.newlyCompleted ? ' · PROGRESS SAVED' : ' · PRACTICE COMPLETE'), 'success', 4);
    audioSystem.play('purchase-confirm', { intensity: .9 });
    if (result.allCompleted && result.newlyCompleted) {
      trainingCompletionShown = true;
      $('training-complete').classList.add('visible');
      $('training-complete-return').focus({ preventScroll: true });
      audioSystem.play('victory-sting');
    }
  }

  function updateTrainingFacility(dt, gameplayInput) {
    if (!trainingSystem || trainingCompletionShown) return;
    if (trainingSystem.activeLesson) {
      if (gameplayInput.pressed.jump) trainingSystem.recordAction('jump');
      if (gameplayInput.pressed.crouch) trainingSystem.recordAction('crouch');
      const objectiveInside = Math.hypot(player.position.x - 10, player.position.z - 10) <= 3.2;
      const result = trainingSystem.update({ position: player.position, yaw: player.yaw, dt, objectiveInside });
      if (result.completed) completeTrainingLesson(result);
    }
    trainingHudClock -= dt;
    if (trainingHudClock <= 0) { trainingHudClock = .12; renderTrainingHud(trainingSystem.nearestStation(player.position)); }
  }

  function update(dt) {
    if (!running) return;
    if (player.enabled && !player.active && !pauseShown) showPause(true);
    if (pauseShown || trainingCompletionShown || zombieAnnexOperationBoardOpen || zombieCampaignArchiveOpen) return;
    if (replayPlayback) { updateReplayPlayback(dt); return; }
    visualClock += dt;
    const gameplayInput = controller.getGameplayInput();
    player.setControllerInput(gameplayInput);
    const effectivePressed = { ...gameplayInput.pressed };
    const effectiveActions = { ...gameplayInput.actions, fire: Boolean(gameplayInput.actions.fire && playerAlive) };
    const nearSearchSite = Boolean(searchDestroy && playerAlive && searchSites.some(site => Math.hypot(player.position.x - site.x, player.position.z - site.z) <= 3.6));
    const nearestTrainingStation = activeMode === 'training' ? trainingSystem?.nearestStation(player.position, 4.5) : null;
    nearestMapDiscovery = playerAlive && activeMode !== 'zombies' && activeMode !== 'training' ? mapDiscoverySystem?.nearest(player.position, 4.2) || null : null;
    nearestMapControl = playerAlive && activeMode !== 'zombies' && activeMode !== 'training' ? mapControlSystem?.nearest(player.position, 3.6) || null : null;
    updateMapDiscoveryPrompt();
    const nearestZombieBaseInteraction = activeMode === 'zombies' && zombieProgression ? zombieProgression.nearestInteractable(player.position, 5.8) : null;
    const recoveryDistance = Math.hypot(player.position.x + 5.2, player.position.z + 25.2);
    const recoveryReady = zombieSectorBossEncounter.status === 'secured' && recoveryDistance <= 5.8;
    const nextUpgrade = ZOMBIE_ANNEX_UPGRADES.find(item => !zombieAnnexRecovery.upgrades.has(item.id));
    const boardDistance = Math.hypot(player.position.x - 7.2, player.position.z + 25.2);
    const operationBoardReady = zombieSectorBossEncounter.status === 'secured' && boardDistance <= 5.8;
    const recoveryAction = operationBoardReady ? { type: 'annex-operation-board', name: 'OPEN ANNEX OPERATION BOARD', distance: boardDistance }
      : recoveryReady && !zombieSectorBossEncounter.recoveryClaimed ? { type: 'boss-recovery', name: 'RESTORE ANNEX SYSTEMS', reward: 1800, distance: recoveryDistance }
      : recoveryReady && nextUpgrade ? { ...nextUpgrade, type: 'annex-upgrade', distance: recoveryDistance }
      : recoveryReady && !zombieAnnexRecovery.contract.accepted && zombieAnnexRecovery.contract.completed < 3 ? { type: 'annex-contract', name: 'ACCEPT ANNEX RECOVERY CONTRACT', distance: recoveryDistance }
      : recoveryReady && !zombieAnnexMissions.activeId ? { type: 'annex-mission', name: 'ACCEPT NEXT ANNEX MISSION', distance: recoveryDistance } : null;
    const campaignArchiveDistance = Math.hypot(player.position.x, player.position.z + 29.1);
    const campaignArchiveReady = Boolean(zombieProgression?.unlockedDoors.has('north-gate') && campaignArchiveDistance <= 4.8);
    const campaignArchiveAction = campaignArchiveReady ? { type: 'annex-campaign-archive', name: 'OPEN ANNEX CAMPAIGN ARCHIVE', distance: campaignArchiveDistance } : null;
    const nearestZombieInteraction = campaignArchiveAction || recoveryAction || nearestZombieBaseInteraction;
    const controllerInteracting = (activeMode === 'search-destroy' && nearSearchSite && gameplayInput.actions.reload) || (activeMode === 'zombies' && Boolean(nearestZombieInteraction) && gameplayInput.pressed.reload) || (activeMode === 'training' && Boolean(nearestTrainingStation) && gameplayInput.pressed.reload) || (activeMode !== 'zombies' && activeMode !== 'training' && Boolean(nearestMapDiscovery || nearestMapControl) && gameplayInput.pressed.reload);
    if (controllerInteracting || !playerAlive) effectivePressed.reload = false;
    if (!playerAlive) effectivePressed.switchWeapon = false;
    if (activeMode === 'gun-game') effectivePressed.switchWeapon = false;
    const weaponState = weaponSystem.update(dt, {
      actions: effectiveActions,
      pressed: effectivePressed,
      fire: mouseFire && playerAlive,
      aim: mouseAim,
      reloadPressed: keyboardReload && playerAlive,
      switchWeaponPressed: activeMode === 'gun-game' || !playerAlive ? false : keyboardSwitch,
    });
    keyboardReload = false;
    keyboardSwitch = false;
    if (playerAlive && (effectivePressed.tactical || keyboardTactical)) useTacticalEquipment();
    if (playerAlive && (effectivePressed.lethal || keyboardLethal)) useLethalEquipment();
    if (activeMode === 'training') updateTrainingFacility(dt, gameplayInput);
    updateWeatherVisuals(dt);
    updateEnvironmentalDebris(dt);
    if (playerAlive && activeMode !== 'zombies' && activeMode !== 'training' && (keyboardInteract || controllerInteracting)) {
      if (nearestMapControl) interactMapControl(nearestMapControl.id);
      else if (nearestMapDiscovery) collectMapDiscovery(nearestMapDiscovery.id);
    }
    if (playerAlive && activeMode === 'zombies' && (keyboardInteract || controllerInteracting)) interactZombieProgression(nearestZombieInteraction);
    if (playerAlive && activeMode === 'training' && (keyboardInteract || controllerInteracting) && nearestTrainingStation) startTrainingLesson(nearestTrainingStation.id);
    keyboardInteract = false;
    keyboardTactical = false;
    keyboardLethal = false;
    world.advance(dt);
    weaponViewModel.update(dt, weaponState, Math.hypot(player.velocity.x, player.velocity.z));
    const groundedNow = Boolean(player.grounded);
    const horizontalSpeed = Math.hypot(player.velocity.x, player.velocity.z);
    if (playerAlive && wasGrounded && !groundedNow && player.velocity.y > .8) audioSystem.play('jump', { intensity: .78 });
    if (playerAlive && !wasGrounded && groundedNow && horizontalSpeed > .5) audioSystem.play('landing', { intensity: Math.min(1.25, .65 + horizontalSpeed / 12) });
    if (playerAlive && groundedNow && horizontalSpeed > 1.15) {
      footstepTimer -= dt;
      if (footstepTimer <= 0) {
        audioSystem.play('footstep', { intensity: Math.min(1.25, .65 + horizontalSpeed / 10) });
        footstepTimer = horizontalSpeed > 6 ? .29 : .43;
      }
    } else footstepTimer = 0;
    wasGrounded = groundedNow;
    updateEquipmentEffects(dt);
    if (activeMode === 'zombies' && matchActive) {
      resolvePlayerShot();
      updateZombies(dt);
    } else if ((activeMode === 'ffa' || activeMode === 'tdm' || activeMode === 'search-destroy' || activeMode === 'gun-game' || OBJECTIVE_DEFINITIONS[activeMode]) && matchActive) {
      resolvePlayerShot();
      updateCombatMode(dt, gameplayInput);
    }
    if (matchActive) replayRecorder.update(dt, collectReplayActors());
    combatFeed.update(dt);
    hudClock += dt;
    if (hudClock > 0.12) {
      hudClock = 0;
      renderWeaponHud(weaponState);
      const position = player.position;
      const velocity = player.velocity;
      $('range-readout').textContent = `${activeMap.name} · X ${position.x.toFixed(1)} / Z ${position.z.toFixed(1)} · ${Math.round(Math.hypot(velocity.x, velocity.z) * 10) / 10} M/S`;
    }
  }

  function enter(mode = 'training', mapId = 'training', modifierId = 'standard') {
    player.setKeyboardBindings(getKeyboardBindings());
    const requestedMode = mode === 'zombies' ? 'zombies' : mode;
    const nextMap = getMapDefinition(mapId);
    if (requestedMode === 'zombies') {
      playerSpawn.set(0, .08, 18);
    } else {
      if (zombieArenaBuilt || nextMap.id !== activeMap.id) {
        buildMapGeometry(nextMap.id);
        zombieArenaBuilt = false;
      }
      playerSpawn.set(activeMap.blueSpawn.x, activeMap.blueSpawn.y, activeMap.blueSpawn.z);
      searchSites = activeMap.searchSites.map(site => ({ ...site }));
      enemySpawns = activeMap.rivals.slice(0, 5);
      player.position.copy(playerSpawn); player.velocity.set(0, 0, 0); player.grounded = true;
    }
    activeMode = ['zombies', 'ffa', 'tdm', 'search-destroy', 'gun-game'].includes(requestedMode) || OBJECTIVE_DEFINITIONS[requestedMode] ? requestedMode : 'training';
    buildWeatherVisuals(activeMode === 'zombies' ? 'blacksite' : activeMap.id);
    trainingCompletionShown = false;
    if (activeMode === 'training') {
      trainingSystem = new TrainingFacilitySystem(loadSave());
      $('training-hud').classList.add('visible'); $('training-complete').classList.remove('visible');
      for (const id of trainingSystem.snapshot().completed) { const station = trainingStations.get(id); if (station) { station.screen.material.color.setHex(0x72ffb2); station.beacon.material.color.setHex(0x72ffb2); station.light.color.setHex(0x72ffb2); } }
      renderTrainingHud(trainingSystem.nearestStation(player.position));
    } else { trainingSystem = null; $('training-hud').classList.remove('visible'); $('training-complete').classList.remove('visible'); }
    const modeLabels = { training:'TRAINING RANGE', ffa:'FREE-FOR-ALL', tdm:'TEAM DEATHMATCH', domination:'DOMINATION', hardpoint:'HARDPOINT', 'kill-confirmed':'KILL CONFIRMED', 'king-of-hill':'KING OF THE HILL', 'search-destroy':'SEARCH & DESTROY', 'gun-game':'GUN GAME', zombies:'ZOMBIES SURVIVAL' };
    const selectedOperator = getSelectedOperator();
    $('match-context').textContent = (modeLabels[activeMode] || 'TRAINING RANGE') + ' · ' + selectedOperator.name;
    combatFeed.clear();
    combatFeed.announce(modeLabels[activeMode] || 'TRAINING RANGE', activeMode === 'zombies' ? 'SURVIVE THE QUARANTINE WAVES' : 'DEPLOYMENT READY', 'neutral', 2.5);
    attachAudioCueCaptions();
    audioSystem.setScene(activeMode === 'zombies' ? 'zombies' : 'combat');
    footstepTimer = 0;
    wasGrounded = Boolean(player.grounded);
    weaponSystem.syncSavedConfiguration(true);
    equippedLoadout = getActiveLoadout();
    weaponSystem.setLoadout(equippedLoadout);
    player.walkSpeed = basePlayerSpeed * (hasPerk('mobility', equippedLoadout) ? 1.1 : 1);
    player.runSpeed = basePlayerRunSpeed * (hasPerk('mobility', equippedLoadout) ? 1.1 : 1);
    if (activeMode === 'zombies') startZombiesMatch(modifierId);
    else if (activeMode === 'ffa' || activeMode === 'tdm' || activeMode === 'search-destroy' || activeMode === 'gun-game' || OBJECTIVE_DEFINITIONS[activeMode]) startCombatMatch();
    else { clearZombies(); matchActive = false; matchOver = false; objectiveSystem = null; searchDestroy = null; gunGame = null; objectiveMarkerGroup.visible = false; playerAlive = true; playerHealth = 100; playerSpawn.set(activeMap.blueSpawn.x, activeMap.blueSpawn.y, activeMap.blueSpawn.z); player.position.copy(playerSpawn); player.velocity.set(0, 0, 0); player.grounded = true; player.yaw = 0; player.pitch = 0; camera.rotation.set(0, 0, 0); $('ffa-hud').classList.remove('visible'); $('ffa-hud').classList.remove('team-mode'); $('objective-hud').classList.remove('visible'); $('zombies-hud').classList.remove('visible'); $('ffa-result').classList.remove('visible'); }
    createDestructibleProps();
    renderWeaponHud();
    renderEquipmentHud();
    weaponViewModel.setVisible(true);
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
    detachAudioCueCaptions();
    replayRecorder.cancel();
    clearReplayActors();
    resetEquipmentCharges();
    clearZombies();
    running = false;
    matchActive = false;
    matchOver = false;
    aiSystem?.dispose();
    aiSystem = null;
    for (const enemy of enemies.values()) disposeEnemyModel(enemy.group);
    enemies.clear();
    respawnTimers.clear();
    pendingPlayerShot = null;
    $('ffa-hud').classList.remove('visible');
    $('objective-hud').classList.remove('visible');
    $('zombies-hud').classList.remove('visible');
    $('zombies-operation-board').classList.remove('visible'); zombieAnnexOperationBoardOpen = false;
    $('ffa-result').classList.remove('visible'); $('match-cinematic').classList.remove('visible');
    $('training-hud').classList.remove('visible'); $('training-complete').classList.remove('visible'); trainingCompletionShown = false; trainingSystem = null; clearWeatherVisuals(); clearEnvironmentalDestruction();
    for (const mesh of objectiveTagMeshes.values()) { scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); }
    objectiveTagMeshes.clear(); objectiveSystem = null; searchDestroy = null; gunGame = null; objectiveMarkerGroup.visible = false;
    player.stop();
    weaponViewModel.setVisible(false);
    mouseFire = false; mouseAim = false; keyboardReload = false; keyboardSwitch = false;
    showPause(false);
    hud.classList.remove('visible');
    document.body.classList.remove('playing');
    viewport.showMenu();
    audioSystem.setScene('menu');
    onReturn?.();
  }

  function updatePrompts() {
    const gamepadActive = controller.connected && controller.inputSource === 'controller';
    $('control-prompts').innerHTML = gamepadActive
      ? '<span>LEFT STICK <em>MOVE</em></span><span>RIGHT STICK <em>LOOK</em></span><span>L3 <em>SPRINT</em></span><span>A <em>JUMP</em></span><span>B <em>CROUCH</em></span><span>RT <em>FIRE</em></span><span>LT <em>AIM</em></span><span>X <em>RELOAD / INTERACT</em></span><span>Y <em>SWITCH</em></span><span>LB <em>TACTICAL</em></span><span>RB <em>LETHAL</em></span><span>MENU <em>PAUSE</em></span>'
      : '<span>W A S D <em>MOVE</em></span><span>MOUSE <em>LOOK</em></span><span>SHIFT <em>SPRINT</em></span><span>SPACE <em>JUMP</em></span><span>CTRL <em>CROUCH</em></span><span>LEFT CLICK <em>FIRE</em></span><span>RIGHT CLICK <em>AIM</em></span><span>R / E <em>RELOAD / INTERACT</em></span><span>Q <em>SWITCH</em></span><span>G <em>TACTICAL</em></span><span>F <em>LETHAL</em></span><span>ESC <em>PAUSE</em></span>';
    $('training-control-guide').textContent = gamepadActive
      ? 'MOVE: LEFT STICK · LOOK: RIGHT STICK · SPRINT: L3 · JUMP: A · CROUCH: B · INTERACT / RELOAD: X · PAUSE: MENU'
      : 'MOVE: WASD · LOOK: MOUSE · SPRINT: SHIFT · JUMP: SPACE · CROUCH: CTRL · INTERACT: E · RELOAD: R · PAUSE: ESC';
  }
  controller.on('connection', event => {
    updatePrompts();
    if (running && !event.connected) combatFeed.announce('CONTROLLER DISCONNECTED', 'Keyboard and mouse controls are active. Controller input has been cleared.', 'warning', 4);
    else if (running && event.connected) combatFeed.announce('CONTROLLER CONNECTED', 'Controller input is available.', 'info', 3);
  });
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
    if (!running || matchOver) return;
    if (pauseShown) resume();
    else showPause(true);
  });
  controller.on('buttonpress', ({ action }) => {
    if (!running || !pauseShown) return;
    if (action === 'jump') pauseButtons[pauseFocus].click();
    if (action === 'crouch') exitActiveMatch();
  });

  const operationOptions = $('zombies-operation-options');
  operationOptions.addEventListener('click', event => {
    const chainButton = event.target.closest('[data-annex-chain-start]');
    if (chainButton) { startAnnexOperationChain(); return; }
    const choice = event.target.closest('[data-annex-variant]');
    if (choice) launchAnnexOperationVariant(choice.dataset.annexVariant);
  });
  $('zombies-operation-chain').addEventListener('click', event => {
    if (event.target.closest('[data-annex-chain-start]')) startAnnexOperationChain();
  });
  $('zombies-event-contracts').addEventListener('click', event => {
    const button = event.target.closest('[data-annex-contract]');
    if (button) startAnnexEventContract(button.dataset.annexContract);
  });
  $('zombies-tactical-operations').addEventListener('click', event => {
    const button = event.target.closest('[data-annex-operation]');
    if (button) startAnnexTacticalOperation(button.dataset.annexOperation);
  });
  function closeAnnexOperationBoard() {
    zombieAnnexOperationBoardOpen = false;
    $('zombies-operation-board').classList.remove('visible');
    canvas.focus();
  }
  $('zombies-operation-close').onclick = closeAnnexOperationBoard;
  $('training-complete-return').onclick = returnToMenu;
  $('match-cinematic-skip').onclick = () => finishMatchEndCinematic(true);
  $('replay-toggle').onclick = toggleReplayPlayback;
  $('replay-restart').onclick = () => { if (!replayPlayback) return; replayPlayback.elapsedMs = replayPlayback.record.timelineOffsetMs || 0; replayPlayback.paused = false; renderReplayFrame(replayPlayback.elapsedMs); announceReplayStatus('Replay restarted from the beginning.'); };
  $('replay-exit').onclick = returnToMenu;
  $('replay-timeline').addEventListener('focus', () => { if (replayPlayback && !replayPlayback.paused) { replayPlayback.paused = true; updateReplayViewerUi(); announceReplayStatus('Replay paused at ' + replayTimeLabel(replayPlayback.elapsedMs) + ' for timeline navigation.'); } });
  $('replay-timeline').addEventListener('input', event => seekReplay(Number(event.target.value), true, false));
  $('replay-timeline').addEventListener('change', () => { if (replayPlayback) announceReplayStatus('Replay paused at ' + replayTimeLabel(replayPlayback.elapsedMs) + '.'); });
  $('replay-speed').addEventListener('change', event => { if (replayPlayback) { replayPlayback.speed = Math.max(.25, Math.min(4, Number(event.target.value) || 1)); updateReplayViewerUi(); announceReplayStatus('Replay speed set to ' + replayPlayback.speed + ' times.'); } });
  $('replay-camera').addEventListener('change', event => { if (replayPlayback) { replayPlayback.cameraMode = event.target.value; renderReplayFrame(replayPlayback.elapsedMs); announceReplayStatus('Replay camera: ' + event.target.options[event.target.selectedIndex].text + '.'); } });
  controller.on('navigate', delta => { if (replayPlayback) seekReplay(replayPlayback.elapsedMs + delta * 5000, true); });
  controller.on('buttonpress', ({ action }) => { if (!replayPlayback) return; if (replayPlayback.cinematic) { if (action === 'jump' || action === 'crouch') finishMatchEndCinematic(true); return; } if (action === 'jump') toggleReplayPlayback(); if (action === 'crouch') returnToMenu(); });
  addEventListener('keydown', event => {
    if (!replayPlayback) return;
    if (replayPlayback.cinematic) { if (event.key === 'Escape' || event.code === 'Space' || event.key === 'Enter') { event.preventDefault(); finishMatchEndCinematic(true); } return; }
    if (event.key === 'Escape') { event.preventDefault(); returnToMenu(); return; }
    if (event.target?.closest?.('input,select,button')) return;
    if (event.code === 'Space') { event.preventDefault(); toggleReplayPlayback(); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); seekReplay(replayPlayback.elapsedMs - 5000, true); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); seekReplay(replayPlayback.elapsedMs + 5000, true); }
  });
    $('zombies-campaign-archive-close').onclick = closeAnnexCampaignArchive;
  addEventListener('keydown', event => {
    if (!zombieCampaignArchiveOpen) return;
    if (event.key === 'Escape') { event.preventDefault(); closeAnnexCampaignArchive(); return; }
    if (event.key !== 'Tab') return;
    const focusable = [...$('zombies-campaign-archive').querySelectorAll('button:not([disabled])')];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  controller.on('navigate', delta => { if (!zombieCampaignArchiveOpen) return; const buttons = [...$('zombies-campaign-archive-tabs').querySelectorAll('button')]; if (!buttons.length) return; const current = Math.max(0, buttons.indexOf(document.activeElement)); buttons[(current + delta + buttons.length) % buttons.length].focus({ preventScroll: true }); });
  controller.on('buttonpress', ({ action }) => { if (!zombieCampaignArchiveOpen) return; if (action === 'jump') document.activeElement?.click?.(); if (action === 'crouch') closeAnnexCampaignArchive(); });
  addEventListener('keydown', event => {
    if (zombieAnnexOperationBoardOpen && event.key === 'Escape') {
      event.preventDefault();
      closeAnnexOperationBoard();
    }
  });
  controller.on('navigate', delta => {
    if (!zombieAnnexOperationBoardOpen) return;
    const buttons = [...$('zombies-operation-board').querySelectorAll('button:not(:disabled)')];
    if (!buttons.length) return;
    const current = Math.max(0, buttons.indexOf(document.activeElement));
    buttons[(current + delta + buttons.length) % buttons.length].focus({ preventScroll: true });
  });
  controller.on('buttonpress', ({ action }) => {
    if (!zombieAnnexOperationBoardOpen) return;
    if (action === 'jump') document.activeElement?.click?.();
    if (action === 'crouch') closeAnnexOperationBoard();
  });
  $('resume-range').onclick = resume;
  $('exit-range').onclick = exitActiveMatch;
  $('ffa-rematch').onclick = () => enter(activeMode, activeMode === 'zombies' ? 'blacksite' : activeMap.id, zombieMatchModifier.id);
  $('ffa-menu').onclick = returnToMenu;
  controller.on('navigate', delta => {
    if (!$('ffa-result').classList.contains('visible')) return;
    resultFocus = (resultFocus + delta + 2) % 2;
    [$('ffa-rematch'), $('ffa-menu')][resultFocus].focus({ preventScroll: true });
  });
  controller.on('buttonpress', ({ action }) => {
    if (!$('ffa-result').classList.contains('visible')) return;
    if (action === 'jump') [$('ffa-rematch'), $('ffa-menu')][resultFocus].click();
    if (action === 'crouch') $('ffa-menu').click();
  });
  return { enter, returnToMenu, playReplay, player, world, weaponSystem, aiSystem: () => aiSystem };
}
    const prompt = $('map-intel-interaction');
    if (!prompt) return;
    const message = nearestMapDiscovery ? 'E / X  ·  RECOVER ' + nearestMapDiscovery.name : '';
    if (message !== lastMapDiscoveryPrompt) {
      lastMapDiscoveryPrompt = message;
      prompt.textContent = message;
      prompt.classList.toggle('visible', Boolean(message));
    }
  }

  function collectMapDiscovery(id) {
    const discovery = mapDiscoverySystem?.discovery;
    if (!discovery || discovery.id !== id || mapDiscoverySystem.snapshot().found) return false;
    const save = loadSave();
    save.profile.mapIntelFound = normalizeMapDiscoveries([...(save.profile.mapIntelFound || []), discovery.id]);
    if (!writeSave(save)) {
      $('aim-status').textContent = 'SAVE UNAVAILABLE · MAP INTEL NOT RECORDED';
      combatFeed.announce('MAP INTEL NOT SAVED', 'Storage is unavailable. The discovery remains available to recover.', 'warning', 4);
      return false;
    }
    const found = mapDiscoverySystem.collect(id);
    if (!found) return false;
    const visual = mapDiscoveryObjects.get(found.id);
    if (visual) {
      visual.screenMaterial.color.setHex(0x4c9b73);
      visual.screenMaterial.emissive.setHex(0x173d2a);
      visual.beaconMaterial.color.setHex(0x4c9b73);
      visual.beaconMaterial.emissive.setHex(0x173d2a);
      visual.light.color.setHex(0x4c9b73);
      visual.light.intensity = 0.3;
    }
    const snapshot = mapDiscoverySystem.snapshot();
    $('aim-status').textContent = 'MAP INTEL RECOVERED · ' + found.title;
    combatFeed.push('MAP INTEL RECOVERED', found.name + ' · ' + snapshot.found + '/1 FILE RECOVERED', 'success', 6);
    combatFeed.announce(found.title, found.text, 'success', 6);
    audioSystem.play('purchase-confirm', { intensity: .75 });
    nearestMapDiscovery = null;
    updateMapDiscoveryPrompt();
    return true;
  }

  function clearEnvironmentalDestruction() {
    for (const prop of destructibleProps.values()) { scene.remove(prop.mesh); prop.mesh.geometry.dispose(); prop.material.dispose(); const index = world.colliders.indexOf(prop.collider); if (index >= 0) world.colliders.splice(index, 1); }
    destructibleProps.clear(); environmentDamageSystem = new EnvironmentalDamageSystem();
    for (const debris of environmentalDebris) { scene.remove(debris.mesh); debris.mesh.geometry.dispose(); debris.mesh.material.dispose(); }
    environmentalDebris.length = 0;
  }

  function createDestructibleProps() {
    clearEnvironmentalDestruction();
    if (activeMode === 'training') return;
    const offset = (activeMap.id.length % 3) - 1;
    const definitions = [
      { id: 'supply-crate', type: 'crate', position: [-6 + offset, .72, -8], size: [1.35, 1.35, 1.35], color: 0x66704b },
      { id: 'glass-screen', type: 'glass', position: [7 - offset, 1.45, -10], size: [2.6, 2.45, .14], color: 0x6db8c6 },
      { id: 'ceiling-fixture', type: 'light', position: [12 + offset, 2.8, 5], size: [.8, .32, .8], color: 0x9aab9f },
      { id: 'field-barrier', type: 'barrier', position: [-14 - offset, .78, 8], size: [3.4, 1.55, .72], color: 0x777d73 },
    ];
    for (const definition of definitions) {
      const material = new THREE.MeshStandardMaterial({ color: definition.color, roughness: definition.type === 'glass' ? .18 : .76, metalness: definition.type === 'light' ? .62 : .18, transparent: definition.type === 'glass', opacity: definition.type === 'glass' ? .62 : 1 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...definition.size), material); mesh.position.set(...definition.position); mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.destructibleId = definition.id; scene.add(mesh);
      world.addStaticMesh(mesh);
      const collider = world.colliders[world.colliders.length - 1];
      environmentDamageSystem.register(definition.id, definition.type);
      destructibleProps.set(definition.id, { ...definition, mesh, material, collider, originalColor: material.color.clone() });
    }
    if (aiSystem) aiSystem.navigation = new AINavigationGrid(world.colliders);
  }

  function spawnEnvironmentalDebris(prop, count) {
    for (let i = 0; i < count; i++) {
      if (environmentalDebris.length >= 40) { const old = environmentalDebris.shift(); scene.remove(old.mesh); old.mesh.geometry.dispose(); old.mesh.material.dispose(); }
      const size = .09 + (i % 4) * .035;
      const material = new THREE.MeshStandardMaterial({ color: prop.material.color, roughness: .8, metalness: .15 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), material); mesh.position.copy(prop.mesh.position); scene.add(mesh);
      const velocity = new THREE.Vector3(Math.sin(i * 7.1) * (1.2 + i % 3), 1.5 + (i % 5) * .35, Math.cos(i * 4.7) * (1.1 + i % 4));
      environmentalDebris.push({ mesh, velocity, life: 1.8 + (i % 4) * .2 });
    }
  }

  function damageEnvironmentalProp(id, shot, distance) {
    const prop = destructibleProps.get(id); if (!prop) return false;
    if (shot.id === 'closeout-blade' && distance > 3.5) return true;
    const damage = ({ 'ion-sidearm': 34, 'vanguard-burst': 31, 'vector-pulse': 24, 'breaker-shot': 48, 'longwatch-dmr': 56, 'sentinel-rail': 70, 'closeout-blade': 55 })[shot.id] || 28;
    const result = environmentDamageSystem.applyDamage(id, damage); if (!result.applied) return true;
    const state = result.state;
    if (result.destroyed) {
      prop.mesh.visible = false; const index = world.colliders.indexOf(prop.collider); if (index >= 0) world.colliders.splice(index, 1);
      if (aiSystem) aiSystem.navigation = new AINavigationGrid(world.colliders);
      const debrisCount = ({ crate: 9, glass: 14, light: 7, barrier: 12 })[prop.type] || 8; spawnEnvironmentalDebris(prop, debrisCount);
      audioSystem.play(prop.type === 'glass' ? 'glass-break' : prop.type === 'light' ? 'metal-break' : 'prop-break', { intensity: .9 });
      replayRecorder.event('environment-destroyed', { id, type: prop.type });
      combatFeed.announce('ENVIRONMENTAL PROP DESTROYED', prop.type.toUpperCase().replaceAll('-', ' '), 'info', 2.5);
    } else {
      const tint = state.damageStage === 2 ? 0x4c3530 : state.damageStage === 1 ? 0x77624a : 0x9a9a8a;
      const damageRatio = 1 - state.health / state.maxHealth;
      prop.material.color.copy(prop.originalColor).lerp(new THREE.Color(tint), Math.min(.58, .12 + damageRatio * .46));
      if (prop.material.emissive) { prop.material.emissive.setHex(0x351c15); prop.material.emissiveIntensity = damageRatio * .22; }
      if (prop.type === 'glass') prop.material.opacity = Math.max(.12, .62 - damageRatio * .35);
      audioSystem.play('prop-damaged', { intensity: .45 });
    }
    return true;
  }

  function updateEnvironmentalDebris(dt) {
    for (let i = environmentalDebris.length - 1; i >= 0; i--) {
      const debris = environmentalDebris[i]; debris.life -= dt; debris.velocity.y -= 7.5 * dt; debris.mesh.position.addScaledVector(debris.velocity, dt); debris.mesh.rotation.x += dt * 3; debris.mesh.rotation.z += dt * 2.4;
      if (debris.life <= 0) { scene.remove(debris.mesh); debris.mesh.geometry.dispose(); debris.mesh.material.dispose(); environmentalDebris.splice(i, 1); }
    }
  }

  function clearWeatherVisuals() {
    if (weatherParticles) { scene.remove(weatherParticles); weatherParticles.geometry.dispose(); weatherParticles.material.dispose(); weatherParticles = null; weatherParticlePositions = null; }
    for (const cloud of weatherClouds) { scene.remove(cloud); cloud.geometry.dispose(); } weatherClouds = []; weatherCloudMaterial?.dispose(); weatherCloudMaterial = null;
    for (const puddle of weatherPuddles) { scene.remove(puddle); puddle.geometry.dispose(); } weatherPuddles = []; weatherPuddleMaterial?.dispose(); weatherPuddleMaterial = null;
    weatherSystem = null; weatherMaterialBaselines.clear(); weatherAudioClock = 0; scene.fog = weatherBaseFog; sun.intensity = weatherBaseSunIntensity; ambientLight.intensity = weatherBaseAmbientIntensity;
  }

  function buildWeatherVisuals(mapId = activeMap.id) {
    const settings = getGraphicsSettings();
    weatherSystem = new DynamicWeatherSystem({ mapId, seed: String(mapId) + '-' + (loadSave().profile.matchesPlayed || 0), enabled: settings.weatherEffects, intensity: settings.weatherIntensity });
    weatherMaterialBaselines.clear();
    if (weatherSystem.profile.length < 2) return;
    const count = 520; weatherParticlePositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { weatherParticlePositions[i * 3] = (Math.sin(i * 12.9898) * .5 + .5) * 42 - 21; weatherParticlePositions[i * 3 + 1] = 3 + (i % 31) * .72; weatherParticlePositions[i * 3 + 2] = (Math.sin(i * 7.233) * .5 + .5) * 42 - 21; }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(weatherParticlePositions, 3));
    const material = new THREE.PointsMaterial({ color: 0xa8c9dc, size: .055, transparent: true, opacity: .35, depthWrite: false, sizeAttenuation: true });
    weatherParticles = new THREE.Points(geometry, material); weatherParticles.frustumCulled = false; scene.add(weatherParticles);
    weatherCloudMaterial = new THREE.MeshStandardMaterial({ color: 0x89949a, roughness: 1, transparent: true, opacity: 0, depthWrite: false });
    for (let i = 0; i < 4; i++) { const cloud = new THREE.Mesh(new THREE.SphereGeometry(4, 8, 6), weatherCloudMaterial); cloud.scale.set(3.4 + i * .35, .28, 1.8 + (i % 2) * .4); cloud.position.set(-20 + i * 13, 23 + (i % 2) * 2, -18 + i * 11); cloud.castShadow = false; cloud.receiveShadow = false; weatherClouds.push(cloud); scene.add(cloud); }
    weatherPuddleMaterial = new THREE.MeshStandardMaterial({ color: 0x2c424a, roughness: .1, metalness: .58, transparent: true, opacity: 0, depthWrite: false });
    for (const [x, z, scale] of [[-15, -7, 1.1], [-5, 13, .8], [9, -13, 1.25], [17, 8, .95], [1, 4, .75]]) { const puddle = new THREE.Mesh(new THREE.CircleGeometry(1.45, 20), weatherPuddleMaterial); puddle.rotation.x = -Math.PI / 2; puddle.position.set(x, .045, z); puddle.scale.set(scale, scale * .72, 1); weatherPuddles.push(puddle); scene.add(puddle); }
    for (const item of mapOwnedMaterials) if (item?.isMaterial && !weatherMaterialBaselines.has(item.uuid)) weatherMaterialBaselines.set(item.uuid, { material: item, roughness: item.roughness, metalness: item.metalness });
  }

  function updateWeatherVisuals(dt) {
    if (!weatherSystem) return;
    const settings = getGraphicsSettings(); weatherSystem.setEnabled(settings.weatherEffects); weatherSystem.setIntensity(settings.weatherIntensity);
    const weather = weatherSystem.update(dt);
    const waveState = activeMode === 'zombies' ? zombieWaves.snapshot() : null;
    const nearbyThreats = activeMode === 'zombies' ? Math.min(1, ((waveState?.active || 0) + (waveState?.pending || 0)) / 12) : 0;
    const weatherThreat = weather.type === 'thunderstorm' ? .28 : weather.type === 'heavy-rain' ? .18 : weather.type === 'rain' ? .1 : 0;
    audioSystem.setAdaptiveState({ intensity: Math.max(nearbyThreats, weatherThreat), weather: weather.type, precipitation: weather.precipitation, wave: waveState?.wave || 0, boss: Boolean(zombieSectorBossSpawned) });
    const rainTypes = ['rain', 'heavy-rain', 'thunderstorm'];
    const hasRain = rainTypes.includes(weather.current) || rainTypes.includes(weather.target);
    const hasSnow = weather.current === 'snow' || weather.target === 'snow';
    const rain = hasRain && (!hasSnow || weather.blend < .5) && weather.precipitation > .02;
    const snow = hasSnow && (!hasRain || weather.blend >= .5) && weather.precipitation > .02;
    if (weatherParticles) {
      weatherParticles.visible = weather.enabled && settings.weatherEffects && weather.intensity > 0 && (rain || snow);
      weatherParticles.material.color.setHex(snow ? 0xf2f5ff : 0xa8c9dc); weatherParticles.material.size = snow ? .11 : .055; weatherParticles.material.opacity = Math.min(.75, weather.precipitation * .65);
      if (weatherParticles.visible) {
        const fall = snow ? 2.2 : weather.type === 'heavy-rain' || weather.type === 'thunderstorm' ? 22 : 14;
        for (let i = 0; i < weatherParticlePositions.length; i += 3) {
          weatherParticlePositions[i + 1] -= fall * dt;
          if (snow) weatherParticlePositions[i] += Math.sin(weatherSystem.elapsed + i) * .35 * dt;
          if (weatherParticlePositions[i + 1] < .15) { weatherParticlePositions[i] = player.position.x + Math.sin(i * .017) * 20; weatherParticlePositions[i + 1] = 16 + (i % 9); weatherParticlePositions[i + 2] = player.position.z + Math.cos(i * .013) * 20; }
        }
        weatherParticles.geometry.attributes.position.needsUpdate = true;
      }
    }
    const cloudiness = weather.cloudiness || 0;
    if (weatherCloudMaterial) { weatherCloudMaterial.opacity = Math.min(.62, cloudiness * .7); for (const cloud of weatherClouds) { cloud.visible = cloudiness > .04; cloud.position.x += dt * .32; if (cloud.position.x > 25) cloud.position.x = -25; } }
    if (weatherPuddleMaterial) { weatherPuddleMaterial.opacity = Math.min(.48, weather.wetness * .48); for (const puddle of weatherPuddles) puddle.visible = weather.wetness > .06; }
    sun.intensity = weatherBaseSunIntensity * (1 - cloudiness); ambientLight.intensity = weatherBaseAmbientIntensity * (1 - cloudiness * .35);
    if (weather.fog > 0) { if (!weatherFog) weatherFog = new THREE.FogExp2(0x8999a1, weather.fog); weatherFog.density = weather.fog; scene.fog = weatherFog; } else scene.fog = weatherBaseFog;
    for (const baseline of weatherMaterialBaselines.values()) { baseline.material.roughness = Math.max(.08, baseline.roughness - weather.wetness * .55); baseline.material.metalness = Math.min(1, baseline.metalness + weather.wetness * .18); }
    weatherAudioClock += dt;
    if (weather.enabled && weather.intensity > 0 && rain && weatherAudioClock >= 4.5) { audioSystem.play('rain-ambience', { intensity: .2 + weather.precipitation * .25 }); weatherAudioClock = 0; }
    else if (weather.enabled && weather.intensity > 0 && (weather.type === 'clouds' || weather.type === 'fog' || snow)) { if (weatherAudioClock >= 8) { audioSystem.play('wind-ambience', { intensity: .12 + weather.intensity * .08 }); weatherAudioClock = 0; } }
    if (weather.lightning) { sun.intensity = 4.2; audioSystem.play('thunder-roll', { intensity: .9 }); }
  }

  function buildMapGeometry(mapId = 'training', { includeMapIntel = true } = {}) {
    clearWeatherVisuals();
    for (const object of mapObjects) { scene.remove(object); object.geometry?.dispose(); }
    for (const material of mapOwnedMaterials) material.dispose?.();
    zombieDoorMeshes.clear(); zombieDoorColliders.clear(); zombieBarricadeObjects.clear(); zombieBarricadeColliders.clear(); zombieStationObjects.length = 0; zombieSecretObjects.clear(); zombieSectorObjects.clear(); zombieObjectiveObjects.clear(); zombieCampaignArchiveObject = null;
    mapDiscoveryObjects.clear(); nearestMapDiscovery = null; lastMapDiscoveryPrompt = '';
    mapOwnedMaterials.length = 0;
    mapObjects.length = 0;
    world.colliders.length = 0;
    activeFloorMaterial?.dispose();
    activeMap = getMapDefinition(mapId);
    mapDiscoverySystem = includeMapIntel ? new MapDiscoverySystem(activeMap.id, loadSave().profile.mapIntelFound) : null;
    activeFloorMaterial = floorMaterial.clone();
    activeFloorMaterial.color.setHex(activeMap.groundColor);
    block([0,-0.5,0],[64,1,64],activeFloorMaterial);
    block([0,2.8,-31.5],[64,5.6,1],darkConcrete);
    block([0,2.8,31.5],[64,5.6,1],darkConcrete);
    block([-31.5,2.8,0],[1,5.6,64],darkConcrete);
    block([31.5,2.8,0],[1,5.6,64],darkConcrete);
    if (activeMap.id === 'training') {
      const pieces=[
        [-20,1.55,-9,8,3.1,12,'olive'],[-20,1.55,10,8,3.1,10,'steel'],[20,1.55,-13,8,3.1,14,'steel'],[20,1.55,8,8,3.1,12,'olive'],
        [-8,.75,8,5.5,1.5,1.1,'sandbag'],[8,.75,5,5.5,1.5,1.1,'sandbag'],[-10,.65,-3,4,1.3,1,'concrete'],[10,.65,-7,4,1.3,1,'concrete'],
        [-7,1.2,-15,7,2.4,1,'olive'],[7,1.2,-15,7,2.4,1,'olive'],[0,.7,-22,9,1.4,1,'sandbag'],
        [-14,.55,17,3.2,1.1,2.2,'steel'],[14,.55,18,3.2,1.1,2.2,'steel'],[-14,.5,-20,2.4,1,2.4,'sandbag'],[14,.5,-20,2.4,1,2.4,'sandbag']
      ];
      const mats={concrete,darkConcrete,olive,steel,sandbag};
      for(const [x,y,z,w,h,d,m] of pieces) block([x,y,z],[w,h,d],mats[m]);
      for(const x of [-12,-4,4,12]) {
        block([x,1.9,-29.8],[1.4,3.4,.22],steel,{collision:false});
        block([x,2.15,-29.65],[.72,.72,.12],orange,{collision:false});
      }
      for(const z of [13,10,7,4,1,-2,-5,-8,-11,-14,-17,-20]) {
        const stripe=new THREE.Mesh(new THREE.BoxGeometry(.055,.018,.72),orange);
        stripe.position.set(0,.012,z);stripe.receiveShadow=true;addMapObject(stripe);
      }
    } else {
      const mats={concrete,darkConcrete,olive,steel,sandbag};
      for(const [x,z,w,d,h,m] of activeMap.cover) block([x,h/2,z],[w,h,d],mats[m]||concrete);
      const landmark=(x,y,z,w,h,d,m=steel,collision=false)=>block([x,y,z],[w,h,d],m,{collision});
      if(activeMap.id==='dustline'){
        landmark(-23,3.2,-8,2,6.4,2); landmark(-23,6.6,-8,8,.3,8,orange,false); landmark(0,2.7,25,14,.3,7,sandbag,false);
      } else if(activeMap.id==='floodgate'){
        const water=new THREE.Mesh(new THREE.PlaneGeometry(12,56),new THREE.MeshStandardMaterial({color:0x245d68,roughness:.22,metalness:.28,transparent:true,opacity:.82}));
        mapOwnedMaterials.push(water.material); water.rotation.x=-Math.PI/2; water.position.y=.025; addMapObject(water);
        for(const z of [-17,17]){landmark(-7,1.5,z,1.2,3,24);landmark(7,1.5,z,1.2,3,24);} landmark(0,3.1,0,16,.5,5,concrete,false);
      } else if(activeMap.id==='blacksite'){
        landmark(0,2.2,0,12,4.4,10,darkConcrete,false); landmark(0,4.7,0,7,.6,6,orange,false);
        landmark(-27,2.5,0,2,5,16,steel,false); landmark(27,2.5,0,2,5,16,steel,false);
      } else if(activeMap.id==='foundry'){
        for(const x of [-25,25]){landmark(x,6,-8,3,12,3,darkConcrete,false);landmark(x,12.2,-8,4,.35,4,orange,false);}
        landmark(0,3.5,0,9,7,8,steel,false); landmark(0,7.2,0,10,.4,9,orange,false);
      } else if(activeMap.id==='overpass'){
        landmark(0,4.2,0,18,.7,9,darkConcrete,false);
        for(const x of [-8,8])for(const z of [-3,3])landmark(x,2,z,1,4,1);
      } else if(activeMap.id==='quarry'){
        landmark(-27,1.5,0,4,3,54,sandbag); landmark(27,1.5,0,4,3,54,sandbag);
        landmark(0,3,-25,10,6,2,olive,false); landmark(0,3,25,10,6,2,olive,false);
      } else if(activeMap.id==='harbor'){
        landmark(-25,5,-8,2,10,2,orange,false); landmark(-17,5,-8,2,10,2,orange,false);
        landmark(-21,10,-8,10,.5,1,orange,false); landmark(21,2.4,24,9,4.8,5,steel,false);
      } else if(activeMap.id==='relay'){
        for(const [x,z] of [[-24,-22],[24,-22],[-24,22],[24,22]]){
          const mast=new THREE.Mesh(new THREE.CylinderGeometry(.18,.3,13,8),steel);mast.position.set(x,6.5,z);addMapObject(mast);
          const dish=new THREE.Mesh(new THREE.SphereGeometry(2,12,8,0,Math.PI*2,0,Math.PI/2),orange);dish.position.set(x,12,z);addMapObject(dish);
        }
        landmark(0,2,0,8,4,8,darkConcrete,false);
      } else if(activeMap.id==='observatory'){
        const dome=new THREE.Mesh(new THREE.SphereGeometry(6,20,12,0,Math.PI*2,0,Math.PI/2),steel);dome.position.set(0,0,0);addMapObject(dome);
        landmark(0,.6,0,12,1.2,12,darkConcrete,false); landmark(-24,2.8,0,3,5.6,3,orange,false); landmark(24,2.8,0,3,5.6,3,orange,false);
      } else if(activeMap.id==='scrapyard'){
        for(const [x,z] of [[-24,-23],[24,-23],[-24,23],[24,23]]){landmark(x,.9,z,7,1.8,3,steel);landmark(x+1,1.9,z,3,.5,3,olive,false);}
        landmark(0,3,0,10,6,4,darkConcrete,false); landmark(0,6.2,0,8,.3,3,orange,false);
      }
    }
    // Repeated industrial structure and light fixtures give every arena a consistent scale and visual finish.
    for (const y of [0.42, 5.02]) {
      block([0,y,-30.86],[62,0.12,0.18],environmentTrim,{collision:false});
      block([0,y,30.86],[62,0.12,0.18],environmentTrim,{collision:false});
      block([-30.86,y,0],[0.18,0.12,62],environmentTrim,{collision:false});
      block([30.86,y,0],[0.18,0.12,62],environmentTrim,{collision:false});
    }
    for (const offset of [-24,-12,0,12,24]) {
      for (const side of [-1,1]) {
        block([side*30.78,2.8,offset],[0.2,5.1,0.32],environmentTrim,{collision:false});
        block([offset,2.8,side*30.78],[0.32,5.1,0.2],environmentTrim,{collision:false});
      }
    }
    for (const [x,z,rotation] of [[0,-30.55,0],[0,30.55,0],[-30.55,0,Math.PI/2],[30.55,0,Math.PI/2]]) {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(3.2,0.22,0.42),environmentTrim);
      housing.position.set(x,4.72,z); housing.rotation.y=rotation; addMapObject(housing);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.35,0.08,0.22),environmentLamp);
      lamp.position.set(x,4.58,z); lamp.rotation.y=rotation; addMapObject(lamp);
    }
    const grid=new THREE.GridHelper(64,32,0x829080,0x5d695d);
    mapOwnedMaterials.push(grid.material); grid.position.y=.012;grid.material.transparent=true;grid.material.opacity=.14;addMapObject(grid);
    scene.background.setHex(activeMap.fogColor);
    scene.fog=new THREE.FogExp2(activeMap.fogColor,activeMap.fogDensity); weatherBaseFog = scene.fog;
    sun.position.set(-18,28,activeMap.id==='dustline'?4:14);
    sun.color.setHex(['dustline','quarry'].includes(activeMap.id)?0xffd2a0:activeMap.id==='blacksite'?0x9cb5d8:0xffdfb0);
    if (activeMap.id === 'training') buildTrainingStations();
    else if (includeMapIntel) buildMapDiscoveryConsole();
  }
  buildMapGeometry('training');

  function buildZombieArena() {
    buildMapGeometry('blacksite', { includeMapIntel: false });
    const quarantine = new THREE.MeshStandardMaterial({ color: 0x34423f, roughness: 0.86, metalness: 0.18 });
    const hazard = new THREE.MeshStandardMaterial({ color: 0x8e4b27, roughness: 0.7, emissive: 0x351307 });
    mapOwnedMaterials.push(quarantine, hazard);
    block([-15, 1.7, -5], [1.2, 3.4, 23], quarantine);
    block([15, 1.7, -5], [1.2, 3.4, 23], quarantine);
    // Route openings are controlled by the progression gates below.
    for (const x of [-23, 23]) for (const z of [-16, 0, 16]) {
      block([x, 1.4, z], [4.5, 2.8, 5.5], quarantine);
      block([x, 2.9, z], [4.8, .18, 5.8], hazard, { collision: false });
    }
    for (const x of [-10, 10]) {
      const alarm = new THREE.PointLight(0xff5538, 2.1, 17, 2);
      alarm.position.set(x, 4.5, -2);
      addMapObject(alarm);
    }
    const core = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.6, 3.6, 12), quarantine);
    core.position.set(0, 1.8, -4);
    core.castShadow = true;
    addMapObject(core);
    world.addStaticMesh(core);
    for (const gate of ZOMBIE_ROUTE_GATES) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(12, 4.4, .85), hazard);
      mesh.position.set(gate.position.x, 2.2, gate.position.z);
      mesh.castShadow = true; mesh.receiveShadow = true;
      addMapObject(mesh);
      world.addStaticMesh(mesh);
      zombieDoorMeshes.set(gate.id, mesh);
      zombieDoorColliders.set(gate.id, world.colliders[world.colliders.length - 1]);
    }
    const stationSpecs = [
      ...ZOMBIE_WALL_BUYS.map(item => ({ id: item.id, position: item.position, color: 0x7ab4c7 })),
      { id: ZOMBIE_AMMO_STATION.id, position: ZOMBIE_AMMO_STATION.position, color: 0xe6b45d },
    ];
    for (const station of stationSpecs) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(.72, .88, .42, 12), steel);
      base.position.set(station.position.x, .22, station.position.z); base.castShadow = true; addMapObject(base);
      const ringMaterial = new THREE.MeshBasicMaterial({ color: station.color });
      mapOwnedMaterials.push(ringMaterial);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.62, .065, 6, 24), ringMaterial);
      ring.rotation.x = Math.PI / 2; ring.position.set(station.position.x, .48, station.position.z); addMapObject(ring);
      zombieStationObjects.push({ id: station.id, base, ring });
    }
    for (const secret of ZOMBIE_MAP_SECRETS) {
      const cacheMaterial = new THREE.MeshStandardMaterial({ color: 0x91b7a1, emissive: 0x1b4932, emissiveIntensity: 1.1, metalness: .58, roughness: .38 });
      const beaconMaterial = new THREE.MeshBasicMaterial({ color: 0x6dffb0, transparent: true, opacity: .82 });
      mapOwnedMaterials.push(cacheMaterial, beaconMaterial);
      const cache = new THREE.Mesh(new THREE.BoxGeometry(.72, .48, .58), cacheMaterial);
      cache.position.set(secret.position.x, .42, secret.position.z);
      cache.castShadow = true; addMapObject(cache);
      const beacon = new THREE.Mesh(new THREE.TorusGeometry(.62, .045, 6, 20), beaconMaterial);
      beacon.rotation.x = Math.PI / 2; beacon.position.set(secret.position.x, .08, secret.position.z); addMapObject(beacon);
      const light = new THREE.PointLight(0x58e69a, 1.15, 5, 2);
      light.position.set(secret.position.x, 1.1, secret.position.z); addMapObject(light);
      const isLockedSectorSecret = Boolean(secret.routeId);
      cache.visible = !isLockedSectorSecret; beacon.visible = !isLockedSectorSecret; light.visible = !isLockedSectorSecret;
      zombieSecretObjects.set(secret.id, { cache, beacon, light });
    }
    for (const sector of ZOMBIE_MAP_SECTORS) {
      const sectorMaterial = new THREE.MeshStandardMaterial({ color: 0x4a5350, roughness: .78, metalness: .42 });
      const archiveGlow = new THREE.MeshBasicMaterial({ color: 0x78c9b7, transparent: true, opacity: .7 });
      mapOwnedMaterials.push(sectorMaterial, archiveGlow);
      const props = [];
      for (const x of [-9.5, 9.5]) {
        const cabinet = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.5, 1.4), sectorMaterial);
        cabinet.position.set(x, 1.25, -27.7); cabinet.castShadow = true; addMapObject(cabinet); world.addStaticMesh(cabinet); props.push(cabinet);
        for (let y = .55; y <= 2.05; y += .75) {
          const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.35, .09, 1.55), steel);
          shelf.position.set(x, y, -27.7); addMapObject(shelf); world.addStaticMesh(shelf); props.push(shelf);
        }
      }
      const terminal = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.25, .7), steel);
      terminal.position.set(0, .65, -29.1); terminal.castShadow = true; addMapObject(terminal); world.addStaticMesh(terminal); props.push(terminal);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(1.55, .68, .08), archiveGlow);
      screen.position.set(0, 1.45, -29.48); addMapObject(screen); props.push(screen);
      const archiveBeaconMaterial = new THREE.MeshBasicMaterial({ color: 0x64d8c2, transparent: true, opacity: .78 });
      mapOwnedMaterials.push(archiveBeaconMaterial);
      const archiveBeacon = new THREE.Mesh(new THREE.TorusGeometry(1.25, .065, 7, 32), archiveBeaconMaterial);
      archiveBeacon.rotation.x = Math.PI / 2; archiveBeacon.position.set(0, .1, -29.1); addMapObject(archiveBeacon); props.push(archiveBeacon);
      if (sector.id === 'records-annex') zombieCampaignArchiveObject = { base: terminal, screen, beacon: archiveBeacon };
      const lamp = new THREE.PointLight(0x62c9b5, 1.35, 13, 2);
      lamp.position.set(0, 3.8, -26.7); addMapObject(lamp); props.push(lamp);
      for (const object of props) object.visible = false;
      const encounter = ZOMBIE_SECTOR_ENCOUNTERS.find(item => item.sectorId === sector.id);
      let hazardVisual = null;
      if (encounter) {
        const gasMaterial = new THREE.MeshBasicMaterial({ color: 0x74d99a, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false });
        const hazardRingMaterial = new THREE.MeshBasicMaterial({ color: 0x9bffad, transparent: true, opacity: .62 });
        mapOwnedMaterials.push(gasMaterial, hazardRingMaterial);
        const gas = new THREE.Mesh(new THREE.CircleGeometry(encounter.hazard.radius, 32), gasMaterial);
        gas.rotation.x = -Math.PI / 2; gas.position.set(encounter.hazard.center.x, .055, encounter.hazard.center.z); addMapObject(gas);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(encounter.hazard.radius, .12, 7, 40), hazardRingMaterial);
        ring.rotation.x = Math.PI / 2; ring.position.set(encounter.hazard.center.x, .12, encounter.hazard.center.z); addMapObject(ring);
        const warningLamp = new THREE.PointLight(0x74ff9c, 1.5, 10, 2);
        warningLamp.position.set(encounter.hazard.center.x, 2.5, encounter.hazard.center.z); addMapObject(warningLamp);
        for (const object of [gas, ring, warningLamp]) object.visible = false;
        hazardVisual = { gas, ring, warningLamp };
      }
      const recoveryBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, .9, .65), steel);
    recoveryBase.position.set(-5.2, .65, -25.2); recoveryBase.castShadow = true; addMapObject(recoveryBase);
    const recoveryScreenMaterial = new THREE.MeshBasicMaterial({ color: 0x5d6970 }); mapOwnedMaterials.push(recoveryScreenMaterial);
    const recoveryScreen = new THREE.Mesh(new THREE.BoxGeometry(1.05, .48, .06), recoveryScreenMaterial);
    recoveryScreen.position.set(-5.2, 1.35, -25.56); addMapObject(recoveryScreen);
    const recoveryBeaconMaterial = new THREE.MeshBasicMaterial({ color: 0x75838a }); mapOwnedMaterials.push(recoveryBeaconMaterial);
    const recoveryBeacon = new THREE.Mesh(new THREE.TorusGeometry(.72, .05, 6, 24), recoveryBeaconMaterial);
    recoveryBeacon.rotation.x = Math.PI / 2; recoveryBeacon.position.set(-5.2, .08, -25.2); addMapObject(recoveryBeacon);
    zombieRecoveryObject = { base: recoveryBase, screen: recoveryScreen, beacon: recoveryBeacon };
    const operationBoardBase = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.15, .7), steel);
    operationBoardBase.position.set(7.2, .72, -25.2); operationBoardBase.castShadow = true; addMapObject(operationBoardBase);
    const operationBoardScreenMaterial = new THREE.MeshBasicMaterial({ color: 0x6c9caa, emissive: 0x214956 });
    mapOwnedMaterials.push(operationBoardScreenMaterial);
    const operationBoardScreen = new THREE.Mesh(new THREE.BoxGeometry(1.34, .72, .06), operationBoardScreenMaterial);
    operationBoardScreen.position.set(7.2, 1.38, -25.58); addMapObject(operationBoardScreen);
    const operationBoardBeaconMaterial = new THREE.MeshBasicMaterial({ color: 0x6c9caa });
    mapOwnedMaterials.push(operationBoardBeaconMaterial);
    const operationBoardBeacon = new THREE.Mesh(new THREE.TorusGeometry(.82, .055, 6, 24), operationBoardBeaconMaterial);
    operationBoardBeacon.rotation.x = Math.PI / 2; operationBoardBeacon.position.set(7.2, .08, -25.2); addMapObject(operationBoardBeacon);
    zombieOperationBoardObject = { base: operationBoardBase, screen: operationBoardScreen, beacon: operationBoardBeacon };
    const surgeBase = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.2, .38, 16), steel);
    surgeBase.position.set(ZOMBIE_ANNEX_SURGE.hazardCenter.x, .22, ZOMBIE_ANNEX_SURGE.hazardCenter.z); addMapObject(surgeBase);
    const surgeRingMaterial = new THREE.MeshBasicMaterial({ color: 0x8c9b86, transparent: true, opacity: .78 });
    const surgeBeaconMaterial = new THREE.MeshBasicMaterial({ color: 0x8c9b86, transparent: true, opacity: .72 });
    mapOwnedMaterials.push(surgeRingMaterial, surgeBeaconMaterial);
    const surgeRing = new THREE.Mesh(new THREE.TorusGeometry(ZOMBIE_ANNEX_SURGE.hazardRadius, .12, 8, 48), surgeRingMaterial);
    surgeRing.rotation.x = Math.PI / 2; surgeRing.position.set(ZOMBIE_ANNEX_SURGE.hazardCenter.x, .09, ZOMBIE_ANNEX_SURGE.hazardCenter.z); addMapObject(surgeRing);
    const surgeBeacon = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 3.2, 8), surgeBeaconMaterial);
    surgeBeacon.position.set(ZOMBIE_ANNEX_SURGE.hazardCenter.x, 1.8, ZOMBIE_ANNEX_SURGE.hazardCenter.z); addMapObject(surgeBeacon);
    const surgeLight = new THREE.PointLight(0x8c9b86, .2, 11, 2);
    surgeLight.position.set(ZOMBIE_ANNEX_SURGE.hazardCenter.x, 2.2, ZOMBIE_ANNEX_SURGE.hazardCenter.z); addMapObject(surgeLight);
    zombieSurgeVisual = { ring: surgeRing, beacon: surgeBeacon, light: surgeLight };
    for (const objective of ZOMBIE_SECTOR_OBJECTIVES) {
        const terminalMaterial = new THREE.MeshStandardMaterial({ color: 0x334d50, roughness: .42, metalness: .72, emissive: 0x102a2b });
        const screenMaterial = new THREE.MeshBasicMaterial({ color: 0x64d8c2, emissive: 0x237e70 });
        mapOwnedMaterials.push(terminalMaterial, screenMaterial);
        const terminal = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.55, .72), terminalMaterial);
        terminal.position.set(objective.position.x, .78, objective.position.z); terminal.castShadow = true; addMapObject(terminal); props.push(terminal);
        const screen = new THREE.Mesh(new THREE.BoxGeometry(.86, .48, .06), screenMaterial);
        screen.position.set(objective.position.x, 1.05, objective.position.z + .39); addMapObject(screen); props.push(screen);
        const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x64d8c2, transparent: true, opacity: .88 });
        mapOwnedMaterials.push(ringMaterial);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(.82, .055, 6, 24), ringMaterial);
        ring.rotation.x = Math.PI / 2; ring.position.set(objective.position.x, .09, objective.position.z); addMapObject(ring); props.push(ring);
        for (const object of [terminal, screen, ring]) object.visible = false;
        zombieObjectiveObjects.set(objective.id, { terminal, screen, ring, objective });
      }
      zombieSectorObjects.set(sector.id, { props, name: sector.name, hazardVisual });
    }
    for (const barricade of ZOMBIE_BARRICADES) refreshZombieBarricadeVisual(barricade.id, 2, false);
    activeMap.name = 'QUARANTINE YARD';
    scene.background.setHex(0x111a1a);
    scene.fog = new THREE.FogExp2(0x111a1a, 0.018); weatherBaseFog = scene.fog;
    sun.color.setHex(0x9db8b1);
    sun.intensity = 1.25;
    zombieArenaBuilt = true;
  }

  const player = await world.addPlayer({
    camera, canvas, feet: [activeMap.blueSpawn.x, activeMap.blueSpawn.y, activeMap.blueSpawn.z], height: 1.8, radius: 0.32,
    view: 'first', speed: 5.2, runSpeed: 8, jumpSpeed: 6.25,
    sensitivity: 0.0022, touch: false, lockPointer: true, keyboardBindings: getKeyboardBindings(),
  });
  player.lookSensitivityMultiplier = getAccessibilitySettings().reducedCameraMotion ? 0.65 : 1;
  const unsubscribeAccessibility = onAccessibilitySettingsChange(settings => { player.lookSensitivityMultiplier = settings.reducedCameraMotion ? 0.65 : 1; });
  const basePlayerSpeed = player.walkSpeed;
  const basePlayerRunSpeed = player.runSpeed;
  const replayRecorder = new MatchReplayRecorder();
  let replayPlayback = null;


  // Free-For-All runtime state. AI is instantiated only for an FFA deployment.
  let activeMode = 'training';
  let aiSystem = null;
  const aiObjectiveCoordinator = new AIObjectiveCoordinator();
  let objectiveSystem = null;
  let searchDestroy = null;
  let gunGame = null;
  let playerAlive = true;
  let roundIntermission = 0;
  let lastRoundHud = 0;
  let lastObjectiveTargetId = null;
  const objectiveMarkerGroup = new THREE.Group();
  const objectiveMarkers = new Map();
  const objectiveTagMeshes = new Map();
  scene.add(objectiveMarkerGroup);
  const enemies = new Map();
  const zombies = new Map();
  let zombieWaves = null;
  let zombieMatchModifier = getZombieMatchModifier('standard');
  let zombieProgression = null;
  let zombieMatchKills = 0;
  let zombieElapsed = 0;
  let zombieAttackGrace = 0;
  let zombieBarricadeDamageGrace = 0;
  let zombieSectorHazardCooldown = 0;
  let zombieSpecialKills = 0;
  let zombieBossesDefeated = 0;
  let zombieRunChallenges = [];
  let zombieChallengeHudKey = '';
  let zombieChallengeXP = 0;
  let zombieChallengesCompleted = 0;
  let zombieBossWarning = '';
  let zombieBossWarningRemaining = 0;
  let zombieHudRefreshRemaining = 0;
  const botRecords = new Map();
  const respawnTimers = new Map();
  const playerSpawn = new THREE.Vector3(activeMap.blueSpawn.x, activeMap.blueSpawn.y, activeMap.blueSpawn.z);
  let searchSites = activeMap.searchSites.map(site => ({ ...site }));
  let enemySpawns = activeMap.rivals.slice(0, 5);
  const enemyMaterials = [
    new THREE.MeshStandardMaterial({ color: 0x8c4b3c, roughness: 0.7, metalness: 0.28, emissive: 0x210804 }),
    new THREE.MeshStandardMaterial({ color: 0x596c78, roughness: 0.68, metalness: 0.34, emissive: 0x07131a }),
    new THREE.MeshStandardMaterial({ color: 0x77704d, roughness: 0.78, metalness: 0.2, emissive: 0x191405 }),
    new THREE.MeshStandardMaterial({ color: 0x5d6258, roughness: 0.8, metalness: 0.25, emissive: 0x0c100a }),
  ];
  const enemyAccent = new THREE.MeshStandardMaterial({ color: 0xff813d, emissive: 0x8b2d08, emissiveIntensity: 1.4, metalness: 0.35, roughness: 0.4 });
  const zombieSkin = new THREE.MeshStandardMaterial({ color: 0x718477, roughness: 0.94, metalness: 0.02 });
  const zombieCloth = new THREE.MeshStandardMaterial({ color: 0x283733, roughness: 0.96 });
  const zombieEyes = new THREE.MeshBasicMaterial({ color: 0xff6a43 });
  const zombieRunnerAccent = new THREE.MeshStandardMaterial({ color: 0xd68b36, emissive: 0x6b2e08, emissiveIntensity: 0.9, metalness: 0.18, roughness: 0.55 });
  const zombieBruteAccent = new THREE.MeshStandardMaterial({ color: 0x394b4a, emissive: 0x101d1b, emissiveIntensity: 0.65, metalness: 0.68, roughness: 0.42 });
  const zombieScreamerAccent = new THREE.MeshStandardMaterial({ color: 0x4b9d9c, emissive: 0x145e63, emissiveIntensity: 1.5, metalness: 0.32, roughness: 0.4 });
  const zombieBossAccent = new THREE.MeshStandardMaterial({ color: 0x633c37, emissive: 0x9c2f1f, emissiveIntensity: 1.25, metalness: 0.52, roughness: 0.38 });
  const zombieTelegraphMaterial = new THREE.MeshBasicMaterial({ color: 0xffa34d, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false });
  const zombieBoardMaterial = new THREE.MeshStandardMaterial({ color: 0x8a7251, roughness: .95 });
  const blueTeamAccent = new THREE.MeshStandardMaterial({ color: 0x55aaff, emissive: 0x123e78, emissiveIntensity: 1.1, metalness: 0.42, roughness: 0.38 });
  const redTeamAccent = new THREE.MeshStandardMaterial({ color: 0xff6659, emissive: 0x761b19, emissiveIntensity: 1.1, metalness: 0.42, roughness: 0.38 });
  const playerTeam = 'blue';
  const enemyHealthBack = new THREE.MeshBasicMaterial({ color: 0x151a18, side: THREE.DoubleSide });
  const enemyHealthFill = new THREE.MeshBasicMaterial({ color: 0x9ac078, side: THREE.DoubleSide });
  const reconMarkerMaterial = new THREE.MeshBasicMaterial({ color: 0x62d8ff, transparent: true, opacity: 0.95 });
  const raycaster = new THREE.Raycaster();
  const screenCenter = new THREE.Vector2(0, 0);
  let pendingPlayerShot = null;
  let matchActive = false;
  let matchOver = false;
  let matchRecorded = false;
  let matchStartedAt = null;
  let matchRemaining = 240;
  let playerHealth = 100;
  let playerKills = 0;
  let playerDeaths = 0;
  const combatAttribution = new DamageAttributionLedger();
  let blueTeamScore = 0;
  let redTeamScore = 0;
  let playerInvulnerable = 0;
  let matchShots = 0;
  let matchHits = 0;
  let matchHeadshots = 0;
  let hudClockFfa = 0;
  let visualClock = 0;
  let footstepTimer = 0;
  let wasGrounded = Boolean(player.grounded);
  let resultFocus = 0;

  function disposeEnemyModel(group) {
    scene.remove(group);
    group.traverse(object => object.geometry?.dispose());
    group.userData.ownedMaterials?.forEach(material => material.dispose());
  }

  function makeEnemyModel(id, spawn, team = 'red') {
    const palette = enemyMaterials[Number(id.slice(-2)) % enemyMaterials.length];
    const visual = createOperatorModel({ id, team, palette, steel, accent: enemyAccent });
    const group = visual.group;
    group.userData.ownedMaterials = visual.ownedMaterials;
    const healthBack = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.1), enemyHealthBack);
    healthBack.position.y = 2.22; healthBack.visible = false; healthBack.userData.enemyId = id; group.add(healthBack);
    const healthBar = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.055), enemyHealthFill);
    healthBar.position.set(0, 2.22, 0.006); healthBar.visible = false; healthBar.userData.enemyId = id; group.add(healthBar);
    const teamAccent = team === 'blue' ? blueTeamAccent : redTeamAccent;
    const reconMarker = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 6, 18), reconMarkerMaterial);
    reconMarker.position.y = 2.62; reconMarker.rotation.x = Math.PI / 2; reconMarker.visible = false; group.add(reconMarker);
    group.position.set(spawn.x, spawn.y ?? 0.08, spawn.z);
    scene.add(group);
    return { group, animation: visual.animation, healthBack, healthBar, reconMarker, reconRemaining: 0, disruptedRemaining: 0, health: 100, fireCooldown: 0.8 + (Number(id.slice(-2)) % 3) * 0.3, deaths: 0, kills: 0 };
  }

  const zombieSpawnPoints = [
    { x: -27, z: -25 }, { x: 27, z: -25 }, { x: -27, z: 25 }, { x: 27, z: 25 },
    { x: -27, z: 1 }, { x: 27, z: 1 }, { x: 1, z: -27 }, { x: -1, z: 27 },
  ];

  function refreshZombieBarricadeVisual(id, boards, rebuildNavigation = true) {
    const previous = zombieBarricadeObjects.get(id) || [];
    const previousColliders = zombieBarricadeColliders.get(id) || [];
    for (const collider of previousColliders) {
      const colliderIndex = world.colliders.indexOf(collider); if (colliderIndex >= 0) world.colliders.splice(colliderIndex, 1);
    }
    for (const mesh of previous) {
      scene.remove(mesh);
      const index = mapObjects.indexOf(mesh); if (index >= 0) mapObjects.splice(index, 1);
      mesh.geometry.dispose();
    }
    const definition = ZOMBIE_BARRICADES.find(item => item.id === id);
    if (!definition) return;
    const meshes = [];
    const colliders = [];
    for (let index = 0; index < boards; index++) {
      const horizontal = id === 'south-window';
      const geometry = new THREE.BoxGeometry(horizontal ? 7 : .18, .18, horizontal ? .18 : 10.8);
      const mesh = new THREE.Mesh(geometry, zombieBoardMaterial);
      mesh.position.set(definition.position.x, .55 + index * .43, definition.position.z);
      mesh.castShadow = true; mesh.receiveShadow = true;
      addMapObject(mesh); meshes.push(mesh);
      world.addStaticMesh(mesh); colliders.push(world.colliders[world.colliders.length - 1]);
    }
    zombieBarricadeObjects.set(id, meshes);
    zombieBarricadeColliders.set(id, colliders);
    if (aiSystem && rebuildNavigation) {
      aiSystem.navigation = new AINavigationGrid(world.colliders);
      for (const agent of aiSystem.agents.values()) agent.goalCell = null;
    }
  }

  function openZombieRoute(id) {
    const mesh = zombieDoorMeshes.get(id);
    const collider = zombieDoorColliders.get(id);
    if (!mesh) return false;
    scene.remove(mesh);
    const mapIndex = mapObjects.indexOf(mesh); if (mapIndex >= 0) mapObjects.splice(mapIndex, 1);
    mesh.geometry.dispose();
    const colliderIndex = world.colliders.indexOf(collider); if (colliderIndex >= 0) world.colliders.splice(colliderIndex, 1);
    zombieDoorMeshes.delete(id); zombieDoorColliders.delete(id);
    for (const sector of ZOMBIE_MAP_SECTORS.filter(entry => entry.routeId === id)) {
      const visual = zombieSectorObjects.get(sector.id);
      if (visual) { for (const object of visual.props) object.visible = true; if (visual.hazardVisual) Object.values(visual.hazardVisual).forEach(object => { object.visible = true; });
      for (const objective of ZOMBIE_SECTOR_OBJECTIVES) { const marker = zombieObjectiveObjects.get(objective.id); if (marker) marker.terminal.visible = marker.screen.visible = marker.ring.visible = true; } }
      for (const secret of ZOMBIE_MAP_SECRETS.filter(entry => entry.routeId === id)) {
        const cache = zombieSecretObjects.get(secret.id);
        if (cache) { cache.cache.visible = true; cache.beacon.visible = true; cache.light.visible = true; }
      }
      combatFeed.announce('NEW SECTOR OPEN', sector.name + ' · ' + sector.description, 'success', 4);
    }
    if (aiSystem) {
      aiSystem.navigation = new AINavigationGrid(world.colliders);
      for (const agent of aiSystem.agents.values()) agent.goalCell = null;
    }
    return true;
  }

  function applyAnnexOperationChainEvents(events) {
    if (!Array.isArray(events)) return false;
    for (const event of events) {
      zombieProgression?.award(event.reward, event.type === 'operation-complete' ? 'annex-operation-complete' : 'annex-operation-phase');
      if (event.type === 'phase-complete') {
        if (event.phase.id === 'contract') spawnAnnexFormation('operation-sweep', zombieWaves?.snapshot().wave || 1);
        combatFeed.announce('OPERATION PHASE COMPLETE', event.phase.name + ' · +' + event.reward + ' POINTS', 'success', 4);
        $('aim-status').textContent = event.phase.name + ' COMPLETE · +' + event.reward + ' POINTS';
      } else if (event.type === 'operation-complete') {
        combatFeed.announce('ANNEX OPERATION COMPLETE', 'Containment recovery sequence secured · +' + event.reward + ' bonus points', 'success', 5);
        $('aim-status').textContent = 'ANNEX OPERATION COMPLETE · +' + event.reward + ' BONUS POINTS';
      }
    }
    renderZombiesHud();
    return true;
  }

  function getAnnexEventContractStats() {
    return {
      annexSurgesCompleted: zombieAnnexContainmentEvents.surgesCompleted,
      annexFormationsCleared: zombieAnnexFormations.formationsCleared,
      annexOperationsCompleted: zombieAnnexOperationChain.runsCompleted,
      annexAdaptiveChallengesCompleted: zombieAnnexWaveDirector.challengesCompleted,
    };
  }

  function updateAnnexEventContract() {
    const result = zombieAnnexEventContracts.update(getAnnexEventContractStats());
    if (result?.completed) {
      zombieProgression?.award(result.reward, 'annex-event-contract');
      $('aim-status').textContent = 'ANNEX EVENT CONTRACT COMPLETE · +' + result.reward + ' POINTS';
      combatFeed.announce('EVENT CONTRACT COMPLETE', result.name + ' · +' + result.reward + ' POINTS', 'success', 5);
    }
  }

  function getAnnexTacticalOperationStats() {
    return {
      annexEventContractsCompleted: zombieAnnexEventContracts.completed,
      annexOperationsCompleted: zombieAnnexOperationChain.runsCompleted,
      annexSurgesCompleted: zombieAnnexContainmentEvents.surgesCompleted,
      annexFormationsCleared: zombieAnnexFormations.formationsCleared,
      annexAdaptiveChallengesCompleted: zombieAnnexWaveDirector.challengesCompleted,
    };
  }

  function updateAnnexTacticalOperation() {
    const result = zombieAnnexTacticalOperations.update(getAnnexTacticalOperationStats());
    if (result?.completed) {
      zombieProgression?.award(result.reward, 'annex-tactical-operation');
      $('aim-status').textContent = 'TACTICAL OPERATION COMPLETE · +' + result.reward + ' POINTS';
      combatFeed.announce('TACTICAL OPERATION COMPLETE', result.name + ' · +' + result.reward + ' POINTS', 'success', 5);
    }
  }

  function startAnnexTacticalOperation(id) {
    const accepted = zombieAnnexTacticalOperations.accept(id, getAnnexTacticalOperationStats());
    if (!accepted) return false;
    $('zombies-operation-board').classList.remove('visible');
    zombieAnnexOperationBoardOpen = false;
    const operation = accepted.snapshot.activeOperation;
    combatFeed.announce('TACTICAL OPERATION ACCEPTED', operation.name + ' · ' + operation.description, 'success', 4);
    $('aim-status').textContent = 'TACTICAL OPERATION ACCEPTED · ' + operation.name;
    return true;
  }

  function startAnnexEventContract(id) {
    const accepted = zombieAnnexEventContracts.accept(id, getAnnexEventContractStats());
    if (!accepted) return false;
    $('zombies-operation-board').classList.remove('visible');
    zombieAnnexOperationBoardOpen = false;
    const contract = accepted.snapshot.activeContract;
    combatFeed.announce('ANNEX EVENT CONTRACT ACCEPTED', contract.name + ' · ' + contract.description, 'success', 4);
    $('aim-status').textContent = 'EVENT CONTRACT ACCEPTED · ' + contract.name;
    return true;
  }

  function startAnnexOperationChain() {
    if (zombieAnnexOperationChain.status === 'active') return false;
    const accepted = zombieAnnexOperationChain.accept(zombieAnnexRecovery.upgrades.size, zombieAnnexMissions.variantId);
    if (!accepted) return false;
    $('zombies-operation-board').classList.remove('visible');
    zombieAnnexOperationBoardOpen = false;
    applyAnnexOperationChainEvents(accepted.events);
    $('aim-status').textContent = 'ANNEX OPERATION CHAIN ACCEPTED · ' + (zombieAnnexOperationChain.phase?.name || 'SYSTEMS CHECK COMPLETE');
    combatFeed.announce('OPERATION CHAIN ACCEPTED', 'Containment Recovery Sequence · ' + (zombieAnnexOperationChain.phase?.name || 'FINALIZING'), 'success', 4);
    return true;
  }

  function launchAnnexOperationVariant(variantId) {
    const variant = ZOMBIE_ANNEX_OPERATION_VARIANTS.find(item => item.id === variantId);
    if (!variant || zombieAnnexMissions.activeId || zombieSectorBossEncounter.status !== 'secured') return false;
    const accepted = zombieAnnexMissions.acceptNext(zombieAnnexRecovery.upgrades.size, variant.id);
    if (!accepted) return false;
    $('zombies-operation-board').classList.remove('visible');
    zombieAnnexOperationBoardOpen = false;
    if (accepted.completed) completeAnnexMission(accepted);
    else {
      $('aim-status').textContent = 'ANNEX OPERATION ACCEPTED · ' + variant.name;
      combatFeed.announce('OPERATION ACCEPTED', accepted.mission.name + ' · ' + variant.name + ' · ' + accepted.mission.target + ' target · +' + accepted.mission.reward + ' points', 'success', 4);
    }
    audioSystem.play('purchase-confirm');
    renderZombiesHud();
    return true;
  }

  function openAnnexOperationBoard() {
    if (zombieSectorBossEncounter.status !== 'secured') return false;
    const panel = $('zombies-operation-board');
    const cards = $('zombies-operation-options');
    const active = zombieAnnexMissions.activeMission;
    cards.innerHTML = active
      ? '<p class="operation-board-active">ACTIVE: ' + active.name + ' · ' + active.variantName + ' · ' + Math.floor(zombieAnnexMissions.progress) + '/' + active.target + '</p><p>Complete the active objective before selecting another operation.</p>'
      : ZOMBIE_ANNEX_OPERATION_VARIANTS.map(variant => '<button type="button" class="operation-variant" data-annex-variant="' + variant.id + '"><strong>' + variant.name + '</strong><span>' + variant.description + '</span><small>Next objective scales with elite cycle · reward multiplier ×' + variant.rewardMultiplier.toFixed(2) + '</small><b>SELECT OPERATION</b></button>').join('');
    const chain = zombieAnnexOperationChain.snapshot();
    $('zombies-operation-chain').innerHTML = chain.status === 'active'
      ? '<div class="operation-chain-state"><strong>ACTIVE CHAIN · ' + chain.phase.name + '</strong><span>' + chain.progress + ' / ' + chain.phase.target + ' · ' + chain.phase.description + '</span></div>'
      : '<div class="operation-chain-state"><strong>' + (chain.status === 'completed' ? 'LAST CHAIN COMPLETE' : 'MULTI-PHASE OPERATION') + '</strong><span>Systems stabilization → recovery contract → Annex hostile sweep. Rewards scale with repeat completions.</span><button type="button" class="operation-chain-start" data-annex-chain-start>' + (chain.status === 'completed' ? 'START NEXT OPERATION CHAIN' : 'START CONTAINMENT RECOVERY SEQUENCE') + '</button></div>';
    const eventContract = zombieAnnexEventContracts.snapshot();
    $('zombies-event-contracts').innerHTML = eventContract.status === 'active'
      ? '<div class="operation-chain-state"><strong>ACTIVE CONTRACT · ' + eventContract.activeContract.name + '</strong>' + Object.entries(eventContract.activeContract.requirements).map(([key, target]) => '<span>' + key.replaceAll('annex', 'Annex ').replaceAll(/([A-Z])/g, ' $1').toUpperCase() + ' · ' + (eventContract.progress[key] || 0) + '/' + target + '</span>').join('') + '</div>'
      : ZOMBIE_ANNEX_EVENT_CONTRACTS.map(contract => '<button type="button" class="operation-variant" data-annex-contract="' + contract.id + '"><strong>' + contract.name + '</strong><span>' + contract.description + '</span><small>Reward · ' + contract.reward.toLocaleString() + ' points</small><b>ACCEPT EVENT CONTRACT</b></button>').join('');
    const tacticalOperation = zombieAnnexTacticalOperations.snapshot();
    $('zombies-tactical-operations').innerHTML = tacticalOperation.status === 'active'
      ? '<div class="operation-chain-state"><strong>ACTIVE TACTICAL OPERATION · ' + tacticalOperation.activeOperation.name + '</strong>' + Object.entries(tacticalOperation.activeOperation.requirements).map(([key, target]) => '<span>' + key.replaceAll('annex', 'Annex ').replaceAll(/([A-Z])/g, ' $1').toUpperCase() + ' · ' + (tacticalOperation.progress[key] || 0) + '/' + target + '</span>').join('') + '</div>'
      : ZOMBIE_ANNEX_TACTICAL_OPERATIONS.map(operation => '<button type="button" class="operation-variant" data-annex-operation="' + operation.id + '"><strong>' + operation.name + '</strong><span>' + operation.description + '</span><small>Final reward · ' + operation.reward.toLocaleString() + ' points</small><b>ACCEPT TACTICAL OPERATION</b></button>').join('');
    panel.classList.add('visible');
    zombieAnnexOperationBoardOpen = true;
    const first = cards.querySelector('button');
    first?.focus({ preventScroll: true });
    return true;
  }

  function renderAnnexCampaignArchiveChapter(chapterId) {
    const save = loadSave();
    const chapters = getZombieAnnexCampaignChapters(save);
    const chapter = chapters.find(item => item.id === chapterId) || chapters.find(item => !item.completed) || chapters[0];
    if (!chapter) return false;
    const totals = save.profile?.zombieCareerTotals || {};
    const completedIds = new Set(Array.isArray(save.profile?.zombieAnnexCampaignChapters) ? save.profile.zombieAnnexCampaignChapters : []);
    const ready = Object.entries(chapter.requirements).every(([key, target]) => Math.max(0, Number(totals[key]) || 0) >= target);
    const prerequisiteMet = !chapter.requiresChapter || completedIds.has(chapter.requiresChapter);
    const status = chapter.completed ? 'CHAPTER COMPLETE' : ready && prerequisiteMet ? 'READY · AWARDS AT MATCH RECORD' : 'IN PROGRESS';
    const objectiveRows = Object.entries(chapter.requirements).map(([key, target]) => {
      const value = Math.max(0, Math.floor(Number(totals[key]) || 0));
      const label = key.replace(/([A-Z])/g, ' $1').replaceAll('_', ' ').toUpperCase();
      return '<div><span>' + label + '</span><strong>' + Math.min(target, value) + ' / ' + target + '</strong></div>';
    }).join('');
    $('zombies-campaign-archive-detail').innerHTML = '<header><span>' + status + '</span><b>+' + chapter.rewardXP.toLocaleString() + ' XP</b></header><h3>' + chapter.title + '</h3><p>' + chapter.description + '</p><div class="campaign-archive-objectives">' + objectiveRows + '</div><article class="campaign-archive-intel"><strong>' + (chapter.intelRecovered ? 'RECOVERED STORY INTEL' : 'STORY INTEL SEALED') + '</strong><p>' + (chapter.intelRecovered ? chapter.intel : 'This record is sealed. Complete the chapter objectives and all earlier chapters to recover its contents.') + '</p></article>';
    if (zombieCampaignArchiveObject) { const color = chapter.completed ? 0x72ffb2 : chapter.intelRecovered ? 0x64d8c2 : 0xe6a85c; zombieCampaignArchiveObject.screen.material.color.setHex(color); zombieCampaignArchiveObject.beacon.material.color.setHex(color); }
    for (const button of $('zombies-campaign-archive-tabs').querySelectorAll('[data-campaign-chapter]')) button.setAttribute('aria-pressed', String(button.dataset.campaignChapter === chapter.id));
    return true;
  }

  function openAnnexCampaignArchive() {
    if (activeMode !== 'zombies' || !matchActive || !playerAlive || !zombieProgression?.unlockedDoors.has('north-gate')) return false;
    const save = loadSave();
    const chapters = getZombieAnnexCampaignChapters(save);
    $('zombies-campaign-archive-tabs').innerHTML = chapters.map((chapter, index) => { const totals = save.profile?.zombieCareerTotals || {}; const ready = Object.entries(chapter.requirements).every(([key, target]) => Math.max(0, Number(totals[key]) || 0) >= target); const prior = !chapter.requiresChapter || (Array.isArray(save.profile?.zombieAnnexCampaignChapters) && save.profile.zombieAnnexCampaignChapters.includes(chapter.requiresChapter)); const state = chapter.completed ? 'COMPLETE' : ready && prior ? 'READY' : prior ? 'IN PROGRESS' : 'LOCKED'; return '<button type="button" class="campaign-archive-tab" data-campaign-chapter="' + chapter.id + '" aria-pressed="false"><span>CHAPTER ' + String(index + 1).padStart(2, '0') + ' · ' + state + '</span><strong>' + chapter.title.split('·').slice(1).join('·').trim() + '</strong><small>' + (chapter.intelRecovered ? 'INTEL RECOVERED' : 'INTEL SEALED') + '</small></button>'; }).join('');
    $('zombies-campaign-archive-tabs').onclick = event => { const button = event.target.closest('[data-campaign-chapter]'); if (button) renderAnnexCampaignArchiveChapter(button.dataset.campaignChapter); };
    const active = chapters.find(item => !item.completed) || chapters[chapters.length - 1];
    renderAnnexCampaignArchiveChapter(active?.id);
    $('zombies-campaign-archive').classList.add('visible');
    zombieCampaignArchiveOpen = true;
    const firstArchiveTab = $('zombies-campaign-archive-tabs').querySelector('button');
    if (firstArchiveTab) firstArchiveTab.focus({ preventScroll: true }); else $('zombies-campaign-archive-close').focus({ preventScroll: true });
    $('aim-status').textContent = 'ANNEX CAMPAIGN ARCHIVE OPEN · ' + chapters.filter(item => item.completed).length + ' OF ' + chapters.length + ' CHAPTERS COMPLETE';
    combatFeed.announce('ANNEX CAMPAIGN ARCHIVE', 'Review campaign objectives and recovered story records.', 'info', 4);
    return true;
  }

  function closeAnnexCampaignArchive() {
    zombieCampaignArchiveOpen = false;
    $('zombies-campaign-archive').classList.remove('visible');
    canvas.focus();
  }

  function interactZombieProgression(item) {
    if (!zombieProgression || !item || !playerAlive || !matchActive) return false;
    if (item.type === 'annex-campaign-archive') { openAnnexCampaignArchive(); return true; }
    if (item.type === 'annex-operation-board') {
      openAnnexOperationBoard();
      $('aim-status').textContent = zombieAnnexMissions.activeId ? 'ANNEX OPERATION BOARD · ACTIVE MISSION IN PROGRESS' : 'ANNEX OPERATION BOARD · SELECT A MISSION VARIANT';
      return true;
    }
    if (item.type === 'annex-upgrade') {
      const upgrade = zombieAnnexRecovery.purchaseUpgrade(item.id, zombieProgression.points);
      if (!upgrade || !zombieProgression.spend(upgrade.cost)) return false;
      $('aim-status').textContent = upgrade.name + ' INSTALLED · ' + upgrade.description;
      combatFeed.announce('ANNEX UPGRADE INSTALLED', upgrade.name + ' · ' + upgrade.description, 'success', 4);
      const missionResult = zombieAnnexMissions.registerUpgrade(zombieAnnexRecovery.upgrades.size);
      if (missionResult?.completed) completeAnnexMission(missionResult);
      const chainUpdate = zombieAnnexOperationChain.registerUpgrade(zombieAnnexRecovery.upgrades.size);
      if (Array.isArray(chainUpdate)) applyAnnexOperationChainEvents(chainUpdate);
      audioSystem.play('purchase-confirm'); renderZombiesHud(); return true;
    }
    if (item.type === 'annex-contract') {
      if (!zombieAnnexRecovery.acceptContract()) return false;
      $('aim-status').textContent = 'RECOVERY CONTRACT ACCEPTED · ELIMINATE 8 ANNEX HOSTILES';
      combatFeed.announce('RECOVERY CONTRACT ACCEPTED', 'Eliminate 8 hostiles inside the Records Annex · 900 points', 'success', 4);
      renderZombiesHud(); return true;
    }
    if (item.type === 'annex-mission') {
      const accepted = zombieAnnexMissions.acceptNext(zombieAnnexRecovery.upgrades.size);
      if (!accepted) return false;
      if (accepted.completed) completeAnnexMission(accepted);
      else { $('aim-status').textContent = 'ANNEX MISSION ACCEPTED · ' + accepted.mission.name; combatFeed.announce('ANNEX MISSION ACCEPTED', accepted.mission.description, 'success', 4); }
      renderZombiesHud(); return true;
    }
    if (item.type === 'boss-recovery') {
      const recovered = zombieSectorBossEncounter.claimRecovery();
      if (!recovered) return false;
      zombieProgression.award(recovered.reward, 'annex-boss-recovery');
      if (zombieRecoveryObject) { zombieRecoveryObject.screen.material.color.setHex(0x72ffb2); zombieRecoveryObject.beacon.material.color.setHex(0x72ffb2); }
      $('aim-status').textContent = 'ANNEX SYSTEMS RESTORED · RECOVERY SUPPLIES +' + recovered.reward + ' POINTS';
      combatFeed.announce('ANNEX RECOVERY COMPLETE', 'Containment systems restored · +' + recovered.reward + ' points', 'success', 5);
      audioSystem.play('purchase-confirm', { intensity: 1 });
      renderZombiesHud();
      return true;
    }
    if (item.type === 'weapon') {
      const purchase = zombieProgression.purchaseWeapon(item.id);
      if (!purchase) { $('aim-status').textContent = 'INSUFFICIENT POINTS · ' + item.cost + ' REQUIRED'; return false; }
      equippedLoadout = { ...equippedLoadout, primary: purchase.weaponId };
      weaponSystem.setLoadout(equippedLoadout);
      applyZombieChallengeEvent('weapon');
      const station = zombieStationObjects.find(entry => entry.id === item.id);
      if (station) station.ring.material.color.setHex(0x394342);
      $('aim-status').textContent = purchase.name + ' ACQUIRED · LOADOUT UPDATED';
      audioSystem.play('purchase-confirm');
      renderWeaponHud();
    } else if (item.type === 'ammo') {
      if (!zombieProgression.purchaseAmmo()) { $('aim-status').textContent = 'INSUFFICIENT POINTS · ' + item.cost + ' REQUIRED'; return false; }
      const activeId = weaponSystem.snapshot().id;
      for (const id of [...new Set([equippedLoadout.primary, equippedLoadout.secondary])]) weaponSystem.selectWeapon(id, { resetAmmo: true });
      weaponSystem.selectWeapon([equippedLoadout.primary, equippedLoadout.secondary].includes(activeId) ? activeId : equippedLoadout.primary);
      $('aim-status').textContent = 'AMMUNITION RESUPPLIED · PRIMARY AND SECONDARY';
      audioSystem.play('purchase-confirm');
      renderWeaponHud();
    } else if (item.type === 'route') {
      if (!zombieProgression.unlockRoute(item.id)) { $('aim-status').textContent = 'INSUFFICIENT POINTS · ' + item.cost + ' REQUIRED'; return false; }
      openZombieRoute(item.id);
      applyZombieChallengeEvent('route');
      $('aim-status').textContent = item.name + ' UNLOCKED · NEW SECTOR ACCESSIBLE';
      combatFeed.announce('SECTOR UNLOCKED', item.name + ' · NEW AREA ACCESSIBLE', 'success', 3.5);
      audioSystem.play('purchase-confirm');
    } else if (item.type === 'barricade') {
      const repaired = zombieProgression.repairBarricade(item.id);
      if (!repaired) { $('aim-status').textContent = 'INSUFFICIENT POINTS OR BARRICADE AT FULL STRENGTH'; return false; }
      refreshZombieBarricadeVisual(item.id, repaired.boards);
      applyZombieChallengeEvent('repair');
      $('aim-status').textContent = item.name + ' REINFORCED · ' + repaired.boards + '/' + repaired.maxBoards + ' BOARDS';
      audioSystem.play('purchase-confirm');
    }
    else if (item.type === 'sector-objective') {
      const completed = zombieProgression.completeSectorObjective(item.id);
      if (!completed) return false;
      const visual = zombieObjectiveObjects.get(item.id);
      if (visual) {
        visual.terminal.material.color.setHex(0x315c48);
        visual.screen.material.color.setHex(0x6cffaa);
        visual.ring.material.color.setHex(0x6cffaa);
        visual.ring.scale.setScalar(1.2);
      }
      if (item.id === 'restore-archive-relay') {
        zombieProgression.startSectorDefense();
        $('aim-status').textContent = 'ARCHIVE RELAY RESTORED · DEFEND THE RELAY FOR 25 SECONDS';
        combatFeed.announce('SECTOR DEFENSE INITIATED', 'Hold the relay zone and repel nearby hostiles.', 'warning', 4);
      } else {
        $('aim-status').textContent = completed.sectorControlled ? 'RECORDS ANNEX SECURED · SECTOR CONTROL REWARD +' + ZOMBIE_SECTOR_DEFENSE.controlReward : 'ARCHIVE INDEX RECOVERED · +' + completed.reward + ' POINTS';
        combatFeed.announce(completed.sectorControlled ? 'RECORDS ANNEX CONTROLLED' : 'ARCHIVE OBJECTIVE COMPLETE', completed.sectorControlled ? 'Sector secured · +' + ZOMBIE_SECTOR_DEFENSE.controlReward + ' control points' : completed.name + ' · +' + completed.reward + ' points', 'success', 4);
      }
      audioSystem.play('purchase-confirm', { intensity: .9 });
    } else if (item.type === 'secret') {
      const found = zombieProgression.collectSecret(item.id);
      if (!found) return false;
      const visual = zombieSecretObjects.get(item.id);
      if (visual) { visual.cache.visible = false; visual.beacon.visible = false; visual.light.visible = false; }
      $('aim-status').textContent = 'INTEL RECOVERED · +' + found.reward + ' POINTS · ' + found.name;
      combatFeed.announce('HIDDEN INTEL RECOVERED', found.name + ' · +' + found.reward + ' POINTS', 'success', 3.5);
      audioSystem.play('purchase-confirm', { intensity: .8 });
    }
    renderZombiesHud();
    return true;
  }

  function makeZombieModel(id, spawn, profile) {
    const type = profile.id;
    const torsoMaterial = type === 'brute' ? zombieBruteAccent : type === 'boss' ? zombieBossAccent : zombieCloth;
    const skinMaterial = type === 'screamer' ? zombieScreamerAccent : zombieSkin;
    const visual = createZombieModel({
      id, type, torsoMaterial, skinMaterial, bruteMaterial: zombieBruteAccent,
      eyesMaterial: zombieEyes, screamerMaterial: zombieScreamerAccent,
      bossMaterial: zombieBossAccent, scale: profile.scale,
    });
    const group = visual.group;
    group.userData.ownedMaterials = visual.ownedMaterials;
    const healthBack = new THREE.Mesh(new THREE.PlaneGeometry(type === 'boss' ? 1.5 : .9, type === 'boss' ? .14 : .09), enemyHealthBack);
    healthBack.position.y = type === 'boss' ? 2.48 : 2.2; healthBack.visible = false; healthBack.userData.enemyId = id; group.add(healthBack);
    const healthBar = new THREE.Mesh(new THREE.PlaneGeometry(type === 'boss' ? 1.42 : .84, type === 'boss' ? .09 : .05), enemyHealthFill);
    healthBar.position.set(0, type === 'boss' ? 2.48 : 2.2, .006); healthBar.visible = false; healthBar.userData.enemyId = id; group.add(healthBar);
    const reconMarker = new THREE.Mesh(new THREE.TorusGeometry(type === 'boss' ? .5 : .36, .045, 6, 18), reconMarkerMaterial);
    reconMarker.position.y = type === 'boss' ? 3.12 : 2.6; reconMarker.rotation.x = Math.PI / 2; reconMarker.visible = false; group.add(reconMarker);
    const telegraphRing = type === 'boss' ? new THREE.Mesh(new THREE.RingGeometry(1, 1.08, 48), zombieTelegraphMaterial) : null;
    if (telegraphRing) { telegraphRing.rotation.x = -Math.PI / 2; telegraphRing.position.y = .13; telegraphRing.visible = false; group.add(telegraphRing); }
    const auraRing = type === 'screamer' ? new THREE.Mesh(new THREE.TorusGeometry(1.1, .055, 6, 32), zombieScreamerAccent) : null;
    if (auraRing) { auraRing.position.y = 1.0; auraRing.rotation.x = Math.PI / 2; auraRing.visible = false; group.add(auraRing); }
    group.traverse(object => { if (object.isMesh && object.userData.enemyId == null) object.userData.enemyId = id; });
    group.position.set(spawn.x, spawn.y ?? .08, spawn.z); scene.add(group);
    return { group, animation: visual.animation, healthBack, healthBar, reconMarker, telegraphRing, auraRing, health: profile.maxHealth, maxHealth: profile.maxHealth, reconRemaining: 0, stunnedRemaining: 0, baseSpeed: profile.speed, attackDamage: profile.damage, attackCooldown: profile.attackCooldown };
  }

  function disposeZombieModel(group) {
    scene.remove(group);
    group.traverse(object => object.geometry?.dispose());
    group.userData.ownedMaterials?.forEach(material => material.dispose());
  }

  function clearZombies() {
    for (const zombie of zombies.values()) disposeZombieModel(zombie.group);
    zombies.clear();
    zombieWaves?.end();
    zombieWaves = null;
    zombieBossWarning = '';
    zombieBossWarningRemaining = 0;
    $('zombies-boss-panel').classList.remove('visible');
    $('zombies-warning').textContent = '';
  }

  let zombieSectorBossEncounter = new ZombieSectorBossEncounter();
  let zombieSectorBossSpawned = false;

  function spawnZombie(event) {
    if (!aiSystem || zombies.has(event.id)) return;
    const unlockedRoutes = zombieProgression ? [...zombieProgression.unlockedDoors] : [];
    const sectorEncounter = getZombieSectorEncounter('records-annex', event.wave, unlockedRoutes);
    const useAnnexSpawn = Boolean(sectorEncounter && event.index % 3 === 0);
    const spawn = event.sectorBoss ? ZOMBIE_SECTOR_BOSS.position : useAnnexSpawn
      ? sectorEncounter.spawnPoints[Math.floor(event.index / 3) % sectorEncounter.spawnPoints.length]
      : zombieSpawnPoints[event.index % zombieSpawnPoints.length];
    let profile = event.profile || getZombieSpawnProfile(event.wave, event.index, event.count || zombieWaves?.countForWave(event.wave) || 6, event.stats);
    if (useAnnexSpawn) profile = { ...profile,
      maxHealth: Math.round(profile.maxHealth * sectorEncounter.healthMultiplier),
      speed: profile.speed * sectorEncounter.speedMultiplier,
      damage: Math.round(profile.damage * sectorEncounter.damageMultiplier),
      name: 'ARCHIVE ' + profile.name,
    };
    const agent = aiSystem.addAgent({
      id: event.id, team: 'zombies',
      position: { x: spawn.x, y: .08, z: spawn.z },
      patrolPoints: [{ x: player.position.x, y: .08, z: player.position.z }], speed: profile.speed, viewDistance: 40, viewAngle: Math.PI * .9,
    });
    agent.forward.set(player.position.x - agent.position.x, 0, player.position.z - agent.position.z).normalize();
    const visual = makeZombieModel(event.id, { x: spawn.x, y: .08, z: spawn.z }, profile);
    const bossController = profile.id === 'boss' ? new ZombieBossController(profile.maxHealth) : null;
    const zombie = { agent, ...visual, formationId: event.formationId || null, formationRewardMultiplier: event.formationRewardMultiplier || 1, archetype: profile.id, archetypeName: profile.name, bonusPoints: profile.bonusPoints, baseSpeed: profile.speed, attackDamage: profile.damage, attackCooldown: profile.attackCooldown, bossController, runnerCooldown: 2.2, runnerBurstRemaining: 0, screamerCooldown: 3.5, buffRemaining: 0 };
    zombies.set(event.id, zombie);
    replayRecorder.event('actor-spawn', { actorId: event.id, team: 'zombies', actorType: profile.id, wave: event.wave });
    if (profile.id === 'boss') {
      audioSystem.play('boss-spawn', { intensity: 1.2 });
      zombieBossWarning = 'WARDEN BREACH · BOSS UNIT DETECTED';
      zombieBossWarningRemaining = 3;
      $('aim-status').textContent = 'WARDEN BREACH · HEAVY CONTAINMENT UNIT';
      combatFeed.announce('WARDEN BREACH', 'HEAVY CONTAINMENT UNIT DETECTED', 'warning', 4);
    } else if (profile.id !== 'regular') {
      audioSystem.play(profile.id === 'screamer' ? 'screamer-pulse' : profile.id === 'brute' ? 'brute-impact' : 'runner-surge', { intensity: .62 });
      $('aim-status').textContent = profile.name + ' DETECTED · PRIORITIZE TARGET';
      combatFeed.push(profile.name.toUpperCase() + ' DETECTED', 'SPECIAL HOSTILE ENTERED THE QUARANTINE ZONE', 'warning');
    }
  }

  function spawnAnnexFormation(type, wave) {
    const formation = zombieAnnexFormations.trigger(type, wave);
    if (!formation) return false;
    combatFeed.announce('FORMATION INBOUND', formation.name + ' · ' + formation.count + ' hostiles · arrival in 2.5 seconds', 'warning', 4);
    $('aim-status').textContent = formation.name + ' TELEGRAPH · PREPARE FOR ' + formation.count + ' HOSTILES';
    return formation;
  }

  function spawnAnnexFormationHostiles(formation) {
    const count = formation.count * 3;
    for (let i = 0; i < formation.count; i++) {
      const index = (i + 1) * 3;
      let profile = getZombieSpawnProfile(formation.wave, index, count);
      if (profile.id === 'boss') profile = { id: 'regular', name: 'Containment Unit', maxHealth: 95, speed: 2.1, damage: 8, attackCooldown: 1.35, bonusPoints: 0 };
      profile = {
        ...profile,
        maxHealth: Math.round(profile.maxHealth * formation.healthMultiplier),
        speed: profile.speed * formation.speedMultiplier,
        damage: Math.round(profile.damage * formation.damageMultiplier),
        name: formation.name + ' · ' + profile.name,
      };
      spawnZombie({
        id: formation.id + '-' + i,
        wave: formation.wave,
        index,
        count,
        profile,
        formationId: formation.id,
        formationRewardMultiplier: formation.rewardMultiplier,
      });
    }
    combatFeed.announce(formation.name, formation.count + ' additional hostiles entered the Records Annex', 'warning', 4);
  }

  function removeZombie(id, { headshot = false } = {}) {
    const zombie = zombies.get(id);
    if (!zombie) return;
    replayRecorder.event('elimination', { actorId: 'player', targetId: id, actorType: zombie.archetype, headshot });
    aiSystem?.removeAgent(id);
    disposeZombieModel(zombie.group);
    zombies.delete(id);
    zombieWaves?.registerKill();
    const pointsMultiplier = (zombieMatchModifier.rewardMultiplier || 1) * zombieAnnexWaveDirector.rewardMultiplier;
    const killAward = zombieProgression?.awardKill({ headshot });
    if (pointsMultiplier > 1 && killAward?.amount) zombieProgression?.award(killAward.amount * (pointsMultiplier - 1), 'modifier-bonus');
    const formationMultiplier = zombie.formationRewardMultiplier || 1;
    const formationBonus = formationMultiplier > 1 && killAward?.amount ? Math.round(killAward.amount * (formationMultiplier - 1)) : 0;
    if (formationBonus) zombieProgression?.award(formationBonus, 'annex-formation-bonus');
    if (zombie.formationId) {
      const formationResult = zombieAnnexFormations.registerElimination(zombie.formationId, formationBonus);
      if (formationResult?.completed) combatFeed.announce('ANNEX FORMATION CLEARED', 'All formation hostiles neutralized', 'success', 4);
    }
    if (zombie.archetype !== 'regular') {
      zombieSpecialKills++;
      if (zombie.bonusPoints) zombieProgression?.award(zombie.bonusPoints * pointsMultiplier * formationMultiplier, 'special-elimination');
    }
    audioSystem.play('elimination', { intensity: zombie.archetype === 'boss' ? 1.1 : .5 });
    combatFeed.push(zombie.archetypeName.toUpperCase() + ' NEUTRALIZED', headshot ? 'PRECISION HIT' : 'HOSTILE CONTAINMENT UNIT', 'success');
    if (zombie.archetype === 'boss') {
      if (id === 'annex-sector-boss') {
        const secured = zombieSectorBossEncounter.defeatBoss();
        if (secured) { zombieProgression?.award(ZOMBIE_SECTOR_BOSS.reward, 'annex-boss'); $('aim-status').textContent = 'ARCHIVE WARDEN DEFEATED · LOCKDOWN ENDED · +' + secured.reward + ' POINTS'; combatFeed.announce('ANNEX LOCKDOWN ENDED', 'Archive Warden defeated · +' + secured.reward + ' points', 'success', 5); }
      }
      audioSystem.play('victory-sting');
      zombieBossesDefeated++;
      zombieBossWarning = '';
      zombieBossWarningRemaining = 0;
      $('aim-status').textContent = 'WARDEN DEFEATED · + ' + (zombie.bonusPoints || 0) + ' BONUS POINTS';
      combatFeed.announce('WARDEN DEFEATED', 'CONTAINMENT PRESSURE REDUCED', 'success', 4);
    } else $('aim-status').textContent = zombie.archetype === 'regular' ? 'HOSTILE CONTAINMENT UNIT NEUTRALIZED' : zombie.archetypeName + ' NEUTRALIZED · BONUS AWARDED';
    zombieMatchKills++;
    if (Math.hypot(zombie.agent.position.x, zombie.agent.position.z + 29) <= 14) {
      const bonus = zombieAnnexRecovery.annexKillBonus;
      if (bonus) zombieProgression?.award(bonus, 'annex-security-grid');
      const missionResult = zombieAnnexMissions.registerKill();
      if (missionResult?.completed) completeAnnexMission(missionResult);
      const contract = zombieAnnexRecovery.registerAnnexKill();
      if (contract && !contract.completed) combatFeed.push('ANNEX CONTRACT PROGRESS', contract.progress + ' / 8 ARCHIVE HOSTILES ELIMINATED', 'info');
      const adaptiveChallenge = zombieAnnexWaveDirector.registerAnnexElimination();
      if (adaptiveChallenge?.completed) {
        zombieProgression?.award(adaptiveChallenge.reward, 'annex-adaptive-challenge');
        combatFeed.announce('ADAPTIVE CHALLENGE COMPLETE', adaptiveChallenge.title + ' · +' + adaptiveChallenge.reward + ' POINTS', 'success', 4);
      }
      const chainKillUpdate = zombieAnnexOperationChain.registerKill();
      if (Array.isArray(chainKillUpdate)) applyAnnexOperationChainEvents(chainKillUpdate);
      if (contract?.completed) {
        zombieProgression?.award(contract.reward, 'annex-recovery-contract');
        combatFeed.announce('RECOVERY CONTRACT COMPLETE', '8 Annex hostiles eliminated · +' + contract.reward + ' points', 'success', 4);
        const chainUpdate = zombieAnnexOperationChain.registerContract();
        if (Array.isArray(chainUpdate)) applyAnnexOperationChainEvents(chainUpdate);
      }
    }
    applyZombieChallengeEvent('kill');
    if (zombie.archetype !== 'regular') applyZombieChallengeEvent('special');
    playerKills++;
  }

  function completeAnnexMission(result) {
    zombieProgression?.award(result.reward, 'annex-mission');
    if (result.mastery) zombieProgression?.award(result.masteryReward, 'annex-mission-mastery');
    const suffix = result.mastery ? ' · ANNEX MASTERY +' + result.masteryReward + ' POINTS · CONTAINMENT CREST UNLOCKED' : result.cycleComplete ? ' · ELITE ROTATION COMPLETE' : result.mission.elite ? ' · ELITE OPERATION CYCLE ' + result.cycle : '';
    $('aim-status').textContent = result.mission.name + ' COMPLETE · +' + result.reward + ' POINTS' + suffix;
    combatFeed.announce(result.mastery ? 'ANNEX MASTERY ACHIEVED' : 'ANNEX MISSION COMPLETE', result.mission.name + ' · +' + (result.reward + (result.masteryReward || 0)) + ' points', 'success', 5);
  }

  function applyZombieChallengeEvent(event, amount = 1) {
    const completed = updateZombieRunChallenges(zombieRunChallenges, event, amount);
    for (const challenge of completed) {
      zombieChallengeXP += challenge.xp;
      zombieChallengesCompleted++;
      combatFeed.announce('CHALLENGE COMPLETE', challenge.title + ' · +' + challenge.xp + ' XP', 'success', 3.5);
      $('aim-status').textContent = 'CHALLENGE COMPLETE · ' + challenge.title + ' · +' + challenge.xp + ' XP';
    }
    if (completed.length) renderZombiesHud();
    return completed;
  }

  function renderZombieChallengeList() {
    const container = $('zombies-challenges');
    if (!container) return;
    const key = zombieRunChallenges.map(item => item.id + ':' + item.progress + '/' + item.target + ':' + Number(item.completed)).join('|');
    if (key === zombieChallengeHudKey) return;
    zombieChallengeHudKey = key;
    const fragment = document.createDocumentFragment();
    for (const item of zombieRunChallenges) {
      const progressValue = Math.min(item.target, Math.max(0, Number(item.progress) || 0));
      const percent = Math.round(progressValue / Math.max(1, item.target) * 100);
      const stateText = item.completed ? 'COMPLETED · XP AWARDED' : 'IN PROGRESS';
      const card = document.createElement('div');
      card.className = 'zombie-run-challenge' + (item.completed ? ' completed' : '');
      card.setAttribute('role', 'listitem');
      card.setAttribute('aria-label', item.title + ', ' + stateText);
      const title = document.createElement('span');
      title.textContent = item.title;
      const value = document.createElement('strong');
      value.textContent = progressValue + ' / ' + item.target;
      const description = document.createElement('small');
      description.textContent = item.description + ' · ' + stateText;
      const progress = document.createElement('div');
      progress.className = 'zombie-run-challenge-progress';
      progress.setAttribute('role', 'progressbar');
      progress.setAttribute('aria-label', item.title + ' challenge progress');
      progress.setAttribute('aria-valuemin', '0');
      progress.setAttribute('aria-valuemax', String(item.target));
      progress.setAttribute('aria-valuenow', String(progressValue));
      progress.setAttribute('aria-valuetext', progressValue + ' of ' + item.target + ', ' + stateText.toLowerCase());
      const fill = document.createElement('i');
      fill.setAttribute('aria-hidden', 'true');
      fill.style.width = percent + '%';
      progress.append(fill);
      card.append(title, value, description, progress);
      fragment.append(card);
    }
    container.replaceChildren(fragment);
  }

  function renderZombiesHud() {
    if (!zombieWaves) return;
    const state = zombieWaves.snapshot();
    $('zombies-wave').textContent = String(state.wave).padStart(2, '0');
    $('zombies-count').textContent = String(state.pending + state.active).padStart(2, '0');
    $('zombies-kills').textContent = String(zombieMatchKills).padStart(3, '0');
    $('zombies-points').textContent = String(zombieProgression?.points || 0).padStart(5, '0');
    const nearbyBase = zombieProgression?.nearestInteractable(player.position, 5.8);
    const recoveryDistance = Math.hypot(player.position.x + 5.2, player.position.z + 25.2);
    const recoveryReady = zombieSectorBossEncounter.status === 'secured' && recoveryDistance <= 5.8;
    const nextUpgrade = ZOMBIE_ANNEX_UPGRADES.find(item => !zombieAnnexRecovery.upgrades.has(item.id));
    const boardDistance = Math.hypot(player.position.x - 7.2, player.position.z + 25.2);
    const operationBoardReady = zombieSectorBossEncounter.status === 'secured' && boardDistance <= 5.8;
    const campaignArchiveDistance = Math.hypot(player.position.x, player.position.z + 29.1);
    const campaignArchiveReady = Boolean(zombieProgression?.unlockedDoors.has('north-gate') && campaignArchiveDistance <= 4.8);
    const campaignArchiveAction = campaignArchiveReady ? { type: 'annex-campaign-archive', name: 'OPEN ANNEX CAMPAIGN ARCHIVE', distance: campaignArchiveDistance } : null;
    const recoveryAction = operationBoardReady
      ? { type: 'annex-operation-board', name: 'OPEN ANNEX OPERATION BOARD', distance: boardDistance }
      : recoveryReady && !zombieSectorBossEncounter.recoveryClaimed
        ? { type: 'boss-recovery', name: 'RESTORE ANNEX SYSTEMS', reward: 1800, distance: recoveryDistance }
        : recoveryReady && nextUpgrade
          ? { ...nextUpgrade, type: 'annex-upgrade', distance: recoveryDistance }
          : recoveryReady && !zombieAnnexRecovery.contract.accepted && zombieAnnexRecovery.contract.completed < 3
            ? { type: 'annex-contract', name: 'ACCEPT ANNEX RECOVERY CONTRACT', distance: recoveryDistance }
            : recoveryReady && !zombieAnnexMissions.activeId
              ? { type: 'annex-mission', name: 'ACCEPT NEXT ANNEX MISSION', distance: recoveryDistance }
              : null;
    const nearby = campaignArchiveAction || recoveryAction || nearbyBase;
    if (zombieRecoveryObject) { const unlocked = zombieSectorBossEncounter.status === 'secured'; zombieRecoveryObject.base.visible = unlocked; zombieRecoveryObject.screen.visible = unlocked; zombieRecoveryObject.beacon.visible = unlocked; }
    if (zombieOperationBoardObject) { const unlocked = zombieSectorBossEncounter.status === 'secured'; zombieOperationBoardObject.base.visible = unlocked; zombieOperationBoardObject.screen.visible = unlocked; zombieOperationBoardObject.beacon.visible = unlocked; }
    if (zombieCampaignArchiveObject) { const unlocked = Boolean(zombieProgression?.unlockedDoors.has('north-gate')); zombieCampaignArchiveObject.base.visible = unlocked; zombieCampaignArchiveObject.screen.visible = unlocked; zombieCampaignArchiveObject.beacon.visible = unlocked; }
    $('zombies-interaction').textContent = nearby
      ? nearby.type === 'annex-campaign-archive' ? 'E / X  ·  ' + nearby.name : nearby.type === 'annex-upgrade' ? 'E / X  ·  INSTALL ' + nearby.name + '  ·  ' + nearby.cost + ' PTS' : nearby.type === 'annex-contract' ? 'E / X  ·  ' + nearby.name : nearby.type === 'annex-mission' || nearby.type === 'annex-operation-board' ? 'E / X  ·  ' + nearby.name : nearby.type === 'boss-recovery' ? 'E / X  ·  ' + nearby.name + '  ·  +' + nearby.reward + ' PTS' : nearby.type === 'secret' ? 'E / X  ·  DISCOVER ' + nearby.name + '  ·  +' + nearby.reward + ' PTS' : nearby.type === 'sector-objective' ? 'E / X  ·  ' + nearby.name + '  ·  +' + nearby.reward + ' PTS' : 'E / X  ·  ' + (nearby.type === 'weapon' ? 'BUY ' : nearby.type === 'route' ? 'UNLOCK ' : nearby.type === 'barricade' ? 'REPAIR ' : '') + nearby.name + '  ·  ' + nearby.cost + ' PTS' + (zombieProgression.points < nearby.cost ? '  ·  NEED MORE POINTS' : '')
      : 'E / X  ·  SEARCH THE QUARANTINE YARD FOR HIDDEN INTEL';
    if (zombieAnnexRecovery.contract.accepted) $('zombies-interaction').textContent = 'ANNEX RECOVERY CONTRACT · ' + zombieAnnexRecovery.contract.progress + '/8 HOSTILES';
    const adaptiveSnapshot = zombieAnnexWaveDirector.snapshot();
    updateAnnexEventContract();
    updateAnnexTacticalOperation();
    const formationSnapshot = zombieAnnexFormations.snapshot();
    const surgeSnapshot = zombieAnnexContainmentEvents.snapshot();
    const surgeStatus = $('zombies-surge-status');
    if (surgeStatus) surgeStatus.textContent = formationSnapshot.formationsTriggered ? 'ANNEX FORMATIONS ' + formationSnapshot.formationsCleared + '/' + formationSnapshot.formationsTriggered + ' CLEARED · ' + formationSnapshot.formationHostilesEliminated + ' ELIMINATED · ' + (surgeSnapshot.status === 'active' ? 'SURGE ACTIVE' : surgeSnapshot.status.toUpperCase()) : surgeSnapshot.status === 'warning'
      ? 'CONTAINMENT SURGE WARNING · ' + Math.ceil(surgeSnapshot.remaining) + 's'
      : surgeSnapshot.status === 'active' ? 'CONTAINMENT SURGE ACTIVE · ' + Math.ceil(surgeSnapshot.remaining) + 's'
      : surgeSnapshot.status === 'cooldown' ? 'VENT STABILIZING · ' + Math.ceil(surgeSnapshot.remaining) + 's'
      : surgeSnapshot.surgesCompleted ? 'SURGES CONTAINED · ' + surgeSnapshot.surgesCompleted : 'ANNEX VENT SYSTEMS STABLE';
    const eventContractSnapshot = zombieAnnexEventContracts.snapshot();
    const contractStatus = $('zombies-event-contract-status');
    if (contractStatus) contractStatus.textContent = eventContractSnapshot.status === 'active'
      ? 'EVENT CONTRACT · ' + eventContractSnapshot.activeContract.name + ' · ' + eventContractSnapshot.completed + ' COMPLETE'
      : eventContractSnapshot.completed ? 'EVENT CONTRACTS COMPLETED · ' + eventContractSnapshot.completed : 'EVENT CONTRACT BOARD · AVAILABLE AFTER ARCHIVE WARDEN DEFEAT';
    const tacticalSnapshot = zombieAnnexTacticalOperations.snapshot();
    const tacticalStatus = $('zombies-tactical-operation-status');
    if (tacticalStatus) tacticalStatus.textContent = tacticalSnapshot.status === 'active'
      ? 'TACTICAL OPERATION · ' + tacticalSnapshot.activeOperation.name + ' · ' + tacticalSnapshot.completed + ' COMPLETE'
      : tacticalSnapshot.completed ? 'TACTICAL OPERATIONS COMPLETE · ' + tacticalSnapshot.completed : 'TACTICAL OPERATIONS · AVAILABLE AFTER ARCHIVE WARDEN DEFEAT';
    const adaptiveStatus = $('zombies-adaptive-status');
    if (adaptiveStatus) adaptiveStatus.textContent = adaptiveSnapshot.challenge && !adaptiveSnapshot.challenge.completed
      ? 'ADAPTIVE CHALLENGE · ' + adaptiveSnapshot.challenge.title + ' · ' + adaptiveSnapshot.challenge.progress + '/' + adaptiveSnapshot.challenge.target
      : adaptiveSnapshot.adaptiveEventsTriggered ? 'ADAPTIVE EVENTS ' + adaptiveSnapshot.adaptiveEventsTriggered + ' · CHALLENGES ' + adaptiveSnapshot.challengesCompleted + '/' + adaptiveSnapshot.adaptiveEventsTriggered
      : 'ADAPTIVE WAVE DIRECTOR · STANDBY';
    const chainSnapshot = zombieAnnexOperationChain.snapshot();
    const chainStatus = $('zombies-operation-chain-status');
    if (chainStatus) chainStatus.textContent = chainSnapshot.status === 'active'
      ? 'ANNEX OPERATION · ' + chainSnapshot.phase.name + ' · ' + chainSnapshot.progress + '/' + chainSnapshot.phase.target
      : chainSnapshot.status === 'completed' ? 'ANNEX OPERATION COMPLETE · ' + chainSnapshot.runsCompleted + ' SECURED'
      : 'ANNEX OPERATION BOARD · AVAILABLE AFTER ARCHIVE WARDEN DEFEAT';
    const activeAnnexMission = zombieAnnexMissions.activeMission;
    if (activeAnnexMission) $('zombies-interaction').textContent = 'ANNEX MISSION · ' + activeAnnexMission.variantName + ' · ' + activeAnnexMission.name + ' · ' + Math.floor(zombieAnnexMissions.progress) + '/' + activeAnnexMission.target + (activeAnnexMission.event === 'hold' ? ' SECONDS' : '');
    const boss = [...zombies.values()].find(item => item.archetype === 'boss');
    $('zombies-boss-panel').classList.toggle('visible', Boolean(boss));
    if (boss) {
      const bossHealthPercent = Math.max(0, Math.min(100, boss.health / boss.maxHealth * 100));
      $('zombies-boss-health-fill').style.width = bossHealthPercent + '%';
      $('zombies-boss-health-fill').parentElement?.setAttribute('aria-valuenow', String(Math.round(bossHealthPercent)));
      $('zombies-boss-health-fill').parentElement?.setAttribute('aria-valuetext', Math.ceil(bossHealthPercent) + ' percent boss condition');
      $('zombies-boss-phase').textContent = boss.bossController?.snapshot().label || 'WARDEN';
    }
    $('zombies-warning').textContent = zombieBossWarning;
    $('zombies-health').textContent = Math.ceil(playerHealth) + '%';
    $('zombies-health-fill').style.width = playerHealth + '%';
    $('zombies-health-fill').parentElement?.setAttribute('aria-valuenow', String(Math.round(Math.max(0, Math.min(100, playerHealth)))));
    $('zombies-health-fill').parentElement?.setAttribute('aria-valuetext', Math.ceil(playerHealth) + ' percent operator condition');
    $('zombies-phase').textContent = state.phase === 'intermission'
      ? 'AREA SECURE · NEXT WAVE IN ' + Math.ceil(state.intermissionRemaining)
      : state.phase === 'spawning' ? 'HOSTILE SIGNALS DETECTED' : 'CONTAINMENT ACTIVE';
    $('zombies-time').textContent = Math.floor(zombieElapsed / 60) + ':' + String(Math.floor(zombieElapsed % 60)).padStart(2, '0');
    renderZombieChallengeList();
  }

  function updateZombies(dt) {
    if (!matchActive || !zombieWaves || !aiSystem) return;
    zombieElapsed += dt;
    zombieAttackGrace = Math.max(0, zombieAttackGrace - dt);
    zombieBarricadeDamageGrace = Math.max(0, zombieBarricadeDamageGrace - dt);
    zombieBossWarningRemaining = Math.max(0, zombieBossWarningRemaining - dt);
    if (zombieBossWarningRemaining <= 0 && zombieBossWarning && ![...zombies.values()].some(item => item.bossController?.snapshot().warningRemaining > 0)) zombieBossWarning = '';
    for (const event of zombieWaves.update(dt)) {
      if (event.type === 'spawn') spawnZombie({ ...event, count: zombieWaves.countForWave(event.wave) });
      if (event.type === 'wave-start') {
        replayRecorder.event('wave-start', { wave: event.wave });
        applyZombieChallengeEvent('wave-reach', event.wave); audioSystem.play('wave-start'); audioSystem.play('zombie-growl', { intensity: .35 });
        const adaptive = zombieAnnexWaveDirector.startWave({
          wave: event.wave,
          surgeActive: zombieAnnexContainmentEvents.status === 'active',
          operationSweep: zombieAnnexOperationChain.phase?.id === 'sweep',
          formationsCleared: zombieAnnexFormations.formationsCleared,
        });
        zombieWaves.config.spawnInterval = ZOMBIE_WAVE_CONFIG.spawnInterval * adaptive.spawnIntervalMultiplier;
        zombieWaves.config.baseAliveLimit = ZOMBIE_WAVE_CONFIG.baseAliveLimit + adaptive.aliveLimitBonus;
        zombieWaves.config.maxAlive = ZOMBIE_WAVE_CONFIG.maxAlive + adaptive.aliveLimitBonus;
        zombieWaves.pending += adaptive.extraHostiles;
        if (adaptive.challenge) combatFeed.announce('ADAPTIVE ANNEX CHALLENGE', adaptive.challenge.title + ' · ELIMINATE ' + adaptive.challenge.target + ' ANNEX HOSTILES · +' + adaptive.challenge.reward + ' POINTS', 'warning', 4);
        const annexEncounter = getZombieSectorEncounter('records-annex', event.wave, zombieProgression ? [...zombieProgression.unlockedDoors] : []);
        $('aim-status').textContent = adaptive.extraHostiles ? 'WAVE ' + event.wave + ' · ADAPTIVE ANNEX PRESSURE' : annexEncounter ? 'WAVE ' + event.wave + ' · ARCHIVE BREACH' : 'WAVE ' + event.wave + ' · HOSTILES INBOUND';
        combatFeed.announce(annexEncounter ? annexEncounter.name : 'WAVE ' + event.wave, annexEncounter ? annexEncounter.description : 'HOSTILES INBOUND · HOLD THE QUARANTINE YARD', 'warning', 3.2);
      }
      if (event.type === 'wave-clear') {
        const bonus = zombieProgression?.awardWaveClear(event.wave);
        const pointsMultiplier = (zombieMatchModifier.rewardMultiplier || 1) * zombieAnnexWaveDirector.rewardMultiplier;
        if (pointsMultiplier > 1 && bonus?.amount) zombieProgression?.award(bonus.amount * (pointsMultiplier - 1), 'modifier-bonus');
        applyZombieChallengeEvent('wave');
        $('aim-status').textContent = 'WAVE ' + event.wave + ' CLEARED · +' + (bonus?.amount || 0) + ' POINTS';
        audioSystem.play('wave-clear');
        combatFeed.announce('WAVE ' + event.wave + ' SECURED', '+' + (bonus?.amount || 0) + ' POINTS · PREPARE FOR THE NEXT WAVE', 'success', 3.2);
      }
    }
    const currentWave = zombieWaves.snapshot().wave;
    for (const formation of zombieAnnexFormations.update(dt)) spawnAnnexFormationHostiles(formation);
    if (!zombieSectorBossSpawned && zombieProgression?.sectorsControlled > 0 && currentWave >= ZOMBIE_SECTOR_BOSS.firstWave) {
      const started = zombieSectorBossEncounter.start({ wave: currentWave, sectorControlled: true });
      if (started) {
        zombieSectorBossSpawned = true;
        spawnZombie({ id: 'annex-sector-boss', wave: currentWave, index: 0, count: 1, sectorBoss: true, profile: { id: 'boss', name: ZOMBIE_SECTOR_BOSS.name, maxHealth: ZOMBIE_SECTOR_BOSS.maxHealth, speed: ZOMBIE_SECTOR_BOSS.speed, damage: ZOMBIE_SECTOR_BOSS.damage, attackCooldown: ZOMBIE_SECTOR_BOSS.attackCooldown, bonusPoints: ZOMBIE_SECTOR_BOSS.bonusPoints } });
        $('aim-status').textContent = 'ANNEX LOCKDOWN · ARCHIVE WARDEN DETECTED · SURVIVE AND ELIMINATE THE BOSS';
        combatFeed.announce('RECORDS ANNEX LOCKDOWN', 'Archive Warden detected · lockdown systems active', 'warning', 5);
      }
    }
    if (zombieSectorBossEncounter.status === 'active') {
      const inSector = Math.hypot(player.position.x, player.position.z + 29) <= ZOMBIE_SECTOR_BOSS.lockdownRadius;
      const bossAlive = zombies.has('annex-sector-boss');
      const lockdown = zombieSectorBossEncounter.update(dt, { playerInSector: inSector, bossAlive });
      if (lockdown.damage && playerAlive) {
        playerHealth = Math.max(0, playerHealth - lockdown.damage);
        audioSystem.play('player-damage', { intensity: .72 });
        combatFeed.push('LOCKDOWN EXPOSURE', '-' + lockdown.damage + ' HEALTH · RETURN TO THE ANNEX', 'warning');
        if (playerHealth <= 0) { replayRecorder.event('player-down', { cause: 'annex-lockdown', wave: currentWave }); playerAlive = false; playerDeaths++; player.enabled = false; player.active = false; player.keys.clear(); player.velocity.set(0, 0, 0); finishMatch(); return; }
      }
      if (lockdown.status === 'breached') {
        $('aim-status').textContent = 'ANNEX LOCKDOWN BREACHED · ARCHIVE WARDEN REMAINS ACTIVE';
        combatFeed.announce('LOCKDOWN BREACHED', 'Containment pressure is escalating', 'danger', 4);
      } else if (lockdown.status === 'active') {
        $('aim-status').textContent = 'ANNEX LOCKDOWN · ' + Math.ceil(lockdown.remaining) + 's · ' + (inSector ? 'ELIMINATE THE ARCHIVE WARDEN' : 'RETURN TO THE ANNEX');
      }
    }
    const surgeDistance = Math.hypot(player.position.x - ZOMBIE_ANNEX_SURGE.hazardCenter.x, player.position.z - ZOMBIE_ANNEX_SURGE.hazardCenter.z);
    const surgeState = zombieAnnexContainmentEvents.update(dt, {
      wave: currentWave,
      sectorSecured: zombieSectorBossEncounter.status === 'secured',
      playerInHazardZone: surgeDistance <= ZOMBIE_ANNEX_SURGE.hazardRadius,
    });
    if (zombieSurgeVisual) {
      const warning = surgeState.status === 'warning';
      const active = surgeState.status === 'active';
      const visible = warning || active;
      zombieSurgeVisual.ring.visible = visible;
      zombieSurgeVisual.beacon.visible = visible;
      zombieSurgeVisual.light.visible = visible;
      const color = active ? 0xff553f : warning ? 0xffbd65 : 0x8c9b86;
      zombieSurgeVisual.ring.material.color.setHex(color);
      zombieSurgeVisual.beacon.material.color.setHex(color);
      zombieSurgeVisual.light.color.setHex(color);
      zombieSurgeVisual.light.intensity = active ? 2.4 : warning ? 1.2 : .2;
    }
    if (surgeState.event === 'active') spawnAnnexFormation('surge-response', currentWave);
    if (surgeState.event === 'warning') {
      $('aim-status').textContent = 'ANNEX CONTAINMENT SURGE IMMINENT · CLEAR THE MARKED VENT ZONE';
      combatFeed.announce('CONTAINMENT SURGE WARNING', 'Archive vent pressure rising · leave the marked hazard zone', 'warning', 5);
    } else if (surgeState.event === 'active') {
      $('aim-status').textContent = 'CONTAINMENT SURGE ACTIVE · AVOID THE RED VENT ZONE';
      combatFeed.announce('CONTAINMENT SURGE ACTIVE', 'Vent hazard live · hostile movement pressure increased', 'danger', 5);
    } else if (surgeState.event === 'complete') {
      zombieProgression?.award(surgeState.reward, 'annex-containment-surge');
      $('aim-status').textContent = 'CONTAINMENT SURGE SURVIVED · +' + surgeState.reward + ' POINTS';
      combatFeed.announce('CONTAINMENT SURGE CONTAINED', 'Annex systems stabilized · +' + surgeState.reward + ' points', 'success', 5);
    } else if (surgeState.event === 'cooled') {
      combatFeed.announce('ANNEX VENT STABLE', 'Containment pressure returned to baseline', 'info', 3);
    }
    if (surgeState.damage && playerAlive) {
      playerHealth = Math.max(0, playerHealth - surgeState.damage);
      audioSystem.play('player-damage', { intensity: .72 });
      $('aim-status').textContent = 'CONTAINMENT VENT EXPOSURE · -' + surgeState.damage + ' HEALTH';
      combatFeed.push('VENT EXPOSURE', '-' + surgeState.damage + ' HEALTH · EXIT THE MARKED ZONE', 'warning');
      if (playerHealth <= 0) {
        replayRecorder.event('player-down', { cause: 'annex-vent' });
        playerAlive = false; playerDeaths++;
        player.enabled = false; player.active = false; player.keys.clear(); player.velocity.set(0, 0, 0);
        finishMatch();
        return;
      }
    }
    const annexEncounter = getZombieSectorEncounter('records-annex', zombieWaves.snapshot().wave, zombieProgression ? [...zombieProgression.unlockedDoors] : []);
    const annexInsideForMission = Math.hypot(player.position.x, player.position.z + 29) <= 14;
    const annexMissionTick = zombieAnnexMissions.update(dt, { insideAnnex: annexInsideForMission });
    if (annexMissionTick?.completed) completeAnnexMission(annexMissionTick);
    if (zombieProgression?.sectorDefense.status === 'active') {
      const defense = ZOMBIE_SECTOR_DEFENSE;
      const hostilesNearby = [...zombies.values()].filter(item => Math.hypot(item.agent.position.x, item.agent.position.z + 26.4) <= defense.radius).length;
      const inZone = Math.hypot(player.position.x, player.position.z + 26.4) <= defense.radius;
      const defenseState = zombieProgression.updateSectorDefense(dt, { playerInZone: playerAlive && inZone, hostilesNearby });
      if (defenseState.status === 'secured') {
        $('aim-status').textContent = 'ARCHIVE RELAY DEFENDED · +' + defense.reward + ' POINTS · ARCHIVE INDEX UNLOCKED';
        combatFeed.announce('RELAY DEFENSE SUCCESSFUL', 'Archive Index terminal is now accessible · +' + defense.reward + ' points', 'success', 4);
      } else {
        $('aim-status').textContent = 'DEFEND ARCHIVE RELAY · ' + Math.ceil(defenseState.remaining) + 's · HOSTILES IN ZONE ' + hostilesNearby + (inZone ? '' : ' · RETURN TO RELAY');
      }
    }
    zombieSectorHazardCooldown = Math.max(0, zombieSectorHazardCooldown - dt);
    if (annexEncounter && playerAlive) {
      const hazard = annexEncounter.hazard;
      const hazardDistance = Math.hypot(player.position.x - hazard.center.x, player.position.z - hazard.center.z);
      if (hazardDistance <= hazard.radius && zombieSectorHazardCooldown <= 0) {
        const filteredDamage = Math.max(1, Math.ceil(hazard.damage * zombieAnnexRecovery.gasDamageMultiplier));
        const damage = hasPerk('fortified', equippedLoadout) ? Math.max(1, Math.ceil(filteredDamage * .8)) : filteredDamage;
        playerHealth = Math.max(0, playerHealth - damage);
        zombieSectorHazardCooldown = hazard.interval;
        audioSystem.play('player-damage', { intensity: .65 });
        $('aim-status').textContent = 'TOXIC ARCHIVE GAS · LEAVE THE GREEN HAZARD ZONE';
        combatFeed.push('CONTAINMENT GAS EXPOSURE', '-' + damage + ' HEALTH · EXIT THE MARKED AREA', 'warning');
        if (playerHealth <= 0) {
          replayRecorder.event('player-down', { cause: 'annex-gas' });
          playerAlive = false; playerDeaths++;
          player.enabled = false; player.active = false; player.keys.clear(); player.velocity.set(0, 0, 0);
          finishMatch();
          return;
        }
      }
    }
    for (const zombie of zombies.values()) {
      if (zombie.agent.patrolPoints[0]) zombie.agent.patrolPoints[0].copy(player.position);
      zombie.stunnedRemaining = Math.max(0, zombie.stunnedRemaining - dt);
      zombie.barricadeAttackCooldown = Math.max(0, (zombie.barricadeAttackCooldown || 0) - dt);
      zombie.buffRemaining = Math.max(0, zombie.buffRemaining - dt);
      zombie.agent.speed = zombie.stunnedRemaining > 0 ? 0 : zombie.baseSpeed * (zombie.buffRemaining > 0 ? 1.2 : 1) * (zombieMatchModifier.id === 'nightmare' ? 1.12 : 1) * zombieAnnexContainmentEvents.hostileSpeedMultiplier;
      if (zombie.archetype === 'runner') {
        zombie.runnerCooldown = Math.max(0, zombie.runnerCooldown - dt);
        zombie.runnerBurstRemaining = Math.max(0, zombie.runnerBurstRemaining - dt);
        if (zombie.runnerCooldown <= 0 && zombie.runnerBurstRemaining <= 0 && zombie.agent.position.distanceTo(player.position) > 7) {
          zombie.runnerBurstRemaining = 1.15;
          zombie.runnerCooldown = 6.2;
          $('aim-status').textContent = 'RUNNER SURGE · FAST HOSTILE APPROACHING';
          audioSystem.play('runner-surge');
        }
        if (zombie.runnerBurstRemaining > 0 && zombie.stunnedRemaining <= 0) zombie.agent.speed = Math.min(4.8, zombie.baseSpeed * 1.42);
      }
      if (zombie.archetype === 'screamer') {
        zombie.screamerCooldown = Math.max(0, zombie.screamerCooldown - dt);
        if (zombie.screamerCooldown <= 0) {
          zombie.screamerCooldown = 8.5;
          zombie.auraRing.visible = true;
          zombie.auraRemaining = 1.5;
          for (const nearby of zombies.values()) {
            if (nearby !== zombie && nearby.agent.position.distanceTo(zombie.agent.position) <= 12) nearby.buffRemaining = Math.max(nearby.buffRemaining, 3.2);
          }
          $('aim-status').textContent = 'SCREAMER PULSE · NEARBY HOSTILES ENERGIZED';
          audioSystem.play('screamer-pulse');
        }
        zombie.auraRemaining = Math.max(0, (zombie.auraRemaining || 0) - dt);
        if (zombie.auraRemaining <= 0) zombie.auraRing.visible = false;
      }
      if (zombie.archetype === 'boss' && zombie.bossController) {
        const phase = getZombieBossPhase(zombie.health, zombie.maxHealth);
        zombie.agent.speed = zombie.stunnedRemaining > 0 ? 0 : zombie.baseSpeed * phase.speed;
      }
    }
    aiSystem.update(dt, playerAlive ? player.position : null);
    for (const [id, zombie] of [...zombies]) {
      if (!zombies.has(id)) continue;
      zombie.group.position.set(zombie.agent.position.x, zombie.agent.position.y, zombie.agent.position.z);
      const zombiePose = zombie.stunnedRemaining > 0 ? 'stunned' : zombie.agent.state === AI_STATES.ENGAGE ? 'engage' : zombie.agent.state === AI_STATES.INVESTIGATE ? 'alert' : 'moving';
      animateCharacter(zombie.animation, visualClock, zombie.agent.speed, zombie.stunnedRemaining > 0 ? 0 : 1, zombiePose);
      zombie.group.rotation.y = Math.atan2(zombie.agent.forward.x, zombie.agent.forward.z);
      zombie.attackCooldown = Math.max(0, zombie.attackCooldown - dt);
      zombie.reconRemaining = Math.max(0, zombie.reconRemaining - dt);
      zombie.reconMarker.visible = zombie.reconRemaining > 0;
      zombie.healthBack.visible = zombie.archetype === 'boss' || zombie.health < zombie.maxHealth;
      zombie.healthBar.visible = zombie.archetype === 'boss' || zombie.health < zombie.maxHealth;
      zombie.healthBar.scale.x = Math.max(.02, zombie.health / zombie.maxHealth);
      zombie.healthBar.position.x = -(1 - zombie.health / zombie.maxHealth) * (zombie.archetype === 'boss' ? .71 : .42);
      if (activeMine && zombie.agent.position.distanceTo(activeMine.position) <= 2.8) {
        const minePosition = activeMine.position.clone();
        scene.remove(activeMine.mesh); activeMine.mesh.geometry.dispose(); activeMine.mesh.material.dispose(); activeMine = null;
        applyAreaDamage(minePosition, 2.8, 76);
        $('aim-status').textContent = 'PULSE MINE TRIGGERED';
      }
      const distance = zombie.agent.position.distanceTo(player.position);
      if (zombie.archetype === 'boss' && zombie.bossController) {
        const bossEvents = zombie.bossController.update(dt, zombie.health, distance);
        const warning = zombie.bossController.snapshot();
        if (zombie.telegraphRing) {
          zombie.telegraphRing.visible = warning.warningRemaining > 0;
          zombie.telegraphRing.scale.setScalar(warning.warningRemaining > 0 ? warning.warningRadius / zombie.group.scale.x : 1);
          zombie.telegraphRing.material.opacity = warning.warningRemaining > 0 ? .42 + .45 * (1 - warning.warningRemaining / Math.max(.01, warning.warningDuration)) : .0;
        }
        for (const event of bossEvents) {
          if (event.type === 'phase-change') { audioSystem.play('phase-change'); $('aim-status').textContent = 'WARDEN ' + event.label; zombieBossWarning = event.label; zombieBossWarningRemaining = 2.5; }
          if (event.type === 'warning') { audioSystem.play('boss-warning', { intensity: 1.1 }); zombieBossWarning = 'WARDEN SLAM · MOVE OUT OF THE WARNING RING'; zombieBossWarningRemaining = event.duration; $('aim-status').textContent = zombieBossWarning; }
          if (event.type === 'slam') {
            audioSystem.play('boss-slam', { intensity: event.hit ? 1.25 : .9 });
            zombieBossWarning = '';
            zombieBossWarningRemaining = 0;
            if (zombie.telegraphRing) zombie.telegraphRing.visible = false;
            if (event.hit && playerAlive && zombieAttackGrace <= 0) {
              const damage = hasPerk('fortified', equippedLoadout) ? Math.ceil(event.damage * .8) : event.damage;
              audioSystem.play('player-damage', { intensity: 1.1 });
              playerHealth = Math.max(0, playerHealth - damage);
              zombieAttackGrace = .65;
              $('aim-status').textContent = 'WARDEN SHOCKWAVE · EVADE THE NEXT WARNING';
              if (playerHealth <= 0) {
                replayRecorder.event('player-down', { cause: 'warden-shockwave' });
                playerAlive = false; playerDeaths++;
                player.enabled = false; player.active = false; player.keys.clear(); player.velocity.set(0, 0, 0);
                finishMatch();
                break;
              }
            } else $('aim-status').textContent = 'WARDEN SHOCKWAVE EVADED';
          }
        }
      }
      if (playerAlive && zombie.stunnedRemaining <= 0 && zombie.barricadeAttackCooldown <= 0 && zombieBarricadeDamageGrace <= 0 && zombieProgression) {
        for (const barricade of ZOMBIE_BARRICADES) {
          const boards = zombieProgression.barricadeBoards.get(barricade.id) || 0;
          if (boards > 0 && Math.hypot(player.position.x - barricade.position.x, player.position.z - barricade.position.z) <= 7 && Math.hypot(zombie.agent.position.x - barricade.position.x, zombie.agent.position.z - barricade.position.z) <= 1.9) {
            const damaged = zombieProgression.damageBarricade(barricade.id);
            if (damaged) { audioSystem.play('barricade-hit', { intensity: .85 }); refreshZombieBarricadeVisual(barricade.id, damaged.boards); zombie.barricadeAttackCooldown = 1.6; zombieBarricadeDamageGrace = .75; $('aim-status').textContent = barricade.name + ' BARRICADE UNDER ATTACK'; }
            break;
          }
        }
      }
      const attackRange = zombie.archetype === 'brute' || zombie.archetype === 'boss' ? 2.35 : 1.75;
      if (playerAlive && zombie.stunnedRemaining <= 0 && zombie.archetype !== 'boss' && distance <= attackRange && zombie.attackCooldown <= 0 && zombieAttackGrace <= 0) {
        zombie.attackCooldown = zombie.archetype === 'brute' ? 1.8 : zombie.attackCooldown;
        zombieAttackGrace = .48;
        audioSystem.play(zombie.archetype === 'brute' ? 'brute-impact' : 'zombie-attack', { intensity: .9 });
        audioSystem.play('player-damage', { intensity: .62 });
        const modifierDamage = zombieMatchModifier.id === 'nightmare' ? 1.25 : 1;
        const incomingDamage = Math.ceil((hasPerk('fortified', equippedLoadout) ? zombie.attackDamage * 0.8 : zombie.attackDamage) * modifierDamage);
        playerHealth = Math.max(0, playerHealth - incomingDamage);
        $('aim-status').textContent = zombie.archetype === 'brute' ? 'BRUTE IMPACT · OPERATOR UNDER ATTACK' : 'CONTAINMENT BREACH · OPERATOR UNDER ATTACK';
        if (playerHealth <= 0) {
          replayRecorder.event('player-down', { cause: 'zombie-attack' });
          playerAlive = false; playerDeaths++;
          player.enabled = false; player.active = false; player.keys.clear(); player.velocity.set(0, 0, 0);
          finishMatch();
          break;
        }
      }
    }
    zombieHudRefreshRemaining -= dt;
    if (zombieHudRefreshRemaining <= 0) {
      renderZombiesHud();
      zombieHudRefreshRemaining = 0.12;
    }
  }

  function startZombiesMatch(modifierId = 'standard') {
    zombieMatchModifier = getZombieMatchModifier(modifierId);
    buildZombieArena();
    resetEquipmentCharges();
    objectiveSystem = null; searchDestroy = null; gunGame = null;
    aiSystem?.dispose();
    for (const enemy of enemies.values()) disposeEnemyModel(enemy.group);
    enemies.clear(); respawnTimers.clear(); botRecords.clear();
    clearZombies();
    objectiveMarkerGroup.visible = false;
    for (const child of [...objectiveMarkerGroup.children]) {
      objectiveMarkerGroup.remove(child);
      child.traverse(object => { object.geometry?.dispose(); if (object.material && !Array.isArray(object.material)) object.material.dispose(); });
    }
    objectiveMarkers.clear();
    for (const mesh of objectiveTagMeshes.values()) { scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); }
    objectiveTagMeshes.clear();
    pendingPlayerShot = null; keyboardReload = false; keyboardSwitch = false; keyboardTactical = false; keyboardLethal = false; keyboardInteract = false;
    aiSystem = new AISystem({ colliders: world.colliders, difficulty: getAIDifficultySettings().difficulty });
    zombieWaves = new ZombieWaveSystem(zombieMatchModifier.waveConfig);
    zombieProgression = new ZombieProgressionSystem();
    zombieWaves.start();
    const careerSave = loadSave();
    zombieRunChallenges = createZombieRunChallenges((careerSave.profile.zombieMatches || 0) + 1);
    zombieChallengeHudKey = '';
    zombieChallengeXP = 0; zombieChallengesCompleted = 0;
    zombieSectorBossEncounter = new ZombieSectorBossEncounter(); zombieAnnexRecovery = new ZombieAnnexRecoverySystem(); zombieAnnexMissions = new ZombieAnnexMissionSystem(); zombieAnnexOperationChain = new ZombieAnnexOperationChainSystem(); zombieAnnexContainmentEvents = new ZombieAnnexContainmentEventSystem(); zombieAnnexFormations = new ZombieAnnexFormationDirector(); zombieAnnexWaveDirector = new ZombieAnnexWaveDirector(); zombieAnnexEventContracts = new ZombieAnnexEventContractSystem(); zombieAnnexTacticalOperations = new ZombieAnnexTacticalOperationSystem(); zombieSectorBossSpawned = false;
    zombieMatchKills = 0; zombieElapsed = 0; zombieAttackGrace = 0; zombieBarricadeDamageGrace = 0; zombieSectorHazardCooldown = 0; zombieSpecialKills = 0; zombieBossesDefeated = 0; zombieBossWarning = ''; zombieBossWarningRemaining = 0;
    for (const barricade of ZOMBIE_BARRICADES) refreshZombieBarricadeVisual(barricade.id, 2, false);
    aiSystem.navigation = new AINavigationGrid(world.colliders);
    playerAlive = true; playerHealth = 100; playerDeaths = 0; playerKills = 0;
    playerInvulnerable = 0; matchActive = true; matchOver = false; matchRecorded = false;
    matchStartedAt = new Date().toISOString();
    replayRecorder.start({ mode: activeMode, mapId: 'quarantine-yard' });
    playerSpawn.set(0, .08, 18);
    player.position.copy(playerSpawn); player.velocity.set(0, 0, 0); player.grounded = true;
    player.yaw = Math.PI; player.pitch = 0; camera.rotation.set(0, Math.PI, 0);
    $('ffa-hud').classList.remove('visible'); $('ffa-hud').classList.remove('team-mode');
    $('objective-hud').classList.remove('visible');
    $('zombies-hud').classList.add('visible');
    $('zombies-boss-panel').classList.remove('visible');
    $('zombies-warning').textContent = '';
    $('ffa-result').classList.remove('visible');
    $('zombies-interaction').textContent = 'E / X  ·  SEARCH THE QUARANTINE YARD FOR HIDDEN INTEL';
    $('aim-status').textContent = 'QUARANTINE YARD · ' + zombieMatchModifier.name + ' · WAVE 01';
    combatFeed.announce(zombieMatchModifier.name, zombieMatchModifier.description, 'warning', 4);
    renderZombiesHud();
  }

  function spawnEnemy(definition) {
    if (!aiSystem || enemies.has(definition.id)) return;
    const team = activeMode === 'ffa' || activeMode === 'gun-game' ? definition.id : definition.team;
    const patrolPoints = definition.patrol.map(point => ({ ...point }));
    if (searchDestroy) {
      const siteIndex = Math.floor(Number(definition.id.slice(-2)) / 2) % searchSites.length;
      const site = searchDestroy.bombState === 'planted' ? searchSites.find(item => item.id === searchDestroy.site) : searchSites[siteIndex];
      if (site) patrolPoints.splice(0, patrolPoints.length, { x: site.x, y: 0.08, z: site.z });
    }
    if (objectiveSystem && activeMode !== 'kill-confirmed') {
      const zones = objectiveSystem.definition.zones;
      if (zones.length) {
        const zone = activeMode === 'hardpoint' || activeMode === 'king-of-hill'
          ? objectiveSystem.activeZone
          : zones[Number(definition.id.slice(-2)) % zones.length];
        patrolPoints.splice(0, patrolPoints.length, { x: zone.x, y: 0.08, z: zone.z });
      }
    }
    const agent = aiSystem.addAgent({
      id: definition.id,
      team,
      position: definition.position,
      patrolPoints,
      speed: 2.55 + (Number(definition.id.slice(-2)) % 3) * 0.22,
      viewDistance: 26,
      viewAngle: Math.PI * 0.68,
    });
    agent.forward.set(playerSpawn.x - agent.position.x, 0, playerSpawn.z - agent.position.z).normalize();
    const visual = makeEnemyModel(definition.id, definition.position, team);
    enemies.set(definition.id, { agent, team, ...visual });
    replayRecorder.event('actor-spawn', { actorId: definition.id, team, actorType: 'operator' });
    if (!botRecords.has(definition.id)) botRecords.set(definition.id, { kills: 0, deaths: 0, team, tier: 0 });
    gunGame?.register(definition.id);
  }

  function awardTeamPoint(team) {
    if (activeMode !== 'tdm') return;
    if (team === 'blue') blueTeamScore = Math.min(30, blueTeamScore + 1);
    if (team === 'red') redTeamScore = Math.min(30, redTeamScore + 1);
  }

  function resolveSearchDestroyRound(result) {
    if (!result) return;
    replayRecorder.event('round-result', { round: searchDestroy.round, team: result.team, reason: result.reason || 'round-complete' });
    $('aim-status').textContent = `${result.team.toUpperCase()} TEAM WON ROUND ${searchDestroy.round}`;
    combatFeed.announce(result.team === 'blue' ? 'ROUND WON' : 'ROUND LOST', result.team.toUpperCase() + ' team won round ' + searchDestroy.round + ' · ' + (result.reason || 'round complete'), result.team === 'blue' ? 'success' : 'hostile', 3.2);
    if (searchDestroy.finished) finishMatch();
    else {
      roundIntermission = 3.5;
      player.enabled = false;
      player.active = false;
      player.keys.clear();
      player.velocity.set(0, 0, 0);
    }
  }

  function beginNextSearchDestroyRound() {
    if (!searchDestroy || searchDestroy.finished) return;
    searchDestroy.startRound();
    matchRemaining = searchDestroy.remaining;
    for (const enemy of enemies.values()) disposeEnemyModel(enemy.group);
    enemies.clear();
    respawnTimers.clear();
    aiSystem?.dispose();
    aiSystem = new AISystem({ colliders: world.colliders, difficulty: getAIDifficultySettings().difficulty });
    playerAlive = true;
    playerHealth = 100;
    resetEquipmentCharges();
    playerSpawn.set(activeMap.blueSpawn.x, activeMap.blueSpawn.y, activeMap.blueSpawn.z);
    player.position.copy(playerSpawn);
    player.velocity.set(0, 0, 0);
    player.grounded = true;
    player.yaw = searchDestroy.attackerTeam === 'blue' ? 0 : Math.PI;
    player.pitch = 0;
    camera.rotation.set(0, player.yaw, 0);
    player.start();
    for (const definition of enemySpawns) spawnEnemy(definition);
    $('aim-status').textContent = `ROUND ${searchDestroy.round} · ${searchDestroy.attackerTeam.toUpperCase()} ATTACK`;
    combatFeed.announce('ROUND START', 'Round ' + searchDestroy.round + ' · ' + searchDestroy.attackerTeam.toUpperCase() + ' attack · ' + searchDestroy.defenderTeam.toUpperCase() + ' defend.', 'info', 2.6);
  }

  function renderGunGameHud() {
    if (!gunGame) return;
    const playerState = gunGame.snapshot('player');
    const leaders = gunGame.standings();
    $('objective-title').textContent = 'GUN GAME';
    $('objective-score').textContent = `YOU ${playerState.tier + 1}/${playerState.total} · LEADER ${leaders[0].tier + 1}/${playerState.total}`;
    $('objective-state').textContent = `CURRENT WEAPON: ${weaponSystem.definition.name} · ELIMINATE TO ADVANCE`;
    const seconds = Math.ceil(matchRemaining);
    $('objective-time').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }

  function updateSearchDestroyObjectives(dt, gameplayInput) {
    if (!searchDestroy || searchDestroy.phase !== 'active') return;
    const nearestSite = position => searchSites
      .map(site => ({ site, distance: Math.hypot(position.x - site.x, position.z - site.z) }))
      .sort((a, b) => a.distance - b.distance)[0];
    let interactionTeam = null;
    let siteId = null;
    if (playerAlive && (gameplayInput?.actions?.reload || keyboardInteract)) {
      const nearest = nearestSite(player.position);
      if (nearest && nearest.distance <= 3.6) {
        interactionTeam = 'blue';
        siteId = nearest.site.id;
      }
    }
    if (!interactionTeam) {
      let bestDistance = Infinity;
      for (const enemy of enemies.values()) {
        const nearest = nearestSite(enemy.agent.position);
        if (!nearest || nearest.distance > 3.2) continue;
        const canInteract = searchDestroy.bombState === 'carried'
          ? enemy.team === searchDestroy.attackerTeam
          : enemy.team === searchDestroy.defenderTeam && nearest.site.id === searchDestroy.site;
        if (canInteract && nearest.distance < bestDistance) {
          bestDistance = nearest.distance;
          interactionTeam = enemy.team;
          siteId = nearest.site.id;
        }
      }
    }
    const beforePhase = searchDestroy.phase;
    const beforeBombState = searchDestroy.bombState;
    const state = searchDestroy.update(dt, { interactionTeam, site: siteId });
    if (beforeBombState !== 'planted' && state.bombState === 'planted') {
      $('aim-status').textContent = 'OBJECTIVE PLANTED · SITE ' + state.site;
      combatFeed.announce('OBJECTIVE PLANTED', 'Site ' + state.site + ' is active. The opposing team must respond before the timer expires.', 'warning', 3.4);
    }
    matchRemaining = state.bombState === 'planted' ? state.bombRemaining : state.remaining;
    if (state.bombState === 'planted' && lastObjectiveTargetId !== `bomb-${state.site}`) {
      lastObjectiveTargetId = `bomb-${state.site}`;
      for (const enemy of enemies.values()) {
        if (enemy.agent.patrolPoints.length) enemy.agent.patrolPoints[0].set(searchSites.find(item => item.id === state.site).x, 0.08, searchSites.find(item => item.id === state.site).z);
        enemy.agent.patrolIndex = 0; enemy.agent.goalCell = null;
      }
    }
    if (beforePhase === 'active' && state.phase === 'intermission') resolveSearchDestroyRound({
      team: state.lastRoundWinner,
      reason: state.bombState === 'defused' ? 'defuse' : state.bombState === 'planted' ? 'plant' : 'round',
    });
    for (const [id, marker] of objectiveMarkers) {
      const planted = state.bombState === 'planted' && state.site === id;
      marker.ring.material.color.setHex(planted ? 0xff5d4f : id === 'A' ? 0xffbd65 : 0x65c5ff);
      marker.beacon.material.color.copy(marker.ring.material.color);
      marker.group.scale.setScalar(planted ? 1.22 : 1);
    }
    $('objective-hud').classList.add('visible');
    $('objective-title').textContent = `SEARCH & DESTROY · ROUND ${state.round}/7`;
    $('objective-score').textContent = `BLUE ${state.roundWins.blue} — RED ${state.roundWins.red} · ALIVE ${state.alive.blue}v${state.alive.red}`;
    const time = Math.ceil(state.bombState === 'planted' ? state.bombRemaining : state.remaining);
    $('objective-time').textContent = `${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`;
    $('objective-state').textContent = state.bombState === 'planted'
      ? `BOMB AT SITE ${state.site} · ${state.defenderTeam.toUpperCase()} DEFUSE / ${state.attackerTeam.toUpperCase()} DEFEND`
      : state.interaction.progress > 0
        ? `${state.interaction.team.toUpperCase()} ${state.interaction.team === state.attackerTeam ? 'PLANTING' : 'DEFUSING'} · ${Math.floor(state.interaction.progress / 3.5 * 100)}%`
        : `${state.attackerTeam.toUpperCase()} ATTACK · ${state.defenderTeam.toUpperCase()} DEFEND · HOLD X / R AT A OR B`;
  }

  function removeEnemy(id, attackerId = 'player') {
    const enemy = enemies.get(id);
    if (!enemy) return;
    const defeatedTeam = enemy.team;
    const attribution = combatAttribution.resolveElimination(id, attackerId);
    replayRecorder.event('elimination', { actorId: attackerId, targetId: id, team: defeatedTeam, attribution });
    if (attribution.assists.length) {
      const names = attribution.assists.map(item => item.actorId.toUpperCase()).join(', ');
      combatFeed.announce('ASSIST' + (attribution.assists.length > 1 ? 'S' : ''), names + ' · ' + id.toUpperCase() + ' · ' + attribution.assists.reduce((sum, item) => sum + item.damage, 0) + ' CONTRIBUTION DAMAGE', 'info', 2.8);
    }
    if (objectiveSystem?.mode === 'kill-confirmed') objectiveSystem.addEliminationTag(defeatedTeam, enemy.agent.position);
    if (attackerId === 'player') {
      audioSystem.play('elimination');
      combatFeed.push('TARGET NEUTRALIZED', id.toUpperCase() + (enemy.team ? ' · ' + enemy.team.toUpperCase() + ' TEAM' : ''), 'success');
      playerKills++;
      awardTeamPoint('blue');
      if (hasPerk('scavenger', equippedLoadout)) weaponSystem.addReserve(8);
    } else if (botRecords.has(attackerId)) {
      botRecords.get(attackerId).kills++;
      combatFeed.push('RIVAL ELIMINATION', attackerId.toUpperCase() + ' NEUTRALIZED ' + id.toUpperCase(), 'hostile');
      const attacker = enemies.get(attackerId);
      if (attacker) awardTeamPoint(attacker.team);
    }
    if (gunGame && (attackerId === 'player' || botRecords.has(attackerId))) {
      const progress = gunGame.advance(attackerId);
      if (attackerId === 'player') {
        weaponSystem.selectWeapon(progress.weaponId, { resetAmmo: true });
        $('aim-status').textContent = `GUN GAME · TIER ${progress.tier + 1}/${progress.total}`;
        combatFeed.announce('GUN GAME TIER ADVANCED', 'Tier ' + (progress.tier + 1) + ' of ' + progress.total, 'success', 2.6);
        renderGunGameHud();
      } else if (botRecords.has(attackerId)) {
        botRecords.get(attackerId).tier = progress.tier;
      }
      if (progress.winner) finishMatch();
    }
    if (botRecords.has(id)) botRecords.get(id).deaths++;
    if (activeMode === 'tdm' && attackerId === 'player' && defeatedTeam === playerTeam) {
      $('aim-status').textContent = 'FRIENDLY FIRE DISABLED';
    }
    aiSystem?.removeAgent(id);
    disposeEnemyModel(enemy.group);
    enemies.delete(id);
    if (searchDestroy) {
      const roundResult = searchDestroy.eliminate(defeatedTeam);
      if (roundResult) resolveSearchDestroyRound(roundResult);
    } else if (activeMode !== 'gun-game') {
      respawnTimers.set(id, 4.5);
    } else {
      gunGame?.register(id);
      respawnTimers.set(id, 4.5);
    }
    renderFfaHud();
  }

  function startCombatMatch() {
    resetEquipmentCharges();
    clearZombies();
    combatAttribution.reset();
    searchDestroy = activeMode === 'search-destroy' ? new SearchDestroyMatch() : null;
    if (searchDestroy) combatFeed.announce('ROUND START', 'Round 1 · ' + searchDestroy.attackerTeam.toUpperCase() + ' attack · ' + searchDestroy.defenderTeam.toUpperCase() + ' defend.', 'info', 2.6);
    gunGame = activeMode === 'gun-game' ? new GunGameProgression({ players: ['player', ...enemySpawns.map(item => item.id)] }) : null;
    if (gunGame) weaponSystem.selectWeapon(gunGame.weapon('player'), { resetAmmo: true });
    playerAlive = true;
    roundIntermission = 0;
    aiSystem?.dispose();
    for (const enemy of enemies.values()) disposeEnemyModel(enemy.group);
    enemies.clear();
    respawnTimers.clear();
    botRecords.clear();
    aiSystem = new AISystem({ colliders: world.colliders, difficulty: getAIDifficultySettings().difficulty });
    objectiveSystem = OBJECTIVE_DEFINITIONS[activeMode]
      ? new ObjectiveModeSystem({ mode: activeMode, zoneOverrides: activeMap.objectives[activeMode], onEvent: event => {
          replayRecorder.event('objective', event);
          const friendly = event.team === 'blue';
          const teamName = friendly ? 'BLUE' : 'RED';
          const tone = friendly ? 'friendly' : 'hostile';
          if (event.type === 'zone-captured') {
            $('aim-status').textContent = `${teamName} CAPTURED ZONE ${event.zone}`;
            combatFeed.announce(friendly ? 'OBJECTIVE CAPTURED' : 'RIVAL OBJECTIVE CAPTURED', teamName + ' team secured zone ' + event.zone, tone, 3);
          } else if (event.type === 'zone-neutralized') {
            $('aim-status').textContent = `${teamName} NEUTRALIZED ZONE ${event.zone}`;
            combatFeed.announce('OBJECTIVE NEUTRALIZED', teamName + ' team neutralized zone ' + event.zone, tone, 2.8);
          } else if (event.type === 'tag-confirmed') {
            $('aim-status').textContent = 'DOG TAG CONFIRMED';
            combatFeed.announce(friendly ? 'DOG TAG CONFIRMED' : 'RIVAL TAG CONFIRMED', friendly ? 'Your team secured an enemy tag.' : 'The rival team secured an enemy tag.', friendly ? 'success' : 'hostile', 2.5);
          } else if (event.type === 'tag-denied') {
            $('aim-status').textContent = 'DOG TAG DENIED';
            combatFeed.announce(friendly ? 'DOG TAG DENIED' : 'RIVAL TAG DENIED', friendly ? 'A friendly tag was recovered safely.' : 'The rival team recovered its tag.', friendly ? 'friendly' : 'hostile', 2.5);
          } else if (event.type === 'point-rotated') {
            $('aim-status').textContent = `HARDPOINT ${event.zone} ACTIVE`;
            combatFeed.announce('HARDPOINT ROTATED', 'New active zone: ' + event.zone, 'info', 2.8);
          }
        } }) : null;
    objectiveMarkerGroup.visible = Boolean(objectiveSystem || searchDestroy);
    lastObjectiveTargetId = null;
    for (const child of [...objectiveMarkerGroup.children]) {
      objectiveMarkerGroup.remove(child);
      child.traverse(object => { object.geometry?.dispose(); if (object.material && !Array.isArray(object.material)) object.material.dispose(); });
    }
    objectiveMarkers.clear();
    if (objectiveSystem) {
      for (const zone of objectiveSystem.definition.zones) {
        const group = new THREE.Group();
        const ring = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.12, 8, 40), new THREE.MeshBasicMaterial({ color: 0xc6c6a8, transparent: true, opacity: 0.9 }));
        ring.rotation.x = Math.PI / 2; ring.position.y = 0.16;
        const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 2.8, 8), new THREE.MeshBasicMaterial({ color: 0xc6c6a8, transparent: true, opacity: 0.48 }));
        beacon.position.y = 1.4;
        const label = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: 0xf0e7c8 }));
        label.position.y = 2.95;
        group.add(ring, beacon, label); group.position.set(zone.x, 0.04, zone.z);
        objectiveMarkerGroup.add(group); objectiveMarkers.set(zone.id, { group, ring, beacon });
      }
    }
    if (searchDestroy) {
      for (const site of searchSites) {
        const group = new THREE.Group();
        const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.13, 8, 36), new THREE.MeshBasicMaterial({ color: 0xffbd65, transparent: true, opacity: 0.9 }));
        ring.rotation.x = Math.PI / 2; ring.position.y = 0.14;
        const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 2.4, 8), new THREE.MeshBasicMaterial({ color: 0xffbd65, transparent: true, opacity: 0.45 }));
        beacon.position.y = 1.2;
        const label = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: 0xffe5b0 }));
        label.position.y = 2.55;
        group.add(ring, beacon, label); group.position.set(site.x, 0.04, site.z);
        objectiveMarkerGroup.add(group); objectiveMarkers.set(site.id, { group, ring, beacon });
      }
    }
    playerSpawn.set(activeMap.blueSpawn.x, activeMap.blueSpawn.y, activeMap.blueSpawn.z);
    for (const mesh of objectiveTagMeshes.values()) { scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); }
    objectiveTagMeshes.clear();
    playerHealth = 100;
    playerAlive = true;
    player.position.copy(playerSpawn);
    player.velocity.set(0, 0, 0);
    player.grounded = true;
    player.yaw = 0;
    player.pitch = 0;
    camera.rotation.set(0, 0, 0);
    playerKills = 0;
    playerDeaths = 0;
    blueTeamScore = 0;
    redTeamScore = 0;
    playerInvulnerable = 0;
    matchRemaining = activeMode === 'search-destroy' ? 90 : 240;
    matchShots = 0;
    matchHits = 0;
    matchHeadshots = 0;
    matchActive = true;
    matchOver = false;
    matchRecorded = false;
    matchStartedAt = new Date().toISOString();
    replayRecorder.start({ mode: activeMode, mapId: activeMap.id });
    mouseFire = false; mouseAim = false; keyboardReload = false; keyboardSwitch = false; keyboardTactical = false; keyboardLethal = false; keyboardInteract = false;
    pendingPlayerShot = null;
    for (const definition of (activeMode === 'ffa' ? enemySpawns.slice(0, 4) : enemySpawns)) spawnEnemy(definition);
    if (gunGame) weaponSystem.selectWeapon(gunGame.weapon('player'), { resetAmmo: true });
    $('ffa-result').classList.remove('visible');
    $('zombies-hud').classList.remove('visible');
    $('ffa-hud').classList.add('visible');
    $('ffa-hud').classList.toggle('team-mode', activeMode === 'tdm' || Boolean(objectiveSystem) || Boolean(searchDestroy));
    $('ffa-kills').previousElementSibling.textContent = activeMode === 'ffa' || activeMode === 'gun-game' ? 'ELIMINATIONS' : 'BLUE TEAM';
    $('ffa-leader').previousElementSibling.textContent = activeMode === 'ffa' || activeMode === 'gun-game' ? 'RIVAL LEAD' : 'RED TEAM';
    $('ffa-deaths').previousElementSibling.textContent = 'PLAYER DEATHS';
    $('objective-hud').classList.toggle('visible', Boolean(objectiveSystem || searchDestroy || gunGame));
    renderFfaHud();
  }

  function renderFfaHud() {
    const healthFill = $('ffa-health-fill');
    if (!healthFill) return;
    healthFill.style.width = playerHealth + '%';
    healthFill.parentElement?.setAttribute('aria-valuenow', String(Math.round(Math.max(0, Math.min(100, playerHealth)))));
    healthFill.parentElement?.setAttribute('aria-valuetext', Math.ceil(playerHealth) + ' percent condition');
    $('ffa-health-value').textContent = Math.ceil(playerHealth) + '%';
    $('ffa-kills').textContent = String(activeMode === 'tdm' || objectiveSystem || searchDestroy ? (searchDestroy?.roundWins.blue ?? objectiveSystem?.scores.blue ?? blueTeamScore) : playerKills).padStart(2, '0');
    $('ffa-deaths').textContent = String(playerDeaths).padStart(2, '0');
    const leader = activeMode === 'tdm' || objectiveSystem || searchDestroy ? (searchDestroy?.roundWins.red ?? objectiveSystem?.scores.red ?? redTeamScore) : Math.max(0, ...[...botRecords.values()].map(record => record.kills));
    $('ffa-leader').textContent = String(leader).padStart(2, '0');
    const seconds = Math.ceil(matchRemaining);
    $('ffa-time').textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }

  function getReplayResultLabel(replay, replayStored, saveSucceeded) {
    if (!replay) return 'NOT RECORDED';
    if (replayStored?.stored) return saveSucceeded ? 'SAVED LOCALLY' : 'CREATED BUT NOT PERSISTED · SAVE FAILED';
    if (replayStored?.reason === 'cleanup-required') return 'NOT SAVED · CLEANUP REQUIRED';
    if (replayStored?.reason === 'storage-unavailable') return 'NOT SAVED · STORAGE UNAVAILABLE';
    return 'NOT SAVED';
  }

  function setMatchResultDetails(entries) {
    $('match-result-announcement').textContent = '';
    const list = $('ffa-result-details');
    if (!list) return;
    const fragment = document.createDocumentFragment();
    for (const [label, value] of entries) {
      if (value === undefined || value === null || value === '') continue;
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = String(label);
      detail.textContent = String(value);
      row.append(term, detail);
      fragment.append(row);
    }
    list.replaceChildren(fragment);
  }

  function finishZombiesMatch() {
    if (matchOver) return;
    matchOver = true; matchActive = false; player.stop();
    audioSystem.setScene('paused');
    audioSystem.play('defeat-sting');
    zombieWaves?.end();
    const state = zombieWaves?.snapshot();
    const save = loadSave();
    const runProgress = zombieProgression?.snapshot();
    save.profile.zombieKills = (save.profile.zombieKills || 0) + zombieMatchKills;
    save.profile.zombiePointsEarned = (save.profile.zombiePointsEarned || 0) + (runProgress?.totalEarned || 0);
    save.profile.zombieWeaponsPurchased = (save.profile.zombieWeaponsPurchased || 0) + (runProgress?.purchasedWeapons.length || 0);
    save.profile.zombieDoorsUnlocked = (save.profile.zombieDoorsUnlocked || 0) + (runProgress?.unlockedDoors.length || 0);
    save.profile.zombieBarricadesRepaired = (save.profile.zombieBarricadesRepaired || 0) + (runProgress?.barricadeRepairs || 0);
    save.profile.zombieSpecialKills = (save.profile.zombieSpecialKills || 0) + zombieSpecialKills;
    save.profile.zombieBossesDefeated = (save.profile.zombieBossesDefeated || 0) + zombieBossesDefeated;
    save.profile.zombieSecretsFound = (save.profile.zombieSecretsFound || 0) + (runProgress?.secretsFound || 0);
    save.profile.zombieSecretPointsEarned = (save.profile.zombieSecretPointsEarned || 0) + (runProgress?.secretPointsEarned || 0);
    save.profile.zombieSectorsUnlocked = (save.profile.zombieSectorsUnlocked || 0) + ZOMBIE_MAP_SECTORS.filter(sector => runProgress?.unlockedDoors?.includes(sector.routeId)).length;
    save.profile.zombieMatches = (save.profile.zombieMatches || 0) + 1;
    const zombieRecord = recordZombieMatch(save, {
      wave: state?.wave || 1,
      kills: zombieMatchKills,
      survivalSeconds: zombieElapsed,
      pointsEarned: runProgress?.totalEarned || 0,
      pointsSpent: runProgress?.totalSpent || 0,
      weaponsPurchased: runProgress?.purchasedWeapons.length || 0,
      routesUnlocked: runProgress?.unlockedDoors.length || 0,
      barricadesRepaired: runProgress?.barricadeRepairs || 0,
      specialKills: zombieSpecialKills,
      bossesDefeated: zombieBossesDefeated,
      modifierId: zombieMatchModifier.id,
      challengesCompleted: zombieChallengesCompleted,
      challengeXP: zombieChallengeXP,
      secretsFound: runProgress?.secretsFound || 0,
      secretPointsEarned: runProgress?.secretPointsEarned || 0,
      sectorObjectivesCompleted: runProgress?.sectorObjectivesCompleted || 0,
      bossRecoveryClaims: zombieSectorBossEncounter.recoveryClaimed ? 1 : 0,
      bossRecoveryPoints: zombieSectorBossEncounter.recoveryClaimed ? 1800 : 0,
      annexUpgradesPurchased: zombieAnnexRecovery.upgrades.size,
      annexContractsCompleted: zombieAnnexRecovery.contract.completed,
      annexContractPoints: zombieAnnexRecovery.contract.rewardPoints,
      annexMissionsCompleted: zombieAnnexMissions.missionsCompleted,
      annexMissionVariants: { ...zombieAnnexMissions.variantRuns },
      annexOperationsStarted: zombieAnnexOperationChain.runsStarted,
      annexOperationsCompleted: zombieAnnexOperationChain.runsCompleted,
      annexOperationPoints: zombieAnnexOperationChain.totalReward,
      annexOperationVariantId: zombieAnnexOperationChain.variantId,
      annexOperationVariants: { ...zombieAnnexOperationChain.variantRuns },
      annexSurgesCompleted: zombieAnnexContainmentEvents.surgesCompleted,
      annexSurgeExposureDamage: zombieAnnexContainmentEvents.exposureDamage,
      annexSurgePoints: zombieAnnexContainmentEvents.pointsEarned,
      annexFormationsTriggered: zombieAnnexFormations.formationsTriggered,
      annexFormationsCleared: zombieAnnexFormations.formationsCleared,
      annexFormationHostilesEliminated: zombieAnnexFormations.formationHostilesEliminated,
      annexFormationBonusPoints: zombieAnnexFormations.bonusPoints,
      annexAdaptiveEvents: zombieAnnexWaveDirector.adaptiveEventsTriggered,
      annexAdaptiveHostiles: zombieAnnexWaveDirector.adaptiveHostilesAdded,
      annexAdaptiveChallengesCompleted: zombieAnnexWaveDirector.challengesCompleted,
      annexAdaptiveChallengesExpired: zombieAnnexWaveDirector.challengesExpired,
      annexAdaptiveRewardPoints: zombieAnnexWaveDirector.challengeRewardPoints,
      annexEventContractsAccepted: zombieAnnexEventContracts.accepted,
      annexEventContractsCompleted: zombieAnnexEventContracts.completed,
      annexEventContractPoints: zombieAnnexEventContracts.pointsEarned,
      annexEventContractCompletions: { ...zombieAnnexEventContracts.completedById },
      annexTacticalOperationsStarted: zombieAnnexTacticalOperations.started,
      annexTacticalOperationsCompleted: zombieAnnexTacticalOperations.completed,
      annexTacticalOperationPoints: zombieAnnexTacticalOperations.pointsEarned,
      annexTacticalOperationCompletions: { ...zombieAnnexTacticalOperations.completedById },
      annexMissionPoints: zombieAnnexMissions.totalReward,
      annexMasteryRewards: zombieAnnexMissions.masteryClaimed ? 2500 : 0,
      annexEliteCycles: zombieAnnexMissions.cyclesCompleted,
      annexElitePoints: zombieAnnexMissions.elitePoints,
      annexMasteryCosmetics: zombieAnnexMissions.masteryClaimed ? 1 : 0,
      bossRecoveryClaims: zombieSectorBossEncounter.recoveryClaimed ? 1 : 0,
      bossRecoveryPoints: zombieSectorBossEncounter.recoveryClaimed ? 1800 : 0,
      sectorDefenseWins: runProgress?.sectorDefenseWins || 0,
      sectorsControlled: runProgress?.sectorsControlled || 0,
      sectorControlPoints: runProgress?.sectorControlPoints || 0,
      secretIds: runProgress?.collectedSecrets || [],
      sectorsUnlocked: ZOMBIE_MAP_SECTORS.filter(sector => runProgress?.unlockedDoors?.includes(sector.routeId)).length,
      challenges: snapshotZombieRunChallenges(zombieRunChallenges),
    });
    if (playerDeaths > 0) save.profile.zombieDeaths = (save.profile.zombieDeaths || 0) + 1;
    const xpEarned = zombieMatchKills * 20 + (state?.wave || 1) * 50 + zombieSpecialKills * 40 + zombieBossesDefeated * 300;
    const milestoneXP = zombieRecord.newMilestones.reduce((total, item) => total + item.xp, 0);
    const chapterXP = zombieRecord.newChapters.reduce((total, item) => total + item.rewardXP, 0);
    const modifierAdjustedXP = calculateZombieModifierXP(xpEarned + milestoneXP + chapterXP + zombieChallengeXP, zombieMatchModifier.id);
    const progression = awardProgressionXP(save, modifierAdjustedXP);
    addZombieModifierXP(save, zombieMatchModifier.id, progression.earned, zombieRecord);
    const replay = replayRecorder.finish({ outcome: 'containment-lost', wave: state?.wave || 1, kills: zombieMatchKills, survivalSeconds: Math.floor(zombieElapsed), modifierId: zombieMatchModifier.id });
    const replayStored = replay ? storeMatchReplay(save, replay) : { stored: false };
    if (replayStored.stored) save.profile.replaysSaved = (save.profile.replaysSaved || 0) + 1;
    const historyResult = recordMatchHistory(save, { mode: activeMode, mapId: 'quarantine-yard', startedAt: matchStartedAt || new Date().toISOString(), endedAt: new Date().toISOString(), outcome: 'containment-lost', scoreLabel: 'WAVE ' + (state?.wave || 1) + ' · SURVIVED ' + Math.floor(zombieElapsed / 60) + ':' + String(Math.floor(zombieElapsed % 60)).padStart(2, '0'), kills: zombieMatchKills, deaths: playerDeaths, xpEarned: progression.earned, replayId: replayStored.stored ? replayStored.replayId : null, modifierId: zombieMatchModifier.id, wave: state?.wave || 1, survivalSeconds: Math.floor(zombieElapsed) });
    const saveSucceeded = writeSave(save);
    const unlockText = progression.unlocked.length ? ' · UNLOCKED ' + progression.unlocked.map(item => item.name).join(', ') : '';
    const progressionText = ' · +' + progression.earned + ' XP · LEVEL ' + progression.level + ' ' + progression.rank + (progression.levelsGained ? ' · LEVEL UP' : '') + unlockText;
    const survivalText = Math.floor(zombieElapsed / 60) + ':' + String(Math.floor(zombieElapsed % 60)).padStart(2, '0');
    const bestSurvivalText = Math.floor(save.profile.zombieBestSurvivalSeconds / 60) + ':' + String(save.profile.zombieBestSurvivalSeconds % 60).padStart(2, '0');
    const replayText = getReplayResultLabel(replay, replayStored, saveSucceeded);
    $('ffa-result-title').textContent = 'CONTAINMENT LOST';
    $('ffa-result-summary').textContent = 'CONTAINMENT LOST · ZOMBIES · WAVE ' + (state?.wave || 1) + ' · ' + zombieMatchKills + ' HOSTILES NEUTRALIZED · SURVIVED ' + survivalText + ' · +' + progression.earned + ' XP';
    setMatchResultDetails([
      ['MODE', 'ZOMBIES · ' + zombieMatchModifier.name],
      ['OUTCOME', 'CONTAINMENT LOST'],
      ['WAVE REACHED', state?.wave || 1],
      ['HOSTILES NEUTRALIZED', zombieMatchKills],
      ['SURVIVAL TIME', survivalText],
      ['CHALLENGES', zombieChallengesCompleted + '/' + zombieRunChallenges.length + ' · +' + zombieChallengeXP + ' XP'],
      ['HIDDEN SECRETS', runProgress?.secretsFound || 0],
      ['SECTOR OBJECTIVES', runProgress?.sectorObjectivesCompleted || 0],
      ['DEFENSE WINS / CONTROLLED SECTORS', (runProgress?.sectorDefenseWins || 0) + ' / ' + (runProgress?.sectorsControlled || 0)],
      ['SECTOR CONTROL / SECRET POINTS', (runProgress?.sectorControlPoints || 0) + ' / ' + (runProgress?.secretPointsEarned || 0)],
      ['CAREER BESTS', 'WAVE ' + save.profile.highestWave + ' · KILLS ' + save.profile.zombieBestKills + ' · SURVIVAL ' + bestSurvivalText],
      ['RUN POINTS', 'EARNED ' + (runProgress?.totalEarned || 0) + ' · SPENT ' + (runProgress?.totalSpent || 0)],
      ['PURCHASES / ROUTES / REPAIRS', (runProgress?.purchasedWeapons.length || 0) + ' / ' + (runProgress?.unlockedDoors.length || 0) + ' / ' + (runProgress?.barricadeRepairs || 0)],
      ['SPECIAL HOSTILES / BOSSES', zombieSpecialKills + ' / ' + zombieBossesDefeated],
      ['NEW MILESTONES', zombieRecord.newMilestones.map(item => item.name + ' +' + item.xp + ' XP').join(', ') || 'NONE'],
      ['NEW CAMPAIGN CHAPTERS', zombieRecord.newChapters.map(item => item.title + ' +' + item.rewardXP + ' XP').join(', ') || 'NONE'],
      ['PROGRESSION', progressionText],
      ['CAREER SAVE', saveSucceeded ? 'SAVED LOCALLY' : 'SAVE FAILED · CAREER UPDATE MAY NOT PERSIST'],
      ['MATCH HISTORY', historyResult.recorded ? 'RECORDED' : 'NOT RECORDED'],
      ['REPLAY', replayText],
    ]);
    $('zombies-hud').classList.remove('visible');
    $('zombies-operation-board').classList.remove('visible'); zombieAnnexOperationBoardOpen = false;
    $('zombies-campaign-archive').classList.remove('visible'); zombieCampaignArchiveOpen = false;
    $('replay-viewer').classList.remove('visible');
    $('ffa-result').classList.add('visible');
    if (!startMatchEndCinematic(replay, 'CONTAINMENT LOST', 'ZOMBIES · ' + zombieMatchModifier.name + ' · WAVE ' + (state?.wave || 1) + ' · ' + zombieMatchKills + ' HOSTILES NEUTRALIZED')) $('ffa-rematch').focus({ preventScroll: true });
  }

  function exitActiveMatch() {
    if (!matchActive || matchOver) { returnToMenu(); return; }
    matchActive = false;
    matchOver = true;
    running = false;
    player.stop();
    player.enabled = false;
    player.active = false;
    replayRecorder.cancel();
    zombieWaves?.end();
    const save = loadSave();
    save.profile.incompleteMatches = Math.max(0, Number(save.profile.incompleteMatches) || 0) + 1;
    const saved = writeSave(save);
    const modeLabel = activeMode.toUpperCase().replaceAll('-', ' ');
    const zombieMode = activeMode === 'zombies';
    const wave = zombieWaves?.snapshot?.().wave || 1;
    const summary = zombieMode
      ? 'ZOMBIES · INCOMPLETE RUN · WAVE ' + wave + ' · ' + zombieMatchKills + ' HOSTILES NEUTRALIZED · NO COMPLETION XP OR SURVIVAL RECORD AWARDED'
      : modeLabel + ' · INCOMPLETE MATCH · ' + playerKills + ' ELIMINATIONS · ' + playerDeaths + ' DEATHS · NO WIN/LOSS OR MATCH XP AWARDED';
    $('ffa-result-title').textContent = 'MATCH INCOMPLETE';
    $('ffa-result-summary').textContent = summary + ' · ' + (saved ? 'INCOMPLETE EXIT RECORDED' : 'INCOMPLETE EXIT NOT SAVED');
    setMatchResultDetails([
      ['MODE', modeLabel],
      ['OUTCOME', 'INCOMPLETE · NO WIN OR LOSS'],
      ...(zombieMode ? [['WAVE REACHED', wave], ['HOSTILES NEUTRALIZED', zombieMatchKills]] : [['ELIMINATIONS / DEATHS', playerKills + ' / ' + playerDeaths]]),
      ['CAREER INCOMPLETE EXITS', save.profile.incompleteMatches],
      ['CAREER SAVE', saved ? 'SAVED LOCALLY' : 'SAVE FAILED · INCOMPLETE EXIT MAY NOT PERSIST'],
      ['PROGRESSION', 'NO MATCH XP AWARDED'],
      ['REPLAY', 'NOT SAVED · MATCH WAS NOT COMPLETED'],
    ]);
    $('range-pause').classList.remove('visible');
    pauseShown = false;
    $('ffa-hud').classList.remove('visible');
    $('objective-hud').classList.remove('visible');
    $('zombies-hud').classList.remove('visible');
    $('zombies-operation-board').classList.remove('visible'); zombieAnnexOperationBoardOpen = false;
    $('zombies-campaign-archive').classList.remove('visible'); zombieCampaignArchiveOpen = false;
    $('ffa-result').classList.add('visible');
    resultFocus = 1;
    $('ffa-menu').focus({ preventScroll: true });
  }

  function finishMatch() {
    if (matchOver) return;
    if (activeMode === 'zombies') { finishZombiesMatch(); return; }
    matchOver = true;
    matchActive = false;
    player.stop();
    audioSystem.setScene('paused');
    const teamScores = searchDestroy?.roundWins || objectiveSystem?.scores || { blue: blueTeamScore, red: redTeamScore };
    const teamMode = activeMode === 'tdm' || Boolean(objectiveSystem) || Boolean(searchDestroy);
    const gunLeader = gunGame ? Math.max(0, ...gunGame.standings().filter(item => item.id !== 'player').map(item => item.tier)) : 0;
    const leader = gunGame ? gunLeader : teamMode ? teamScores.red : Math.max(0, ...[...botRecords.values()].map(record => record.kills));
    const playerTier = gunGame?.tier('player') ?? 0;
    const draw = gunGame ? !gunGame.winner && playerTier === gunLeader : teamMode && teamScores.blue === teamScores.red;
    const won = gunGame ? gunGame.winner === 'player' || (!gunGame.winner && playerTier > gunLeader)
      : teamMode ? teamScores.blue > teamScores.red : playerKills > leader;
    audioSystem.play(draw ? 'ui-select' : won ? 'victory-sting' : 'defeat-sting');
    const save = loadSave();
    save.profile.matches = (save.profile.matches || 0) + 1;
    save.profile.kills = (save.profile.kills || 0) + playerKills;
    save.profile.deaths = (save.profile.deaths || 0) + playerDeaths;
    save.profile.shots = (save.profile.shots || 0) + matchShots;
    save.profile.hits = (save.profile.hits || 0) + matchHits;
    save.profile.headshots = (save.profile.headshots || 0) + matchHeadshots;
    if (activeMode === 'tdm') {
      save.profile.teamMatches = (save.profile.teamMatches || 0) + 1;
      if (won) save.profile.teamWins = (save.profile.teamWins || 0) + 1;
      else if (draw) save.profile.teamDraws = (save.profile.teamDraws || 0) + 1;
      else save.profile.teamLosses = (save.profile.teamLosses || 0) + 1;
    }
    if (searchDestroy) {
      save.profile.searchDestroyMatches = (save.profile.searchDestroyMatches || 0) + 1;
      if (won) save.profile.searchDestroyWins = (save.profile.searchDestroyWins || 0) + 1;
      else if (draw) save.profile.searchDestroyDraws = (save.profile.searchDestroyDraws || 0) + 1;
      else save.profile.searchDestroyLosses = (save.profile.searchDestroyLosses || 0) + 1;
    }
    if (gunGame) {
      save.profile.gunGameMatches = (save.profile.gunGameMatches || 0) + 1;
      if (won) save.profile.gunGameWins = (save.profile.gunGameWins || 0) + 1;
      else if (draw) save.profile.gunGameDraws = (save.profile.gunGameDraws || 0) + 1;
      else save.profile.gunGameLosses = (save.profile.gunGameLosses || 0) + 1;
    }
    if (objectiveSystem) {
      save.profile.objectiveMatches = (save.profile.objectiveMatches || 0) + 1;
      if (won) save.profile.objectiveWins = (save.profile.objectiveWins || 0) + 1;
      else if (draw) save.profile.objectiveDraws = (save.profile.objectiveDraws || 0) + 1;
      else save.profile.objectiveLosses = (save.profile.objectiveLosses || 0) + 1;
    }
    let xpEarned = 0;
    if (won) {
      save.profile.wins = (save.profile.wins || 0) + 1;
      xpEarned = playerKills * 100 + 250;
    } else {
      if (!draw) save.profile.losses = (save.profile.losses || 0) + 1;
      xpEarned = playerKills * 75 + (draw ? 50 : 0);
    }
    const progression = awardProgressionXP(save, xpEarned);
    const replay = replayRecorder.finish({ outcome: draw ? 'draw' : won ? 'win' : 'loss', kills: playerKills, deaths: playerDeaths, score: playerKills, blueScore: teamMode ? teamScores.blue : 0, redScore: teamMode ? teamScores.red : 0 });
    const modeLabel = activeMode.toUpperCase().replaceAll('-', ' ');
    const scoreLabel = searchDestroy ? 'BLUE ' + teamScores.blue + ' ROUNDS · RED ' + teamScores.red + ' ROUNDS'
      : gunGame ? 'YOUR TIER ' + (playerTier + 1) + '/' + gunGame.ladder.length + ' · LEAD TIER ' + (leader + 1) + '/' + gunGame.ladder.length
      : teamMode ? 'BLUE ' + teamScores.blue.toFixed(0) + ' · RED ' + teamScores.red.toFixed(0)
      : 'ELIMINATIONS ' + playerKills + ' · RIVAL LEAD ' + leader;
    const replayStored = replay ? storeMatchReplay(save, replay) : { stored: false };
    if (replayStored.stored) save.profile.replaysSaved = (save.profile.replaysSaved || 0) + 1;
    const historyResult = recordMatchHistory(save, { mode: activeMode, mapId: activeMap.id, startedAt: matchStartedAt || new Date().toISOString(), endedAt: new Date().toISOString(), outcome: draw ? 'draw' : won ? 'win' : 'loss', scoreLabel, kills: playerKills, deaths: playerDeaths, xpEarned: progression.earned, replayId: replayStored.stored ? replayStored.replayId : null });
    const saveSucceeded = writeSave(save);
    const unlockText = progression.unlocked.length ? ' · UNLOCKED ' + progression.unlocked.map(item => item.name).join(', ') : '';
    const progressionText = ' · +' + progression.earned + ' XP · LEVEL ' + progression.level + ' ' + progression.rank + (progression.levelsGained ? ' · LEVEL UP' : '') + unlockText;
    matchRecorded = true;
    const outcomeText = draw ? 'DRAW' : won ? 'VICTORY' : 'DEFEAT';
    const replayText = getReplayResultLabel(replay, replayStored, saveSucceeded);
    $('ffa-result-title').textContent = outcomeText;
    $('ffa-result-summary').textContent = outcomeText + ' · ' + modeLabel + ' · ' + scoreLabel + ' · ' + playerKills + ' ELIMINATIONS · ' + playerDeaths + ' DEATHS · +' + progression.earned + ' XP';
    setMatchResultDetails([
      ['MODE / MAP', modeLabel + ' · ' + activeMap.name],
      ['OUTCOME', outcomeText],
      ['FINAL SCORE', scoreLabel],
      ['ELIMINATIONS / DEATHS', playerKills + ' / ' + playerDeaths],
      ['HEADSHOTS', matchHeadshots],
      ['ACCURACY', Math.round(matchHits / Math.max(1, matchShots) * 100) + '% · ' + matchHits + '/' + matchShots],
      ['OBJECTIVE RESULT', searchDestroy ? 'BLUE ' + teamScores.blue + ' ROUND WINS · RED ' + teamScores.red + ' ROUND WINS' : objectiveSystem ? 'BLUE ' + teamScores.blue + ' · RED ' + teamScores.red : 'NOT APPLICABLE'],
      ['GUN GAME TIER', gunGame ? (playerTier + 1) + '/' + gunGame.ladder.length + ' · LEADER ' + (leader + 1) : 'NOT APPLICABLE'],
      ['PROGRESSION', progressionText],
      ['CAREER SAVE', saveSucceeded ? 'SAVED LOCALLY' : 'SAVE FAILED · CAREER UPDATE MAY NOT PERSIST'],
      ['MATCH HISTORY', historyResult.recorded ? 'RECORDED' : 'NOT RECORDED'],
      ['REPLAY', replayText],
    ]);
    $('ffa-result').classList.add('visible');
    $('ffa-hud').classList.remove('visible');
    $('objective-hud').classList.remove('visible');
    combatFeed.clear();
    resultFocus = 0;
    const modeEndingTitles = { ffa: won ? 'FREE-FOR-ALL VICTORY' : 'MATCH COMPLETE', 'free-for-all': won ? 'FREE-FOR-ALL VICTORY' : 'MATCH COMPLETE', 'team-deathmatch': won ? 'TEAM VICTORY' : 'TEAM DEFEAT', tdm: won ? 'TEAM VICTORY' : 'TEAM DEFEAT', domination: won ? 'SECTOR SECURED' : 'SECTOR LOST', hardpoint: won ? 'POSITION SECURED' : 'POSITION LOST', 'kill-confirmed': won ? 'CONFIRMATION COMPLETE' : 'MATCH COMPLETE', 'search-destroy': won ? 'OPERATION COMPLETE' : 'OPERATION FAILED', 'gun-game': won ? 'ARMS RACE COMPLETE' : 'MATCH COMPLETE', 'king-of-the-hill': won ? 'HILL SECURED' : 'HILL LOST' };
    const cinematicTitle = draw ? 'MATCH DRAW' : (modeEndingTitles[activeMode] || (won ? 'VICTORY' : 'MATCH COMPLETE'));
    if (!startMatchEndCinematic(replay, cinematicTitle, activeMode.toUpperCase().replaceAll('-', ' ') + ' · ' + activeMap.name + ' · ' + playerKills + ' ELIMINATIONS' + (teamMode ? ' · BLUE ' + teamScores.blue : ''))) $('ffa-rematch').focus({ preventScroll: true });
  }

  function resolvePlayerShot() {
    if (!pendingPlayerShot || !matchActive) { pendingPlayerShot = null; return; }
    const shot = pendingPlayerShot;
    pendingPlayerShot = null;
    matchShots++;
    raycaster.setFromCamera(screenCenter, camera);
    scene.updateMatrixWorld(true);
    const intersections = raycaster.intersectObjects(scene.children, true);
    const hit = intersections[0];
    const destructibleId = hit?.object?.userData?.destructibleId || '';
    replayRecorder.event('shot', { weaponId: shot.id, targetId: hit?.object?.userData?.enemyId || destructibleId, hit: Boolean(hit?.object?.userData?.enemyId || destructibleId), targetType: destructibleId ? 'environment' : 'actor' });
    if (destructibleId) { damageEnvironmentalProp(destructibleId, shot, hit.distance); return; }
    if (!hit?.object.userData.enemyId) return;
    if (activeMode === 'zombies') {
      const zombie = zombies.get(hit.object.userData.enemyId);
      if (!zombie) return;
      matchHits++;
      const headshot = Boolean(hit.object.userData.isHead);
      if (headshot) matchHeadshots++;
      audioSystem.play('enemy-hit', { intensity: .72 });
      const baseDamage = ({ 'ion-sidearm': 44, 'vanguard-burst': 38, 'vector-pulse': 27, 'breaker-shot': 52, 'longwatch-dmr': 58, 'sentinel-rail': 76, 'closeout-blade': 100 })[shot.id] || 34;
      if (shot.id === 'closeout-blade' && hit.distance > 3.5) return;
      zombie.health = Math.max(0, zombie.health - (headshot ? Math.min(zombie.maxHealth, baseDamage + 20) : baseDamage));
      $('aim-status').textContent = headshot ? 'CRITICAL HIT · HOSTILE' : 'HOSTILE HIT';
      if (zombie.health <= 0) removeZombie(hit.object.userData.enemyId, { headshot });
      return;
    }
    const enemy = enemies.get(hit.object.userData.enemyId);
    if (!enemy) return;
    if (activeMode !== 'ffa' && enemy.team === playerTeam) {
      $('aim-status').textContent = 'FRIENDLY FIRE DISABLED';
      return;
    }
    matchHits++;
    const headshot = Boolean(hit.object.userData.isHead);
    if (headshot) matchHeadshots++;
    const baseDamage = ({ 'ion-sidearm': 44, 'vanguard-burst': 38, 'vector-pulse': 27, 'breaker-shot': 52, 'longwatch-dmr': 58, 'sentinel-rail': 76, 'closeout-blade': 100 })[shot.id] || 34;
    if (shot.id === 'closeout-blade' && hit.distance > 3.5) return;
    const damage = headshot ? Math.min(100, baseDamage + 20) : baseDamage;
    combatAttribution.recordDamage(hit.object.userData.enemyId, 'player', damage, { weaponId: shot.id, headshot });
    audioSystem.play('enemy-hit', { intensity: .72 });
    enemy.health = Math.max(0, enemy.health - damage);
    enemy.healthBack.visible = true;
    enemy.healthBar.visible = true;
    enemy.healthBar.scale.x = Math.max(0.02, enemy.health / 100);
    enemy.healthBar.position.x = -(1 - enemy.health / 100) * 0.43;
    $('aim-status').textContent = headshot ? 'CRITICAL HIT' : 'TARGET HIT';
    if (enemy.health <= 0) removeEnemy(hit.object.userData.enemyId, 'player');
  }

  function updateCombatMode(dt, gameplayInput = null) {
    if (!matchActive || !aiSystem) return;
    if (searchDestroy && searchDestroy.phase === 'intermission') {
      if (searchDestroy.finished) { finishMatch(); return; }
      roundIntermission = Math.max(0, roundIntermission - dt);
      if (roundIntermission <= 0) beginNextSearchDestroyRound();
      return;
    }
    matchRemaining = Math.max(0, matchRemaining - dt);
    playerInvulnerable = Math.max(0, playerInvulnerable - dt);
    for (const [id, remaining] of [...respawnTimers]) {
      const next = remaining - dt;
      if (next <= 0) {
        respawnTimers.delete(id);
        const definition = enemySpawns.find(item => item.id === id);
        if (definition) spawnEnemy(definition);
      } else respawnTimers.set(id, next);
    }
    if (objectiveSystem && enemies.size) {
      let objectiveTargets = [];
      if (objectiveSystem.mode === 'kill-confirmed') {
        objectiveTargets = objectiveSystem.tags.map(tag => ({
          id: 'tag-' + tag.id,
          team: tag.team,
          position: tag.position,
        }));
      } else if (objectiveSystem.mode === 'hardpoint' || objectiveSystem.mode === 'king-of-hill') {
        if (objectiveSystem.activeZone) objectiveTargets = [objectiveSystem.activeZone];
      } else {
        objectiveTargets = objectiveSystem.definition.zones;
      }
      const assignments = aiObjectiveCoordinator.assign(
        [...enemies.values()].map(enemy => enemy.agent),
        objectiveTargets,
      );
      const assignmentByAgent = new Map(assignments.map(item => [item.agentId, item]));
      const objectiveById = new Map(objectiveTargets.map(item => [item.id, item]));
      for (const enemy of enemies.values()) {
        const assignment = assignmentByAgent.get(enemy.agent.id);
        const objective = assignment ? objectiveById.get(assignment.objectiveId) : null;
        if (assignment && objective) {
          enemy.agent.setObjective(assignment.objectiveId, objective.position || objective, assignment.role);
        } else {
          enemy.agent.clearObjective();
        }
      }
    }
    const targetCandidates = [];
    if (playerAlive) targetCandidates.push({ id: 'player', team: playerTeam, position: player.position });
    for (const [id, enemy] of enemies) targetCandidates.push({ id, team: enemy.team, position: enemy.agent.position });
    const targetForAgent = agent => selectEnemyTarget(
      agent,
      targetCandidates,
      candidate => agent.canSee(candidate.position, world.colliders),
      26
    );
    const visibleTargets = new Map();
    aiSystem.update(dt, agent => {
      const target = targetForAgent(agent);
      visibleTargets.set(agent.id, target);
      return target?.position || null;
    });
    for (const [id, enemy] of [...enemies]) {
      const snapshot = enemy.agent.snapshot();
      enemy.group.position.set(snapshot.position.x, snapshot.position.y, snapshot.position.z);
      const enemyPose = enemy.agent.state === AI_STATES.ENGAGE ? 'engage' : enemy.agent.state === AI_STATES.INVESTIGATE ? 'alert' : 'moving';
      animateCharacter(enemy.animation, visualClock, enemy.agent.speed, enemy.agent.state === AI_STATES.ENGAGE ? 1 : 0.72, enemyPose);
      enemy.group.rotation.y = Math.atan2(enemy.agent.forward.x, enemy.agent.forward.z);
      enemy.fireCooldown = Math.max(0, enemy.fireCooldown - dt);
      enemy.reconRemaining = Math.max(0, enemy.reconRemaining - dt);
      enemy.disruptedRemaining = Math.max(0, enemy.disruptedRemaining - dt);
      enemy.reconMarker.visible = enemy.reconRemaining > 0;
      enemy.healthBack.visible = enemy.health < 100;
      enemy.healthBar.visible = enemy.health < 100;
      if (activeMine && enemy.team !== playerTeam && enemy.agent.position.distanceTo(activeMine.position) <= 2.8) {
        const minePosition = activeMine.position.clone();
        scene.remove(activeMine.mesh); activeMine.mesh.geometry.dispose(); activeMine.mesh.material.dispose(); activeMine = null;
        applyAreaDamage(minePosition, 2.8, 76);
        $('aim-status').textContent = 'PULSE MINE TRIGGERED';
      }
      const target = visibleTargets.get(id);
      if (enemy.disruptedRemaining > 0 || enemy.agent.state !== AI_STATES.ENGAGE || !target || enemy.fireCooldown > 0) continue;
      if (enemy.agent.position.distanceTo(target.position) > 18 || !enemy.agent.canSee(target.position, world.colliders)) continue;
      enemy.fireCooldown = 1.15 + (Number(id.slice(-2)) % 3) * 0.18;
      const soundPan = Math.max(-1, Math.min(1, (enemy.agent.position.x - player.position.x) / 24));
      audioSystem.play('enemy-fire', { pan: soundPan, intensity: .72 });
      if (target.id === 'player') {
        audioSystem.play('player-damage', { pan: soundPan, intensity: .68 });
        if (playerAlive && playerInvulnerable <= 0) {
          const tierDamage = gunGame ? 9 + (gunGame.tier(id) * 2) : 10;
          const incomingDamage = hasPerk('fortified', equippedLoadout) ? Math.ceil(tierDamage * 0.8) : tierDamage;
          playerHealth = Math.max(0, playerHealth - incomingDamage);
          $('aim-status').textContent = 'UNDER FIRE';
          if (playerHealth <= 0) {
            replayRecorder.event('player-down', { cause: 'ai-opponent' });
            playerDeaths++;
            if (objectiveSystem?.mode === 'kill-confirmed') objectiveSystem.addEliminationTag('blue', player.position);
            if (botRecords.has(id)) botRecords.get(id).kills++;
            if (gunGame) {
              const progress = gunGame.advance(id);
              if (botRecords.has(id)) botRecords.get(id).tier = progress.tier;
              if (progress.winner) finishMatch();
            }
            awardTeamPoint('red');
            if (searchDestroy) {
              playerAlive = false;
              player.enabled = false;
              player.active = false;
              player.keys.clear();
              player.velocity.set(0, 0, 0);
              const roundResult = searchDestroy.eliminate('blue');
              $('aim-status').textContent = 'ELIMINATED · SPECTATING';
              if (roundResult) resolveSearchDestroyRound(roundResult);
            } else {
              playerHealth = 100;
              player.position.copy(playerSpawn);
              player.velocity.set(0, 0, 0);
              player.grounded = true;
              playerInvulnerable = 2.5;
              resetEquipmentCharges();
              $('aim-status').textContent = 'RESPAWNED';
            }
          }
        }
      } else {
        const targetEnemy = enemies.get(target.id);
        if (targetEnemy) {
          const botDamage = gunGame ? 16 + gunGame.tier(id) * 2 : 18;
          combatAttribution.recordDamage(target.id, id, botDamage, { weaponId: 'ai-standard' });
          audioSystem.play('enemy-hit', { pan: soundPan, intensity: .5 });
          targetEnemy.health = Math.max(0, targetEnemy.health - botDamage);
          targetEnemy.healthBack.visible = true;
          targetEnemy.healthBar.visible = true;
          targetEnemy.healthBar.scale.x = Math.max(0.02, targetEnemy.health / 100);
          targetEnemy.healthBar.position.x = -(1 - targetEnemy.health / 100) * 0.43;
          if (targetEnemy.health <= 0) removeEnemy(target.id, id);
        }
      }
    }
    if (searchDestroy) updateSearchDestroyObjectives(dt, gameplayInput);
    if (gunGame) {
      renderGunGameHud();
      if (matchRemaining <= 0) finishMatch();
    }
    if (objectiveSystem) {
      const objectiveState = objectiveSystem.update(dt, {
        playerPosition: player.position,
        agents: [...enemies.values()].map(enemy => ({ id: enemy.agent.id, team: enemy.team, position: enemy.agent.position })),
      });
      for (const [id, marker] of objectiveMarkers) {
        const owner = objectiveState.zoneOwners[id];
        const active = objectiveState.activeZone?.id === id;
        const color = owner === 'blue' ? 0x55aaff : owner === 'red' ? 0xff6659 : active ? 0xffa14b : 0xc6c6a8;
        marker.ring.material.color.setHex(color); marker.beacon.material.color.setHex(color);
        marker.group.scale.setScalar(active ? 1.16 : 1);
      }
      const liveTagIds = new Set(objectiveState.tags.map(tag => tag.id));
      for (const [id, mesh] of objectiveTagMeshes) if (!liveTagIds.has(id)) { scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); objectiveTagMeshes.delete(id); }
      for (const tag of objectiveState.tags) if (!objectiveTagMeshes.has(tag.id)) {
        const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshStandardMaterial({ color: tag.team === 'blue' ? 0x55aaff : 0xff6659, emissive: tag.team === 'blue' ? 0x123e78 : 0x761b19, emissiveIntensity: 1.3 }));
        mesh.position.copy(tag.position).add(new THREE.Vector3(0, 0.35, 0)); scene.add(mesh); objectiveTagMeshes.set(tag.id, mesh);
      }
      $('objective-hud').classList.add('visible');
      $('objective-title').textContent = objectiveState.title;
      $('objective-score').textContent = `BLUE ${objectiveState.scores.blue.toFixed(0)}  —  RED ${objectiveState.scores.red.toFixed(0)}`;
      $('objective-state').textContent = activeMode === 'domination'
        ? OBJECTIVE_DEFINITIONS.domination.zones.map(zone => `${zone.id}:${objectiveState.zoneOwners[zone.id] ? objectiveState.zoneOwners[zone.id].toUpperCase() : 'NEUTRAL'}`).join('  ·  ')
        : activeMode === 'kill-confirmed' ? `TAGS ON FIELD: ${objectiveState.tags.length} · CONFIRM OPPONENT / DENY YOUR TEAM'S`
        : `${objectiveState.activeZone?.name || 'OBJECTIVE'}${activeMode === 'hardpoint' ? ` · ROTATES IN ${Math.ceil(objectiveState.rotationRemaining)}s` : ''}`;
      const objectiveSeconds = Math.ceil(objectiveState.remaining);
      $('objective-time').textContent = `${Math.floor(objectiveSeconds / 60)}:${String(objectiveSeconds % 60).padStart(2, '0')}`;
      if (objectiveState.finished) finishMatch();
    } else if (!searchDestroy && ((activeMode === 'tdm' && (blueTeamScore >= 30 || redTeamScore >= 30)) ||
        (activeMode === 'ffa' && (playerKills >= 20 || Math.max(0, ...[...botRecords.values()].map(record => record.kills)) >= 20)) ||
        (activeMode !== 'gun-game' && matchRemaining <= 0))) finishMatch();
    hudClockFfa += dt;
    if (hudClockFfa >= 0.12) { hudClockFfa = 0; renderFfaHud(); }
  }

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
  let keyboardInteract = false;
  let keyboardTactical = false;
  let keyboardLethal = false;
  let equippedLoadout = getActiveLoadout();
  let equipmentState = { tacticalCharges: 1, lethalCharges: 1 };
  let activeMine = null;
  const equipmentEffects = [];
  const weaponSystem = new WeaponSystem({ onEvent: event => {
    weaponViewModel.trigger(event.type);
    if (event.type === 'fire' && (activeMode === 'zombies' || activeMode === 'ffa' || activeMode === 'tdm' || activeMode === 'gun-game' || activeMode === 'search-destroy' || OBJECTIVE_DEFINITIONS[activeMode])) pendingPlayerShot = { id: event.weapon.id };
    if (event.type === 'fire') {
      audioSystem.play('weapon-fire', { weaponId: event.weapon.id, intensity: event.weapon.aiming ? .78 : 1 });
      $('aim-status').textContent = event.weapon.aiming ? 'AIMING' : 'SYSTEMS NOMINAL';
    }
    if (event.type === 'empty') { audioSystem.play('empty'); $('aim-status').textContent = 'MAGAZINE EMPTY · RELOAD'; }
    if (event.type === 'reload-start') { audioSystem.play('reload-start'); $('aim-status').textContent = 'RELOADING'; }
    if (event.type === 'reload-complete') { audioSystem.play('reload-complete'); $('aim-status').textContent = 'SYSTEMS NOMINAL'; }
    if (event.type === 'switch') { audioSystem.play('weapon-switch'); $('aim-status').textContent = 'SYSTEMS NOMINAL'; }
  }});

  function renderEquipmentHud() {
    const tactical = equipmentState.tacticalCharges ? 'READY' : 'USED';
    const lethal = equipmentState.lethalCharges ? 'READY' : 'USED';
    $('equipment-readout').textContent = `TACTICAL ${equippedLoadout.tactical.toUpperCase().replaceAll('-', ' ')} · ${tactical}   LETHAL ${equippedLoadout.lethal.toUpperCase().replaceAll('-', ' ')} · ${lethal}`;
  }

  function resetEquipmentCharges() {
    equipmentState = { tacticalCharges: 1, lethalCharges: 1 };
    for (const effect of equipmentEffects) {
      scene.remove(effect.mesh);
      effect.mesh.geometry.dispose();
      effect.mesh.material.dispose();
    }
    equipmentEffects.length = 0;
    if (activeMine) {
      scene.remove(activeMine.mesh);
      activeMine.mesh.geometry.dispose();
      activeMine.mesh.material.dispose();
      activeMine = null;
    }
    renderEquipmentHud();
  }

  function addEquipmentPulse(position, radius, color = 0x62d8ff) {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.09, 8, 48),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 })
    );
    mesh.rotation.x = Math.PI / 2;
    mesh.position.copy(position);
    mesh.position.y = 0.16;
    scene.add(mesh);
    equipmentEffects.push({ mesh, life: 0.48, maxLife: 0.48 });
  }

  function updateEquipmentEffects(dt) {
    for (let i = equipmentEffects.length - 1; i >= 0; i--) {
      const effect = equipmentEffects[i];
      effect.life -= dt;
      const progress = 1 - Math.max(0, effect.life) / effect.maxLife;
      effect.mesh.scale.setScalar(0.25 + progress * 1.1);
      effect.mesh.material.opacity = Math.max(0, effect.life / effect.maxLife);
      if (effect.life <= 0) {
        scene.remove(effect.mesh);
        effect.mesh.geometry.dispose();
        effect.mesh.material.dispose();
        equipmentEffects.splice(i, 1);
      }
    }
  }

  function applyAreaDamage(position, radius, damage) {
    addEquipmentPulse(position, radius, 0xffa34d);
    for (const [id, zombie] of [...zombies]) {
      if (zombie.agent.position.distanceTo(position) > radius) continue;
      zombie.health = Math.max(0, zombie.health - damage);
      zombie.healthBack.visible = true; zombie.healthBar.visible = true;
      zombie.healthBar.scale.x = Math.max(.02, zombie.health / zombie.maxHealth);
      if (zombie.health <= 0) removeZombie(id);
    }
    for (const [id, enemy] of [...enemies]) {
      if (enemy.team === playerTeam) continue;
      if (enemy.agent.position.distanceTo(position) > radius) continue;
      combatAttribution.recordDamage(id, 'player', damage, { weaponId: 'equipment-area' });
      enemy.health = Math.max(0, enemy.health - damage);
      enemy.healthBack.visible = true;
      enemy.healthBar.visible = true;
      enemy.healthBar.scale.x = Math.max(0.02, enemy.health / 100);
      enemy.healthBar.position.x = -(1 - enemy.health / 100) * 0.43;
      if (enemy.health <= 0) removeEnemy(id, 'player');
    }
  }

  function useTacticalEquipment() {
    if (!matchActive || !playerAlive || equipmentState.tacticalCharges <= 0) return false;
    equipmentState.tacticalCharges--;
    audioSystem.play('equipment-pulse');
    if (activeMode === 'zombies') {
      if (equippedLoadout.tactical === 'recon-pulse') {
        for (const zombie of zombies.values()) { zombie.reconRemaining = 6; zombie.reconMarker.visible = true; }
        $('aim-status').textContent = 'RECON PULSE · HOSTILES MARKED';
      } else {
        for (const zombie of zombies.values()) if (zombie.agent.position.distanceTo(player.position) <= 18) zombie.stunnedRemaining = Math.max(zombie.stunnedRemaining, 3.5);
        $('aim-status').textContent = 'SIGNAL DISRUPTOR · HOSTILES STAGGERED';
      }
    } else if (equippedLoadout.tactical === 'recon-pulse') {
      for (const enemy of enemies.values()) {
        enemy.reconRemaining = 6;
        enemy.reconMarker.visible = true;
      }
      $('aim-status').textContent = 'RECON PULSE · RIVALS MARKED';
    } else if (equippedLoadout.tactical === 'disruptor') {
      let affected = 0;
      for (const enemy of enemies.values()) {
        if (enemy.agent.position.distanceTo(player.position) <= 18) {
          enemy.disruptedRemaining = 4.5;
          enemy.fireCooldown = Math.max(enemy.fireCooldown, 4.5);
          affected++;
        }
      }
      $('aim-status').textContent = affected ? `SIGNAL DISRUPTOR · ${affected} SYSTEMS INTERRUPTED` : 'SIGNAL DISRUPTOR · NO RIVALS IN RANGE';
    }
    renderEquipmentHud();
    return true;
  }

  function useLethalEquipment() {
    if (!matchActive || !playerAlive || equipmentState.lethalCharges <= 0) return false;
    equipmentState.lethalCharges--;
    audioSystem.play('equipment-pulse', { intensity: 1.15 });
    if (equippedLoadout.lethal === 'arc-charge') {
      applyAreaDamage(player.position, 7, 56);
      $('aim-status').textContent = 'ARC CHARGE · AREA PULSE';
    } else if (equippedLoadout.lethal === 'pulse-mine') {
      if (activeMine) {
        scene.remove(activeMine.mesh);
        activeMine.mesh.geometry.dispose();
        activeMine.mesh.material.dispose();
      }
      const mesh = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.12, 8, 20),
        new THREE.MeshStandardMaterial({ color: 0xffa34d, emissive: 0x7a2d08, emissiveIntensity: 1.2 })
      );
      mesh.rotation.x = Math.PI / 2;
      mesh.position.set(player.position.x, 0.16, player.position.z);
      scene.add(mesh);
      activeMine = { mesh, position: new THREE.Vector3(player.position.x, 0.08, player.position.z) };
      $('aim-status').textContent = 'PULSE MINE · DEVICE ARMED';
    }
    renderEquipmentHud();
    return true;
  }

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
    const keys = getKeyboardBindings();
    if (event.code === keys.reload) keyboardReload = true;
    if (event.code === keys.switchWeapon) keyboardSwitch = true;
    if (event.code === keys.interact) keyboardInteract = true;
    if (activeMode === 'training' && event.code === 'Space') trainingSystem?.recordAction('jump');
    if (activeMode === 'training' && event.code === 'KeyC') trainingSystem?.recordAction('crouch');
    if (event.code === keys.tactical) keyboardTactical = true;
    if (event.code === keys.lethal) keyboardLethal = true;
  };
  const onWeaponKeyUp = event => {
    const keys = getKeyboardBindings();
    if (event.code === keys.reload) keyboardReload = false;
    if (event.code === keys.switchWeapon) keyboardSwitch = false;
    if (event.code === keys.interact) keyboardInteract = false;
    if (event.code === keys.tactical) keyboardTactical = false;
    if (event.code === keys.lethal) keyboardLethal = false;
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
    if (activeMode === 'training' && trainingSystem) trainingSystem.recordAction(show ? 'pause-open' : 'pause-resume');
    audioSystem.play(show ? 'ui-back' : 'ui-select', { intensity: .55 });
    audioSystem.setScene(show ? 'paused' : activeMode === 'zombies' ? 'zombies' : 'combat');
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

  function collectReplayActors() {
    const actors = [{ id: 'player', team: 'blue', position: player.position, yaw: player.yaw, pitch: camera.rotation.x, state: playerAlive ? 'active' : 'downed' }];
    if (activeMode === 'zombies') {
      const hostiles = [...zombies.values()].sort((a, b) => (a.archetype === 'boss' ? 0 : a.archetype === 'regular' ? 2 : 1) - (b.archetype === 'boss' ? 0 : b.archetype === 'regular' ? 2 : 1));
      for (const hostile of hostiles) { const forward = hostile.agent.forward; actors.push({ id: hostile.agent.id, team: 'zombies', position: hostile.agent.position, yaw: forward ? Math.atan2(forward.x, forward.z) : hostile.group.rotation.y, state: hostile.archetype }); }
    } else {
      for (const enemy of enemies.values()) { const forward = enemy.agent.forward; actors.push({ id: enemy.agent.id, team: enemy.team, position: enemy.agent.position, yaw: forward ? Math.atan2(forward.x, forward.z) : enemy.group.rotation.y, state: String(enemy.agent.state || 'active') }); }
    }
    return actors.slice(0, 12);
  }

  function clearReplayActors() {
    if (!replayPlayback) return;
    for (const actor of replayPlayback.actors.values()) {
      if (actor.kind === 'zombie') disposeZombieModel(actor.group); else disposeEnemyModel(actor.group);
    }
    replayPlayback = null;
    $('replay-viewer').classList.remove('visible');
  }

  function createReplayActor(actorData, index) {
    const [id, team, x, y, z, yaw, state] = actorData;
    if (team === 'zombies') {
      const allowed = ['regular', 'runner', 'brute', 'screamer', 'boss'];
      const type = allowed.includes(state) ? state : 'regular';
      const profile = getZombieSpawnProfile(1, index, 12);
      profile.id = type; profile.name = type.toUpperCase(); profile.scale = type === 'boss' ? 1.3 : type === 'brute' ? 1.12 : 1;
      profile.maxHealth = type === 'boss' ? 1800 : type === 'brute' ? 260 : 120;
      return { ...makeZombieModel('replay-zombie-' + index, { x, y, z }, profile), kind: 'zombie', sourceId: id };
    }
    const replayId = 'replay-actor-' + String(index).padStart(2, '0');
    return { ...makeEnemyModel(replayId, { x, y, z }, team === 'red' ? 'red' : 'blue'), kind: 'operator', sourceId: id };
  }

  function replayTimeLabel(milliseconds) {
    const seconds = Math.max(0, Math.floor(milliseconds / 1000));
    return String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
  }

  function updateReplayViewerUi() {
    if (!replayPlayback) return;
    const record = replayPlayback.record;
    const timeline = $('replay-timeline');
    timeline.min = String(record.timelineOffsetMs || 0);
    timeline.max = String(Math.max((record.timelineOffsetMs || 0) + 1, record.durationMs));
    timeline.value = String(Math.min(record.durationMs, replayPlayback.elapsedMs));
    const replayTimeText = replayTimeLabel(replayPlayback.elapsedMs) + ' / ' + replayTimeLabel(record.durationMs);
    if ($('replay-time').textContent !== replayTimeText) $('replay-time').textContent = replayTimeText;
    if (replayPlayback.paused) timeline.setAttribute('aria-valuetext', 'Replay position ' + replayTimeLabel(replayPlayback.elapsedMs) + ' of ' + replayTimeLabel(record.durationMs));
    $('replay-toggle').textContent = replayPlayback.paused ? 'RESUME' : 'PAUSE';
    $('replay-speed').value = String(replayPlayback.speed);
    $('replay-camera').value = replayPlayback.cameraMode;
    $('replay-viewer-title').textContent = (record.mode || 'MATCH').replaceAll('-', ' ').toUpperCase() + ' REPLAY';
    const replayStats = [record.result?.kills != null ? 'KILLS ' + record.result.kills : '', record.result?.deaths != null ? 'DEATHS ' + record.result.deaths : ''].filter(Boolean).join(' · ');
    $('replay-viewer-summary').textContent = (record.mapId || 'UNKNOWN MAP').toUpperCase() + ' · ' + String(record.result?.outcome || 'RECORDED').toUpperCase() + ' · ' + (record.events?.length || 0) + ' EVENTS' + (replayStats ? ' · ' + replayStats : '') + (record.truncated ? ' · LATEST WINDOW ONLY' : '');
    const recent = record.events.filter(item => item.timeMs <= replayPlayback.elapsedMs).slice(-4);
    const eventFeedText = recent.length ? recent.map(item => replayTimeLabel(item.timeMs) + '  ' + item.type.replaceAll('-', ' ').toUpperCase()).join('   ·   ') : 'REPLAY READY · NO RECORDED EVENTS YET';
    if ($('replay-event-feed').textContent !== eventFeedText) $('replay-event-feed').textContent = eventFeedText;
    const latestEvent = recent[recent.length - 1];
    const eventKey = latestEvent ? String(latestEvent.timeMs) + '|' + latestEvent.type : '';
    if (eventKey && replayPlayback.lastAnnouncedEventKey !== eventKey) {
      replayPlayback.lastAnnouncedEventKey = eventKey;
      $('replay-event-announcement').textContent = replayTimeLabel(latestEvent.timeMs) + ' · ' + latestEvent.type.replaceAll('-', ' ').toUpperCase();
    } else if (!eventKey && replayPlayback.lastAnnouncedEventKey) {
      replayPlayback.lastAnnouncedEventKey = '';
      $('replay-event-announcement').textContent = 'No recorded events at this replay position.';
    }
  }

  function renderReplayFrame(timeMs) {
    if (!replayPlayback || !replayPlayback.record.samples.length) return;
    const samples = replayPlayback.record.samples;
    let rightIndex = samples.findIndex(frame => frame[0] >= timeMs);
    if (rightIndex < 0) rightIndex = samples.length - 1;
    const left = samples[Math.max(0, rightIndex - (samples[rightIndex][0] > timeMs ? 1 : 0))];
    const right = samples[rightIndex];
    const span = Math.max(1, right[0] - left[0]);
    const blend = Math.max(0, Math.min(1, (timeMs - left[0]) / span));
    const leftActors = new Map(left[1].map(actor => [actor[0], actor]));
    const rightActors = new Map(right[1].map(actor => [actor[0], actor]));
    const ids = new Set([...leftActors.keys(), ...rightActors.keys()]);
    const visible = new Set();
    let playerActor = null;
    for (const id of ids) {
      const from = leftActors.get(id) || rightActors.get(id);
      const to = rightActors.get(id) || from;
      let model = replayPlayback.actors.get(id);
      if (!model) { model = createReplayActor(from, replayPlayback.actors.size); replayPlayback.actors.set(id, model); }
      const x = from[2] + (to[2] - from[2]) * blend;
      const y = from[3] + (to[3] - from[3]) * blend;
      const z = from[4] + (to[4] - from[4]) * blend;
      const yawDelta = Math.atan2(Math.sin(to[5] - from[5]), Math.cos(to[5] - from[5]));
      const yaw = from[5] + yawDelta * blend;
      const pitch = (from[7] || 0) + ((to[7] || 0) - (from[7] || 0)) * blend;
      model.group.visible = !(id === 'player' && replayPlayback.cameraMode === 'first-person');
      model.group.position.set(x, y, z);
      model.group.rotation.y = yaw;
      model.group.updateMatrixWorld(true);
      const movementSpeed = model.lastPosition ? Math.hypot(x - model.lastPosition.x, y - model.lastPosition.y, z - model.lastPosition.z) / Math.max(.1, replayPlayback.record.sampleIntervalMs / 1000) : 0;
      model.lastPosition = { x, y, z };
      const replayState = to[6] || from[6] || 'idle';
      const replayPose = replayState === 'engage' ? 'engage' : replayState === 'investigate' ? 'alert' : replayState === 'stunned' ? 'stunned' : movementSpeed > 0.12 ? 'moving' : 'idle';
      animateCharacter(model.animation, timeMs / 1000, Math.min(4, movementSpeed), 1, replayPose);
      visible.add(id);
      if (id === 'player') playerActor = { x, y, z, yaw, pitch };
    }
    for (const [id, model] of replayPlayback.actors) if (!visible.has(id)) model.group.visible = false;
    const target = playerActor || (() => { const actorId = [...ids][0]; const value = actorId ? (leftActors.get(actorId) || rightActors.get(actorId)) : null; return value ? { x: value[2], y: value[3], z: value[4], yaw: value[5] } : null; })();
    if (target) {
      player.position.set(target.x, target.y, target.z);
      player.yaw = target.yaw;
      if (replayPlayback.cameraMode === 'first-person') {
        camera.position.set(target.x, target.y + 1.62, target.z); camera.rotation.order = 'YXZ'; camera.rotation.set(target.pitch || 0, target.yaw, 0);
      } else if (replayPlayback.cameraMode === 'chase') {
        camera.position.set(target.x - Math.sin(target.yaw) * 5.5, target.y + 3.1, target.z - Math.cos(target.yaw) * 5.5); camera.lookAt(target.x, target.y + 1.1, target.z);
      } else if (replayPlayback.cameraMode === 'cinematic') {
        const progress = Math.max(0, Math.min(1, (timeMs - replayPlayback.cinematicStartMs) / Math.max(1, replayPlayback.cinematicDurationMs)));
        const orbit = target.yaw + (progress - .5) * 1.8 * (replayPlayback.cinematicOrbitDirection || 1);
        const height = (replayPlayback.cinematicCameraHeight || 2.8) + Math.sin(progress * Math.PI) * 1.5;
        const distance = replayPlayback.cinematicCameraDistance || 6.2;
        camera.position.set(target.x - Math.sin(orbit) * distance, target.y + height, target.z - Math.cos(orbit) * distance);
        camera.lookAt(target.x, target.y + 1.15, target.z);
      } else {
        camera.position.set(target.x, target.y + 18, target.z + 0.1); camera.lookAt(target.x, target.y, target.z);
      }
    }
    updateReplayViewerUi();
  }

  function announceReplayStatus(message) {
    const status = $('replay-event-announcement');
    if (status && status.textContent !== message) status.textContent = message;
  }

  function seekReplay(timeMs, pause = false, announce = true) {
    if (!replayPlayback) return;
    const record = replayPlayback.record;
    replayPlayback.elapsedMs = Math.max(record.timelineOffsetMs || 0, Math.min(record.durationMs, Number(timeMs) || 0));
    if (pause) replayPlayback.paused = true;
    renderReplayFrame(replayPlayback.elapsedMs);
    if (announce) announceReplayStatus('Replay paused at ' + replayTimeLabel(replayPlayback.elapsedMs) + ' of ' + replayTimeLabel(record.durationMs) + '.');
  }

  function toggleReplayPlayback() {
    if (!replayPlayback) return;
    replayPlayback.paused = !replayPlayback.paused;
    updateReplayViewerUi();
    announceReplayStatus(replayPlayback.paused ? 'Replay paused at ' + replayTimeLabel(replayPlayback.elapsedMs) + '.' : 'Replay playing at ' + replayPlayback.speed + ' times speed.');
  }

  function updateReplayPlayback(dt) {
    if (!replayPlayback) return;
    if (!replayPlayback.paused) {
      replayPlayback.elapsedMs += Math.max(0, Math.min(.1, dt)) * 1000 * replayPlayback.speed;
      if (replayPlayback.elapsedMs >= replayPlayback.record.durationMs) {
        replayPlayback.elapsedMs = replayPlayback.record.durationMs;
        if (replayPlayback.cinematic) { finishMatchEndCinematic(); return; }
        replayPlayback.paused = true;
        announceReplayStatus('Replay complete. End of recorded match.');
      }
    }
    renderReplayFrame(replayPlayback.elapsedMs);
  }

  function startMatchEndCinematic(replay, title, subtitle) {
    const record = normalizeReplayRecord(replay);
    if (!record || !record.samples.length) return false;
    clearReplayActors();
    const startMs = Math.max(record.timelineOffsetMs || 0, record.durationMs - 8000);
    const cinematicCamera = record.mode === 'zombies' ? { distance: 8.2, height: 3.8, direction: -1 } : record.mode === 'search-destroy' ? { distance: 7.1, height: 3.2, direction: 1 } : { distance: 6.2, height: 2.8, direction: 1 };
    replayPlayback = { record, elapsedMs: startMs, speed: 1, cameraMode: 'cinematic', paused: false, actors: new Map(), cinematic: true, cinematicStartMs: startMs, cinematicDurationMs: Math.max(1, record.durationMs - startMs), cinematicCameraDistance: cinematicCamera.distance, cinematicCameraHeight: cinematicCamera.height, cinematicOrbitDirection: cinematicCamera.direction };
    player.enabled = false; player.active = false; pauseShown = false; matchActive = false; matchOver = true; running = true;
    $('replay-viewer').classList.remove('visible'); $('match-cinematic-title').textContent = title; $('match-cinematic-subtitle').textContent = subtitle;
    $('ffa-result').classList.remove('visible'); $('match-cinematic').classList.add('visible');
    audioSystem.setScene(record.mode === 'zombies' ? 'zombies' : 'combat');
    audioSystem.play('cinematic-transition', { intensity: .82 });
    renderReplayFrame(startMs);
    $('match-cinematic-skip').focus({ preventScroll: true });
    return true;
  }

  function finishMatchEndCinematic(skipped = false) {
    if (!replayPlayback?.cinematic) return;
    clearReplayActors();
    $('match-cinematic').classList.remove('visible'); $('ffa-result').classList.add('visible');
    if (skipped) $('match-result-announcement').textContent = 'Cinematic skipped. Final match results are ready.';
    running = false; audioSystem.setScene('paused');
    $('ffa-rematch').focus({ preventScroll: true });
  }

  function playReplay(value) {
    const record = normalizeReplayRecord(value);
    if (!record || !record.samples.length) return false;
    returnToMenu();
    activeMode = record.mode;
    if (record.mode === 'zombies') {
      buildZombieArena();
      for (const sector of zombieSectorObjects.values()) { for (const object of sector.props) object.visible = true; if (sector.hazardVisual) Object.values(sector.hazardVisual).forEach(object => { object.visible = true; }); }
      for (const secret of zombieSecretObjects.values()) { secret.cache.visible = true; secret.beacon.visible = true; secret.light.visible = true; }
      for (const objective of zombieObjectiveObjects.values()) { objective.terminal.visible = true; objective.screen.visible = true; objective.ring.visible = true; }
      for (const gate of zombieDoorMeshes.values()) gate.visible = false;
      if (zombieRecoveryObject) for (const object of Object.values(zombieRecoveryObject)) if (object?.isObject3D) object.visible = true;
      if (zombieOperationBoardObject) for (const object of Object.values(zombieOperationBoardObject)) if (object?.isObject3D) object.visible = true;
      if (zombieCampaignArchiveObject) for (const object of Object.values(zombieCampaignArchiveObject)) if (object?.isObject3D) object.visible = true;
    } else buildMapGeometry(record.mapId);
    player.enabled = false; player.active = false; player.keys?.clear?.(); player.velocity?.set?.(0, 0, 0);
    matchActive = false; matchOver = true; pauseShown = false; running = true;
    replayPlayback = { record, elapsedMs: record.timelineOffsetMs || record.samples[0][0], speed: 1, cameraMode: 'first-person', paused: false, actors: new Map() };
    $('menu').classList.remove('active'); $('panel').classList.remove('active');
    $('game-hud').classList.add('visible'); $('ffa-hud').classList.remove('visible'); $('zombies-hud').classList.remove('visible'); $('objective-hud').classList.remove('visible');
    $('match-cinematic').classList.remove('visible');
    $('replay-viewer').classList.add('visible');
    document.body.classList.add('playing');
    audioSystem.setScene(record.mode === 'zombies' ? 'zombies' : 'combat');
    viewport.setGameView(scene, camera, update);
    renderReplayFrame(replayPlayback.elapsedMs);
    $('replay-toggle').focus({ preventScroll: true });
    announceReplayStatus('Replay started. ' + replayTimeLabel(replayPlayback.elapsedMs) + ' of ' + replayTimeLabel(record.durationMs) + '.');
    return true;
  }

  function setTrainingStatusText(id, value) {
    const element = $(id);
    if (element && element.textContent !== value) element.textContent = value;
  }

  function renderTrainingHud(nearest = null) {
    if (!trainingSystem) return;
    const state = trainingSystem.snapshot();
    const lesson = state.activeLesson;
    setTrainingStatusText('training-progress-label', state.completedCount + ' / ' + state.totalLessons + ' COMPLETE');
    setTrainingStatusText('training-lesson-title', lesson ? lesson.name : 'SELECT A TRAINING STATION');
    setTrainingStatusText('training-lesson-instruction', lesson ? lesson.instruction : 'Approach a marked station and press E or X to begin. Completed lessons can be replayed at any time.');
    const trainingProgress = Math.round((lesson ? state.progress : 0) * 100);
    $('training-progress-fill').style.width = trainingProgress + '%';
    $('training-progress-fill').parentElement?.setAttribute('aria-valuenow', String(trainingProgress));
    $('training-progress-fill').parentElement?.setAttribute('aria-valuetext', trainingProgress + ' percent lesson progress');
    setTrainingStatusText('training-station-prompt', lesson ? 'LESSON ACTIVE · FOLLOW THE GUIDANCE ABOVE' : nearest ? 'E / X · ' + (state.completed.includes(nearest.id) ? 'REPLAY ' : 'START ') + nearest.name : 'APPROACH A MARKED STATION TO BEGIN');
  }

  function startTrainingLesson(id) {
    if (!trainingSystem || trainingCompletionShown) return false;
    const state = trainingSystem.startLesson(id, player.position, player.yaw);
    if (!state) return false;
    trainingHudClock = 0;
    renderTrainingHud(trainingSystem.nearestStation(player.position));
    combatFeed.announce('TRAINING LESSON', state.activeLesson.name, 'info', 3.5);
    audioSystem.play('ui-select', { intensity: .7 });
    return true;
  }

  function completeTrainingLesson(result) {
    const station = trainingStations.get(result.lesson.id);
    if (station) { station.screen.material.color.setHex(0x72ffb2); station.screen.material.emissive.setHex(0x2a8c62); station.beacon.material.color.setHex(0x72ffb2); station.light.color.setHex(0x72ffb2); }
    writeSave(trainingSystem.save);
    renderTrainingHud(trainingSystem.nearestStation(player.position));
    combatFeed.announce('LESSON COMPLETE', result.lesson.name + (result.newlyCompleted ? ' · PROGRESS SAVED' : ' · PRACTICE COMPLETE'), 'success', 4);
    audioSystem.play('purchase-confirm', { intensity: .9 });
    if (result.allCompleted && result.newlyCompleted) {
      trainingCompletionShown = true;
      $('training-complete').classList.add('visible');
      $('training-complete-return').focus({ preventScroll: true });
      audioSystem.play('victory-sting');
    }
  }

  function updateTrainingFacility(dt, gameplayInput) {
    if (!trainingSystem || trainingCompletionShown) return;
    if (trainingSystem.activeLesson) {
      if (gameplayInput.pressed.jump) trainingSystem.recordAction('jump');
      if (gameplayInput.pressed.crouch) trainingSystem.recordAction('crouch');
      const objectiveInside = Math.hypot(player.position.x - 10, player.position.z - 10) <= 3.2;
      const result = trainingSystem.update({ position: player.position, yaw: player.yaw, dt, objectiveInside });
      if (result.completed) completeTrainingLesson(result);
    }
    trainingHudClock -= dt;
    if (trainingHudClock <= 0) { trainingHudClock = .12; renderTrainingHud(trainingSystem.nearestStation(player.position)); }
  }

  function update(dt) {
    if (!running) return;
    if (player.enabled && !player.active && !pauseShown) showPause(true);
    if (pauseShown || trainingCompletionShown || zombieAnnexOperationBoardOpen || zombieCampaignArchiveOpen) return;
    if (replayPlayback) { updateReplayPlayback(dt); return; }
    visualClock += dt;
    const gameplayInput = controller.getGameplayInput();
    player.setControllerInput(gameplayInput);
    const effectivePressed = { ...gameplayInput.pressed };
    const effectiveActions = { ...gameplayInput.actions, fire: Boolean(gameplayInput.actions.fire && playerAlive) };
    const nearSearchSite = Boolean(searchDestroy && playerAlive && searchSites.some(site => Math.hypot(player.position.x - site.x, player.position.z - site.z) <= 3.6));
    const nearestTrainingStation = activeMode === 'training' ? trainingSystem?.nearestStation(player.position, 4.5) : null;
    nearestMapDiscovery = playerAlive && activeMode !== 'zombies' && activeMode !== 'training' ? mapDiscoverySystem?.nearest(player.position, 4.2) || null : null;
    updateMapDiscoveryPrompt();
    const nearestZombieBaseInteraction = activeMode === 'zombies' && zombieProgression ? zombieProgression.nearestInteractable(player.position, 5.8) : null;
    const recoveryDistance = Math.hypot(player.position.x + 5.2, player.position.z + 25.2);
    const recoveryReady = zombieSectorBossEncounter.status === 'secured' && recoveryDistance <= 5.8;
    const nextUpgrade = ZOMBIE_ANNEX_UPGRADES.find(item => !zombieAnnexRecovery.upgrades.has(item.id));
    const boardDistance = Math.hypot(player.position.x - 7.2, player.position.z + 25.2);
    const operationBoardReady = zombieSectorBossEncounter.status === 'secured' && boardDistance <= 5.8;
    const recoveryAction = operationBoardReady ? { type: 'annex-operation-board', name: 'OPEN ANNEX OPERATION BOARD', distance: boardDistance }
      : recoveryReady && !zombieSectorBossEncounter.recoveryClaimed ? { type: 'boss-recovery', name: 'RESTORE ANNEX SYSTEMS', reward: 1800, distance: recoveryDistance }
      : recoveryReady && nextUpgrade ? { ...nextUpgrade, type: 'annex-upgrade', distance: recoveryDistance }
      : recoveryReady && !zombieAnnexRecovery.contract.accepted && zombieAnnexRecovery.contract.completed < 3 ? { type: 'annex-contract', name: 'ACCEPT ANNEX RECOVERY CONTRACT', distance: recoveryDistance }
      : recoveryReady && !zombieAnnexMissions.activeId ? { type: 'annex-mission', name: 'ACCEPT NEXT ANNEX MISSION', distance: recoveryDistance } : null;
    const campaignArchiveDistance = Math.hypot(player.position.x, player.position.z + 29.1);
    const campaignArchiveReady = Boolean(zombieProgression?.unlockedDoors.has('north-gate') && campaignArchiveDistance <= 4.8);
    const campaignArchiveAction = campaignArchiveReady ? { type: 'annex-campaign-archive', name: 'OPEN ANNEX CAMPAIGN ARCHIVE', distance: campaignArchiveDistance } : null;
    const nearestZombieInteraction = campaignArchiveAction || recoveryAction || nearestZombieBaseInteraction;
    const controllerInteracting = (activeMode === 'search-destroy' && nearSearchSite && gameplayInput.actions.reload) || (activeMode === 'zombies' && Boolean(nearestZombieInteraction) && gameplayInput.pressed.reload) || (activeMode === 'training' && Boolean(nearestTrainingStation) && gameplayInput.pressed.reload) || (activeMode !== 'zombies' && activeMode !== 'training' && Boolean(nearestMapDiscovery) && gameplayInput.pressed.reload);
    if (controllerInteracting || !playerAlive) effectivePressed.reload = false;
    if (!playerAlive) effectivePressed.switchWeapon = false;
    if (activeMode === 'gun-game') effectivePressed.switchWeapon = false;
    const weaponState = weaponSystem.update(dt, {
      actions: effectiveActions,
      pressed: effectivePressed,
      fire: mouseFire && playerAlive,
      aim: mouseAim,
      reloadPressed: keyboardReload && playerAlive,
      switchWeaponPressed: activeMode === 'gun-game' || !playerAlive ? false : keyboardSwitch,
    });
    keyboardReload = false;
    keyboardSwitch = false;
    if (playerAlive && (effectivePressed.tactical || keyboardTactical)) useTacticalEquipment();
    if (playerAlive && (effectivePressed.lethal || keyboardLethal)) useLethalEquipment();
    if (activeMode === 'training') updateTrainingFacility(dt, gameplayInput);
    updateWeatherVisuals(dt);
    updateEnvironmentalDebris(dt);
    if (playerAlive && activeMode !== 'zombies' && activeMode !== 'training' && (keyboardInteract || controllerInteracting) && nearestMapDiscovery) collectMapDiscovery(nearestMapDiscovery.id);
    if (playerAlive && activeMode === 'zombies' && (keyboardInteract || controllerInteracting)) interactZombieProgression(nearestZombieInteraction);
    if (playerAlive && activeMode === 'training' && (keyboardInteract || controllerInteracting) && nearestTrainingStation) startTrainingLesson(nearestTrainingStation.id);
    keyboardInteract = false;
    keyboardTactical = false;
    keyboardLethal = false;
    world.advance(dt);
    weaponViewModel.update(dt, weaponState, Math.hypot(player.velocity.x, player.velocity.z));
    const groundedNow = Boolean(player.grounded);
    const horizontalSpeed = Math.hypot(player.velocity.x, player.velocity.z);
    if (playerAlive && wasGrounded && !groundedNow && player.velocity.y > .8) audioSystem.play('jump', { intensity: .78 });
    if (playerAlive && !wasGrounded && groundedNow && horizontalSpeed > .5) audioSystem.play('landing', { intensity: Math.min(1.25, .65 + horizontalSpeed / 12) });
    if (playerAlive && groundedNow && horizontalSpeed > 1.15) {
      footstepTimer -= dt;
      if (footstepTimer <= 0) {
        audioSystem.play('footstep', { intensity: Math.min(1.25, .65 + horizontalSpeed / 10) });
        footstepTimer = horizontalSpeed > 6 ? .29 : .43;
      }
    } else footstepTimer = 0;
    wasGrounded = groundedNow;
    updateEquipmentEffects(dt);
    if (activeMode === 'zombies' && matchActive) {
      resolvePlayerShot();
      updateZombies(dt);
    } else if ((activeMode === 'ffa' || activeMode === 'tdm' || activeMode === 'search-destroy' || activeMode === 'gun-game' || OBJECTIVE_DEFINITIONS[activeMode]) && matchActive) {
      resolvePlayerShot();
      updateCombatMode(dt, gameplayInput);
    }
    if (matchActive) replayRecorder.update(dt, collectReplayActors());
    combatFeed.update(dt);
    hudClock += dt;
    if (hudClock > 0.12) {
      hudClock = 0;
      renderWeaponHud(weaponState);
      const position = player.position;
      const velocity = player.velocity;
      $('range-readout').textContent = `${activeMap.name} · X ${position.x.toFixed(1)} / Z ${position.z.toFixed(1)} · ${Math.round(Math.hypot(velocity.x, velocity.z) * 10) / 10} M/S`;
    }
  }

  function enter(mode = 'training', mapId = 'training', modifierId = 'standard') {
    player.setKeyboardBindings(getKeyboardBindings());
    const requestedMode = mode === 'zombies' ? 'zombies' : mode;
    const nextMap = getMapDefinition(mapId);
    if (requestedMode === 'zombies') {
      playerSpawn.set(0, .08, 18);
    } else {
      if (zombieArenaBuilt || nextMap.id !== activeMap.id) {
        buildMapGeometry(nextMap.id);
        zombieArenaBuilt = false;
      }
      playerSpawn.set(activeMap.blueSpawn.x, activeMap.blueSpawn.y, activeMap.blueSpawn.z);
      searchSites = activeMap.searchSites.map(site => ({ ...site }));
      enemySpawns = activeMap.rivals.slice(0, 5);
      player.position.copy(playerSpawn); player.velocity.set(0, 0, 0); player.grounded = true;
    }
    activeMode = ['zombies', 'ffa', 'tdm', 'search-destroy', 'gun-game'].includes(requestedMode) || OBJECTIVE_DEFINITIONS[requestedMode] ? requestedMode : 'training';
    buildWeatherVisuals(activeMode === 'zombies' ? 'blacksite' : activeMap.id);
    trainingCompletionShown = false;
    if (activeMode === 'training') {
      trainingSystem = new TrainingFacilitySystem(loadSave());
      $('training-hud').classList.add('visible'); $('training-complete').classList.remove('visible');
      for (const id of trainingSystem.snapshot().completed) { const station = trainingStations.get(id); if (station) { station.screen.material.color.setHex(0x72ffb2); station.beacon.material.color.setHex(0x72ffb2); station.light.color.setHex(0x72ffb2); } }
      renderTrainingHud(trainingSystem.nearestStation(player.position));
    } else { trainingSystem = null; $('training-hud').classList.remove('visible'); $('training-complete').classList.remove('visible'); }
    const modeLabels = { training:'TRAINING RANGE', ffa:'FREE-FOR-ALL', tdm:'TEAM DEATHMATCH', domination:'DOMINATION', hardpoint:'HARDPOINT', 'kill-confirmed':'KILL CONFIRMED', 'king-of-hill':'KING OF THE HILL', 'search-destroy':'SEARCH & DESTROY', 'gun-game':'GUN GAME', zombies:'ZOMBIES SURVIVAL' };
    const selectedOperator = getSelectedOperator();
    $('match-context').textContent = (modeLabels[activeMode] || 'TRAINING RANGE') + ' · ' + selectedOperator.name;
    combatFeed.clear();
    combatFeed.announce(modeLabels[activeMode] || 'TRAINING RANGE', activeMode === 'zombies' ? 'SURVIVE THE QUARANTINE WAVES' : 'DEPLOYMENT READY', 'neutral', 2.5);
    attachAudioCueCaptions();
    audioSystem.setScene(activeMode === 'zombies' ? 'zombies' : 'combat');
    footstepTimer = 0;
    wasGrounded = Boolean(player.grounded);
    weaponSystem.syncSavedConfiguration(true);
    equippedLoadout = getActiveLoadout();
    weaponSystem.setLoadout(equippedLoadout);
    player.walkSpeed = basePlayerSpeed * (hasPerk('mobility', equippedLoadout) ? 1.1 : 1);
    player.runSpeed = basePlayerRunSpeed * (hasPerk('mobility', equippedLoadout) ? 1.1 : 1);
    if (activeMode === 'zombies') startZombiesMatch(modifierId);
    else if (activeMode === 'ffa' || activeMode === 'tdm' || activeMode === 'search-destroy' || activeMode === 'gun-game' || OBJECTIVE_DEFINITIONS[activeMode]) startCombatMatch();
    else { clearZombies(); matchActive = false; matchOver = false; objectiveSystem = null; searchDestroy = null; gunGame = null; objectiveMarkerGroup.visible = false; playerAlive = true; playerHealth = 100; playerSpawn.set(activeMap.blueSpawn.x, activeMap.blueSpawn.y, activeMap.blueSpawn.z); player.position.copy(playerSpawn); player.velocity.set(0, 0, 0); player.grounded = true; player.yaw = 0; player.pitch = 0; camera.rotation.set(0, 0, 0); $('ffa-hud').classList.remove('visible'); $('ffa-hud').classList.remove('team-mode'); $('objective-hud').classList.remove('visible'); $('zombies-hud').classList.remove('visible'); $('ffa-result').classList.remove('visible'); }
    createDestructibleProps();
    renderWeaponHud();
    renderEquipmentHud();
    weaponViewModel.setVisible(true);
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
    detachAudioCueCaptions();
    replayRecorder.cancel();
    clearReplayActors();
    resetEquipmentCharges();
    clearZombies();
    running = false;
    matchActive = false;
    matchOver = false;
    aiSystem?.dispose();
    aiSystem = null;
    for (const enemy of enemies.values()) disposeEnemyModel(enemy.group);
    enemies.clear();
    respawnTimers.clear();
    pendingPlayerShot = null;
    $('ffa-hud').classList.remove('visible');
    $('objective-hud').classList.remove('visible');
    $('zombies-hud').classList.remove('visible');
    $('zombies-operation-board').classList.remove('visible'); zombieAnnexOperationBoardOpen = false;
    $('ffa-result').classList.remove('visible'); $('match-cinematic').classList.remove('visible');
    $('training-hud').classList.remove('visible'); $('training-complete').classList.remove('visible'); trainingCompletionShown = false; trainingSystem = null; clearWeatherVisuals(); clearEnvironmentalDestruction();
    for (const mesh of objectiveTagMeshes.values()) { scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); }
    objectiveTagMeshes.clear(); objectiveSystem = null; searchDestroy = null; gunGame = null; objectiveMarkerGroup.visible = false;
    player.stop();
    weaponViewModel.setVisible(false);
    mouseFire = false; mouseAim = false; keyboardReload = false; keyboardSwitch = false;
    showPause(false);
    hud.classList.remove('visible');
    document.body.classList.remove('playing');
    viewport.showMenu();
    audioSystem.setScene('menu');
    onReturn?.();
  }

  function updatePrompts() {
    const gamepadActive = controller.connected && controller.inputSource === 'controller';
    $('control-prompts').innerHTML = gamepadActive
      ? '<span>LEFT STICK <em>MOVE</em></span><span>RIGHT STICK <em>LOOK</em></span><span>L3 <em>SPRINT</em></span><span>A <em>JUMP</em></span><span>B <em>CROUCH</em></span><span>RT <em>FIRE</em></span><span>LT <em>AIM</em></span><span>X <em>RELOAD / INTERACT</em></span><span>Y <em>SWITCH</em></span><span>LB <em>TACTICAL</em></span><span>RB <em>LETHAL</em></span><span>MENU <em>PAUSE</em></span>'
      : '<span>W A S D <em>MOVE</em></span><span>MOUSE <em>LOOK</em></span><span>SHIFT <em>SPRINT</em></span><span>SPACE <em>JUMP</em></span><span>CTRL <em>CROUCH</em></span><span>LEFT CLICK <em>FIRE</em></span><span>RIGHT CLICK <em>AIM</em></span><span>R / E <em>RELOAD / INTERACT</em></span><span>Q <em>SWITCH</em></span><span>G <em>TACTICAL</em></span><span>F <em>LETHAL</em></span><span>ESC <em>PAUSE</em></span>';
    $('training-control-guide').textContent = gamepadActive
      ? 'MOVE: LEFT STICK · LOOK: RIGHT STICK · SPRINT: L3 · JUMP: A · CROUCH: B · INTERACT / RELOAD: X · PAUSE: MENU'
      : 'MOVE: WASD · LOOK: MOUSE · SPRINT: SHIFT · JUMP: SPACE · CROUCH: CTRL · INTERACT: E · RELOAD: R · PAUSE: ESC';
  }
  controller.on('connection', event => {
    updatePrompts();
    if (running && !event.connected) combatFeed.announce('CONTROLLER DISCONNECTED', 'Keyboard and mouse controls are active. Controller input has been cleared.', 'warning', 4);
    else if (running && event.connected) combatFeed.announce('CONTROLLER CONNECTED', 'Controller input is available.', 'info', 3);
  });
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
    if (!running || matchOver) return;
    if (pauseShown) resume();
    else showPause(true);
  });
  controller.on('buttonpress', ({ action }) => {
    if (!running || !pauseShown) return;
    if (action === 'jump') pauseButtons[pauseFocus].click();
    if (action === 'crouch') exitActiveMatch();
  });

  const operationOptions = $('zombies-operation-options');
  operationOptions.addEventListener('click', event => {
    const chainButton = event.target.closest('[data-annex-chain-start]');
    if (chainButton) { startAnnexOperationChain(); return; }
    const choice = event.target.closest('[data-annex-variant]');
    if (choice) launchAnnexOperationVariant(choice.dataset.annexVariant);
  });
  $('zombies-operation-chain').addEventListener('click', event => {
    if (event.target.closest('[data-annex-chain-start]')) startAnnexOperationChain();
  });
  $('zombies-event-contracts').addEventListener('click', event => {
    const button = event.target.closest('[data-annex-contract]');
    if (button) startAnnexEventContract(button.dataset.annexContract);
  });
  $('zombies-tactical-operations').addEventListener('click', event => {
    const button = event.target.closest('[data-annex-operation]');
    if (button) startAnnexTacticalOperation(button.dataset.annexOperation);
  });
  function closeAnnexOperationBoard() {
    zombieAnnexOperationBoardOpen = false;
    $('zombies-operation-board').classList.remove('visible');
    canvas.focus();
  }
  $('zombies-operation-close').onclick = closeAnnexOperationBoard;
  $('training-complete-return').onclick = returnToMenu;
  $('match-cinematic-skip').onclick = () => finishMatchEndCinematic(true);
  $('replay-toggle').onclick = toggleReplayPlayback;
  $('replay-restart').onclick = () => { if (!replayPlayback) return; replayPlayback.elapsedMs = replayPlayback.record.timelineOffsetMs || 0; replayPlayback.paused = false; renderReplayFrame(replayPlayback.elapsedMs); announceReplayStatus('Replay restarted from the beginning.'); };
  $('replay-exit').onclick = returnToMenu;
  $('replay-timeline').addEventListener('focus', () => { if (replayPlayback && !replayPlayback.paused) { replayPlayback.paused = true; updateReplayViewerUi(); announceReplayStatus('Replay paused at ' + replayTimeLabel(replayPlayback.elapsedMs) + ' for timeline navigation.'); } });
  $('replay-timeline').addEventListener('input', event => seekReplay(Number(event.target.value), true, false));
  $('replay-timeline').addEventListener('change', () => { if (replayPlayback) announceReplayStatus('Replay paused at ' + replayTimeLabel(replayPlayback.elapsedMs) + '.'); });
  $('replay-speed').addEventListener('change', event => { if (replayPlayback) { replayPlayback.speed = Math.max(.25, Math.min(4, Number(event.target.value) || 1)); updateReplayViewerUi(); announceReplayStatus('Replay speed set to ' + replayPlayback.speed + ' times.'); } });
  $('replay-camera').addEventListener('change', event => { if (replayPlayback) { replayPlayback.cameraMode = event.target.value; renderReplayFrame(replayPlayback.elapsedMs); announceReplayStatus('Replay camera: ' + event.target.options[event.target.selectedIndex].text + '.'); } });
  controller.on('navigate', delta => { if (replayPlayback) seekReplay(replayPlayback.elapsedMs + delta * 5000, true); });
  controller.on('buttonpress', ({ action }) => { if (!replayPlayback) return; if (replayPlayback.cinematic) { if (action === 'jump' || action === 'crouch') finishMatchEndCinematic(true); return; } if (action === 'jump') toggleReplayPlayback(); if (action === 'crouch') returnToMenu(); });
  addEventListener('keydown', event => {
    if (!replayPlayback) return;
    if (replayPlayback.cinematic) { if (event.key === 'Escape' || event.code === 'Space' || event.key === 'Enter') { event.preventDefault(); finishMatchEndCinematic(true); } return; }
    if (event.key === 'Escape') { event.preventDefault(); returnToMenu(); return; }
    if (event.target?.closest?.('input,select,button')) return;
    if (event.code === 'Space') { event.preventDefault(); toggleReplayPlayback(); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); seekReplay(replayPlayback.elapsedMs - 5000, true); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); seekReplay(replayPlayback.elapsedMs + 5000, true); }
  });
    $('zombies-campaign-archive-close').onclick = closeAnnexCampaignArchive;
  addEventListener('keydown', event => {
    if (!zombieCampaignArchiveOpen) return;
    if (event.key === 'Escape') { event.preventDefault(); closeAnnexCampaignArchive(); return; }
    if (event.key !== 'Tab') return;
    const focusable = [...$('zombies-campaign-archive').querySelectorAll('button:not([disabled])')];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  controller.on('navigate', delta => { if (!zombieCampaignArchiveOpen) return; const buttons = [...$('zombies-campaign-archive-tabs').querySelectorAll('button')]; if (!buttons.length) return; const current = Math.max(0, buttons.indexOf(document.activeElement)); buttons[(current + delta + buttons.length) % buttons.length].focus({ preventScroll: true }); });
  controller.on('buttonpress', ({ action }) => { if (!zombieCampaignArchiveOpen) return; if (action === 'jump') document.activeElement?.click?.(); if (action === 'crouch') closeAnnexCampaignArchive(); });
  addEventListener('keydown', event => {
    if (zombieAnnexOperationBoardOpen && event.key === 'Escape') {
      event.preventDefault();
      closeAnnexOperationBoard();
    }
  });
  controller.on('navigate', delta => {
    if (!zombieAnnexOperationBoardOpen) return;
    const buttons = [...$('zombies-operation-board').querySelectorAll('button:not(:disabled)')];
    if (!buttons.length) return;
    const current = Math.max(0, buttons.indexOf(document.activeElement));
    buttons[(current + delta + buttons.length) % buttons.length].focus({ preventScroll: true });
  });
  controller.on('buttonpress', ({ action }) => {
    if (!zombieAnnexOperationBoardOpen) return;
    if (action === 'jump') document.activeElement?.click?.();
    if (action === 'crouch') closeAnnexOperationBoard();
  });
  $('resume-range').onclick = resume;
  $('exit-range').onclick = exitActiveMatch;
  $('ffa-rematch').onclick = () => enter(activeMode, activeMode === 'zombies' ? 'blacksite' : activeMap.id, zombieMatchModifier.id);
  $('ffa-menu').onclick = returnToMenu;
  controller.on('navigate', delta => {
    if (!$('ffa-result').classList.contains('visible')) return;
    resultFocus = (resultFocus + delta + 2) % 2;
    [$('ffa-rematch'), $('ffa-menu')][resultFocus].focus({ preventScroll: true });
  });
  controller.on('buttonpress', ({ action }) => {
    if (!$('ffa-result').classList.contains('visible')) return;
    if (action === 'jump') [$('ffa-rematch'), $('ffa-menu')][resultFocus].click();
    if (action === 'crouch') $('ffa-menu').click();
  });
  return { enter, returnToMenu, playReplay, player, world, weaponSystem, aiSystem: () => aiSystem };
}
