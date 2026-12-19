const encoder = new TextEncoder();
const UTF8_FLAG = 0x0800;

function safePath(path) {
  return typeof path === 'string' && path.length > 0 &&
    !path.startsWith('/') && !path.includes('\\') &&
    !path.split('/').some(part => !part || part === '.' || part === '..');
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function concat(parts) {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const result = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

export async function loadProjectFiles(paths, fetcher = globalThis.fetch) {
  if (!Array.isArray(paths) || paths.some(path => !safePath(path))) {
    throw new TypeError('Project file paths must be safe relative paths.');
  }
  if (new Set(paths).size !== paths.length) {
    throw new Error('Project file list contains duplicate paths.');
  }
  if (typeof fetcher !== 'function') throw new Error('Fetch is unavailable in this browser.');
  const files = new Array(paths.length);
  let nextIndex = 0;
  const workerCount = Math.min(8, paths.length);
  await Promise.all(Array.from({ length: workerCount }, async () => {
    while (true) {
      const index = nextIndex++;
      if (index >= paths.length) return;
      const path = paths[index];
      const response = await fetcher(path, { cache: 'no-store' });
      if (!response?.ok) throw new Error(`Could not read ${path} (${response?.status ?? 'network error'})`);
      files[index] = { path, content: await response.text() };
    }
  }));
  return files;
}

export function createZipArchive(entries) {
  if (!Array.isArray(entries) || entries.length > 65535) {
    throw new TypeError('ZIP entries must be an array with at most 65,535 files.');
  }
  const names = new Set();
  const localParts = [];
  const centralParts = [];
  let localOffset = 0;

  for (const entry of entries) {
    if (!entry || !safePath(entry.path)) throw new TypeError('ZIP entry has an unsafe path.');
    if (names.has(entry.path)) throw new Error('ZIP entry paths must be unique.');
    names.add(entry.path);

    const name = encoder.encode(entry.path);
    const data = entry.content instanceof Uint8Array ? entry.content : encoder.encode(String(entry.content ?? ''));
    if (name.length > 65535 || data.length > 0xffffffff || localOffset > 0xffffffff) {
      throw new RangeError('ZIP entry exceeds the non-ZIP64 archive size limit.');
    }
    const checksum = crc32(data);
    const local = new Uint8Array(30 + name.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, UTF8_FLAG, true);
    localView.setUint16(8, 0, true);
    localView.setUint16(10, 0, true);
    localView.setUint16(12, 0x0021, true);
    localView.setUint32(14, checksum, true);
    localView.setUint32(18, data.length, true);
    localView.setUint32(22, data.length, true);
    localView.setUint16(26, name.length, true);
    localView.setUint16(28, 0, true);
    local.set(name, 30);
    localParts.push(local, data);

    const central = new Uint8Array(46 + name.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, UTF8_FLAG, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, 0, true);
    centralView.setUint16(14, 0x0021, true);
    centralView.setUint32(16, checksum, true);
    centralView.setUint32(20, data.length, true);
    centralView.setUint32(24, data.length, true);
    centralView.setUint16(28, name.length, true);
    centralView.setUint16(30, 0, true);
    centralView.setUint16(32, 0, true);
    centralView.setUint16(34, 0, true);
    centralView.setUint16(36, 0, true);
    centralView.setUint32(38, 0, true);
    centralView.setUint32(42, localOffset, true);
    central.set(name, 46);
    centralParts.push(central);
    localOffset += local.length + data.length;
  }

  const centralDirectory = concat(centralParts);
  if (localOffset + centralDirectory.length > 0xffffffff) {
    throw new RangeError('Project ZIP exceeds the non-ZIP64 archive size limit.');
  }
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(4, 0, true);
  endView.setUint16(6, 0, true);
  endView.setUint16(8, entries.length, true);
  endView.setUint16(10, entries.length, true);
  endView.setUint32(12, centralDirectory.length, true);
  endView.setUint32(16, localOffset, true);
  endView.setUint16(20, 0, true);
  return concat([...localParts, centralDirectory, end]);
}
