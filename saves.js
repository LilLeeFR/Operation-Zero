const KEY = 'operation-zero-save';
const SAVE_VERSION = 1;

function defaultSave() {
  return {
    version: SAVE_VERSION,
    profile: { level: 1, xp: 0, kills: 0, matches: 0, wins: 0, losses: 0, shots: 0, hits: 0, headshots: 0, zombieKills: 0, highestWave: 0 },
    unlockedWeapons: [],
    unlockedAttachments: [],
    achievements: [],
  };
}

export function loadSave() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    if (data && data.version === SAVE_VERSION) return data;
  } catch (error) {
    console.warn('Save data was damaged, so it was reset.', error);
  }
  const fresh = defaultSave();
  writeSave(fresh);
  return fresh;
}

export function writeSave(data) {
  try {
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
