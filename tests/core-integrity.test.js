import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHECKPOINT, PROJECT_FILES } from '../checkpoint.js';
import { loadSave, writeSave, resetSave, getSaveRecoveryStatus, getSaveRecoveryData } from '../saves.js';
import { loadGraphicsSettings, setGraphicsSetting, applyGraphicsSettings } from '../settings-system.js';
import { MAX_PLAYER_LEVEL, xpForLevel, getLevelForXP, getProgressionSnapshot, awardProgressionXP, normalizeProgression } from '../progression-system.js';
import { MAPS, MULTIPLAYER_MAP_IDS, MAP_SELECT_OPTIONS, getMapDefinition } from '../map-system.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

function makeStorage(seed = {}) {
  const data = new Map(Object.entries(seed));
  return {
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, String(value)); },
    removeItem(key) { data.delete(key); },
    clear() { data.clear(); },
  };
}

test('fresh profile initializes the supported schema and starter inventory', () => {
  globalThis.localStorage = makeStorage();
  const save = loadSave();
  assert.equal(save.version, 3);
  assert.equal(save.profile.level, 1);
  assert.ok(save.unlockedWeapons.includes('arc-carbine'));
  assert.ok(save.loadouts.alpha);
  assert.equal(getSaveRecoveryStatus(), 'none');
});

test('valid previous save is retained as last-known-good backup', () => {
  const storage = makeStorage();
  globalThis.localStorage = storage;
  const save = resetSave();
  save.profile.kills = 7;
  assert.equal(writeSave(save), true);
  const backup = JSON.parse(storage.getItem('operation-zero-save-backup'));
  assert.equal(backup.profile.kills, 0);
  assert.equal(JSON.parse(storage.getItem('operation-zero-save')).profile.kills, 7);
});

test('malformed save is preserved before a clean profile is initialized', () => {
  const storage = makeStorage({ 'operation-zero-save': '{broken-json' });
  globalThis.localStorage = storage;
  const save = loadSave();
  assert.equal(save.version, 3);
  assert.equal(getSaveRecoveryStatus(), 'source-preserved-new-profile');
  assert.equal(getSaveRecoveryData(), '{broken-json');
  assert.equal(JSON.parse(storage.getItem('operation-zero-save')).version, 3);
});

test('unsupported future save schema is preserved rather than interpreted', () => {
  const raw = JSON.stringify({ version: 99, profile: { kills: 41 }, futureField: true });
  const storage = makeStorage({ 'operation-zero-save': raw });
  globalThis.localStorage = storage;
  const save = loadSave();
  assert.equal(save.version, 3);
  assert.equal(getSaveRecoveryData(), raw);
  assert.equal(getSaveRecoveryStatus(), 'source-preserved-new-profile');
});

test('version 2 save migrates to version 3 without losing profile statistics', () => {
  const storage = makeStorage({
    'operation-zero-save': JSON.stringify({ version: 2, profile: { kills: 19, xp: 1250 }, equippedWeapon: 'arc-carbine' }),
  });
  globalThis.localStorage = storage;
  const save = loadSave();
  assert.equal(save.version, 3);
  assert.equal(save.profile.kills, 19);
  assert.equal(save.profile.level, 3);
  assert.ok(save.loadouts.alpha);
  assert.equal(JSON.parse(storage.getItem('operation-zero-save')).version, 3);
});


test('valid backup restores a malformed primary save and preserves its source', () => {
  const backup = { version: 3, profile: { level: 4, xp: 2500, kills: 12 }, unlockedWeapons: ['arc-carbine'], unlockedAttachments: [], weaponLoadouts: {}, equippedWeapon: 'arc-carbine', activeLoadoutId: 'alpha', loadouts: {}, achievements: [] };
  const raw = '{truncated-primary';
  const storage = makeStorage({
    'operation-zero-save': raw,
    'operation-zero-save-backup': JSON.stringify(backup),
  });
  globalThis.localStorage = storage;

  const restored = loadSave();
  assert.equal(getSaveRecoveryStatus(), 'backup-restored');
  assert.equal(restored.profile.kills, 12);
  assert.equal(getSaveRecoveryData(), raw);
  assert.equal(JSON.parse(storage.getItem('operation-zero-save')).profile.kills, 12);
});

test('write failure reports false and leaves the primary save untouched', () => {
  const original = JSON.stringify({ version: 3, profile: { level: 2, xp: 500, kills: 3 } });
  const storage = {
    getItem(key) { return key === 'operation-zero-save' ? original : null; },
    setItem() { throw new Error('simulated quota failure'); },
  };
  globalThis.localStorage = storage;
  const next = { version: 3, profile: { level: 3, xp: 1250, kills: 9 } };

  assert.equal(writeSave(next), false);
  assert.equal(storage.getItem('operation-zero-save'), original);
});

test('save loading falls back safely when browser storage is unavailable', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('storage blocked'); } });
    const save = loadSave();
    assert.equal(save.version, 3);
    assert.equal(save.profile.level, 1);
    assert.equal(getSaveRecoveryStatus(), 'storage-unavailable');
    assert.equal(writeSave(save), false);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});

test('graphics settings normalize, persist and apply supported quality presets', () => {
  const storage = makeStorage();
  assert.equal(loadGraphicsSettings(storage).quality, 'high');
  assert.equal(setGraphicsSetting('quality', 'balanced', storage).quality, 'balanced');
  assert.equal(loadGraphicsSettings(storage).quality, 'balanced');
  const renderer = { pixelRatio: 0, shadowMap: { enabled: false }, setPixelRatio(value) { this.pixelRatio = value; } };
  const oldDpr = globalThis.devicePixelRatio;
  globalThis.devicePixelRatio = 2;
  assert.equal(applyGraphicsSettings(renderer, { quality: 'low' }), true);
  assert.equal(renderer.pixelRatio, 1);
  assert.equal(renderer.shadowMap.enabled, false);
  applyGraphicsSettings(renderer, { quality: 'high' });
  assert.equal(renderer.pixelRatio, 1.75);
  assert.equal(renderer.shadowMap.enabled, true);
  if (oldDpr === undefined) delete globalThis.devicePixelRatio;
  else globalThis.devicePixelRatio = oldDpr;
});

test('progression XP thresholds and level boundaries are consistent', () => {
  assert.equal(xpForLevel(1), 0);
  assert.equal(xpForLevel(2), 500);
  assert.equal(xpForLevel(3), 1250);
  assert.equal(getLevelForXP(499), 1);
  assert.equal(getLevelForXP(500), 2);
  assert.equal(getLevelForXP(xpForLevel(MAX_PLAYER_LEVEL)), MAX_PLAYER_LEVEL);
  assert.equal(getProgressionSnapshot({ profile: { xp: 0 } }).rank, 'RECRUIT');
});

test('XP awards unlock rewards once and normalization preserves existing gear', () => {
  const save = { profile: { xp: 0 }, unlockedWeapons: ['custom-legacy'], unlockedAttachments: [], achievements: [] };
  const result = awardProgressionXP(save, 500);
  assert.equal(result.level, 2);
  assert.ok(save.unlockedAttachments.includes('flux'));
  assert.ok(save.unlockedWeapons.includes('custom-legacy'));
  const again = normalizeProgression(save);
  assert.equal(again.rewards.length, 0);
});

test('all authored map definitions and selectable multiplayer arenas are complete', () => {
  assert.equal(MULTIPLAYER_MAP_IDS.length, 10);
  assert.equal(MAP_SELECT_OPTIONS.length, 11);
  for (const id of ['training', ...MULTIPLAYER_MAP_IDS]) {
    const map = getMapDefinition(id);
    assert.equal(map.id, id);
    assert.equal(map.rivals.length, 6);
    assert.equal(map.searchSites.length, 2);
    assert.ok(map.blueSpawn && map.redSpawn);
    assert.ok(map.objectives.domination.length === 3);
    assert.ok(map.objectives.hardpoint.length === 4);
    assert.ok(map.objectives['king-of-hill'].length === 1);
    assert.ok(map.cover.every(item => item.length >= 5));
  }
  assert.equal(Object.keys(MAPS).length, 11);
});

test('project manifest resolves every shipped source and documentation file', () => {
  assert.ok(PROJECT_FILES.length > 35);
  for (const file of PROJECT_FILES) {
    assert.ok(fs.existsSync(path.join(root, file)), `Missing manifest file: ${file}`);
  }
  assert.equal(CHECKPOINT.version, '2.1.0');
});

test('browser entry points and HTML identifiers are structurally consistent', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /type="importmap"/);
  assert.match(html, /src="\.\/main\.js"/);
  assert.ok(fs.existsSync(path.join(root, 'styles.css')));
  const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]);
  assert.equal(ids.length, new Set(ids).size, 'HTML contains duplicate IDs');
});

test('all relative JavaScript imports resolve to files in the repository', () => {
  const jsFiles = [];
  function walk(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.js')) jsFiles.push(full);
    }
  }
  walk(root);
  const missing = [];
  for (const file of jsFiles) {
    const source = fs.readFileSync(file, 'utf8');
    for (const match of source.matchAll(/(?:from\s*|import\s*)['"]([^'"]+)['"]/g)) {
      if (match[1].startsWith('.') && !fs.existsSync(path.resolve(path.dirname(file), match[1]))) {
        missing.push(`${path.relative(root, file)} -> ${match[1]}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});

test('accessible loading, navigation, announcements, dialogs and motion preferences are present', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  assert.match(html, /id="loading"[^>]*aria-live="polite"/);
  assert.match(html, /<nav id="menu-list"[^>]*aria-label="Main menu options"/);
  assert.match(html, /id="combat-announcement" role="status" aria-live="polite"/);
  assert.match(html, /id="ffa-result" role="dialog" aria-modal="true" aria-labelledby=/);
  assert.match(html, /id="range-pause" role="dialog" aria-modal="true" aria-labelledby=/);
  assert.match(html, /id="confirm-overlay" role="dialog" aria-modal="true" aria-labelledby=/);
  assert.match(css, /:focus-visible|:focus/);
  assert.match(css, /prefers-reduced-motion/);
});

test('literal menu and gameplay DOM lookups have matching HTML or template declarations', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const menu = fs.readFileSync(path.join(root, 'menu.js'), 'utf8');
  const range = fs.readFileSync(path.join(root, 'range.js'), 'utf8');
  const declared = new Set([html, menu, range].flatMap(source =>
    [...source.matchAll(/\\bid=["']([^"']+)["']/g)].map(match => match[1])
  ));
  const missing = [];
  for (const [file, source] of [['menu.js', menu], ['range.js', range]]) {
    for (const match of source.matchAll(/\\$\\(['"]([^'"]+)['"]\\)|getElementById\\(['"]([^'"]+)['"]\\)/g)) {
      const id = match[1] || match[2];
      if (!declared.has(id)) missing.push(file + ': ' + id);
    }
  }
  assert.deepEqual(missing, []);
});

test('application boot exposes explicit range readiness and records degraded initialization failures', () => {
  const main = fs.readFileSync(new URL('../main.js', import.meta.url), 'utf8');
  assert.match(main, /const bootFailures = \[\]/);
  assert.match(main, /bootFailures\.push\(\{ step: name, message: String\(error\?\.message \|\| error\) \}\)/);
  assert.match(main, /window\.operationZeroBootStatus = Object\.freeze\(\{/);
  assert.match(main, /rangeReady: Boolean\(range && typeof range\.enter === 'function'\)/);
});


test('live GAME INFORMATION checkpoint matches the completed main-branch stage', () => {
  const status = fs.readFileSync(path.join(root, 'PROJECT_STATUS.md'), 'utf8');
  assert.equal(CHECKPOINT.CURRENT_STAGE, CHECKPOINT.currentStage);
  assert.equal(CHECKPOINT.LAST_COMPLETED_STAGE, CHECKPOINT.lastCompletedStage);
  assert.equal(CHECKPOINT.NEXT_STAGE, CHECKPOINT.nextStage);
  assert.match(CHECKPOINT.LAST_COMPLETED_STAGE, /^481\b/);
  assert.match(CHECKPOINT.NEXT_STAGE, /^482\b/);
  assert.match(status, /\*\*Current stage:\*\* 482 — first-person character presentation upgrade in progress/);
  assert.match(status, /\*\*Last fully accepted stage:\*\* 481/);
});
