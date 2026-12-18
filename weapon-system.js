// Fictional game-only weapon state and action architecture.
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export const WEAPON_CATALOG = Object.freeze([
  Object.freeze({ id: 'arc-carbine', name: 'ARC CARBINE', className: 'ENERGY RIFLE', magazineSize: 24, startingReserve: 96, fireInterval: 0.115, reloadDuration: 1.65, aimFov: 62 }),
  Object.freeze({ id: 'ion-sidearm', name: 'ION SIDEARM', className: 'ENERGY SIDEARM', magazineSize: 12, startingReserve: 48, fireInterval: 0.24, reloadDuration: 1.25, aimFov: 68 }),
]);

export class WeaponSystem {
  constructor({ catalog = WEAPON_CATALOG, onEvent = () => {} } = {}) {
    if (!Array.isArray(catalog) || !catalog.length) throw new Error('WeaponSystem requires at least one weapon definition.');
    this.catalog = catalog.map(item => ({ ...item }));
    this.states = new Map(this.catalog.map(item => [item.id, { magazine: item.magazineSize, reserve: item.startingReserve }]));
    this.index = 0; this.cooldown = 0; this.reloadRemaining = 0; this.aiming = false;
    this.onEvent = onEvent; this.disposed = false;
  }
  get definition() { return this.catalog[this.index]; }
  get state() { return this.states.get(this.definition.id); }
  get busy() { return this.reloadRemaining > 0; }
  snapshot() {
    return { id: this.definition.id, name: this.definition.name, className: this.definition.className,
      magazine: this.state.magazine, magazineSize: this.definition.magazineSize, reserve: this.state.reserve,
      aiming: this.aiming, reloading: this.busy,
      reloadProgress: this.busy ? 1 - this.reloadRemaining / this.definition.reloadDuration : 0 };
  }
  emit(type, detail = {}) { this.onEvent({ type, ...detail, weapon: this.snapshot() }); }
  switchWeapon(direction = 1) {
    if (this.busy || this.catalog.length < 2) return false;
    this.index = (this.index + (direction < 0 ? -1 : 1) + this.catalog.length) % this.catalog.length;
    this.cooldown = 0; this.aiming = false; this.emit('switch'); return true;
  }
  startReload() {
    if (this.busy || this.state.magazine >= this.definition.magazineSize || this.state.reserve <= 0) return false;
    this.reloadRemaining = this.definition.reloadDuration; this.aiming = false; this.emit('reload-start'); return true;
  }
  fire() {
    if (this.busy || this.cooldown > 0) return false;
    if (this.state.magazine <= 0) { this.emit('empty'); return false; }
    this.state.magazine -= 1; this.cooldown = this.definition.fireInterval; this.emit('fire'); return true;
  }
  update(deltaSeconds, input = {}) {
    if (this.disposed) return this.snapshot();
    const dt = clamp(Number(deltaSeconds) || 0, 0, 0.1);
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.reloadRemaining > 0) {
      this.reloadRemaining = Math.max(0, this.reloadRemaining - dt);
      if (this.reloadRemaining === 0) {
        const loaded = Math.min(this.definition.magazineSize - this.state.magazine, this.state.reserve);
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
