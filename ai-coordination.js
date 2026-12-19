const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export class AIObjectiveCoordinator {
  constructor({ maxObjectives = 8, loadPenalty = 18, retentionBonus = 4 } = {}) {
    this.maxObjectives = Math.max(1, Math.min(16, Math.floor(Number(maxObjectives) || 8)));
    this.loadPenalty = clamp(Number.isFinite(Number(loadPenalty)) ? Number(loadPenalty) : 18, 0, 100);
    this.retentionBonus = clamp(Number.isFinite(Number(retentionBonus)) ? Number(retentionBonus) : 4, 0, 20);
  }

  assign(agents = [], objectives = []) {
    if (!Array.isArray(agents) || !Array.isArray(objectives)) return [];
    const validObjectives = objectives
      .filter(item => item && typeof item.id === 'string' && item.id.trim() &&
        Number.isFinite(Number(item.x ?? item.position?.x)) && Number.isFinite(Number(item.z ?? item.position?.z)))
      .map(item => ({
        id: item.id.trim().slice(0, 48),
        x: Number(item.x ?? item.position.x),
        z: Number(item.z ?? item.position.z),
        team: typeof item.team === 'string' ? item.team : null,
      }))
      .sort((a, b) => a.id.localeCompare(b.id))
      .slice(0, this.maxObjectives);
    if (!validObjectives.length) return [];

    const validAgents = agents
      .filter(agent => agent && typeof agent.id === 'string' && agent.position &&
        Number.isFinite(agent.position.x) && Number.isFinite(agent.position.z))
      .slice(0, 64)
      .sort((a, b) => String(a.team || '').localeCompare(String(b.team || '')) || a.id.localeCompare(b.id));
    const teams = new Map();
    for (const agent of validAgents) {
      const team = typeof agent.team === 'string' ? agent.team : '';
      if (!teams.has(team)) teams.set(team, []);
      teams.get(team).push(agent);
    }

    const assignments = [];
    for (const [team, members] of teams) {
      const eligible = validObjectives.filter(objective => !objective.team || objective.team !== team);
      if (!eligible.length) continue;
      const occupancy = new Map(eligible.map(objective => [objective.id, 0]));
      for (const agent of members) {
        let selected = null;
        let selectedScore = Infinity;
        for (const objective of eligible) {
          const measuredDistance = Math.hypot(agent.position.x - objective.x, agent.position.z - objective.z);
          const distance = Number.isFinite(measuredDistance) ? measuredDistance : 1_000_000_000;
          const retained = agent.objectiveId === objective.id ? this.retentionBonus : 0;
          const score = distance + occupancy.get(objective.id) * this.loadPenalty - retained;
          if (score < selectedScore || (score === selectedScore && objective.id < selected.id)) {
            selected = objective;
            selectedScore = score;
          }
        }
        const count = occupancy.get(selected.id);
        occupancy.set(selected.id, count + 1);
        assignments.push({
          agentId: agent.id,
          team,
          objectiveId: selected.id,
          role: count === 0 ? 'objective-lead' : 'objective-support',
        });
      }
    }
    return assignments.sort((a, b) => a.agentId.localeCompare(b.agentId));
  }
}
