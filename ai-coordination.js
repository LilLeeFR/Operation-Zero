const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function finiteNumber(value, fallback) {
  try {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  } catch {
    return fallback;
  }
}

function readObjective(item) {
  try {
    if (!item || typeof item !== 'object') return null;
    const rawId = item.id;
    const id = typeof rawId === 'string' ? rawId.trim().slice(0, 48) : '';
    if (!id) return null;
    const position = item.position;
    const x = finiteNumber(item.x ?? position?.x, NaN);
    const z = finiteNumber(item.z ?? position?.z, NaN);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    const rawTeam = item.team;
    return { id, x, z, team: rawTeam === 'blue' || rawTeam === 'red' ? rawTeam : null };
  } catch {
    return null;
  }
}

function readAgent(agent) {
  try {
    if (!agent || typeof agent !== 'object') return null;
    const rawId = agent.id;
    if (typeof rawId !== 'string' || !rawId.trim()) return null;
    const position = agent.position;
    if (!position || typeof position !== 'object') return null;
    const x = finiteNumber(position.x, NaN);
    const z = finiteNumber(position.z, NaN);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    const rawTeam = agent.team;
    if (rawTeam !== 'blue' && rawTeam !== 'red') return null;
    const objectiveId = typeof agent.objectiveId === 'string' ? agent.objectiveId : null;
    return { id: rawId.trim().slice(0, 64), team: rawTeam, x, z, objectiveId };
  } catch {
    return null;
  }
}

export class AIObjectiveCoordinator {
  constructor(options = {}) {
    let settings = options;
    try {
      if (!settings || typeof settings !== 'object') settings = {};
    } catch { settings = {}; }
    this.maxObjectives = Math.max(1, Math.min(16, Math.floor(finiteNumber(settings.maxObjectives, 8)) || 8));
    this.loadPenalty = clamp(finiteNumber(settings.loadPenalty, 18), 0, 100);
    this.retentionBonus = clamp(finiteNumber(settings.retentionBonus, 4), 0, 20);
  }

  assign(agents = [], objectives = []) {
    if (!Array.isArray(agents) || !Array.isArray(objectives)) return [];
    const objectiveById = new Map();
    for (const item of objectives) {
      const objective = readObjective(item);
      if (objective && !objectiveById.has(objective.id)) objectiveById.set(objective.id, objective);
    }
    const validObjectives = [...objectiveById.values()]
      .sort((a, b) => a.id.localeCompare(b.id))
      .slice(0, this.maxObjectives);
    if (!validObjectives.length) return [];

    const agentById = new Map();
    const scanLimit = Math.min(agents.length, 256);
    for (let index = 0; index < scanLimit && agentById.size < 64; index++) {
      const agent = readAgent(agents[index]);
      if (agent && !agentById.has(agent.id)) agentById.set(agent.id, agent);
    }
    const validAgents = [...agentById.values()].sort((a, b) =>
      a.team.localeCompare(b.team) || a.id.localeCompare(b.id));
    const teams = new Map();
    for (const agent of validAgents) {
      if (!teams.has(agent.team)) teams.set(agent.team, []);
      teams.get(agent.team).push(agent);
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
          const distance = Math.hypot(agent.x - objective.x, agent.z - objective.z);
          const retained = agent.objectiveId === objective.id ? this.retentionBonus : 0;
          const score = distance + occupancy.get(objective.id) * this.loadPenalty - retained;
          if (score < selectedScore || (score === selectedScore && (!selected || objective.id < selected.id))) {
            selected = objective;
            selectedScore = score;
          }
        }
        if (!selected) continue;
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


export function buildObjectiveTargets(mode, objectiveSystem) {
  try {
    if (!objectiveSystem || typeof objectiveSystem !== 'object') return [];
    if (mode === 'kill-confirmed') {
      if (!Array.isArray(objectiveSystem.tags)) return [];
      return objectiveSystem.tags.flatMap(tag => {
        try {
          if (!tag || !Number.isFinite(Number(tag.id)) || !tag.position ||
            (tag.team !== 'blue' && tag.team !== 'red')) return [];
          return [{ id: 'tag-' + tag.id, team: tag.team, position: tag.position }];
        } catch { return []; }
      });
    }
    if (mode === 'hardpoint' || mode === 'king-of-hill') {
      const zone = objectiveSystem.activeZone;
      return zone && typeof zone.id === 'string' ? [zone] : [];
    }
    if (mode === 'domination') {
      const zones = objectiveSystem.definition?.zones;
      return Array.isArray(zones) ? zones.filter(zone => zone && typeof zone.id === 'string') : [];
    }
    return [];
  } catch {
    return [];
  }
}
