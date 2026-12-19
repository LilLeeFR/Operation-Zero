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

test('current weapon catalog retains its eight authored unique profiles', () => {
  const source = fs.readFileSync(path.join(root, 'weapon-system.js'), 'utf8');
  const catalogBlock = source.match(/export const WEAPON_CATALOG = Object\.freeze\(\[([\s\S]*?)\n\]\);/);
  assert.ok(catalogBlock, 'Weapon catalog declaration is present');
  const ids = [...catalogBlock[1].matchAll(/id:\s*'([^']+)'/g)].map(match => match[1]);
  const names = [...catalogBlock[1].matchAll(/name:\s*'([^']+)'/g)].map(match => match[1]);
  assert.equal(ids.length, 8);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(names).size, names.length);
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
    'project-export.js',
    '.github/workflows/verify.yml',
    'tests/core-integrity.test.js',
    'tests/device-settings.test.js',
    'tests/release-audit.test.js',
    'tests/graphics-settings.test.js',
    'tests/ui-integrity.test.js',
    'tests/project-export.test.js',
  ];
  for (const file of requiredExportFiles) {
    assert.ok(checkpoint.includes("'" + file + "'"), 'Export manifest missing ' + file);
    assert.ok(fs.existsSync(path.join(root, file)), 'Export file does not exist: ' + file);
  }
});

test('game information panel reports the current verification stage accurately', () => {
  const menu = fs.readFileSync(path.join(root, 'menu.js'), 'utf8');
  assert.match(menu, /STAGE:<\/b> 22 Verification/);
  assert.match(menu, /automated checks passed; browser, controller and gameplay QA remain outstanding/);
  assert.doesNotMatch(menu, /STAGE:<\/b> 21 Performance/);
});
