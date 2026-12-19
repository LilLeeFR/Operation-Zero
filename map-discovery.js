import { awardProgressionXP } from './progression-system.js';

export const MAP_DISCOVERIES = Object.freeze({
  dustline: Object.freeze({ id: 'intel-dustline-ledger', mapId: 'dustline', title: 'BORDER TRANSFER LEDGER', clue: 'A sealed field ledger is wedged behind the eastern perimeter equipment.', position: Object.freeze({ x: 25, z: 6 }), rewardXP: 180 }),
  floodgate: Object.freeze({ id: 'intel-floodgate-log', mapId: 'floodgate', title: 'PUMP CONTROL LOG', clue: 'A maintenance log is hidden beside the southern service channel.', position: Object.freeze({ x: -25, z: 24 }), rewardXP: 200 }),
  blacksite: Object.freeze({ id: 'intel-blacksite-audit', mapId: 'blacksite', title: 'BLACKSITE ACCESS AUDIT', clue: 'An access record is concealed along the outer laboratory wall.', position: Object.freeze({ x: 25, z: 12 }), rewardXP: 220 }),
  foundry: Object.freeze({ id: 'intel-foundry-shiftbook', mapId: 'foundry', title: 'FOUNDRY SHIFTBOOK', clue: 'A damaged shiftbook rests near the far casting-floor perimeter.', position: Object.freeze({ x: -25, z: 22 }), rewardXP: 180 }),
  overpass: Object.freeze({ id: 'intel-overpass-transcript', mapId: 'overpass', title: 'OVERPASS TRANSCRIPT', clue: 'A relay transcript is tucked beneath the eastern span.', position: Object.freeze({ x: 25, z: -24 }), rewardXP: 200 }),
  quarry: Object.freeze({ id: 'intel-quarry-survey', mapId: 'quarry', title: 'QUARRY SURVEY', clue: 'A survey recorder is partially buried at the outer extraction edge.', position: Object.freeze({ x: -25, z: -24 }), rewardXP: 180 }),
  harbor: Object.freeze({ id: 'intel-harbor-manifest', mapId: 'harbor', title: 'HARBOR MANIFEST', clue: 'A freight manifest is hidden beyond the western container stacks.', position: Object.freeze({ x: -26, z: 22 }), rewardXP: 200 }),
  relay: Object.freeze({ id: 'intel-relay-packet', mapId: 'relay', title: 'RELAY DATA PACKET', clue: 'A corrupted packet is cached near the southern communications perimeter.', position: Object.freeze({ x: 25, z: 10 }), rewardXP: 220 }),
  observatory: Object.freeze({ id: 'intel-observatory-record', mapId: 'observatory', title: 'COLDWATCH OBSERVATION', clue: 'A sensor record is concealed outside the western dome approach.', position: Object.freeze({ x: -25, z: -10 }), rewardXP: 220 }),
  scrapyard: Object.freeze({ id: 'intel-scrapyard-tag', mapId: 'scrapyard', title: 'SCRAPYARD INVENTORY TAG', clue: 'An inventory tag is tucked behind the southern vehicle rows.', position: Object.freeze({ x: 25, z: 14 }), rewardXP: 180 }),
});

const DISCOVERY_IDS = new Set(Object.values(MAP_DISCOVERIES).map(item => item.id));

export function normalizeMapDiscoveryIds(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(id => typeof id === 'string' && DISCOVERY_IDS.has(id)))].slice(0, DISCOVERY_IDS.size);
}

export function getMapDiscovery(mapId) {
  return typeof mapId === 'string' ? MAP_DISCOVERIES[mapId] || null : null;
}

export function collectMapDiscovery(save, mapId) {
  if (!save || typeof save !== 'object' || !save.profile || typeof save.profile !== 'object' || Array.isArray(save.profile)) {
    return { ok: false, reason: 'invalid-save', discovery: null, earned: 0 };
  }
  const discovery = getMapDiscovery(mapId);
  if (!discovery) return { ok: false, reason: 'unknown-map', discovery: null, earned: 0 };
  const collected = normalizeMapDiscoveryIds(save.profile.mapDiscoveries);
  if (collected.includes(discovery.id)) {
    save.profile.mapDiscoveries = collected;
    save.profile.mapDiscoveryCount = collected.length;
    return { ok: false, reason: 'already-collected', discovery, earned: 0 };
  }
  save.profile.mapDiscoveries = [...collected, discovery.id];
  save.profile.mapDiscoveryCount = save.profile.mapDiscoveries.length;
  const progression = awardProgressionXP(save, discovery.rewardXP);
  return {
    ok: true,
    reason: 'collected',
    discovery,
    earned: progression.earned,
    level: progression.level,
    rewards: progression.rewards,
    totalDiscovered: save.profile.mapDiscoveries.length,
  };
}
