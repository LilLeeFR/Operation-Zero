import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReleaseEvidence, compareDeploymentProvenance, evaluateReleaseGates,
  inspectArchiveEntries, inspectArtifactManifest, inspectBrowserQaReport, inspectChecksumRecord, inspectSourceManifest,
  inspectWorkerTraffic, normalizeSourceSha, readDeploymentSourceSha,
} from '../release-evidence.js';

const SHA = 'a'.repeat(40);
const HASH = 'b'.repeat(64);
const deployment = { id: 'deploy-1', versions: [{ version_id: 'version-1', percentage: 100 }] };

test('source commit normalization accepts only full hexadecimal Git SHAs', () => {
  assert.equal(normalizeSourceSha(SHA.toUpperCase()), SHA);
  assert.equal(normalizeSourceSha('a'.repeat(39)), null);
  assert.equal(normalizeSourceSha('z'.repeat(40)), null);
  assert.equal(normalizeSourceSha(null), null);
});

test('Worker traffic requires unique version IDs and an exact 100 percent total', () => {
  assert.equal(inspectWorkerTraffic(deployment).status, 'passed');
  assert.equal(inspectWorkerTraffic({ versions: [{ version_id: 'v1', percentage: 99 }] }).status, 'attention');
  assert.equal(inspectWorkerTraffic({ versions: [{ version_id: 'v1', percentage: 60 }, { version_id: 'v1', percentage: 40 }] }).status, 'attention');
  assert.equal(inspectWorkerTraffic({ versions: [{ version_id: 'v1', percentage: 120 }] }).status, 'attention');
  assert.equal(inspectWorkerTraffic({ versions: [] }).status, 'attention');
  assert.equal(inspectWorkerTraffic({}).status, 'attention');
});

test('deployment provenance is unknown when metadata has no source SHA', () => {
  assert.equal(readDeploymentSourceSha(deployment), null);
  assert.equal(compareDeploymentProvenance(SHA, deployment).status, 'unknown');
});

test('deployment provenance detects exact match and mismatch', () => {
  const tagged = { annotations: { 'github/sha': SHA } };
  assert.equal(compareDeploymentProvenance(SHA, tagged).status, 'passed');
  assert.equal(compareDeploymentProvenance('c'.repeat(40), tagged).status, 'blocked');
  assert.equal(compareDeploymentProvenance('bad', tagged).status, 'attention');
});

test('browser QA requires all checks passed and no runtime or request errors', () => {
  const report = { url: 'https://local.test', checks: [{ status: 'passed' }, { status: 'passed' }], pageErrors: [], failedSameOriginRequests: [] };
  assert.equal(inspectBrowserQaReport(report, 'https://local.test').status, 'passed');
  assert.equal(inspectBrowserQaReport(report, 'https://wrong.test').status, 'attention');
  assert.equal(inspectBrowserQaReport({ ...report, checks: [...report.checks, { status: 'skipped' }] }).status, 'attention');
  const approvedSkip = {
    status: 'skipped',
    name: 'Operating-system forced-colors and high-contrast UI support',
    reason: 'Source-only accessibility changes are validated against the checked-out local build; external deployment parity is not assumed.',
  };
  const allowed = inspectBrowserQaReport({ ...report, checks: [...report.checks, approvedSkip] }, 'https://local.test', { allowedSkips: [approvedSkip] });
  assert.equal(allowed.status, 'passed');
  assert.equal(allowed.toleratedSkipped, 1);
  assert.equal(inspectBrowserQaReport({ ...report, checks: [...report.checks, { ...approvedSkip, reason: 'different reason' }] }, 'https://local.test', { allowedSkips: [approvedSkip] }).status, 'attention');
  assert.equal(inspectBrowserQaReport({ ...report, checks: [...report.checks, approvedSkip, { status: 'skipped', name: 'another check' }] }, 'https://local.test', { allowedSkips: [approvedSkip] }).status, 'attention');
  assert.equal(inspectBrowserQaReport({ ...report, pageErrors: ['ReferenceError'] }).status, 'attention');
  assert.equal(inspectBrowserQaReport({ ...report, failedSameOriginRequests: [{ url: '/missing' }] }).status, 'attention');
  assert.equal(inspectBrowserQaReport({ checks: [] }).status, 'attention');
  assert.equal(inspectBrowserQaReport({ url: 'https://local.test', checks: [{ status: 'passed' }] }).status, 'attention', 'Runtime evidence arrays must be present, even when empty.');
});

test('artifact manifest validates safe unique paths and SHA-256 digests', () => {
  const valid = { files: [{ path: 'index.html', sha256: HASH, size: 100 }, { path: 'src/game.js', sha256: HASH, size: 200 }, { path: '.github/workflows/verify.yml', sha256: HASH, size: 300 }] };
  assert.equal(inspectArtifactManifest(valid, ['index.html', '.github/workflows/verify.yml']).status, 'passed');
  assert.equal(inspectArtifactManifest(valid, ['missing.js']).status, 'attention');
  assert.equal(inspectArtifactManifest({ files: [...valid.files, valid.files[0]] }).status, 'attention');
  assert.equal(inspectArtifactManifest({ files: [{ path: '../secret.txt', sha256: HASH }] }).status, 'attention');
  assert.equal(inspectArtifactManifest({ files: [{ path: '.env', sha256: HASH }] }).status, 'attention');
  assert.equal(inspectArtifactManifest({ files: [{ path: 'credentials.json', sha256: HASH }] }).status, 'attention');
  assert.equal(inspectArtifactManifest({ files: [{ path: 'config/secrets-prod.txt', sha256: HASH }] }).status, 'attention');
  assert.equal(inspectArtifactManifest({ files: [{ path: 'index.html', sha256: 'bad' }] }).status, 'attention');
  assert.equal(inspectArtifactManifest({ files: [{ path: 'index.html', sha256: HASH, size: -1 }] }).status, 'attention');
  assert.equal(inspectArtifactManifest({ files: [] }).status, 'attention');
});

test('checksum records validate digest and expected archive filename', () => {
  assert.equal(inspectChecksumRecord(HASH + '  Operation-Zero.zip', 'Operation-Zero.zip').status, 'passed');
  assert.equal(inspectChecksumRecord(HASH + '  other.zip', 'Operation-Zero.zip').status, 'attention');
  assert.equal(inspectChecksumRecord('invalid').status, 'attention');
});

test('release gate evaluator never treats manual or invalid states as ready', () => {
  assert.equal(evaluateReleaseGates([{ status: 'passed' }]).status, 'ready');
  assert.equal(evaluateReleaseGates([{ status: 'passed' }, { status: 'manual' }]).status, 'manual-review');
  assert.equal(evaluateReleaseGates([{ status: 'blocked' }]).status, 'blocked');
  assert.equal(evaluateReleaseGates([{ status: 'unknown' }]).status, 'blocked');
  assert.equal(evaluateReleaseGates([]).status, 'attention');
});

test('combined evidence keeps missing provenance and manual gates open', () => {
  const qa = { url: 'https://local.test', checks: [{ status: 'passed' }], pageErrors: [], failedSameOriginRequests: [] };
  const manifest = { files: [{ path: 'index.html', sha256: HASH, size: 1 }] };
  const result = buildReleaseEvidence({
    sourceCommit: SHA, deployment, localQa: qa, productionQa: { ...qa, url: 'https://prod.test' },
    localUrl: 'https://local.test', productionUrl: 'https://prod.test',
    artifactManifest: manifest, requiredPaths: ['index.html'],
    checksumRecord: HASH + '  Operation-Zero.zip', archiveName: 'Operation-Zero.zip',
    manualGates: [{ id: 'gpu', status: 'manual' }],
  });
  assert.equal(result.deployment.provenance.status, 'unknown');
  assert.equal(result.localQa.status, 'passed');
  assert.equal(result.productionQa.status, 'passed');
  assert.equal(result.overall.status, 'blocked');
});


test('source manifest must bind a valid file inventory to the exact checked-out commit', () => {
  const manifest = { schemaVersion: 1, sourceCommit: SHA, files: [{ path: 'index.html', sha256: HASH, size: 10 }] };
  assert.equal(inspectSourceManifest(manifest, SHA, ['index.html']).status, 'passed');
  assert.equal(inspectSourceManifest({ ...manifest, sourceCommit: 'bad' }, SHA).status, 'attention');
  assert.equal(inspectSourceManifest({ ...manifest, sourceCommit: 'c'.repeat(40) }, SHA).status, 'attention');
  assert.equal(inspectSourceManifest(manifest, 'bad').status, 'attention');
  assert.equal(inspectSourceManifest({ ...manifest, schemaVersion: 2 }, SHA).status, 'attention');
});

test('archive entry audit rejects traversal, duplicates, missing files and symlinks', () => {
  const entries = [{ path: 'index.html', type: 'file' }, { path: 'assets/game.js', type: 'file' }];
  assert.equal(inspectArchiveEntries(entries, ['index.html', 'assets/game.js']).status, 'passed');
  assert.equal(inspectArchiveEntries([{ path: './', type: 'directory' }, { path: './index.html', type: 'file' }], ['index.html']).status, 'passed');
  assert.equal(inspectArchiveEntries([{ path: './assets/../escape', type: 'file' }]).status, 'attention');
  assert.equal(inspectArchiveEntries([...entries, { path: '../outside.txt', type: 'file' }]).status, 'attention');
  assert.equal(inspectArchiveEntries([...entries, entries[0]]).status, 'attention');
  assert.equal(inspectArchiveEntries(entries, ['missing.js']).status, 'attention');
  assert.equal(inspectArchiveEntries([...entries, { path: 'assets/link', type: 'symlink' }]).status, 'attention');
  assert.equal(inspectArchiveEntries([{ path: 'C:/outside', type: 'file' }]).status, 'attention');
  assert.equal(inspectArchiveEntries([]).status, 'attention');
});
