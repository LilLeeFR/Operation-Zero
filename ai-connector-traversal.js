const idOf = value => typeof value === 'string' ? value.trim().slice(0, 80) : '';

/**
 * Executes a planned multi-connector route through adapter-owned physical
 * traversal systems. Each adapter owns collision, boarding, rider motion,
 * occupancy and disembarkation; this sequencer owns ordering and replanning.
 */
export class AIConnectorTraversalSequencer {
  constructor() {
    this.agent = null;
    this.graph = null;
    this.adapters = new Map();
    this.route = null;
    this.stepIndex = 0;
    this.state = 'idle';
    this.activeAdapter = null;
    this.destinationLevel = '';
    this.currentLevel = '';
    this.graphRevision = -1;
    this.blockedReason = '';
  }

  start(agent, graph, adapters, startLevel, destinationLevel) {
    if (this.state !== 'idle' || !agent?.id || !graph || typeof graph.findRoute !== 'function') return false;
    const entries = adapters instanceof Map ? [...adapters.entries()] : Object.entries(adapters || {});
    const adapterMap = new Map(entries.filter(([id, adapter]) =>
      idOf(id) && adapter && typeof adapter.start === 'function' &&
      typeof adapter.update === 'function' && typeof adapter.reset === 'function'));
    const route = graph.findRoute(startLevel, destinationLevel);
    if (!route || route.steps.some(step => !adapterMap.has(step.connectorId))) return false;
    this.agent = agent;
    this.graph = graph;
    this.adapters = adapterMap;
    this.route = route;
    this.stepIndex = 0;
    this.currentLevel = idOf(startLevel);
    this.destinationLevel = idOf(destinationLevel);
    this.graphRevision = graph.revision;
    if (!route.steps.length) {
      this.completeRoute();
      return true;
    }
    return this.beginStep();
  }

  beginStep() {
    const step = this.route?.steps[this.stepIndex];
    if (!step) {
      this.state = 'complete';
      this.activeAdapter = null;
      return true;
    }
    const adapter = this.adapters.get(step.connectorId);
    if (!adapter) {
      this.state = 'blocked';
      this.blockedReason = 'adapter-unavailable';
      this.activeAdapter = null;
      return false;
    }
    if (!adapter.start(this.agent, step)) {
      this.state = 'blocked';
      this.blockedReason = 'adapter-start-failed';
      this.activeAdapter = null;
      return false;
    }
    this.activeAdapter = adapter;
    this.blockedReason = '';
    this.state = 'traversing';
    return true;
  }

  update(deltaSeconds) {
    if (!this.agent || !this.graph || !this.route || this.state === 'idle' || this.state === 'complete') {
      return this.snapshot();
    }
    if (this.state === 'blocked') return this.snapshot();
    const step = this.route.steps[this.stepIndex];
    const dt = Number.isFinite(deltaSeconds) ? Math.max(0, Math.min(0.1, deltaSeconds)) : 0;
    const result = this.activeAdapter?.update(this.agent, dt, step) || { status: 'blocked' };
    if (!result || !['active', 'complete', 'blocked'].includes(result.status)) {
      this.state = 'blocked';
      this.blockedReason = 'invalid-adapter-result';
      return { ...this.snapshot(), adapterResult: result };
    }
    if (result.status === 'complete') {
      this.blockedReason = '';
      this.currentLevel = step.to;
      this.stepIndex++;
      this.activeAdapter = null;
      if (this.stepIndex >= this.route.steps.length) this.completeRoute();
      else this.beginStep();
    } else if (result.status === 'blocked') {
      this.state = 'blocked';
      this.blockedReason = 'adapter-blocked';
    } else {
      this.state = 'traversing';
      this.blockedReason = '';
    }
    return { ...this.snapshot(), adapterResult: result };
  }

  completeRoute() {
    this.state = 'complete';
    this.blockedReason = '';
    this.activeAdapter = null;
    this.agent = null;
    this.graph = null;
    this.adapters.clear();
    return true;
  }

  replan() {
    if (!this.agent || !this.graph || !this.destinationLevel || this.state === 'complete') return false;
    const route = this.graph.findRoute(this.currentLevel, this.destinationLevel);
    if (!route || route.steps.some(step => !this.adapters.has(step.connectorId))) {
      this.state = 'blocked';
      this.blockedReason = 'route-unavailable';
      this.route = null;
      this.activeAdapter = null;
      return false;
    }
    this.route = route;
    this.stepIndex = 0;
    this.graphRevision = this.graph.revision;
    if (!route.steps.length) {
      this.completeRoute();
      return true;
    }
    return this.beginStep();
  }

  notifyConnectorChanged() {
    if (!this.agent || !this.graph || this.state === 'complete' || this.state === 'idle') return false;
    if (this.graph.revision === this.graphRevision) return false;
    const activeStep = this.route?.steps[this.stepIndex];
    const connector = activeStep ? this.graph.get(activeStep.connectorId) : null;
    // Never detach an actor from a moving/occupied connector. The adapter
    // explicitly grants safeToReplan only at a stable staging point.
    const safe = !this.activeAdapter || this.activeAdapter.safeToReplan?.(this.agent, activeStep) === true;
    if (connector?.blocked && !safe) return false;
    if (!safe) return false;
    this.activeAdapter?.reset(this.agent, activeStep);
    return this.replan();
  }

  reset() {
    if (this.activeAdapter) this.activeAdapter.reset(this.agent, this.route?.steps[this.stepIndex]);
    this.agent = null;
    this.graph = null;
    this.adapters.clear();
    this.route = null;
    this.stepIndex = 0;
    this.state = 'idle';
    this.activeAdapter = null;
    this.destinationLevel = '';
    this.currentLevel = '';
    this.graphRevision = -1;
    this.blockedReason = '';
    return this.snapshot();
  }

  snapshot() {
    return {
      agentId: this.agent?.id || null,
      state: this.state,
      stepIndex: this.stepIndex,
      stepCount: this.route?.steps.length || 0,
      currentLevel: this.currentLevel,
      destinationLevel: this.destinationLevel,
      activeConnectorId: this.route?.steps[this.stepIndex]?.connectorId || null,
      graphRevision: this.graphRevision,
      blockedReason: this.blockedReason,
    };
  }
}
