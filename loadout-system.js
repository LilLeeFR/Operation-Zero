import { loadSave, writeSave } from './saves.js';
import { normalizeProgression, isWeaponUnlocked } from './progression-system.js';

export const PRIMARY_WEAPON_IDS = Object.freeze([
  'arc-carbine','vanguard-burst','vector-pulse','breaker-shot','longwatch-dmr','sentinel-rail','helix-repeater','prism-smg','nova-burst','ion-scatter','rift-dmr','eclipse-rail','solstice-carbine','vortex-smg','aegis-burst','comet-dmr','titan-cannon','lumen-beam','spectre-carbine','cascade-smg','quasar-burst','monarch-dmr','palisade-rail','ember-carbine','cyclone-smg','zenith-burst','atlas-dmr','aurora-cannon','pulse-lance','tempest-carbine','glacier-smg','solar-burst','oracle-dmr','bastion-rail','wildfire-carbine','mirage-smg','falcon-burst','horizon-dmr','nova-cannon','starlight-beam','nightfall-carbine','ranger-smg','apex-burst'
]);
export const SECONDARY_WEAPON_IDS = Object.freeze(['ion-sidearm','closeout-blade']);

export const TACTICAL_EQUIPMENT = Object.freeze([
  { id:'recon-pulse', name:'RECON PULSE', description:'Briefly highlights every active rival through the arena.' },
  { id:'disruptor', name:'SIGNAL DISRUPTOR', description:'Temporarily interrupts nearby rival firing systems.' },
]);
export const LETHAL_EQUIPMENT = Object.freeze([
  { id:'arc-charge', name:'ARC CHARGE', description:'A short-range energy pulse that damages nearby rivals.' },
  { id:'pulse-mine', name:'PULSE MINE', description:'Place a proximity device that triggers near an opposing operator.' },
]);
export const PERKS = Object.freeze([
  { id:'mobility', name:'MOBILITY', slot:'movement', description:'Increases walking and sprint speed by 10%.' },
  { id:'fortified', name:'FORTIFIED', slot:'defense', description:'Reduces incoming rival damage by 20%.' },
  { id:'quick-hands', name:'QUICK HANDS', slot:'handling', description:'Reduces weapon reload time by 20%.' },
  { id:'scavenger', name:'SCAVENGER', slot:'sustain', description:'Restores 8 reserve rounds after each credited elimination.' },
]);

export const LOADOUT_SLOTS = Object.freeze([
  { id:'alpha', name:'ALPHA' },{ id:'bravo', name:'BRAVO' },{ id:'charlie', name:'CHARLIE' }
]);

const DEFAULT_LOADOUT = Object.freeze({
  primary:'arc-carbine', secondary:'ion-sidearm',
  tactical:'recon-pulse', lethal:'arc-charge',
  perks:['mobility','fortified','quick-hands']
});

function normalizeLoadout(value = {}) {
  const legacySecondary = SECONDARY_WEAPON_IDS.includes(value.primary) ? value.primary : null;
  const primary = PRIMARY_WEAPON_IDS.includes(value.primary) ? value.primary : DEFAULT_LOADOUT.primary;
  let secondary = legacySecondary || (SECONDARY_WEAPON_IDS.includes(value.secondary) ? value.secondary : DEFAULT_LOADOUT.secondary);
  if (primary === secondary) secondary = 'ion-sidearm';
  const tactical = TACTICAL_EQUIPMENT.some(item=>item.id===value.tactical) ? value.tactical : DEFAULT_LOADOUT.tactical;
  const lethal = LETHAL_EQUIPMENT.some(item=>item.id===value.lethal) ? value.lethal : DEFAULT_LOADOUT.lethal;
  const perks = Array.isArray(value.perks) ? value.perks.filter((id,index,array)=>PERKS.some(perk=>perk.id===id)&&array.indexOf(id)===index).slice(0,3) : [];
  while(perks.length<3){const next=PERKS.find(perk=>!perks.includes(perk.id));if(!next)break;perks.push(next.id);}
  return {primary,secondary,tactical,lethal,perks};
}

export function getLoadouts() {
  const save=loadSave();
  save.loadouts ||= {};
  for(const slot of LOADOUT_SLOTS) save.loadouts[slot.id]=normalizeLoadout(save.loadouts[slot.id] || (slot.id==='alpha'?{...DEFAULT_LOADOUT,primary:save.equippedWeapon||DEFAULT_LOADOUT.primary}:DEFAULT_LOADOUT));
  return LOADOUT_SLOTS.map(slot=>({ ...slot, ...save.loadouts[slot.id] }));
}

export function getActiveLoadout() {
  const save=loadSave();
  const id=LOADOUT_SLOTS.some(slot=>slot.id===save.activeLoadoutId)?save.activeLoadoutId:'alpha';
  return { id, ...normalizeLoadout(save.loadouts?.[id] || (id==='alpha'?{...DEFAULT_LOADOUT,primary:save.equippedWeapon||DEFAULT_LOADOUT.primary}:DEFAULT_LOADOUT)) };
}

export function saveLoadout(id, changes = {}) {
  if(!LOADOUT_SLOTS.some(slot=>slot.id===id))return false;
  const save=loadSave();
  normalizeProgression(save);
  save.loadouts ||= {};
  const current=normalizeLoadout(save.loadouts[id] || (id==='alpha'?{...DEFAULT_LOADOUT,primary:save.equippedWeapon||DEFAULT_LOADOUT.primary}:DEFAULT_LOADOUT));
  const next=normalizeLoadout({...current,...changes,perks:changes.perks||current.perks});
  if(next.perks.length!==3||!isWeaponUnlocked(save,next.primary)||!isWeaponUnlocked(save,next.secondary))return false;
  save.loadouts[id]=next;
  if((save.activeLoadoutId||'alpha')===id)save.equippedWeapon=next.primary;
  writeSave(save);
  return true;
}

export function setActiveLoadout(id) {
  if(!LOADOUT_SLOTS.some(slot=>slot.id===id))return false;
  const save=loadSave();
  const loadout=normalizeLoadout(save.loadouts?.[id] || (id==='alpha'?{...DEFAULT_LOADOUT,primary:save.equippedWeapon||DEFAULT_LOADOUT.primary}:DEFAULT_LOADOUT));
  save.loadouts ||= {};
  save.loadouts[id]=loadout;
  save.activeLoadoutId=id;
  save.equippedWeapon=loadout.primary;
  writeSave(save);
  return true;
}

export function hasPerk(id, loadout=getActiveLoadout()) {
  return Boolean(loadout?.perks?.includes(id));
}

export function getLoadoutSummary(loadout=getActiveLoadout()) {
  return [
    TACTICAL_EQUIPMENT.find(item=>item.id===loadout.tactical)?.name || 'NONE',
    LETHAL_EQUIPMENT.find(item=>item.id===loadout.lethal)?.name || 'NONE',
    ...loadout.perks.map(id=>PERKS.find(perk=>perk.id===id)?.name || id.toUpperCase())
  ];
}
