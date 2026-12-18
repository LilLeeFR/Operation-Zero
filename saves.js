import { normalizeProgression } from './progression-system.js';
const KEY = 'operation-zero-save';
const SAVE_VERSION = 3;

function defaultSave() {
  return {
    version: SAVE_VERSION,
    profile: { level: 1, xp: 0, kills: 0, deaths: 0, matches: 0, wins: 0, losses: 0, teamMatches: 0, teamWins: 0, teamLosses: 0, teamDraws: 0, objectiveMatches: 0, objectiveWins: 0, objectiveLosses: 0, objectiveDraws: 0, searchDestroyMatches: 0, searchDestroyWins: 0, searchDestroyLosses: 0, searchDestroyDraws: 0, gunGameMatches: 0, gunGameWins: 0, gunGameLosses: 0, gunGameDraws: 0, shots: 0, hits: 0, headshots: 0, zombieKills: 0, highestWave: 0, zombieMatches: 0, zombieDeaths: 0, zombiePointsEarned: 0, zombieWeaponsPurchased: 0, zombieDoorsUnlocked: 0, zombieBarricadesRepaired: 0, zombieSpecialKills: 0, zombieBossesDefeated: 0 },
    unlockedWeapons: ['arc-carbine','ion-sidearm','vanguard-burst','longwatch-dmr','closeout-blade'],
    unlockedAttachments: [],
    weaponLoadouts: {},
    equippedWeapon: 'arc-carbine',
    activeLoadoutId: 'alpha',
    loadouts: {
      alpha: { primary:'arc-carbine',secondary:'ion-sidearm',tactical:'recon-pulse',lethal:'arc-charge',perks:['mobility','fortified','quick-hands'] },
      bravo: { primary:'vanguard-burst',secondary:'ion-sidearm',tactical:'disruptor',lethal:'pulse-mine',perks:['mobility','quick-hands','scavenger'] },
      charlie: { primary:'longwatch-dmr',secondary:'closeout-blade',tactical:'recon-pulse',lethal:'arc-charge',perks:['fortified','quick-hands','scavenger'] },
    },
    achievements: [],
  };
}

export function loadSave() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    if (data && (data.version === 1 || data.version === 2 || data.version === SAVE_VERSION)) {
      // Migrate existing player progress without resetting profiles.
      data.profile ||= {};
      data.unlockedWeapons ||= [];
      data.unlockedAttachments ||= [];
      data.achievements ||= [];
      data.profile.deaths ??= 0;
      data.profile.teamMatches ??= 0;
      data.profile.teamWins ??= 0;
      data.profile.teamLosses ??= 0;
      data.profile.teamDraws ??= 0;
      data.profile.objectiveMatches ??= 0;
      data.profile.objectiveWins ??= 0;
      data.profile.objectiveLosses ??= 0;
      data.profile.objectiveDraws ??= 0;
      data.profile.searchDestroyMatches ??= 0;
      data.profile.searchDestroyWins ??= 0;
      data.profile.searchDestroyLosses ??= 0;
      data.profile.searchDestroyDraws ??= 0;
      data.profile.gunGameMatches ??= 0;
      data.profile.gunGameWins ??= 0;
      data.profile.gunGameLosses ??= 0;
      data.profile.gunGameDraws ??= 0;
      data.profile.zombieKills ??= 0;
      data.profile.highestWave ??= 0;
      data.profile.zombieMatches ??= 0;
      data.profile.zombieDeaths ??= 0;
      data.profile.zombiePointsEarned ??= 0;
      data.profile.zombieWeaponsPurchased ??= 0;
      data.profile.zombieDoorsUnlocked ??= 0;
      data.profile.zombieBarricadesRepaired ??= 0;
      data.profile.zombieSpecialKills ??= 0;
      data.profile.zombieBossesDefeated ??= 0;
      if (data.version < SAVE_VERSION) {
        data.weaponLoadouts ||= {};
        data.equippedWeapon ||= 'arc-carbine';
        data.unlockedAttachments ||= [];
        data.activeLoadoutId ||= 'alpha';
        data.loadouts ||= {};
        data.loadouts.alpha ||= { primary:data.equippedWeapon,secondary:'ion-sidearm',tactical:'recon-pulse',lethal:'arc-charge',perks:['mobility','fortified','quick-hands'] };
        data.loadouts.bravo ||= { primary:'vanguard-burst',secondary:'ion-sidearm',tactical:'disruptor',lethal:'pulse-mine',perks:['mobility','quick-hands','scavenger'] };
        data.loadouts.charlie ||= { primary:'longwatch-dmr',secondary:'closeout-blade',tactical:'recon-pulse',lethal:'arc-charge',perks:['fortified','quick-hands','scavenger'] };
        data.version = SAVE_VERSION;
        writeSave(data);
      }
      const progression = normalizeProgression(data);
      if (progression.changed) writeSave(data);
      return data;
    }
  } catch (error) {
    console.warn('Save data was damaged, so it was reset.', error);
  }
  const fresh = defaultSave();
  writeSave(fresh);
  return fresh;
}

export function writeSave(data) {
  try {
    data.version = SAVE_VERSION;
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (error) {
    console.warn('Could not save', error);
  }
}

export function resetSave() {
  const fresh = defaultSave();
  writeSave(fresh);
  return fresh;
}
