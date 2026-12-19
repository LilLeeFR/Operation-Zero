// Persistent player-wide XP, rank, weapon and Gunsmith unlock progression.
export const MAX_PLAYER_LEVEL = 50;
export const STARTER_WEAPONS = Object.freeze([
  'arc-carbine', 'ion-sidearm', 'vanguard-burst', 'longwatch-dmr', 'closeout-blade',
]);

export const RANKS = Object.freeze([
  { level: 1, name: 'RECRUIT' },
  { level: 5, name: 'FIELD OPERATIVE' },
  { level: 10, name: 'SPECIALIST' },
  { level: 15, name: 'VETERAN' },
  { level: 20, name: 'ELITE' },
  { level: 30, name: 'VANGUARD' },
  { level: 40, name: 'COMMANDER' },
  { level: 50, name: 'APEX' },
]);

const ADDITIONAL_WEAPON_REWARDS = Object.freeze([
  { level: 9, type: 'weapon', id: 'helix-repeater', name: 'HELIX REPEATER', description: 'Original helix repeater energy platform.' },
  { level: 10, type: 'weapon', id: 'prism-smg', name: 'PRISM SMG', description: 'Original prism smg energy platform.' },
  { level: 11, type: 'weapon', id: 'nova-burst', name: 'NOVA BURST', description: 'Original nova burst energy platform.' },
  { level: 12, type: 'weapon', id: 'ion-scatter', name: 'ION SCATTER', description: 'Original ion scatter energy platform.' },
  { level: 13, type: 'weapon', id: 'rift-dmr', name: 'RIFT DMR', description: 'Original rift dmr energy platform.' },
  { level: 14, type: 'weapon', id: 'eclipse-rail', name: 'ECLIPSE RAIL', description: 'Original eclipse rail energy platform.' },
  { level: 15, type: 'weapon', id: 'solstice-carbine', name: 'SOLSTICE CARBINE', description: 'Original solstice carbine energy platform.' },
  { level: 16, type: 'weapon', id: 'vortex-smg', name: 'VORTEX SMG', description: 'Original vortex smg energy platform.' },
  { level: 17, type: 'weapon', id: 'aegis-burst', name: 'AEGIS BURST', description: 'Original aegis burst energy platform.' },
  { level: 18, type: 'weapon', id: 'comet-dmr', name: 'COMET DMR', description: 'Original comet dmr energy platform.' },
  { level: 19, type: 'weapon', id: 'titan-cannon', name: 'TITAN CANNON', description: 'Original titan cannon energy platform.' },
  { level: 20, type: 'weapon', id: 'lumen-beam', name: 'LUMEN BEAM', description: 'Original lumen beam energy platform.' },
  { level: 21, type: 'weapon', id: 'spectre-carbine', name: 'SPECTRE CARBINE', description: 'Original spectre carbine energy platform.' },
  { level: 22, type: 'weapon', id: 'cascade-smg', name: 'CASCADE SMG', description: 'Original cascade smg energy platform.' },
  { level: 23, type: 'weapon', id: 'quasar-burst', name: 'QUASAR BURST', description: 'Original quasar burst energy platform.' },
  { level: 24, type: 'weapon', id: 'monarch-dmr', name: 'MONARCH DMR', description: 'Original monarch dmr energy platform.' },
  { level: 25, type: 'weapon', id: 'palisade-rail', name: 'PALISADE RAIL', description: 'Original palisade rail energy platform.' },
  { level: 26, type: 'weapon', id: 'ember-carbine', name: 'EMBER CARBINE', description: 'Original ember carbine energy platform.' },
  { level: 27, type: 'weapon', id: 'cyclone-smg', name: 'CYCLONE SMG', description: 'Original cyclone smg energy platform.' },
  { level: 28, type: 'weapon', id: 'zenith-burst', name: 'ZENITH BURST', description: 'Original zenith burst energy platform.' },
  { level: 29, type: 'weapon', id: 'atlas-dmr', name: 'ATLAS DMR', description: 'Original atlas dmr energy platform.' },
  { level: 30, type: 'weapon', id: 'aurora-cannon', name: 'AURORA CANNON', description: 'Original aurora cannon energy platform.' },
  { level: 31, type: 'weapon', id: 'pulse-lance', name: 'PULSE LANCE', description: 'Original pulse lance energy platform.' },
  { level: 32, type: 'weapon', id: 'tempest-carbine', name: 'TEMPEST CARBINE', description: 'Original tempest carbine energy platform.' },
  { level: 33, type: 'weapon', id: 'glacier-smg', name: 'GLACIER SMG', description: 'Original glacier smg energy platform.' },
  { level: 34, type: 'weapon', id: 'solar-burst', name: 'SOLAR BURST', description: 'Original solar burst energy platform.' },
  { level: 35, type: 'weapon', id: 'oracle-dmr', name: 'ORACLE DMR', description: 'Original oracle dmr energy platform.' },
  { level: 36, type: 'weapon', id: 'bastion-rail', name: 'BASTION RAIL', description: 'Original bastion rail energy platform.' },
  { level: 37, type: 'weapon', id: 'wildfire-carbine', name: 'WILDFIRE CARBINE', description: 'Original wildfire carbine energy platform.' },
  { level: 38, type: 'weapon', id: 'mirage-smg', name: 'MIRAGE SMG', description: 'Original mirage smg energy platform.' },
  { level: 39, type: 'weapon', id: 'falcon-burst', name: 'FALCON BURST', description: 'Original falcon burst energy platform.' },
  { level: 40, type: 'weapon', id: 'horizon-dmr', name: 'HORIZON DMR', description: 'Original horizon dmr energy platform.' },
  { level: 41, type: 'weapon', id: 'nova-cannon', name: 'NOVA CANNON', description: 'Original nova cannon energy platform.' },
  { level: 42, type: 'weapon', id: 'starlight-beam', name: 'STARLIGHT BEAM', description: 'Original starlight beam energy platform.' },
  { level: 43, type: 'weapon', id: 'nightfall-carbine', name: 'NIGHTFALL CARBINE', description: 'Original nightfall carbine energy platform.' },
  { level: 44, type: 'weapon', id: 'ranger-smg', name: 'RANGER SMG', description: 'Original ranger smg energy platform.' },
  { level: 45, type: 'weapon', id: 'apex-burst', name: 'APEX BURST', description: 'Original apex burst energy platform.' },
]);

export const PROGRESSION_REWARDS = Object.freeze([
  { level: 2, type: 'attachment', id: 'flux', name: 'FLUX OPTIC', description: 'Cleaner targeting display option.' },
  { level: 3, type: 'weapon', id: 'vector-pulse', name: 'VECTOR PULSE', description: 'Pulse SMG platform.' },
  { level: 4, type: 'attachment', id: 'expanded', name: 'EXPANDED CELL', description: '+6 magazine capacity option.' },
  { level: 5, type: 'weapon', id: 'breaker-shot', name: 'BREAKER SHOT', description: 'Energy scattergun platform.' },
  { level: 5, type: 'achievement', id: 'field-operative', name: 'FIELD OPERATIVE', description: 'Reach Player Level 5.' },
  { level: 6, type: 'attachment', id: 'pulse', name: 'PULSE CAPACITOR', description: '8% shorter firing interval option.' },
  { level: 7, type: 'attachment', id: 'cycle', name: 'QUICK-CYCLE MODULE', description: '15% faster reload option.' },
  { level: 8, type: 'weapon', id: 'sentinel-rail', name: 'SENTINEL RAIL', description: 'Rail rifle platform.' },
  { level: 10, type: 'achievement', id: 'specialist', name: 'SPECIALIST', description: 'Reach Player Level 10.' },
  { level: 15, type: 'achievement', id: 'veteran', name: 'VETERAN', description: 'Reach Player Level 15.' },
  { level: 20, type: 'achievement', id: 'elite', name: 'ELITE', description: 'Reach Player Level 20.' },
  { level: 30, type: 'achievement', id: 'vanguard', name: 'VANGUARD', description: 'Reach Player Level 30.' },
  { level: 40, type: 'achievement', id: 'commander', name: 'COMMANDER', description: 'Reach Player Level 40.' },
  { level: 50, type: 'achievement', id: 'apex', name: 'APEX', description: 'Reach maximum Player Level.' },
  ...ADDITIONAL_WEAPON_REWARDS,
].sort((a, b) => a.level - b.level));

export function xpForLevel(level) {
  const target = Math.max(1, Math.min(MAX_PLAYER_LEVEL + 1, Math.floor(Number(level) || 1)));
  let total = 0;
  for (let current = 1; current < target; current++) total += 500 + (current - 1) * 250;
  return total;
}

export function getLevelForXP(totalXP) {
  const xp = Math.max(0, Math.floor(Number(totalXP) || 0));
  let level = 1;
  while (level < MAX_PLAYER_LEVEL && xp >= xpForLevel(level + 1)) level++;
  return level;
}

export function getRankForLevel(level) {
  const value = Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.floor(Number(level) || 1)));
  return [...RANKS].reverse().find(rank => value >= rank.level) || RANKS[0];
}

export function getProgressionSnapshot(save) {
  const xp = Math.max(0, Math.floor(Number(save?.profile?.xp) || 0));
  const level = getLevelForXP(xp);
  const floor = xpForLevel(level);
  const ceiling = level >= MAX_PLAYER_LEVEL ? floor : xpForLevel(level + 1);
  const intoLevel = xp - floor;
  const needed = Math.max(0, ceiling - floor);
  return {
    level,
    rank: getRankForLevel(level).name,
    xp,
    levelXP: intoLevel,
    nextLevelXP: needed,
    remainingXP: Math.max(0, needed - intoLevel),
    progress: needed ? Math.max(0, Math.min(1, intoLevel / needed)) : 1,
    maxLevel: level >= MAX_PLAYER_LEVEL,
  };
}

function addUnique(list, id) {
  if (id && !list.includes(id)) { list.push(id); return true; }
  return false;
}

export function normalizeProgression(save) {
  if (!save || typeof save !== 'object') return { changed: false, snapshot: getProgressionSnapshot({ profile: {} }), rewards: [] };
  save.profile ||= {};
  save.unlockedWeapons ||= [];
  save.unlockedAttachments ||= [];
  save.achievements ||= [];
  let changed = false;
  const snapshot = getProgressionSnapshot(save);
  if (save.profile.level !== snapshot.level) { save.profile.level = snapshot.level; changed = true; }

  for (const id of STARTER_WEAPONS) changed = addUnique(save.unlockedWeapons, id) || changed;
  // Preserve previously equipped/customized equipment when migrating older profiles.
  for (const id of [save.equippedWeapon, ...Object.values(save.loadouts || {}).flatMap(loadout => [loadout?.primary, loadout?.secondary])]) {
    changed = addUnique(save.unlockedWeapons, id) || changed;
  }
  for (const build of Object.values(save.weaponLoadouts || {})) {
    for (const id of Object.values(build || {})) {
      if (['flux', 'expanded', 'pulse', 'cycle'].includes(id)) changed = addUnique(save.unlockedAttachments, id) || changed;
    }
  }

  const unlockedNow = [];
  for (const reward of PROGRESSION_REWARDS) {
    if (snapshot.level < reward.level) continue;
    const target = reward.type === 'weapon' ? save.unlockedWeapons
      : reward.type === 'attachment' ? save.unlockedAttachments : save.achievements;
    if (addUnique(target, reward.id)) {
      changed = true;
      unlockedNow.push(reward);
    }
  }
  return { changed, snapshot, rewards: unlockedNow };
}

export function awardProgressionXP(save, amount) {
  if (!save || typeof save !== 'object') throw new TypeError('A save profile is required.');
  normalizeProgression(save);
  const before = getProgressionSnapshot(save);
  const earned = Math.max(0, Math.floor(Number(amount) || 0));
  save.profile.xp = Math.max(0, before.xp + earned);
  const after = getProgressionSnapshot(save);
  save.profile.level = after.level;
  const unlocked = normalizeProgression(save).rewards;
  return {
    earned,
    previousLevel: before.level,
    level: after.level,
    rank: after.rank,
    levelsGained: after.level - before.level,
    unlocked,
    snapshot: after,
  };
}

export function isWeaponUnlocked(save, id) {
  normalizeProgression(save);
  return save?.unlockedWeapons?.includes(id) || false;
}

export function isAttachmentUnlocked(save, id) {
  if (id === 'standard') return true;
  normalizeProgression(save);
  return save?.unlockedAttachments?.includes(id) || false;
}

export function getUpcomingRewards(save, limit = 5) {
  const level = getProgressionSnapshot(save).level;
  return PROGRESSION_REWARDS.filter(reward => {
    if (reward.level <= level) return false;
    const owned = reward.type === 'weapon' ? save?.unlockedWeapons
      : reward.type === 'attachment' ? save?.unlockedAttachments : save?.achievements;
    return !owned?.includes(reward.id);
  }).slice(0, Math.max(0, limit));
}
