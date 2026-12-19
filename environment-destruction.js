export const DESTRUCTIBLE_PROP_TYPES = Object.freeze({
  crate: Object.freeze({ maxHealth: 80, debrisCount: 9, sound: 'prop-break' }),
  glass: Object.freeze({ maxHealth: 35, debrisCount: 14, sound: 'glass-break' }),
  light: Object.freeze({ maxHealth: 28, debrisCount: 7, sound: 'metal-break' }),
  barrier: Object.freeze({ maxHealth: 140, debrisCount: 12, sound: 'prop-break' }),
});

export class EnvironmentalDamageSystem {
  constructor() { this.props = new Map(); }

  register(id, type) {
    const definition = DESTRUCTIBLE_PROP_TYPES[type];
    if (!definition || !id) return null;
    const state = { id: String(id), type, maxHealth: definition.maxHealth, health: definition.maxHealth, damageStage: 0, destroyed: false };
    this.props.set(state.id, state);
    return { ...state };
  }

  applyDamage(id, amount) {
    const state = this.props.get(String(id));
    const damage = Math.max(0, Number(amount) || 0);
    if (!state || state.destroyed || damage <= 0) return { applied: false, state: state ? { ...state } : null };
    const previousStage = state.damageStage;
    state.health = Math.max(0, state.health - damage);
    state.damageStage = state.health <= 0 ? 3 : state.health <= state.maxHealth * .33 ? 2 : state.health <= state.maxHealth * .66 ? 1 : 0;
    state.destroyed = state.health <= 0;
    return { applied: true, destroyed: state.destroyed, stageChanged: previousStage !== state.damageStage, state: { ...state } };
  }

  get(id) { const state = this.props.get(String(id)); return state ? { ...state } : null; }

  reset() {
    for (const state of this.props.values()) { state.health = state.maxHealth; state.damageStage = 0; state.destroyed = false; }
    return this.snapshot();
  }

  snapshot() { return [...this.props.values()].map(state => ({ ...state })); }
}
