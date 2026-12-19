const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const BASE_PROFILES = Object.freeze({
  melee: Object.freeze({ width: 0.1, height: 0.09, length: 0.28, barrel: 0.04 }),
  pistol: Object.freeze({ width: 0.16, height: 0.13, length: 0.34, barrel: 0.12 }),
  scatter: Object.freeze({ width: 0.23, height: 0.17, length: 0.58, barrel: 0.34 }),
  precision: Object.freeze({ width: 0.22, height: 0.16, length: 0.68, barrel: 0.42 }),
  heavy: Object.freeze({ width: 0.29, height: 0.2, length: 0.72, barrel: 0.4 }),
  compact: Object.freeze({ width: 0.19, height: 0.14, length: 0.42, barrel: 0.2 }),
  carbine: Object.freeze({ width: 0.22, height: 0.16, length: 0.56, barrel: 0.32 }),
});

export const WEAPON_VISUAL_KINDS = Object.freeze(Object.keys(BASE_PROFILES));

function hashId(value) {
  let hash = 2166136261;
  for (const character of String(value || 'unknown')) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function classifyWeapon(definition) {
  const type = String(definition.className || '').toLowerCase();
  const id = String(definition.id || '').toLowerCase();
  if (id.includes('blade') || type.includes('melee')) return 'melee';
  if (type.includes('pistol') || type.includes('sidearm')) return 'pistol';
  if (type.includes('shotgun') || type.includes('scatter')) return 'scatter';
  if (type.includes('sniper') || type.includes('marksman') || type.includes('precision') || type.includes('dmr') || type.includes('rail')) return 'precision';
  if (type.includes('lmg') || type.includes('cannon') || type.includes('launcher') || type.includes('support')) return 'heavy';
  if (type.includes('smg')) return 'compact';
  return 'carbine';
}

export function getWeaponVisualProfile(definition = {}, build = definition.build || {}) {
  const id = typeof definition.id === 'string' ? definition.id : 'unknown';
  const kind = classifyWeapon(definition);
  const seed = hashId(id);
  const base = BASE_PROFILES[kind];
  const widthScale = 0.94 + ((seed >>> 4) & 7) * 0.02;
  const heightScale = 0.94 + ((seed >>> 8) & 7) * 0.02;
  const lengthScale = 0.94 + ((seed >>> 12) & 7) * 0.02;
  const barrelScale = 0.9 + ((seed >>> 16) & 7) * 0.025;
  const accentColor = (((96 + ((seed >>> 20) & 0x3f)) << 16) |
    ((112 + ((seed >>> 6) & 0x5f)) << 8) |
    (128 + ((seed >>> 13) & 0x5f))) >>> 0;
  const shellColor = (0x182027 + ((seed & 0x0f0f0f) >>> 1)) >>> 0;
  const energy = /energy|pulse|rail|beam|arc/i.test(String(definition.className || '') + ' ' + id);
  const optic = build?.optic === 'flux' ? 'flux' : 'standard';
  const cell = build?.cell === 'expanded' ? 'expanded' : 'standard';
  const module = ['pulse', 'cycle'].includes(build?.module) ? build.module : 'standard';
  const recoilScale = ({ melee: 0.55, pistol: 0.78, compact: 0.88, carbine: 1, scatter: 1.22, precision: 1.12, heavy: 1.34 })[kind] * (0.94 + ((seed >>> 28) & 7) * 0.02);
  const bobScale = ({ melee: 0.65, pistol: 0.72, compact: 0.88, carbine: 1, scatter: 1.12, precision: 0.76, heavy: 1.28 })[kind] * (0.95 + ((seed >>> 2) & 7) * 0.02);
  const swayScale = 0.9 + ((seed >>> 10) & 7) * 0.025;
  const reloadScale = 0.94 + ((seed >>> 18) & 7) * 0.02;
  return {
    id, kind, seed: seed.toString(16).padStart(8, '0'),
    width: base.width * widthScale,
    height: base.height * heightScale,
    length: base.length * lengthScale,
    barrel: base.barrel * barrelScale,
    widthScale, heightScale, lengthScale, barrelScale,
    accentColor, shellColor, energy,
    detailVariant: (seed >>> 24) & 3,
    recoilScale, bobScale, swayScale, reloadScale,
    optic, cell, module,
    signature: [id, optic, cell, module].join(':'),
  };
}
