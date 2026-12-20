import { getReplayEventUpperBound } from './replay-system.js';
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

  setReplayState(events, timeMs, indexed = false) {
    if ((!Array.isArray(events) && !(indexed && events && typeof events === 'object')) || !Number.isFinite(timeMs) || timeMs < 0) return false;
    this.reset();
    const applyEvent = (state, event) => {
      if (event.type === 'environment-destroyed') {
        state.health = 0; state.damageStage = 3; state.destroyed = true;
        return;
      }
      if (event.type !== 'environment-damage') return;
      const health = Number(event.data?.health);
      if (!Number.isFinite(health)) return;
      state.health = Math.max(0, Math.min(state.maxHealth, health));
      const stage = Number(event.data?.damageStage);
      state.damageStage = Number.isInteger(stage) ? Math.max(0, Math.min(3, stage)) :
        state.health <= 0 ? 3 : state.health <= state.maxHealth * .33 ? 2 : state.health <= state.maxHealth * .66 ? 1 : 0;
      state.destroyed = event.data?.destroyed === true || state.health <= 0;
      if (state.destroyed) { state.health = 0; state.damageStage = 3; }
    };
    if (indexed && events && typeof events === 'object' && !Array.isArray(events)) {
      for (const state of this.props.values()) {
        const stream = events[state.id];
        if (!Array.isArray(stream)) continue;
        const end = getReplayEventUpperBound(stream, timeMs);
        for (let index = 0; index < end; index++) applyEvent(state, stream[index]);
      }
    } else {
      const ordered = events.map((event, index) => ({ event, index }))
        .filter(({ event }) => Number.isFinite(event?.timeMs) && event.timeMs >= 0 && event.timeMs <= timeMs &&
          ((event.type === 'environment-damage' && typeof event.data?.id === 'string') ||
            (event.type === 'environment-destroyed' && typeof event.data?.id === 'string')))
        .sort((a, b) => a.event.timeMs - b.event.timeMs || a.index - b.index);
      for (const { event } of ordered) {
        const state = this.props.get(event.data.id);
        if (state) applyEvent(state, event);
      }
    }
    return this.snapshot();
  }

  snapshot() { return [...this.props.values()].map(state => ({ ...state })); }
}
