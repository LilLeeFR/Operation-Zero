import { normalizeProgression } from './progression-system.js';
import { normalizeReplayHistory, normalizeReplaySettings } from './replay-system.js';
import { normalizeMatchHistory } from './match-history.js';
import { normalizeMapDiscoveries } from './map-discovery-system.js';
const KEY = 'operation-zero-save';
const BACKUP_KEY = 'operation-zero-save-backup';
const RECOVERY_KEY = 'operation-zero-save-recovery';
const SAVE_VERSION = 3;
let recoveryStatus = 'none';
let savePersistenceStatus = 'unknown';

function defaultSave() {
  return {
    version: SAVE_VERSION,
    profile: {
      mapIntelFound: [],
    trainingLessons: {}, trainingCompleted: false, level: 1, xp: 0, kills: 0, deaths: 0, matches: 0, incompleteMatches: 0, wins: 0, losses: 0, teamMatches: 0, teamWins: 0, teamLosses: 0, teamDraws: 0, objectiveMatches: 0, objectiveWins: 0, objectiveLosses: 0, objectiveDraws: 0, searchDestroyMatches: 0, searchDestroyWins: 0, searchDestroyLosses: 0, searchDestroyDraws: 0, gunGameMatches: 0, gunGameWins: 0, gunGameLosses: 0, gunGameDraws: 0, shots: 0, hits: 0, headshots: 0, zombieKills: 0, highestWave: 0, zombieMatches: 0, zombieDeaths: 0, zombiePointsEarned: 0, zombieWeaponsPurchased: 0, zombieDoorsUnlocked: 0, zombieBarricadesRepaired: 0, zombieSpecialKills: 0, zombieBossesDefeated: 0, zombieBestKills: 0, zombieBestSurvivalSeconds: 0, zombieBestPoints: 0, zombieCareerTotals: {}, zombieAnnexCampaignCosmetics: [], zombieAnnexCampaignChapters: [], zombieAnnexStoryIntel: [], zombieAnnexCampaignChapterXP: 0 },
    unlockedWeapons: ['arc-carbine','ion-sidearm','vanguard-burst','longwatch-dmr','closeout-blade'],
    unlockedAttachments: [],
    weaponLoadouts: {},
    equippedWeapon: 'arc-carbine',
    operatorId: 'sentinel',
    activeLoadoutId: 'alpha',
    loadouts: {
      alpha: { primary:'arc-carbine',secondary:'ion-sidearm',tactical:'recon-pulse',lethal:'arc-charge',perks:['mobility','fortified','quick-hands'] },
      bravo: { primary:'vanguard-burst',secondary:'ion-sidearm',tactical:'disruptor',lethal:'pulse-mine',perks:['mobility','quick-hands','scavenger'] },
      charlie: { primary:'longwatch-dmr',secondary:'closeout-blade',tactical:'recon-pulse',lethal:'arc-charge',perks:['fortified','quick-hands','scavenger'] },
    },
    achievements: [],
    zombieMatchHistory: [],
    matchHistory: [],
    replayHistory: [],
    replaySettings: { retentionCount: 4, maxStorageKB: 850, autoCleanup: true },
    zombieCareerMilestones: [],
  };
}

function supportedSave(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value) &&
    [1, 2, SAVE_VERSION].includes(value.version) &&
    value.profile && typeof value.profile === 'object' && !Array.isArray(value.profile));
}

function preserveRecovery(raw, storage) {
  if (typeof raw !== 'string' || !raw) return;
  try {
    // Keep the first unrecognized/corrupt source intact; never replace it with a blank profile.
    if (!storage.getItem(RECOVERY_KEY)) storage.setItem(RECOVERY_KEY, raw);
  } catch {}
}

function readBackup(storage) {
  try {
    const raw = storage.getItem(BACKUP_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw);
    return supportedSave(value) ? value : null;
  } catch { return null; }
}

export function getSaveRecoveryStatus() {
  return recoveryStatus;
}

export function getSaveRecoveryData() {
  try { return globalThis.localStorage?.getItem(RECOVERY_KEY) || ''; }
  catch { return ''; }
}

export function loadSave() {
  let storage;
  try { storage = globalThis.localStorage; } catch { storage = null; }
  if (!storage) {
    recoveryStatus = 'storage-unavailable';
    savePersistenceStatus = 'storage-unavailable';
    return defaultSave();
  }

  let raw = null;
  try { raw = storage.getItem(KEY); }
  catch {
    recoveryStatus = 'storage-unavailable';
    savePersistenceStatus = 'storage-unavailable';
    return defaultSave();
  }
  if (raw === null) {
    recoveryStatus = 'none';
    const fresh = defaultSave();
    writeSave(fresh);
    return fresh;
  }

  let data;
  try { data = JSON.parse(raw); }
  catch { data = null; }

  if (!supportedSave(data)) {
    preserveRecovery(raw, storage);
    const backup = readBackup(storage);
    if (backup) {
      recoveryStatus = 'backup-restored';
      const progression = normalizeProgression(backup);
      if (progression.changed) writeSave(backup);
      else {
        try { storage.setItem(KEY, JSON.stringify(backup)); } catch {}
      }
      return backup;
    }
    recoveryStatus = 'source-preserved-new-profile';
    const fresh = defaultSave();
    writeSave(fresh);
    return fresh;
  }

  recoveryStatus = 'none';
  // Migrate older profile shapes without discarding existing statistics or equipment.
  data.profile ||= {};
  data.unlockedWeapons = Array.isArray(data.unlockedWeapons) ? data.unlockedWeapons : [];
  data.unlockedAttachments = Array.isArray(data.unlockedAttachments) ? data.unlockedAttachments : [];
  data.achievements = Array.isArray(data.achievements) ? data.achievements : [];
  data.zombieMatchHistory = Array.isArray(data.zombieMatchHistory) ? data.zombieMatchHistory.slice(-20) : [];
  const normalizedReplayHistory = normalizeReplayHistory(data.replayHistory);
  const replayHistoryChanged = !Array.isArray(data.replayHistory) || JSON.stringify(data.replayHistory) !== JSON.stringify(normalizedReplayHistory);
  data.replayHistory = normalizedReplayHistory;
  const normalizedMatchHistory = normalizeMatchHistory(data.matchHistory, normalizedReplayHistory);
  const matchHistoryChanged = !Array.isArray(data.matchHistory) || JSON.stringify(data.matchHistory) !== JSON.stringify(normalizedMatchHistory);
  data.matchHistory = normalizedMatchHistory;
  const normalizedReplaySettings = normalizeReplaySettings(data.replaySettings);
  const replaySettingsChanged = JSON.stringify(data.replaySettings || null) !== JSON.stringify(normalizedReplaySettings);
  data.replaySettings = normalizedReplaySettings;
  let profileFieldsChanged = false;
  const normalizedMapIntel = normalizeMapDiscoveries(data.profile.mapIntelFound);
  if (!Array.isArray(data.profile.mapIntelFound) || JSON.stringify(data.profile.mapIntelFound) !== JSON.stringify(normalizedMapIntel)) profileFieldsChanged = true;
  data.profile.mapIntelFound = normalizedMapIntel;
  if (!data.profile.trainingLessons || typeof data.profile.trainingLessons !== 'object' || Array.isArray(data.profile.trainingLessons)) { data.profile.trainingLessons = {}; profileFieldsChanged = true; }
  if (typeof data.profile.trainingCompleted !== 'boolean') { data.profile.trainingCompleted = false; profileFieldsChanged = true; }
  data.profile.zombieModifierStats = data.profile.zombieModifierStats && typeof data.profile.zombieModifierStats === 'object' && !Array.isArray(data.profile.zombieModifierStats) ? data.profile.zombieModifierStats : {};
  if (!data.profile.zombieCareerTotals || typeof data.profile.zombieCareerTotals !== 'object' || Array.isArray(data.profile.zombieCareerTotals)) { data.profile.zombieCareerTotals = {}; profileFieldsChanged = true; }
  if (!Array.isArray(data.profile.zombieAnnexCampaignCosmetics)) { data.profile.zombieAnnexCampaignCosmetics = []; profileFieldsChanged = true; }
  if (!Array.isArray(data.profile.zombieAnnexCampaignChapters)) { data.profile.zombieAnnexCampaignChapters = []; profileFieldsChanged = true; }
  if (!Array.isArray(data.profile.zombieAnnexStoryIntel)) { data.profile.zombieAnnexStoryIntel = []; profileFieldsChanged = true; }
  if (!Number.isFinite(Number(data.profile.zombieAnnexCampaignChapterXP))) { data.profile.zombieAnnexCampaignChapterXP = 0; profileFieldsChanged = true; }
  else { const cosmetics = [...new Set(data.profile.zombieAnnexCampaignCosmetics.filter(id => typeof id === 'string'))]; if (cosmetics.length !== data.profile.zombieAnnexCampaignCosmetics.length) profileFieldsChanged = true; data.profile.zombieAnnexCampaignCosmetics = cosmetics; }
  data.profile.zombieAnnexCampaignChapters = [...new Set(data.profile.zombieAnnexCampaignChapters.filter(id => typeof id === 'string'))];
  data.profile.zombieAnnexStoryIntel = [...new Set(data.profile.zombieAnnexStoryIntel.filter(id => typeof id === 'string'))];
  if (!Array.isArray(data.zombieCareerMilestones)) { data.zombieCareerMilestones = []; profileFieldsChanged = true; }
  data.weaponLoadouts = data.weaponLoadouts && typeof data.weaponLoadouts === 'object' && !Array.isArray(data.weaponLoadouts) ? data.weaponLoadouts : {};
  data.loadouts = data.loadouts && typeof data.loadouts === 'object' && !Array.isArray(data.loadouts) ? data.loadouts : {};
  data.profile.deaths ??= 0;
  if (!Number.isFinite(Number(data.profile.incompleteMatches))) { data.profile.incompleteMatches = 0; profileFieldsChanged = true; }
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
  data.profile.zombieBestKills ??= 0;
  data.profile.zombieBestSurvivalSeconds ??= 0;
  data.profile.zombieBestPoints ??= 0;
  if (data.version < SAVE_VERSION) {
    data.weaponLoadouts ||= {};
    data.equippedWeapon ||= 'arc-carbine';
    data.activeLoadoutId ||= 'alpha';
    data.loadouts ||= {};
    data.loadouts.alpha ||= { primary:data.equippedWeapon,secondary:'ion-sidearm',tactical:'recon-pulse',lethal:'arc-charge',perks:['mobility','fortified','quick-hands'] };
    data.loadouts.bravo ||= { primary:'vanguard-burst',secondary:'ion-sidearm',tactical:'disruptor',lethal:'pulse-mine',perks:['mobility','quick-hands','scavenger'] };
    data.loadouts.charlie ||= { primary:'longwatch-dmr',secondary:'closeout-blade',tactical:'recon-pulse',lethal:'arc-charge',perks:['fortified','quick-hands','scavenger'] };
    data.version = SAVE_VERSION;
    writeSave(data);
  }
  const progression = normalizeProgression(data);
  if (progression.changed || profileFieldsChanged || replayHistoryChanged || replaySettingsChanged || matchHistoryChanged) writeSave(data);
  if (savePersistenceStatus === 'unknown') savePersistenceStatus = 'loaded';
  return data;
}

export function writeSave(data) {
  if (!data || typeof data !== 'object' || !data.profile || typeof data.profile !== 'object') { savePersistenceStatus = 'invalid-data'; return false; }
  let storage;
  try { storage = globalThis.localStorage; } catch { savePersistenceStatus = 'storage-unavailable'; return false; }
  if (!storage) { savePersistenceStatus = 'storage-unavailable'; return false; }
  try {
    data.matchHistory = normalizeMatchHistory(data.matchHistory, data.replayHistory);
    const serialized = JSON.stringify({ ...data, version: SAVE_VERSION });
    if (typeof serialized !== 'string') { savePersistenceStatus = 'serialization-failed'; return false; }
    const current = storage.getItem(KEY);
    if (current) {
      try {
        const parsed = JSON.parse(current);
        if (supportedSave(parsed)) { try { storage.setItem(BACKUP_KEY, current); } catch {} }
        else preserveRecovery(current, storage);
      } catch { preserveRecovery(current, storage); }
    }
    storage.setItem(KEY, serialized);
    if (storage.getItem(KEY) !== serialized) {
      savePersistenceStatus = 'verification-failed';
      return false;
    }
    data.version = SAVE_VERSION;
    savePersistenceStatus = 'saved';
    return true;
  } catch (error) {
    savePersistenceStatus = 'save-failed';
    console.warn('Could not save. Existing data was left untouched where storage allowed.', error);
    return false;
  }
}

export function getSavePersistenceStatus() {
  return savePersistenceStatus;
}

export function resetSave() {
  const fresh = defaultSave();
  if (!writeSave(fresh)) return fresh;
  try {
    const storage = globalThis.localStorage;
    storage?.removeItem(BACKUP_KEY);
    storage?.removeItem(RECOVERY_KEY);
    recoveryStatus = 'none';
  } catch (error) {
    savePersistenceStatus = 'save-failed';
    console.warn('The new profile was saved, but old recovery copies could not be cleared.', error);
  }
  return fresh;
}
