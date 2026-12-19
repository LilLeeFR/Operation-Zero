// Fictional game-only weapon state and action architecture.
import { getWeaponBuild } from './gunsmith.js';
import { loadSave } from './saves.js';
import { getActiveLoadout } from './loadout-system.js';
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const ADDITIONAL_WEAPON_CATALOG = Object.freeze([
  { id: 'helix-repeater', name: 'HELIX REPEATER', className: 'ENERGY CARBINE', magazineSize: 28, startingReserve: 112, fireInterval: 0.1, reloadDuration: 1.55, aimFov: 60 },
  { id: 'prism-smg', name: 'PRISM SMG', className: 'PULSE SMG', magazineSize: 36, startingReserve: 144, fireInterval: 0.075, reloadDuration: 2, aimFov: 68 },
  { id: 'nova-burst', name: 'NOVA BURST', className: 'BURST RIFLE', magazineSize: 21, startingReserve: 84, fireInterval: 0.18, reloadDuration: 1.75, aimFov: 60 },
  { id: 'ion-scatter', name: 'ION SCATTER', className: 'ENERGY SCATTERGUN', magazineSize: 8, startingReserve: 40, fireInterval: 0.58, reloadDuration: 2.2, aimFov: 72 },
  { id: 'rift-dmr', name: 'RIFT DMR', className: 'PRECISION RIFLE', magazineSize: 12, startingReserve: 60, fireInterval: 0.43, reloadDuration: 1.8, aimFov: 54 },
  { id: 'eclipse-rail', name: 'ECLIPSE RAIL', className: 'RAIL RIFLE', magazineSize: 6, startingReserve: 30, fireInterval: 0.78, reloadDuration: 2.3, aimFov: 48 },
  { id: 'solstice-carbine', name: 'SOLSTICE CARBINE', className: 'ENERGY RIFLE', magazineSize: 30, startingReserve: 120, fireInterval: 0.11, reloadDuration: 1.7, aimFov: 62 },
  { id: 'vortex-smg', name: 'VORTEX SMG', className: 'PULSE SMG', magazineSize: 32, startingReserve: 128, fireInterval: 0.09, reloadDuration: 1.95, aimFov: 66 },
  { id: 'aegis-burst', name: 'AEGIS BURST', className: 'BURST RIFLE', magazineSize: 24, startingReserve: 96, fireInterval: 0.2, reloadDuration: 1.85, aimFov: 59 },
  { id: 'comet-dmr', name: 'COMET DMR', className: 'PRECISION RIFLE', magazineSize: 10, startingReserve: 50, fireInterval: 0.46, reloadDuration: 1.65, aimFov: 52 },
  { id: 'titan-cannon', name: 'TITAN CANNON', className: 'SUPPORT ENERGY CANNON', magazineSize: 40, startingReserve: 120, fireInterval: 0.14, reloadDuration: 2.5, aimFov: 70 },
  { id: 'lumen-beam', name: 'LUMEN BEAM', className: 'BEAM RIFLE', magazineSize: 18, startingReserve: 90, fireInterval: 0.13, reloadDuration: 2, aimFov: 58 },
  { id: 'spectre-carbine', name: 'SPECTRE CARBINE', className: 'ENERGY RIFLE', magazineSize: 27, startingReserve: 108, fireInterval: 0.105, reloadDuration: 1.7, aimFov: 61 },
  { id: 'cascade-smg', name: 'CASCADE SMG', className: 'PULSE SMG', magazineSize: 34, startingReserve: 136, fireInterval: 0.08, reloadDuration: 2.05, aimFov: 67 },
  { id: 'quasar-burst', name: 'QUASAR BURST', className: 'BURST RIFLE', magazineSize: 15, startingReserve: 75, fireInterval: 0.17, reloadDuration: 1.9, aimFov: 56 },
  { id: 'monarch-dmr', name: 'MONARCH DMR', className: 'PRECISION RIFLE', magazineSize: 14, startingReserve: 70, fireInterval: 0.42, reloadDuration: 1.85, aimFov: 53 },
  { id: 'palisade-rail', name: 'PALISADE RAIL', className: 'RAIL RIFLE', magazineSize: 4, startingReserve: 24, fireInterval: 0.9, reloadDuration: 2.4, aimFov: 46 },
  { id: 'ember-carbine', name: 'EMBER CARBINE', className: 'ENERGY RIFLE', magazineSize: 25, startingReserve: 100, fireInterval: 0.12, reloadDuration: 1.6, aimFov: 63 },
  { id: 'cyclone-smg', name: 'CYCLONE SMG', className: 'PULSE SMG', magazineSize: 38, startingReserve: 152, fireInterval: 0.07, reloadDuration: 2.15, aimFov: 69 },
  { id: 'zenith-burst', name: 'ZENITH BURST', className: 'BURST RIFLE', magazineSize: 20, startingReserve: 80, fireInterval: 0.16, reloadDuration: 1.75, aimFov: 57 },
  { id: 'atlas-dmr', name: 'ATLAS DMR', className: 'PRECISION RIFLE', magazineSize: 11, startingReserve: 55, fireInterval: 0.45, reloadDuration: 1.7, aimFov: 50 },
  { id: 'aurora-cannon', name: 'AURORA CANNON', className: 'SUPPORT ENERGY CANNON', magazineSize: 32, startingReserve: 96, fireInterval: 0.19, reloadDuration: 2.3, aimFov: 68 },
  { id: 'pulse-lance', name: 'PULSE LANCE', className: 'BEAM RIFLE', magazineSize: 16, startingReserve: 80, fireInterval: 0.2, reloadDuration: 1.8, aimFov: 52 },
  { id: 'tempest-carbine', name: 'TEMPEST CARBINE', className: 'ENERGY RIFLE', magazineSize: 29, startingReserve: 116, fireInterval: 0.095, reloadDuration: 1.75, aimFov: 60 },
  { id: 'glacier-smg', name: 'GLACIER SMG', className: 'PULSE SMG', magazineSize: 30, startingReserve: 150, fireInterval: 0.082, reloadDuration: 2, aimFov: 65 },
  { id: 'solar-burst', name: 'SOLAR BURST', className: 'BURST RIFLE', magazineSize: 24, startingReserve: 96, fireInterval: 0.21, reloadDuration: 1.9, aimFov: 58 },
  { id: 'oracle-dmr', name: 'ORACLE DMR', className: 'PRECISION RIFLE', magazineSize: 8, startingReserve: 48, fireInterval: 0.5, reloadDuration: 1.6, aimFov: 49 },
  { id: 'bastion-rail', name: 'BASTION RAIL', className: 'RAIL RIFLE', magazineSize: 7, startingReserve: 35, fireInterval: 0.74, reloadDuration: 2.2, aimFov: 47 },
  { id: 'wildfire-carbine', name: 'WILDFIRE CARBINE', className: 'ENERGY RIFLE', magazineSize: 33, startingReserve: 132, fireInterval: 0.105, reloadDuration: 1.9, aimFov: 64 },
  { id: 'mirage-smg', name: 'MIRAGE SMG', className: 'PULSE SMG', magazineSize: 28, startingReserve: 140, fireInterval: 0.072, reloadDuration: 1.85, aimFov: 66 },
  { id: 'falcon-burst', name: 'FALCON BURST', className: 'BURST RIFLE', magazineSize: 18, startingReserve: 90, fireInterval: 0.155, reloadDuration: 1.7, aimFov: 55 },
  { id: 'horizon-dmr', name: 'HORIZON DMR', className: 'PRECISION RIFLE', magazineSize: 13, startingReserve: 65, fireInterval: 0.4, reloadDuration: 1.75, aimFov: 51 },
  { id: 'nova-cannon', name: 'NOVA CANNON', className: 'SUPPORT ENERGY CANNON', magazineSize: 20, startingReserve: 80, fireInterval: 0.26, reloadDuration: 2.4, aimFov: 70 },
  { id: 'starlight-beam', name: 'STARLIGHT BEAM', className: 'BEAM RIFLE', magazineSize: 22, startingReserve: 110, fireInterval: 0.15, reloadDuration: 2.1, aimFov: 59 },
  { id: 'nightfall-carbine', name: 'NIGHTFALL CARBINE', className: 'ENERGY RIFLE', magazineSize: 26, startingReserve: 104, fireInterval: 0.11, reloadDuration: 1.65, aimFov: 62 },
  { id: 'ranger-smg', name: 'RANGER SMG', className: 'PULSE SMG', magazineSize: 35, startingReserve: 140, fireInterval: 0.085, reloadDuration: 2, aimFov: 67 },
  { id: 'apex-burst', name: 'APEX BURST', className: 'BURST RIFLE', magazineSize: 16, startingReserve: 80, fireInterval: 0.14, reloadDuration: 1.9, aimFov: 54 },
].map(item => Object.freeze(item)));

export const WEAPON_CATALOG = Object.freeze([
  Object.freeze({ id: 'arc-carbine', name: 'ARC CARBINE', className: 'ENERGY RIFLE', magazineSize: 24, startingReserve: 96, fireInterval: 0.115, reloadDuration: 1.65, aimFov: 62 }),
  Object.freeze({ id: 'ion-sidearm', name: 'ION SIDEARM', className: 'ENERGY SIDEARM', magazineSize: 12, startingReserve: 48, fireInterval: 0.24, reloadDuration: 1.25, aimFov: 68 }),
  Object.freeze({ id: 'vanguard-burst', name: 'VANGUARD BURST', className: 'BURST RIFLE', magazineSize: 18, startingReserve: 72, fireInterval: 0.19, reloadDuration: 1.8, aimFov: 60 }),
  Object.freeze({ id: 'vector-pulse', name: 'VECTOR PULSE', className: 'PULSE SMG', magazineSize: 30, startingReserve: 120, fireInterval: 0.085, reloadDuration: 1.9, aimFov: 66 }),
  Object.freeze({ id: 'breaker-shot', name: 'BREAKER SHOT', className: 'ENERGY SCATTERGUN', magazineSize: 6, startingReserve: 30, fireInterval: 0.62, reloadDuration: 2.1, aimFov: 72 }),
  Object.freeze({ id: 'longwatch-dmr', name: 'LONGWATCH DMR', className: 'PRECISION RIFLE', magazineSize: 10, startingReserve: 50, fireInterval: 0.48, reloadDuration: 1.7, aimFov: 54 }),
  Object.freeze({ id: 'sentinel-rail', name: 'SENTINEL RAIL', className: 'RAIL RIFLE', magazineSize: 5, startingReserve: 25, fireInterval: 0.82, reloadDuration: 2.25, aimFov: 48 }),
  Object.freeze({ id: 'closeout-blade', name: 'CLOSEOUT BLADE', className: 'MELEE', magazineSize: 1, startingReserve: 0, fireInterval: 0.75, reloadDuration: 0.1, aimFov: 76 }),
  ...ADDITIONAL_WEAPON_CATALOG,
]);

export class WeaponSystem {
  constructor({ catalog = WEAPON_CATALOG, onEvent = () => {} } = {}) {
    if (!Array.isArray(catalog) || !catalog.length) throw new Error('WeaponSystem requires at least one weapon definition.');
    this.catalog = catalog.map(item => ({ ...item }));
    const loadout = getActiveLoadout();
    const saveSnapshot = loadSave();
    this.activePerks = [...(loadout.perks || [])];
    this.loadoutWeaponIds = [loadout.primary, loadout.secondary].filter((id,index,array) => this.catalog.some(item=>item.id===id) && array.indexOf(id)===index);
    this.states = new Map(this.catalog.map(item => {
      const build = getWeaponBuild(item.id, saveSnapshot);
      const stats = this.getConfiguredStats(item, build);
      return [item.id, { magazine: stats.magazineSize, reserve: stats.startingReserve }];
    }));
    this.buildSignatures = new Map(this.catalog.map(item => [item.id, JSON.stringify(getWeaponBuild(item.id, saveSnapshot))]));
    const equippedIndex = this.catalog.findIndex(item => item.id === (loadout.primary || 'arc-carbine'));
    this.index = equippedIndex >= 0 ? equippedIndex : 0; this.cooldown = 0; this.reloadRemaining = 0; this.aiming = false;
    this.onEvent = onEvent; this.disposed = false;
  }
  get definition() { return this.catalog[this.index]; }
  get build() { return getWeaponBuild(this.definition.id); }
  getConfiguredStats(definition, build = getWeaponBuild(definition.id)) {
    return {
      magazineSize: definition.magazineSize + (build.cell === 'expanded' ? 6 : 0),
      startingReserve: definition.startingReserve,
      fireInterval: definition.fireInterval * (build.module === 'pulse' ? 0.92 : 1),
      reloadDuration: definition.reloadDuration * (build.module === 'cycle' ? 0.85 : 1) * (this.activePerks.includes('quick-hands') ? 0.8 : 1),
      aimFov: build.optic === 'flux' ? definition.aimFov - 4 : definition.aimFov,
    };
  }
  get configured() { return this.getConfiguredStats(this.definition); }
  get state() { return this.states.get(this.definition.id); }
  get busy() { return this.reloadRemaining > 0; }
  snapshot() {
    const stats = this.configured;
    return { id: this.definition.id, name: this.definition.name, className: this.definition.className,
      build: this.build, magazine: this.state.magazine, magazineSize: stats.magazineSize, reserve: this.state.reserve, aimFov: stats.aimFov,
      aiming: this.aiming, reloading: this.busy,
      reloadProgress: this.busy ? 1 - this.reloadRemaining / stats.reloadDuration : 0 };
  }
  emit(type, detail = {}) { this.onEvent({ type, ...detail, weapon: this.snapshot() }); }
  syncSavedConfiguration(force = false) {
    if (force) { this.reloadRemaining = 0; this.cooldown = 0; this.aiming = false; }
    const loadout = getActiveLoadout();
    this.activePerks = [...(loadout.perks || [])];
    this.loadoutWeaponIds = [loadout.primary, loadout.secondary].filter((id,index,array) => this.catalog.some(item=>item.id===id) && array.indexOf(id)===index);
    const equippedId = loadout.primary;
    const equippedIndex = this.catalog.findIndex(item => item.id === equippedId);
    if (equippedIndex >= 0 && equippedIndex !== this.index && (force || !this.busy)) this.index = equippedIndex;
    const id = this.definition.id;
    const signature = JSON.stringify(getWeaponBuild(id));
    if (this.buildSignatures.get(id) !== signature) {
      const state = this.state;
      state.magazine = Math.min(state.magazine, this.configured.magazineSize);
      this.buildSignatures.set(id, signature);
    }
  }
  switchWeapon(direction = 1) {
    if (this.busy || this.loadoutWeaponIds.length < 2) return false;
    const currentId = this.definition.id;
    const currentSlot = this.loadoutWeaponIds.indexOf(currentId);
    const nextSlot = currentSlot < 0 ? 0 : (currentSlot + (direction < 0 ? -1 : 1) + this.loadoutWeaponIds.length) % this.loadoutWeaponIds.length;
    return this.selectWeapon(this.loadoutWeaponIds[nextSlot]);
  }
  setLoadout(loadout = getActiveLoadout()) {
    const ids = [loadout.primary, loadout.secondary].filter((id,index,array) => this.catalog.some(item=>item.id===id) && array.indexOf(id)===index);
    if (!ids.length) return false;
    this.loadoutWeaponIds = ids;
    this.activePerks = [...(loadout.perks || [])];
    return this.selectWeapon(ids[0]);
  }
  addReserve(amount = 8) {
    const stats = this.configured;
    const cap = Math.max(stats.startingReserve, 1) * 2;
    const before = this.state.reserve;
    this.state.reserve = Math.min(cap, this.state.reserve + Math.max(0, Math.floor(amount)));
    const gained = this.state.reserve - before;
    if (gained) this.emit('ammo-pickup', { gained });
    return gained;
  }
  selectWeapon(weaponId, { resetAmmo = false } = {}) {
    const index = this.catalog.findIndex(item => item.id === weaponId);
    if (index < 0) return false;
    this.index = index;
    this.reloadRemaining = 0;
    this.cooldown = 0;
    this.aiming = false;
    if (resetAmmo) {
      const stats = this.configured;
      this.state.magazine = stats.magazineSize;
      this.state.reserve = stats.startingReserve;
    }
    this.emit('switch');
    return true;
  }
  startReload() {
    if (this.busy || this.state.magazine >= this.configured.magazineSize || this.state.reserve <= 0) return false;
    this.reloadRemaining = this.configured.reloadDuration; this.aiming = false; this.emit('reload-start'); return true;
  }
  fire() {
    if (this.busy || this.cooldown > 0) return false;
    if (this.state.magazine <= 0) { this.emit('empty'); return false; }
    if (this.definition.id !== 'closeout-blade') this.state.magazine -= 1;
    this.cooldown = this.configured.fireInterval; this.emit('fire'); return true;
  }
  update(deltaSeconds, input = {}) {
    if (this.disposed) return this.snapshot();
    const dt = clamp(Number(deltaSeconds) || 0, 0, 0.1);
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.reloadRemaining > 0) {
      this.reloadRemaining = Math.max(0, this.reloadRemaining - dt);
      if (this.reloadRemaining === 0) {
        const loaded = Math.min(this.configured.magazineSize - this.state.magazine, this.state.reserve);
        this.state.magazine += loaded; this.state.reserve -= loaded; this.emit('reload-complete', { loaded });
      }
    }
    const actions = input.actions || {}, pressed = input.pressed || {};
    if (pressed.switchWeapon || input.switchWeaponPressed) this.switchWeapon();
    if (pressed.reload || input.reloadPressed) this.startReload();
    this.aiming = Boolean(actions.aim || input.aim);
    if (actions.fire || input.fire) this.fire();
    return this.snapshot();
  }
  dispose() { this.disposed = true; this.aiming = false; this.reloadRemaining = 0; }
}
