import { loadSave, writeSave } from './saves.js';
import { normalizeProgression, isWeaponUnlocked, isAttachmentUnlocked } from './progression-system.js';

export const GUNSMITH_OPTIONS = Object.freeze({
  optic: [
    { id: 'standard', name: 'STANDARD SIGHT', description: 'Factory targeting display.', effect: 'No stat change' },
    { id: 'flux', name: 'FLUX OPTIC', description: 'A cleaner fictional targeting overlay.', effect: 'Slightly tighter aim view' },
  ],
  cell: [
    { id: 'standard', name: 'STANDARD CELL', description: 'Balanced energy cell capacity.', effect: 'Base capacity' },
    { id: 'expanded', name: 'EXPANDED CELL', description: 'A larger fictional energy reserve in the magazine.', effect: '+6 magazine capacity' },
  ],
  module: [
    { id: 'standard', name: 'STANDARD MODULE', description: 'Factory weapon timing.', effect: 'Base timing' },
    { id: 'pulse', name: 'PULSE CAPACITOR', description: 'Refines the fictional energy pulse cycle.', effect: '8% shorter firing interval' },
    { id: 'cycle', name: 'QUICK-CYCLE MODULE', description: 'Streamlines the fictional reload sequence.', effect: '15% faster reload' },
  ],
});

const DEFAULT_BUILD = Object.freeze({ optic: 'standard', cell: 'standard', module: 'standard' });

export function getWeaponBuild(weaponId) {
  const save = loadSave();
  const stored = save.weaponLoadouts?.[weaponId] || {};
  return { ...DEFAULT_BUILD, ...stored };
}

export function saveWeaponBuild(weaponId, slot, optionId) {
  const options = GUNSMITH_OPTIONS[slot];
  if (!options?.some(option => option.id === optionId)) return false;
  const save = loadSave();
  normalizeProgression(save);
  if (!isAttachmentUnlocked(save, optionId)) return false;
  save.weaponLoadouts ||= {};
  save.weaponLoadouts[weaponId] = { ...DEFAULT_BUILD, ...(save.weaponLoadouts[weaponId] || {}), [slot]: optionId };
  writeSave(save);
  return true;
}

export function getEquippedWeapon() {
  return loadSave().equippedWeapon || 'arc-carbine';
}

export function setEquippedWeapon(weaponId, validIds) {
  if (!validIds.includes(weaponId)) return false;
  const save = loadSave();
  normalizeProgression(save);
  if (!isWeaponUnlocked(save, weaponId)) return false;
  save.equippedWeapon = weaponId;
  const activeId = save.activeLoadoutId || 'alpha';
  if (save.loadouts?.[activeId]) {
    if (['ion-sidearm','closeout-blade'].includes(weaponId)) save.loadouts[activeId].secondary = weaponId;
    else {
      save.loadouts[activeId].primary = weaponId;
      if (save.loadouts[activeId].secondary === weaponId) save.loadouts[activeId].secondary = 'ion-sidearm';
    }
  }
  writeSave(save);
  return true;
}

export function getBuildEffect(slot, optionId) {
  return GUNSMITH_OPTIONS[slot]?.find(option => option.id === optionId) || GUNSMITH_OPTIONS[slot][0];
}
