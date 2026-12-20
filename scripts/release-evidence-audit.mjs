import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { basename, resolve } from 'node:path';
import { inspectArchiveEntries, inspectBrowserQaReport, inspectSourceManifest, inspectChecksumRecord } from '../release-evidence.js';

const localPath = process.env.OPERATION_ZERO_LOCAL_REPORT || 'browser-qa-report.json';
const productionPath = process.env.OPERATION_ZERO_PRODUCTION_REPORT || 'browser-qa-production-report.json';
const localUrl = process.env.OPERATION_ZERO_LOCAL_URL || 'http://127.0.0.1:4173';
const productionUrl = process.env.OPERATION_ZERO_PRODUCTION_URL || 'https://operation-zero.copsshow209.workers.dev';
const archivePath = process.argv[2] ? resolve(process.argv[2]) : null;
const requiredPaths = [
  'index.html', 'package.json', 'project-export.js', 'checkpoint.js',
  'README.md', 'RELEASE_READINESS.md', 'release-evidence.js',
  'tests/release-evidence.test.js', 'scripts/release-evidence-audit.mjs',
];
const readJson = async path => JSON.parse(await readFile(path, 'utf8'));
const [localReport, productionReport] = await Promise.all([readJson(localPath), readJson(productionPath)]);
const localQa = inspectBrowserQaReport(localReport, localUrl);
const productionQa = inspectBrowserQaReport(productionReport, productionUrl, {
  allowedSkips: [{
    name: 'Operating-system forced-colors and high-contrast UI support',
    reason: 'Source-only accessibility changes are validated against the checked-out local build; external deployment parity is not assumed.',
  }],
});
assert.equal(localQa.status, 'passed', 'Local browser QA report did not pass strict evidence validation: ' + localQa.detail);
assert.equal(productionQa.status, 'passed', 'Production browser QA report did not pass strict evidence validation: ' + productionQa.detail);

const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean);
const files = [];
for (const path of tracked) {
  if (/(^|\/)(?:\.git|node_modules|\.env(?:\.|$)|secrets?|credentials?)(?:\/|$)/i.test(path)) continue;
  const bytes = await readFile(path);
  files.push({ path, sha256: createHash('sha256').update(bytes).digest('hex'), size: bytes.byteLength });
}
const sourceCommit = process.env.GITHUB_SHA || execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const sourceManifest = { schemaVersion: 1, sourceCommit, files };
const manifestCheck = inspectSourceManifest(sourceManifest, sourceCommit, requiredPaths);
assert.equal(manifestCheck.status, 'passed', 'Tracked source manifest failed: ' + manifestCheck.detail);

let archive = null;
if (archivePath) {
  const bytes = await readFile(archivePath);
  const digest = createHash('sha256').update(bytes).digest('hex');
  const checksumPath = archivePath + '.sha256';
  const checksumRecord = await readFile(checksumPath, 'utf8');
  const checksum = inspectChecksumRecord(checksumRecord, basename(archivePath));
  assert.equal(checksum.status, 'passed', 'Archive checksum record is invalid.');
  assert.equal(checksum.digest, digest, 'Archive SHA-256 does not match the checksum file.');
  const entryNames = execFileSync('unzip', ['-Z', '-1', archivePath], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);
  const listing = execFileSync('zipinfo', ['-l', archivePath], { encoding: 'utf8' });
  const symlinkNames = new Set(listing.split(/\r?\n/).filter(line => /^\s*l[rwxst-]{9}\s/.test(line)).map(line => line.replace(/\s+->\s+.*$/, '').trim().split(/\s+/).at(-1)));
  const archiveEntries = entryNames.map(path => ({ path, type: symlinkNames.has(path) ? 'symlink' : path.endsWith('/') ? 'directory' : 'file' }));
  const archiveCheck = inspectArchiveEntries(archiveEntries, files.map(file => file.path));
  assert.equal(archiveCheck.status, 'passed', 'Archive entry validation failed: ' + archiveCheck.detail);
  for (const file of files) {
    const archived = execFileSync('unzip', ['-p', archivePath, file.path], { encoding: 'buffer', maxBuffer: Math.max(1024 * 1024, file.size + 1024) });
    assert.equal(archived.byteLength, file.size, 'Archive file size mismatch: ' + file.path);
    assert.equal(createHash('sha256').update(archived).digest('hex'), file.sha256, 'Archive file content mismatch: ' + file.path);
  }
  archive = { path: basename(archivePath), size: bytes.byteLength, sha256: digest, checksum: 'verified', entries: archiveEntries.length, sourceFilesVerified: files.length };
}

const evidence = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  sourceCommit: sourceManifest.sourceCommit,
  browserQa: { local: localQa, production: productionQa },
  sourceManifest: manifestCheck,
  sourceManifestFile: 'SOURCE-MANIFEST.json',
  deploymentProvenance: {
    status: 'unknown',
    detail: 'This workflow does not receive a source SHA from Cloudflare deployment metadata; no source-to-Worker match is asserted.',
  },
  physicalGates: [
    { id: 'gpu-hardware', status: 'manual' },
    { id: 'xbox-controller-and-vibration', status: 'manual' },
    { id: 'screen-reader-assistive-technology', status: 'manual' },
    { id: 'representative-device-performance', status: 'manual' },
  ],
  archive,
  status: archive ? 'candidate-verified-manual-gates-open' : 'source-and-browser-evidence-verified',
};
if (archive) {
  await writeFile('release-evidence-archive-verification.json', JSON.stringify({ generatedAt: evidence.generatedAt, sourceCommit: evidence.sourceCommit, archive, status: 'verified' }, null, 2) + '\n');
} else {
  await writeFile('SOURCE-MANIFEST.json', JSON.stringify(sourceManifest, null, 2) + '\n');
  await writeFile('release-evidence-report.json', JSON.stringify(evidence, null, 2) + '\n');
}
process.stdout.write('Release evidence audit passed: local and production browser QA, ' + files.length + ' tracked source files' + (archive ? ', archive SHA-256 verified' : '') + '.\n');
process.stdout.write('Deployment provenance and physical hardware/accessibility gates remain explicitly open.\n');
