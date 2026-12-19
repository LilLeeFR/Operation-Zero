import test from 'node:test';
import assert from 'node:assert/strict';
import { createZipArchive, loadProjectFiles } from '../project-export.js';

function readZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let endOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { endOffset = i; break; }
  }
  assert.notEqual(endOffset, -1, 'ZIP end record exists');
  const count = view.getUint16(endOffset + 10, true);
  const centralOffset = view.getUint32(endOffset + 16, true);
  const decoder = new TextDecoder();
  const files = [];
  let cursor = centralOffset;
  for (let i = 0; i < count; i++) {
    assert.equal(view.getUint32(cursor, true), 0x02014b50);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    assert.equal(view.getUint32(localOffset, true), 0x04034b50);
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const size = view.getUint32(localOffset + 22, true);
    const start = localOffset + 30 + localNameLength + localExtraLength;
    files.push({ name, content: decoder.decode(bytes.subarray(start, start + size)) });
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  return files;
}

test('project ZIP stores nested UTF-8 paths and exact file contents', () => {
  const archive = createZipArchive([
    { path: 'index.html', content: '<main>Operation Zero</main>' },
    { path: 'docs/notes-é.txt', content: 'verified ✓' },
  ]);
  const files = readZip(archive);
  assert.deepEqual(files, [
    { name: 'index.html', content: '<main>Operation Zero</main>' },
    { name: 'docs/notes-é.txt', content: 'verified ✓' },
  ]);
});

test('project ZIP emits valid CRC-32 values for stored file data', () => {
  const archive = createZipArchive([{ path: 'hello.txt', content: 'hello' }]);
  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
  assert.equal(view.getUint32(14, true), 0x3610a686);
  assert.equal(view.getUint32(18, true), 5);
  assert.equal(view.getUint32(22, true), 5);
});

test('project ZIP rejects unsafe and duplicate paths', () => {
  assert.throws(() => createZipArchive([{ path: '../secret.txt', content: 'x' }]), /unsafe path/);
  assert.throws(() => createZipArchive([{ path: 'same.txt' }, { path: 'same.txt' }]), /unique/);
});

test('project source loader fetches concurrently with a bounded pool and preserves manifest order', async () => {
  const paths = Array.from({ length: 20 }, (_, index) => 'source-' + index + '.js');
  const seen = [];
  let active = 0;
  let peak = 0;
  const loaded = await loadProjectFiles(paths, async path => {
    active++;
    peak = Math.max(peak, active);
    await new Promise(resolve => setImmediate(resolve));
    seen.push(path);
    active--;
    return { ok: true, async text() { return 'source:' + path; } };
  });
  assert.ok(peak > 1, 'Multiple source files should load concurrently.');
  assert.ok(peak <= 8, 'Source loading must respect the eight-request concurrency limit.');
  assert.equal(seen.length, paths.length);
  assert.deepEqual(loaded, paths.map(path => ({ path, content: 'source:' + path })));
  await assert.rejects(
    loadProjectFiles(['missing.js'], async () => ({ ok: false, status: 404 })),
    /Could not read missing.js/
  );
});
