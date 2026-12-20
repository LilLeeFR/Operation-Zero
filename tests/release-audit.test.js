import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('literal menu and combat element lookups resolve to declared or generated IDs', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const menu = fs.readFileSync(path.join(root, 'menu.js'), 'utf8');
  const range = fs.readFileSync(path.join(root, 'range.js'), 'utf8');

  assert.match(menu, /const \$ = id => document\.getElementById\(id\)/);
  assert.match(range, /const \$ = id => document\.getElementById\(id\)/);

  const declared = new Set(
    [...[html, menu, range].join('\n').matchAll(/\bid=["']([^"']+)["']/g)]
      .map(match => match[1])
  );
  const unresolved = [];

  for (const [file, source] of [['menu.js', menu], ['range.js', range]]) {
    const references = new Set(
      [...source.matchAll(/\$\(\s*['"]([^'"]+)['"]\s*\)/g)]
        .map(match => match[1])
    );
    for (const id of references) {
      if (!declared.has(id)) unresolved.push(file + ': #' + id);
    }
  }

  assert.deepEqual(unresolved, []);
});

test('weapon catalog contains 45 unique fictional profiles and all primary loadout IDs', () => {
  const source = fs.readFileSync(path.join(root, 'weapon-system.js'), 'utf8');
  const loadouts = fs.readFileSync(path.join(root, 'loadout-system.js'), 'utf8');
  const catalogBlock = source.match(/export const WEAPON_CATALOG = Object\.freeze\(\[([\s\S]*?)\n\]\);/);
  const additionalBlock = source.match(/const ADDITIONAL_WEAPON_CATALOG = Object\.freeze\(\[([\s\S]*?)\]\.map/);
  assert.ok(catalogBlock, 'Weapon catalog declaration is present');
  assert.ok(additionalBlock, 'Additional catalog declaration is present');
  const sourceEntries = catalogBlock[1] + additionalBlock[1];
  const ids = [...sourceEntries.matchAll(/id:\s*'([^']+)'/g)].map(match => match[1]);
  const names = [...sourceEntries.matchAll(/name:\s*'([^']+)'/g)].map(match => match[1]);
  const primaryBlock = loadouts.match(/export const PRIMARY_WEAPON_IDS = Object\.freeze\(\[([\s\S]*?)\n\]\);/);
  const secondaryBlock = loadouts.match(/export const SECONDARY_WEAPON_IDS = Object\.freeze\(\[([\s\S]*?)\]\);/);
  assert.ok(primaryBlock && secondaryBlock, 'Loadout weapon slots are declared');
  const primaryIds = [...primaryBlock[1].matchAll(/'([^']+)'/g)].map(match => match[1]);
  const secondaryIds = [...secondaryBlock[1].matchAll(/'([^']+)'/g)].map(match => match[1]);
  assert.equal(ids.length, 45);
  assert.equal(new Set(ids).size, 45);
  assert.equal(new Set(names).size, 45);
  assert.equal(primaryIds.length, 43);
  assert.equal(secondaryIds.length, 2);
  assert.deepEqual(new Set([...primaryIds, ...secondaryIds]), new Set(ids));
  assert.ok(ids.includes('arc-carbine'));
  assert.ok(ids.includes('closeout-blade'));
});


test('GAME CODE provides source browsing, per-file actions, text export and ZIP packaging', () => {
  const menu = fs.readFileSync(path.join(root, 'menu.js'), 'utf8');
  const checkpoint = fs.readFileSync(path.join(root, 'checkpoint.js'), 'utf8');
  const exporter = fs.readFileSync(path.join(root, 'project-export.js'), 'utf8');

  assert.match(menu, /\['GAME CODE', projectCodeHtml\]/);
  assert.match(menu, /id="project-file-select"/);
  assert.match(menu, /id="project-file-content"/);
  assert.ok(menu.includes('textarea:not([disabled])'));
  assert.ok(menu.includes("active?.tagName === 'BUTTON' || active?.tagName === 'SELECT'"));
  assert.match(menu, /id="project-copy-file"/);
  assert.match(menu, /id="project-download-file"/);
  assert.match(menu, /id="project-download-zip"/);
  assert.match(menu, /createZipArchive\(files\)/);
  assert.match(menu, /navigator\.clipboard\.writeText\(file\.content\)/);
  assert.match(menu, /operation-zero-export\.txt/);
  assert.match(exporter, /export function createZipArchive/);
  assert.match(exporter, /export async function loadProjectFiles/);

  const requiredExportFiles = [
    'renderer-runtime.js',
    'tests/renderer-runtime.test.js',
    'RENDERER_RUNTIME_STATUS.md',
    'ai-settings.js',
    'keyboard-settings.js',
    'tests/keyboard-settings.test.js',
    'tests/ai-settings.test.js',
    'project-export.js',
    '.github/workflows/verify.yml',
    'RELEASE_READINESS.md',
    'STAGE22_HANDOFF.md',
    '.github/workflows/release-candidate.yml',
    '.github/workflows/browser-qa.yml',
    'scripts/browser-qa.mjs',
    'tests/post-connector-integration.test.js',
    'tests/save-persistence.test.js',
    'tests/core-integrity.test.js',
    'tests/device-settings.test.js',
    'tests/release-audit.test.js',
    'tests/graphics-settings.test.js',
    'tests/ui-integrity.test.js',
    'tests/project-export.test.js',
    'tests/zombie-annex-archive.test.js',
    'replay-system.js',
    'tests/replay-system.test.js',
    'tests/replay-viewer.test.js',
    'tests/accessibility-settings.test.js',
    'ACCESSIBILITY_STATUS.md',
    'tests/accessible-hud.test.js',
    'accessible-dialogs.js',
    'tests/accessible-dialogs.test.js',
    'tests/accessible-navigation.test.js',
    'tests/accessible-menu-navigation.test.js',
    'tests/gameplay-accessibility.test.js',
    'tests/accessible-event-announcements.test.js',
    'tests/replay-accessibility.test.js',
    'tests/profile-accessibility.test.js',
    'tests/operator-collection-accessibility.test.js',
    'tests/accessible-challenges.test.js',
    'tests/training-map-accessibility.test.js',
    'tests/accessible-objective-hud.test.js',
    'tests/replay-retention.test.js',
    'tests/cinematic-endings.test.js',
    'training-system.js',
    'tests/training-facility.test.js',
    'REPLAY_SYSTEM_STATUS.md',
  ];
  for (const file of requiredExportFiles) {
    assert.ok(checkpoint.includes("'" + file + "'"), 'Export manifest missing ' + file);
    assert.ok(fs.existsSync(path.join(root, file)), 'Export file does not exist: ' + file);
  }
});

test('game information panel reports the current verification stage accurately', () => {
  const menu = fs.readFileSync(path.join(root, 'menu.js'), 'utf8');
  assert.match(menu, /CHECKPOINT\.lastCompletedStage/);
  assert.match(menu, /CHECKPOINT\.nextStage/);
  assert.match(menu, /CHECKPOINT\.finalReleaseStatus/);
  assert.match(menu, /CHECKPOINT\.deploymentStatus/);
  assert.match(menu, /Easy, Normal and Hard difficulty is selectable in Settings/);
  assert.doesNotMatch(menu, /336 automated tests passed/);
});

test('complete GAME CODE manifest contains unique existing repository files', () => {
  const checkpoint = fs.readFileSync(path.join(root, 'checkpoint.js'), 'utf8');
  const manifest = checkpoint.match(/export const PROJECT_FILES = \[([\s\S]*?)\n\];/);
  assert.ok(manifest, 'Project export manifest is declared');
  const paths = [...manifest[1].matchAll(/'([^']+)'/g)].map(match => match[1]);
  assert.ok(paths.length >= 139, 'Manifest retains the established project sources and assets');
  assert.equal(new Set(paths).size, paths.length, 'Manifest paths are unique');
  for (const file of paths) {
    assert.ok(fs.existsSync(path.join(root, file)), 'Manifest file exists: ' + file);
  }
});

test('AI difficulty settings are wired to all match AI resets and preserve Zombie scaling', () => {
  const ai = fs.readFileSync(path.join(root, 'ai-system.js'), 'utf8');
  const range = fs.readFileSync(path.join(root, 'range.js'), 'utf8');
  const menu = fs.readFileSync(path.join(root, 'menu.js'), 'utf8');
  const settings = fs.readFileSync(path.join(root, 'ai-settings.js'), 'utf8');

  assert.match(settings, /AI_DIFFICULTIES = Object\.freeze\(\['easy', 'normal', 'hard'\]\)/);
  assert.match(ai, /speedMultiplier: 0\.85/);
  assert.match(ai, /speedMultiplier: 1\.12/);
  assert.match(ai, /this\.speed = clamp\(speed \* difficultyProfile\.speedMultiplier/);
  assert.match(ai, /this\.viewDistance = clamp\(viewDistance \* difficultyProfile\.viewDistanceMultiplier/);
  assert.match(ai, /this\.thinkInterval = difficultyProfile\.thinkInterval/);
  assert.match(ai, /config\.team === 'zombies' \? 'normal' : this\.difficulty/);
  const constructors = [...range.matchAll(/new AISystem\(\{ colliders: world\.colliders, difficulty: getAIDifficultySettings\(\)\.difficulty \}\)/g)];
  assert.equal(constructors.length, 3, 'Initial match creation and both match reset paths use saved difficulty');
  assert.match(menu, /id="ai-difficulty"/);
  assert.match(menu, /setAIDifficulty\(aiDifficulty\.value\)/);
});

test('keyboard bindings are wired into movement, gameplay actions and settings remapping', () => {
  const settings = fs.readFileSync(path.join(root, 'keyboard-settings.js'), 'utf8');
  const player = fs.readFileSync(path.join(root, 'rosie/roseblox.js'), 'utf8');
  const range = fs.readFileSync(path.join(root, 'range.js'), 'utf8');
  const menu = fs.readFileSync(path.join(root, 'menu.js'), 'utf8');
  assert.match(settings, /DEFAULT_KEYBOARD_BINDINGS/);
  assert.match(player, /this\.keys\.has\(this\.keyboardBindings\.forward\)/);
  assert.match(player, /this\.keys\.has\(this\.keyboardBindings\.jump\)/);
  assert.match(player, /event\.code === this\.keyboardBindings\.pause/);
  assert.match(range, /event\.code === keys\.reload/);
  assert.match(range, /event\.code === keys\.interact/);
  assert.match(range, /keyboardBindings: getKeyboardBindings\(\)/);
  assert.match(range, /player\.setKeyboardBindings\(getKeyboardBindings\(\)\)/);
  assert.match(player, /setKeyboardBindings\(bindings\)/);
  assert.match(menu, /data-key-remap/);
  assert.match(menu, /setKeyboardBinding\(action, event\.code\)/);
  assert.match(menu, /if \(getKeyboardRemapping\(\)\) cancelKeyboardRemap\(\)/);
  assert.match(menu, /controllerInput\?\.cancelRemap\(\)/);
});

test('first-person weapon view model is integrated with weapon events and match lifecycle', () => {
  const viewModel = fs.readFileSync(path.join(root, 'weapon-viewmodel.js'), 'utf8');
  const range = fs.readFileSync(path.join(root, 'range.js'), 'utf8');
  assert.match(viewModel, /createWeaponViewModel/);
  assert.match(viewModel, /snapshot\.aiming/);
  assert.match(viewModel, /snapshot\.reloading/);
  assert.match(viewModel, /trigger\(type\)/);
  assert.match(range, /scene\.add\(camera\)/);
  assert.match(range, /createWeaponViewModel\(camera, getSelectedOperator\(\)\)/);
  assert.match(range, /weaponViewModel\.trigger\(event\.type\)/);
  assert.match(range, /weaponViewModel\.update\(dt, weaponState/);
  assert.match(range, /weaponViewModel\.setVisible\(false\)/);
});


test('Stage 23 release packaging is verification-gated and does not deploy or publish', () => {
  const workflow = fs.readFileSync(path.join(root, '.github/workflows/release-candidate.yml'), 'utf8');
  const readiness = fs.readFileSync(path.join(root, 'RELEASE_READINESS.md'), 'utf8');
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  assert.ok(workflow.includes('workflow_dispatch'));
  assert.ok(workflow.includes('branches:'));
  assert.ok(workflow.includes('release-candidate/**'));
  assert.ok(workflow.includes('tags:'));
  assert.ok(workflow.includes('npm run verify'));
  assert.ok(workflow.includes('node scripts/browser-qa.mjs'));
  assert.ok(workflow.includes('OPERATION_ZERO_URL: https://operation-zero.copsshow209.workers.dev'));
  assert.ok(workflow.includes('Browser-QA-Production-'));
  assert.ok(workflow.includes('sha256sum'));
  assert.ok(workflow.includes('unzip -t'));
  assert.ok(workflow.includes('actions/upload-artifact@v4'));
  assert.ok(workflow.includes('browser-qa-failure.png'));
  const browserWorkflow = fs.readFileSync(path.join(root, '.github/workflows/browser-qa.yml'), 'utf8');
  assert.ok(browserWorkflow.includes('browser-qa-production-failure.png'));
  assert.ok(browserWorkflow.includes('browser-qa-failure.png'));
  assert.ok(workflow.includes('retention-days: 90'));
  assert.ok(!/wrangler|gh release create/i.test(workflow), 'Packaging must not silently deploy or publish a final release.');
  assert.ok(readiness.includes('GPU-enabled browser launch'));
  assert.ok(readiness.includes('Physical Xbox controller'));
  assert.ok(readiness.includes('Screen-reader'));
  assert.ok(readiness.includes('Real-device performance'));
  assert.ok(readme.includes('Stage 23 release candidates are gated by browser QA and checksummed source packaging'));
});

test('Stages 123–132 release diagnostics are included in the source export manifest', () => {
  const checkpoint = fs.readFileSync(path.join(root, 'checkpoint.js'), 'utf8');
  for (const file of ['release-diagnostics.js', 'tests/release-diagnostics.test.js', 'RELEASE_DIAGNOSTICS_STATUS.md']) {
    assert.ok(checkpoint.includes("'" + file + "'"), 'Export manifest includes ' + file);
    assert.ok(fs.existsSync(path.join(root, file)), 'Exported diagnostics file exists: ' + file);
  }
});
