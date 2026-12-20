const SHA = /^[a-f0-9]{40}$/i;
const DIGEST = /^[a-f0-9]{64}$/i;
function safeArtifactPath(path) {
  if (typeof path !== 'string' || !path || path.startsWith('/') || path.includes('\\')) return false;
  const segments = path.split('/');
  return segments.every(segment => segment && segment !== '.' && segment !== '..' &&
    segment !== '.git' && segment !== 'node_modules' &&
    !/^\.env(?:\.|$)/i.test(segment) &&
    !/^(?:secrets?|credentials?)(?:[._-].*)?$/i.test(segment) &&
    /^[A-Za-z0-9._-]+$/.test(segment));
}
const STATUS = new Set(['passed', 'manual', 'blocked']);

export function normalizeSourceSha(value) {
  return typeof value === 'string' && SHA.test(value.trim()) ? value.trim().toLowerCase() : null;
}

export function inspectWorkerTraffic(deployment) {
  const versions = deployment?.versions;
  if (!Array.isArray(versions) || versions.length === 0) {
    return { status: 'attention', totalPercentage: 0, versions: [], detail: 'Deployment has no version traffic records.' };
  }
  const seen = new Set();
  let totalPercentage = 0;
  const normalized = [];
  for (const entry of versions) {
    const id = typeof entry?.version_id === 'string' ? entry.version_id.trim() : '';
    const percentage = Number(entry?.percentage);
    if (!id || seen.has(id) || !Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
      return { status: 'attention', totalPercentage, versions: normalized, detail: 'Deployment contains a missing, duplicate or invalid version traffic record.' };
    }
    seen.add(id);
    totalPercentage += percentage;
    normalized.push({ versionId: id, percentage });
  }
  const validTotal = Math.abs(totalPercentage - 100) <= 0.000001;
  return {
    status: validTotal ? 'passed' : 'attention',
    totalPercentage,
    versions: normalized,
    detail: validTotal ? 'Version traffic is valid and totals 100%.' : 'Version traffic totals ' + totalPercentage + '% instead of 100%.',
  };
}

export function readDeploymentSourceSha(deployment) {
  const candidates = [
    deployment?.annotations?.['workers/source_sha'],
    deployment?.annotations?.['github/sha'],
    deployment?.annotations?.['github/commit_sha'],
    deployment?.annotations?.['workers/git_sha'],
    deployment?.metadata?.annotations?.['workers/source_sha'],
    deployment?.metadata?.annotations?.['github/sha'],
  ];
  for (const candidate of candidates) {
    const sha = normalizeSourceSha(candidate);
    if (sha) return sha;
  }
  return null;
}

export function compareDeploymentProvenance(sourceCommit, deployment) {
  const expected = normalizeSourceSha(sourceCommit);
  if (!expected) return { status: 'attention', expected: null, actual: null, detail: 'Expected source commit is not a full 40-character Git SHA.' };
  const actual = readDeploymentSourceSha(deployment);
  if (!actual) return { status: 'unknown', expected, actual: null, detail: 'Worker deployment metadata does not expose a verifiable source Git SHA.' };
  const match = expected === actual;
  return { status: match ? 'passed' : 'blocked', expected, actual, detail: match ? 'Worker deployment metadata matches the requested source commit.' : 'Worker deployment metadata points to a different source commit.' };
}

export function inspectBrowserQaReport(report, expectedUrl, options = {}) {
  if (!report || typeof report !== 'object' || !Array.isArray(report.checks) || report.checks.length === 0) {
    return { status: 'attention', passed: 0, skipped: 0, toleratedSkipped: 0, failed: 0, detail: 'Browser QA report is missing or has no checks.' };
  }
  const passed = report.checks.filter(item => item?.status === 'passed').length;
  const skippedChecks = report.checks.filter(item => item?.status === 'skipped');
  const skipped = skippedChecks.length;
  const allowedSkips = Array.isArray(options.allowedSkips) ? options.allowedSkips : [];
  const isAllowedSkip = item => allowedSkips.some(allowed =>
    allowed && item?.name === allowed.name && item?.reason === allowed.reason
  );
  const toleratedSkipped = skippedChecks.filter(isAllowedSkip).length;
  const unapprovedSkipped = skipped - toleratedSkipped;
  const failed = report.checks.length - passed - skipped;
  const hasErrorArrays = Array.isArray(report.pageErrors) && Array.isArray(report.failedSameOriginRequests);
  const pageErrors = Array.isArray(report.pageErrors) ? report.pageErrors.length : 0;
  const failedRequests = Array.isArray(report.failedSameOriginRequests) ? report.failedSameOriginRequests.length : 0;
  const urlMatches = !expectedUrl || report.url === expectedUrl;
  const valid = failed === 0 && unapprovedSkipped === 0 && pageErrors === 0 && failedRequests === 0 && hasErrorArrays && urlMatches;
  const reasons = [];
  if (failed) reasons.push(failed + ' failed check(s)');
  if (unapprovedSkipped) reasons.push(unapprovedSkipped + ' unapproved skipped check(s)');
  if (pageErrors) reasons.push(pageErrors + ' page error(s)');
  if (failedRequests) reasons.push(failedRequests + ' failed same-origin request(s)');
  if (!hasErrorArrays) reasons.push('runtime error/request evidence arrays are missing');
  if (!urlMatches) reasons.push('report URL does not match expected target');
  return {
    status: valid ? 'passed' : 'attention',
    passed, skipped, toleratedSkipped, failed, pageErrors, failedRequests, urlMatches,
    detail: valid
      ? passed + ' browser checks passed with no recorded page errors or failed same-origin requests' +
        (toleratedSkipped ? '; ' + toleratedSkipped + ' explicitly approved environment-specific check(s) skipped.' : '.')
      : reasons.join('; '),
  };
}

export function inspectArtifactManifest(manifest, requiredPaths = []) {
  if (!manifest || typeof manifest !== 'object' || !Array.isArray(manifest.files) || manifest.files.length === 0) {
    return { status: 'attention', files: 0, missing: [...requiredPaths], unsafe: [], duplicates: [], detail: 'Artifact manifest is missing or empty.' };
  }
  const names = new Set();
  const duplicates = [];
  const unsafe = [];
  const missing = [];
  for (const file of manifest.files) {
    const path = typeof file?.path === 'string' ? file.path : '';
    if (!path || !safeArtifactPath(path)) unsafe.push(path || '(missing path)');
    if (path && names.has(path)) duplicates.push(path);
    if (path) names.add(path);
    if (!DIGEST.test(file?.sha256 || '')) unsafe.push(path ? path + ' (invalid SHA-256)' : '(invalid SHA-256)');
    if (file?.size !== undefined && (!Number.isSafeInteger(file.size) || file.size < 0)) unsafe.push(path + ' (invalid size)');
  }
  for (const required of requiredPaths) if (!names.has(required)) missing.push(required);
  const valid = unsafe.length === 0 && duplicates.length === 0 && missing.length === 0;
  return { status: valid ? 'passed' : 'attention', files: manifest.files.length, missing, unsafe, duplicates, detail: valid ? 'Manifest paths, SHA-256 digests and required files are valid.' : 'Manifest validation found unsafe entries, duplicates or missing required files.' };
}


export function inspectSourceManifest(manifest, expectedCommit, requiredPaths = []) {
  const expected = normalizeSourceSha(expectedCommit);
  const actual = normalizeSourceSha(manifest?.sourceCommit);
  const files = inspectArtifactManifest(manifest, requiredPaths);
  const match = Boolean(expected && actual && expected === actual);
  const valid = Boolean(expected && actual && match && files.status === 'passed' && manifest.schemaVersion === 1);
  return {
    status: valid ? 'passed' : 'attention',
    expectedCommit: expected,
    sourceCommit: actual,
    files,
    detail: !expected ? 'Expected source commit is not a full Git SHA.' :
      !actual ? 'Source manifest does not contain a valid full Git SHA.' :
      !match ? 'Source manifest commit does not match the checked-out source.' :
      files.status !== 'passed' ? files.detail : 'Source manifest commit and file inventory are valid.',
  };
}

export function inspectArchiveEntries(entries, requiredPaths = []) {
  if (!Array.isArray(entries) || entries.length === 0) {
    return { status: 'attention', entries: 0, missing: [...requiredPaths], unsafe: [], duplicates: [], symlinks: [], detail: 'Archive entry listing is missing or empty.' };
  }
  const names = new Set();
  const unsafe = [];
  const duplicates = [];
  const symlinks = [];
  for (const entry of entries) {
    const raw = typeof entry === 'string' ? entry : entry?.path;
    const type = typeof entry === 'object' ? entry?.type : 'file';
    let path = typeof raw === 'string' ? raw : '';
    while (path.startsWith('./')) path = path.slice(2);
    if (path.endsWith('/')) path = path.slice(0, -1);
    if (!path && type === 'directory') continue;
    if (!path || !safeArtifactPath(path)) unsafe.push(path || '(missing path)');
    if (path && names.has(path)) duplicates.push(path);
    if (path) names.add(path);
    if (type === 'symlink') symlinks.push(path || '(missing path)');
    if (type !== 'file' && type !== 'directory' && type !== 'symlink') unsafe.push(path + ' (invalid entry type)');
  }
  const missing = requiredPaths.filter(path => !names.has(path));
  const valid = unsafe.length === 0 && duplicates.length === 0 && symlinks.length === 0 && missing.length === 0;
  return {
    status: valid ? 'passed' : 'attention',
    entries: entries.length, missing, unsafe, duplicates, symlinks,
    detail: valid ? 'Archive entries are safe, unique and contain every required source file.' : 'Archive contains unsafe, duplicate, missing or symbolic-link entries.',
  };
}

export function inspectChecksumRecord(record, expectedFilename) {
  if (typeof record !== 'string') return { status: 'attention', digest: null, filename: null, detail: 'Checksum record is not text.' };
  const match = record.trim().match(/^([a-f0-9]{64})\s+\*?(.+)$/i);
  if (!match) return { status: 'attention', digest: null, filename: null, detail: 'Checksum record does not contain a SHA-256 digest and filename.' };
  const filename = match[2].trim();
  const valid = DIGEST.test(match[1]) && Boolean(filename) && (!expectedFilename || filename === expectedFilename);
  return { status: valid ? 'passed' : 'attention', digest: match[1].toLowerCase(), filename, detail: valid ? 'Checksum record is structurally valid.' : 'Checksum filename or digest is invalid.' };
}

export function evaluateReleaseGates(gates) {
  if (!Array.isArray(gates) || gates.length === 0) return { status: 'attention', passed: 0, manual: 0, blocked: 0, detail: 'No release gates were supplied.' };
  const counts = { passed: 0, manual: 0, blocked: 0 };
  let invalid = 0;
  for (const gate of gates) {
    if (!gate || !STATUS.has(gate.status)) invalid++;
    else counts[gate.status]++;
  }
  const status = invalid || counts.blocked ? 'blocked' : counts.manual ? 'manual-review' : 'ready';
  return { status, ...counts, invalid, detail: status === 'ready' ? 'Every supplied release gate is passed.' : status === 'manual-review' ? counts.manual + ' manual release gate(s) remain.' : counts.blocked + ' blocked and ' + invalid + ' invalid release gate(s) remain.' };
}

export function buildReleaseEvidence(input = {}) {
  const traffic = inspectWorkerTraffic(input.deployment);
  const provenance = compareDeploymentProvenance(input.sourceCommit, input.deployment);
  const localQa = inspectBrowserQaReport(input.localQa, input.localUrl);
  const productionQa = inspectBrowserQaReport(input.productionQa, input.productionUrl);
  const artifacts = inspectArtifactManifest(input.artifactManifest, input.requiredPaths || []);
  const checksum = inspectChecksumRecord(input.checksumRecord, input.archiveName);
  const manual = evaluateReleaseGates(input.manualGates || []);
  const gates = [traffic.status === 'passed' ? { status: 'passed' } : { status: 'blocked' }, { status: provenance.status === 'passed' ? 'passed' : 'blocked' }, { status: localQa.status === 'passed' ? 'passed' : 'blocked' }, { status: productionQa.status === 'passed' ? 'passed' : 'blocked' }, { status: artifacts.status === 'passed' ? 'passed' : 'blocked' }, { status: checksum.status === 'passed' ? 'passed' : 'blocked' }, ...(input.manualGates || [])];
  const overall = evaluateReleaseGates(gates);
  return Object.freeze({
    generatedAt: input.generatedAt || new Date().toISOString(),
    sourceCommit: normalizeSourceSha(input.sourceCommit),
    deployment: { id: typeof input.deployment?.id === 'string' ? input.deployment.id : null, traffic, provenance },
    localQa, productionQa, artifacts, checksum, manualGates: manual, overall,
  });
}
