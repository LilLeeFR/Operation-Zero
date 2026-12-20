export const REPLAY_LIMITS = Object.freeze({
  sampleIntervalMs: 333,
  maxDurationMs: 14400000,
  maxFrames: 450,
  maxActorsPerFrame: 12,
  maxEvents: 600,
  maxRecords: 4,
  maxStoredBytes: 850000,
});

export const DEFAULT_REPLAY_SETTINGS = Object.freeze({ retentionCount: 4, maxStorageKB: 850, autoCleanup: true });

let replaySequence = 0;

const textValue = (value, limit = 48) => typeof value === 'string' ? value.slice(0, limit) : '';
const finite = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const serializedBytes = value => new TextEncoder().encode(JSON.stringify(value)).length;
const quantize = value => Math.round(finite(value) * 10) / 10;
const quantizeAngle = value => Math.round(finite(value) * 100) / 100;

function cleanPayloadValue(value, depth = 0) {
  if (typeof value === 'string') return value.slice(0, 48);
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return Math.round(Math.max(-1_000_000_000, Math.min(1_000_000_000, value)) * 100) / 100;
  if (depth >= 4 || !value || typeof value !== 'object') return undefined;
  if (Array.isArray(value)) {
    const clean = value.slice(0, 8).map(item => cleanPayloadValue(item, depth + 1)).filter(item => item !== undefined);
    return clean.length ? clean : undefined;
  }
  const clean = {};
  for (const [key, item] of Object.entries(value).slice(0, 8)) {
    const safeValue = cleanPayloadValue(item, depth + 1);
    if (safeValue !== undefined) clean[String(key).slice(0, 32)] = safeValue;
  }
  return Object.keys(clean).length ? clean : undefined;
}

function cleanPayload(payload = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return {};
  return cleanPayloadValue(payload) || {};
}

function cleanActor(actor) {
  if (!actor || typeof actor !== 'object') return null;
  if (Array.isArray(actor)) {
    if (actor.length < 7 || ![actor[2], actor[3], actor[4]].every(Number.isFinite)) return null;
    const id = textValue(actor[0], 24);
    return id ? [id, textValue(actor[1], 12), quantize(actor[2]), quantize(actor[3]), quantize(actor[4]), quantizeAngle(actor[5]), textValue(actor[6], 16), quantizeAngle(actor[7])] : null;
  }
  const id = textValue(actor.id, 24);
  if (!id) return null;
  const position = actor.position || actor;
  if (!position || typeof position !== 'object' ||
      ![position.x, position.y, position.z].every(Number.isFinite)) return null;
  return [
    id,
    textValue(actor.team, 12),
    quantize(position.x),
    quantize(position.y),
    quantize(position.z),
    quantizeAngle(actor.yaw),
    textValue(actor.state, 16),
    quantizeAngle(actor.pitch),
  ];
}

function cleanFrame(frame) {
  if (!Array.isArray(frame) || frame.length < 2) return null;
  if (!Number.isFinite(frame[0]) || frame[0] < 0) return null;
  const timeMs = Math.min(REPLAY_LIMITS.maxDurationMs, Math.floor(frame[0]));
  const actors = new Map();
  if (Array.isArray(frame[1])) {
    for (const candidate of frame[1].slice(0, REPLAY_LIMITS.maxActorsPerFrame * 4)) {
      const actor = cleanActor(candidate);
      if (actor) actors.set(actor[0], actor);
      if (actors.size >= REPLAY_LIMITS.maxActorsPerFrame) break;
    }
  }
  return [timeMs, [...actors.values()]];
}


export function normalizeReplayAudioCue(value) {
  if (!value || typeof value !== 'object' || typeof value.cue !== 'string' ||
      !/^[a-z0-9-]{1,40}$/i.test(value.cue)) return null;
  const intensity = value.intensity == null ? 1 : Number(value.intensity);
  const pan = value.pan == null ? 0 : Number(value.pan);
  if (!Number.isFinite(intensity) || !Number.isFinite(pan)) return null;
  return { cue: value.cue.trim().toLowerCase(), intensity: Math.max(.15, Math.min(1.5, intensity)), pan: Math.max(-1, Math.min(1, pan)) };
}

export class ReplayEventCursor {
  constructor(type) {
    this.type = typeof type === 'string' ? type.trim().toLowerCase().slice(0, 32) : '';
    this.timeMs = 0;
    this.cachedEvents = null;
    this.cachedLength = -1;
    this.cachedLastEvent = null;
    this.sortedEvents = [];
  }

  seek(timeMs) {
    this.timeMs = Number.isFinite(timeMs) ? Math.max(0, timeMs) : 0;
    return this.timeMs;
  }

  consume(events, timeMs) {
    if (!Array.isArray(events) || !Number.isFinite(timeMs) || timeMs < 0 || !this.type) return [];
    if (timeMs < this.timeMs) { this.timeMs = timeMs; return []; }
    const from = this.timeMs;
    const lastEvent = events.length ? events[events.length - 1] : null;
    const cacheChanged = this.cachedEvents !== events || this.cachedLength !== events.length || this.cachedLastEvent !== lastEvent ||
      !this.cachedEntries || events.some((event, index) => {
        const cached = this.cachedEntries[index];
        return !cached || cached[0] !== event || cached[1] !== event?.timeMs || cached[2] !== event?.type || cached[3] !== event?.sequence;
      });
    if (cacheChanged) {
      this.cachedEvents = events;
      this.cachedLength = events.length;
      this.cachedLastEvent = lastEvent;
      this.cachedEntries = events.map(event => [event, event?.timeMs, event?.type, event?.sequence]);
      this.sortedEvents = events.filter(event => event && typeof event === 'object' &&
        typeof event.type === 'string' && event.type.trim().toLowerCase() === this.type && Number.isFinite(event.timeMs) && event.timeMs >= 0)
        .slice().sort((a, b) => a.timeMs - b.timeMs || (a.sequence ?? 0) - (b.sequence ?? 0));
    }
    let low = 0;
    let high = this.sortedEvents.length;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (this.sortedEvents[middle].timeMs <= from) low = middle + 1;
      else high = middle;
    }
    const selected = [];
    for (let index = low; index < this.sortedEvents.length; index++) {
      const event = this.sortedEvents[index];
      if (event.timeMs > timeMs) break;
      selected.push(event);
    }
    this.timeMs = timeMs;
    return selected;
  }
}

export function normalizeReplayEvents(rawEvents, durationMs = REPLAY_LIMITS.maxDurationMs, expectedMapId = '') {
  if (!Array.isArray(rawEvents)) return { events: [], truncated: false };
  const boundedDuration = Math.max(0, Math.min(REPLAY_LIMITS.maxDurationMs, finite(durationMs)));
  const input = rawEvents.slice(-REPLAY_LIMITS.maxEvents * 4);
  const truncated = rawEvents.length > REPLAY_LIMITS.maxEvents;
  const ordered = input.map((item, index) => ({ item, index }))
    .filter(({ item }) => item && typeof item === 'object' && !Array.isArray(item) &&
      typeof item.type === 'string' && /^[a-z0-9-]{1,32}$/i.test(item.type.trim()) &&
      Number.isFinite(item.timeMs) && item.timeMs >= 0 &&
      !(expectedMapId && typeof item.data?.mapId === 'string' && item.data.mapId !== expectedMapId))
    .map(({ item, index }) => ({
      index,
      timeMs: Math.min(boundedDuration, Math.floor(item.timeMs)),
      type: item.type.trim().toLowerCase(),
      data: cleanPayload(item.data),
      sequence: Number.isSafeInteger(item.sequence) && item.sequence >= 0 ? item.sequence : index,
      eventId: typeof item.eventId === 'string' && /^evt-[a-z0-9-]{1,80}$/.test(item.eventId)
        ? item.eventId : 'evt-' + Math.max(0, Math.floor(item.timeMs)).toString(36) + '-' + index.toString(36),
    }))
    .sort((a, b) => a.timeMs - b.timeMs || a.sequence - b.sequence || a.index - b.index);
  const capped = ordered.slice(-REPLAY_LIMITS.maxEvents);
  const usedIds = new Set();
  const events = capped.map(({ timeMs, type, data, sequence, eventId }) => {
    let uniqueId = eventId;
    let suffix = 1;
    while (usedIds.has(uniqueId)) uniqueId = eventId + '-' + suffix++;
    usedIds.add(uniqueId);
    return { timeMs, type, data, sequence, eventId: uniqueId };
  });
  return {
    events,
    truncated: truncated || ordered.length > REPLAY_LIMITS.maxEvents,
  };
}

// Non-cryptographic checksum for detecting accidental replay-data corruption, not an authenticity signature.
export function computeReplayIntegrity(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return '';
  const canonical = JSON.stringify([
    value.version, value.id, value.mode, value.mapId, value.durationMs,
    value.sampleIntervalMs, Boolean(value.truncated), Boolean(value.eventsTruncated),
    value.samples, value.events, value.result,
  ]);
  let hash = 0x811c9dc5;
  for (let index = 0; index < canonical.length; index++) {
    hash ^= canonical.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return 'fnv1a32-' + (hash >>> 0).toString(16).padStart(8, '0');
}

export function normalizeReplayRecord(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || value.version !== 1) return null;
  const rawSamples = Array.isArray(value.samples) ? value.samples.slice(-REPLAY_LIMITS.maxFrames * 4) : [];
  const orderedSamples = rawSamples.map((frame, index) => ({ frame: cleanFrame(frame), index }))
    .filter(item => item.frame)
    .sort((a, b) => a.frame[0] - b.frame[0] || a.index - b.index);
  const uniqueSamples = new Map();
  for (const item of orderedSamples) uniqueSamples.set(item.frame[0], item.frame);
  const allSamples = [...uniqueSamples.values()];
  const samples = allSamples.slice(-REPLAY_LIMITS.maxFrames);
  const rawDuration = Math.max(0, Math.min(REPLAY_LIMITS.maxDurationMs, Math.floor(finite(value.durationMs))));
  const durationMs = Math.max(rawDuration, samples[samples.length - 1]?.[0] || 0);
  const mode = textValue(value.mode, 32);
  const mapId = textValue(value.mapId, 48);
  const id = textValue(value.id, 96);
  if (!id || !mode || !mapId || !samples.length) return null;
  const normalizedEvents = normalizeReplayEvents(value.events, durationMs, mapId);
  const events = normalizedEvents.events;
  const normalized = {
    version: 1,
    id,
    mode,
    mapId,
    startedAt: textValue(value.startedAt, 40),
    durationMs,
    sampleIntervalMs: Math.max(100, Math.min(1000, Math.floor(finite(value.sampleIntervalMs, REPLAY_LIMITS.sampleIntervalMs)))),
    timelineOffsetMs: samples[0][0],
    timelineStartMs: samples[0][0],
    timelineEndMs: samples[samples.length - 1][0],
    truncated: Boolean(value.truncated) || allSamples.length > REPLAY_LIMITS.maxFrames || rawSamples.length > REPLAY_LIMITS.maxFrames || normalizedEvents.truncated,
    eventsTruncated: Boolean(value.eventsTruncated) || normalizedEvents.truncated,
    pinned: Boolean(value.pinned),
    samples,
    events,
    result: cleanPayload(value.result),
  };
  const integrity = computeReplayIntegrity(normalized);
  if (value.integrity != null && (typeof value.integrity !== 'string' || value.integrity !== integrity)) return null;
  return { ...normalized, integrity };
}

function freezeReplayPayload(value, depth = 0) {
  if (value == null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (depth >= 4 || typeof value !== 'object') return undefined;
  if (Array.isArray(value)) {
    return Object.freeze(value.slice(0, 8).map(item => freezeReplayPayload(item, depth + 1)).filter(item => item !== undefined));
  }
  const snapshot = {};
  for (const [key, item] of Object.entries(value).slice(0, 8)) {
    const clean = freezeReplayPayload(item, depth + 1);
    if (clean !== undefined) snapshot[String(key).slice(0, 32)] = clean;
  }
  return Object.freeze(snapshot);
}

export function createReplayEventIndex(events, options = {}) {
  const buckets = {
    audio: [], control: [], debris: [], environment: [],
    lift: [], lighting: [], lightning: [], relay: [], weather: [],
  };
  if (!Array.isArray(events)) {
    for (const bucket of Object.values(buckets)) Object.freeze(bucket);
    return Object.freeze(buckets);
  }
  const config = options && typeof options === 'object' ? options : {};
  const expectedMapId = typeof config.mapId === 'string' ? config.mapId : '';
  const durationMs = Number.isFinite(config.durationMs) && config.durationMs >= 0
    ? config.durationMs : Infinity;
  const startIndex = Math.max(0, events.length - REPLAY_LIMITS.maxEvents);
  const append = (bucket, event) => buckets[bucket].push(event);
  for (let index = startIndex; index < events.length; index++) {
    const candidate = events[index];
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate) ||
        !Number.isFinite(candidate.timeMs) || candidate.timeMs < 0 || candidate.timeMs > durationMs ||
        typeof candidate.type !== 'string') continue;
    const type = candidate.type.trim().toLowerCase();
    if (expectedMapId && typeof candidate.data?.mapId === 'string' && candidate.data.mapId !== expectedMapId) continue;
    const event = Object.freeze({
      timeMs: candidate.timeMs,
      type,
      sequence: Number.isSafeInteger(candidate.sequence) && candidate.sequence >= 0 ? candidate.sequence : index,
      ...(typeof candidate.eventId === 'string' ? { eventId: candidate.eventId } : {}),
      data: freezeReplayPayload(candidate.data) ?? Object.freeze({}),
    });
    switch (type) {
      case 'audio-cue': append('audio', event); break;
      case 'environment-control': append('control', event); break;
      case 'environment-destroyed':
        append('debris', event);
        append('environment', event);
        break;
      case 'environment-damage': append('environment', event); break;
      case 'map-lift':
      case 'map-lift-block': append('lift', event); break;
      case 'lighting-state': append('lighting', event); break;
      case 'weather-lightning': append('lightning', event); break;
      case 'weather-state': append('weather', event); break;
      case 'relay-terminal': append('relay', event); break;
      default: break;
    }
  }
  for (const bucket of Object.values(buckets)) {
    bucket.sort((a, b) => a.timeMs - b.timeMs || a.sequence - b.sequence);
    Object.freeze(bucket);
  }
  const byId = {
    control: Object.create(null), environment: Object.create(null),
    lift: Object.create(null), relay: Object.create(null),
  };
  for (const bucket of Object.keys(byId)) {
    for (const event of buckets[bucket]) {
      const id = event.data?.id;
      if (typeof id !== 'string' || !id || id.length > 96) continue;
      (byId[bucket][id] ||= []).push(event);
    }
    for (const eventsForId of Object.values(byId[bucket])) Object.freeze(eventsForId);
    Object.freeze(byId[bucket]);
  }
  return Object.freeze({
    ...buckets,
    controlById: byId.control,
    environmentById: byId.environment,
    liftById: byId.lift,
    relayById: byId.relay,
  });
}

export const REPLAY_CAMERA_MODES = Object.freeze(['first-person', 'chase', 'tactical', 'cinematic']);

export function normalizeReplayCameraMode(value, fallback = 'first-person') {
  const safeFallback = REPLAY_CAMERA_MODES.includes(fallback) ? fallback : 'first-person';
  return typeof value === 'string' && REPLAY_CAMERA_MODES.includes(value.trim().toLowerCase())
    ? value.trim().toLowerCase() : safeFallback;
}

export function normalizeReplayPlaybackSpeed(value, fallback = 1) {
  const safeFallback = Number.isFinite(fallback) ? Math.max(0.25, Math.min(4, fallback)) : 1;
  return Number.isFinite(value) ? Math.max(0.25, Math.min(4, value)) : safeFallback;
}

export function getReplayTimelineBounds(record) {
  if (!record || !Array.isArray(record.samples) || !record.samples.length) return null;
  const startMs = Number.isFinite(record.timelineOffsetMs) ? record.timelineOffsetMs : record.samples[0][0];
  const endMs = Math.max(startMs, Number.isFinite(record.durationMs) ? record.durationMs : record.samples[record.samples.length - 1][0]);
  return { startMs, endMs, spanMs: endMs - startMs };
}

export function createReplayPlaybackState(record, options = {}) {
  const bounds = getReplayTimelineBounds(record);
  if (!bounds) return null;
  const config = options && typeof options === 'object' ? options : {};
  const elapsedMs = resolveReplayTime(record, config.startTimeMs, bounds.startMs);
  if (elapsedMs == null) return null;
  const cinematic = config.cinematic === true;
  return {
    record,
    eventIndex: createReplayEventIndex(record.events, { mapId: record.mapId, durationMs: record.durationMs }),
    elapsedMs,
    speed: normalizeReplayPlaybackSpeed(config.speed, 1),
    cameraMode: normalizeReplayCameraMode(config.cameraMode, cinematic ? 'cinematic' : 'first-person'),
    paused: config.paused === true,
    actors: new Map(),
    lastRenderTimeMs: null,
    cinematic,
    ...(typeof config.sceneKey === 'string' ? { sceneKey: config.sceneKey } : {}),
    ...(cinematic ? {
      cinematicStartMs: elapsedMs,
      cinematicDurationMs: Math.max(1, bounds.endMs - elapsedMs),
      cinematicCameraDistance: Number.isFinite(config.cameraDistance) ? Math.max(1, Math.min(30, config.cameraDistance)) : 6.2,
      cinematicCameraHeight: Number.isFinite(config.cameraHeight) ? Math.max(0.5, Math.min(15, config.cameraHeight)) : 2.8,
      cinematicOrbitDirection: config.orbitDirection === -1 ? -1 : 1,
    } : {}),
  };
}

export function resetReplayPlaybackState(playback, requestedTimeMs, paused = true) {
  if (!playback || !playback.record) return null;
  const timeMs = resolveReplayTime(playback.record, requestedTimeMs, playback.elapsedMs);
  if (timeMs == null) return null;
  playback.elapsedMs = timeMs;
  playback.paused = paused === true;
  playback.lastRenderTimeMs = null;
  if (playback.actors instanceof Map) {
    for (const actor of playback.actors.values()) actor.lastPosition = null;
  }
  return timeMs;
}

export function takeReplayPlaybackActors(playback) {
  if (!(playback?.actors instanceof Map) || !playback.actors.size) return [];
  const actors = [...playback.actors.values()];
  playback.actors.clear();
  return actors;
}

export const REPLAY_EXIT_REASONS = Object.freeze(['user-exit', 'cinematic-complete', 'cinematic-skip', 'replacement']);
export function createReplayExitPlan(playback, reason = 'user-exit') {
  if (!playback || !playback.record) return null;
  const safeReason = REPLAY_EXIT_REASONS.includes(reason) ? reason : 'user-exit';
  const cinematic = playback.cinematic === true;
  return Object.freeze({ reason: safeReason, cinematic,
    returnToMenu: safeReason === 'user-exit' || safeReason === 'replacement',
    showResults: cinematic && (safeReason === 'cinematic-complete' || safeReason === 'cinematic-skip'),
    clearActors: true, clearDebris: true, clearWeather: true, clearDestruction: true, resetAudioCursor: true });
}
export function isReplayPlaybackValid(playback) {
  return Boolean(playback && playback.record && Array.isArray(playback.record.samples) &&
    playback.record.samples.length > 0 && Number.isFinite(playback.elapsedMs) && playback.actors instanceof Map);
}
export function resolveReplayRenderDelta(previousTimeMs, currentTimeMs, maximumMs = 500) {
  if (!Number.isFinite(previousTimeMs) || !Number.isFinite(currentTimeMs) || !Number.isFinite(maximumMs) || maximumMs <= 0) return 0;
  const delta = currentTimeMs - previousTimeMs;
  return delta > 1 && delta <= maximumMs ? delta : 0;
}
export function getReplayPlaybackProgress(playback) {
  if (!isReplayPlaybackValid(playback)) return null;
  const bounds = getReplayTimelineBounds(playback.record);
  if (!bounds) return null;
  const elapsedMs = Math.max(bounds.startMs, Math.min(bounds.endMs, playback.elapsedMs));
  return Object.freeze({ elapsedMs, startMs: bounds.startMs, endMs: bounds.endMs, spanMs: bounds.spanMs,
    fraction: bounds.spanMs > 0 ? (elapsedMs - bounds.startMs) / bounds.spanMs : 1, complete: elapsedMs >= bounds.endMs });
}
export function removeReplayActor(playback, actorId, disposeActor) {
  if (!(playback?.actors instanceof Map) || !playback.actors.has(actorId)) return false;
  const actor = playback.actors.get(actorId);
  playback.actors.delete(actorId);
  if (typeof disposeActor !== 'function') return true;
  try { disposeActor(actor); return true; } catch { return false; }
}
export function disposeReplayActors(playback, disposeActor) {
  if (!(playback?.actors instanceof Map)) return { disposed: 0, failed: 0 };
  const actors = [...playback.actors.values()];
  playback.actors.clear();
  let disposed = 0, failed = 0;
  for (const actor of actors) {
    try { if (typeof disposeActor === 'function') disposeActor(actor); disposed++; } catch { failed++; }
  }
  return { disposed, failed };
}

export function shouldPlayReplayAudio(fromTimeMs, toTimeMs) {
  return Number.isFinite(fromTimeMs) && Number.isFinite(toTimeMs) &&
    fromTimeMs >= 0 && toTimeMs > fromTimeMs;
}

export function advanceReplayTime(record, currentTimeMs, deltaSeconds, speed = 1) {
  const current = resolveReplayTime(record, currentTimeMs);
  if (current == null) return null;
  const safeDelta = Number.isFinite(deltaSeconds) ? Math.max(0, Math.min(0.1, deltaSeconds)) : 0;
  const safeSpeed = Number.isFinite(speed) ? Math.max(0.25, Math.min(4, speed)) : 1;
  const deltaMs = safeDelta * 1000 * safeSpeed;
  const end = Math.max(current, Number.isFinite(record.durationMs) ? record.durationMs : current);
  const timeMs = Math.min(end, current + deltaMs);
  return { timeMs, deltaMs: timeMs - current, finished: timeMs >= end };
}

export function getReplayEventUpperBound(events, requestedTimeMs) {
  if (!Array.isArray(events) || !Number.isFinite(requestedTimeMs)) return 0;
  let low = 0;
  let high = events.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (events[middle]?.timeMs <= requestedTimeMs) low = middle + 1;
    else high = middle;
  }
  return low;
}

export function getReplayEventStream(index, bucket, id) {
  if (!index || typeof index !== 'object' || typeof bucket !== 'string' || typeof id !== 'string' || !id) return [];
  const key = bucket === 'control' ? 'controlById'
    : bucket === 'environment' ? 'environmentById'
    : bucket === 'lift' ? 'liftById'
    : bucket === 'relay' ? 'relayById' : '';
  const stream = key ? index[key]?.[id] : null;
  return Array.isArray(stream) ? stream : [];
}

export function getReplayEventWindow(events, requestedTimeMs, limit = 4) {
  if (!Array.isArray(events) || !events.length || !Number.isFinite(requestedTimeMs)) return [];
  const count = Math.max(0, Math.min(32, Math.floor(Number.isFinite(limit) ? limit : 4)));
  if (!count) return [];
  let low = 0;
  let high = events.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (events[middle].timeMs <= requestedTimeMs) low = middle + 1;
    else high = middle;
  }
  return events.slice(Math.max(0, low - count), low);
}

export function getReplayMovementSpeed(previous, next, elapsedMs) {
  if (!previous || !next || !Number.isFinite(elapsedMs) || elapsedMs <= 1) return 0;
  const values = [previous.x, previous.y, previous.z, next.x, next.y, next.z];
  if (!values.every(Number.isFinite)) return 0;
  const distance = Math.hypot(next.x - previous.x, next.y - previous.y, next.z - previous.z);
  return Number.isFinite(distance) ? distance / (elapsedMs / 1000) : 0;
}

export function resolveReplayTime(record, requestedTimeMs, fallbackTimeMs = null) {
  if (!record || !Array.isArray(record.samples) || !record.samples.length) return null;
  const start = Number.isFinite(record.timelineOffsetMs) ? record.timelineOffsetMs : record.samples[0][0];
  const end = Math.max(start, Number.isFinite(record.durationMs) ? record.durationMs : record.samples[record.samples.length - 1][0]);
  const fallback = Number.isFinite(fallbackTimeMs) ? fallbackTimeMs : start;
  const requested = Number.isFinite(requestedTimeMs) ? requestedTimeMs : fallback;
  return Math.max(start, Math.min(end, requested));
}

export function getReplayFrameAtTime(record, requestedTimeMs) {
  if (!record || !Array.isArray(record.samples) || !record.samples.length) return null;
  const firstTime = record.samples[0][0];
  const lastTime = record.samples[record.samples.length - 1][0];
  const timeMs = Math.max(firstTime, Math.min(lastTime, finite(requestedTimeMs, firstTime)));
  let low = 0;
  let high = record.samples.length - 1;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (record.samples[middle][0] < timeMs) low = middle + 1;
    else high = middle;
  }
  const rightIndex = low;
  const right = record.samples[rightIndex];
  const left = rightIndex > 0 && right[0] > timeMs ? record.samples[rightIndex - 1] : right;
  const span = Math.max(1, right[0] - left[0]);
  return { left, right, blend: Math.max(0, Math.min(1, (timeMs - left[0]) / span)), timeMs };
}

export function interpolateReplayActors(record, requestedTimeMs) {
  const frame = getReplayFrameAtTime(record, requestedTimeMs);
  if (!frame) return [];
  const leftActors = new Map(frame.left[1].map(actor => [actor[0], actor]));
  const rightActors = new Map(frame.right[1].map(actor => [actor[0], actor]));
  const ids = new Set([...leftActors.keys(), ...rightActors.keys()]);
  const actors = [];
  for (const id of ids) {
    const from = leftActors.get(id);
    const to = rightActors.get(id);
    if (!from && frame.blend < 1) continue;
    if (!to && frame.blend >= 1) continue;
    const start = from || to;
    const end = to || from;
    const blend = from && to ? frame.blend : 0;
    const yawDelta = Math.atan2(Math.sin(end[5] - start[5]), Math.cos(end[5] - start[5]));
    actors.push([
      id,
      blend >= .5 ? end[1] : start[1],
      start[2] + (end[2] - start[2]) * blend,
      start[3] + (end[3] - start[3]) * blend,
      start[4] + (end[4] - start[4]) * blend,
      start[5] + yawDelta * blend,
      blend >= .5 ? end[6] || start[6] : start[6] || end[6],
      (start[7] || 0) + ((end[7] || 0) - (start[7] || 0)) * blend,
    ]);
  }
  return actors;
}
export function resolveReplayScene(record, availableMapIds = []) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return null;
  const mode = typeof record.mode === 'string' ? record.mode.trim().toLowerCase() : '';
  const mapId = typeof record.mapId === 'string' ? record.mapId.trim() : '';
  if (!mode || !mapId) return null;
  if (mode === 'zombies') return { kind: 'zombies', mapId: null, key: 'zombies' };
  if (!Array.isArray(availableMapIds) || !availableMapIds.includes(mapId)) return null;
  return { kind: 'multiplayer', mapId, key: 'map:' + mapId };
}


export function getReplayCameraTarget(actors) {
  if (!Array.isArray(actors) || !actors.length) return null;
  const player = actors.find(actor => Array.isArray(actor) && actor[0] === 'player');
  const candidate = player || actors.find(actor => Array.isArray(actor));
  if (!candidate || ![candidate[2], candidate[3], candidate[4]].every(Number.isFinite)) return null;
  return {
    x: candidate[2],
    y: candidate[3],
    z: candidate[4],
    yaw: Number.isFinite(candidate[5]) ? candidate[5] : 0,
    pitch: Number.isFinite(candidate[7]) ? candidate[7] : 0,
  };
}


export function normalizeReplaySettings(value = {}) {
  const retention = Math.floor(finite(value?.retentionCount, DEFAULT_REPLAY_SETTINGS.retentionCount));
  const budget = Math.floor(finite(value?.maxStorageKB, DEFAULT_REPLAY_SETTINGS.maxStorageKB));
  return {
    retentionCount: [1, 2, 4].includes(retention) ? retention : DEFAULT_REPLAY_SETTINGS.retentionCount,
    maxStorageKB: [256, 512, 850].includes(budget) ? budget : DEFAULT_REPLAY_SETTINGS.maxStorageKB,
    autoCleanup: value?.autoCleanup !== false,
  };
}

function cleanReplayCandidates(value) {
  if (!Array.isArray(value)) return [];
  const normalized = value.slice(-(REPLAY_LIMITS.maxRecords * 4)).map(normalizeReplayRecord).filter(Boolean);
  const latestById = new Map();
  for (const record of normalized) {
    if (latestById.has(record.id)) latestById.delete(record.id);
    latestById.set(record.id, record);
  }
  return [...latestById.values()].slice(-REPLAY_LIMITS.maxRecords - 1);
}

export function normalizeReplayHistory(value) {
  const records = cleanReplayCandidates(value);
  const pinned = records.filter(record => record.pinned).slice(-REPLAY_LIMITS.maxRecords);
  const unpinnedLimit = Math.max(0, REPLAY_LIMITS.maxRecords - pinned.length);
  const unpinned = unpinnedLimit ? records.filter(record => !record.pinned).slice(-unpinnedLimit) : [];
  const keep = new Set([...pinned, ...unpinned].map(record => record.id));
  const retained = records.filter(record => keep.has(record.id));
  while (retained.length > 1 && serializedBytes(retained) > REPLAY_LIMITS.maxStoredBytes) {
    const oldestUnpinned = retained.findIndex(record => !record.pinned);
    if (oldestUnpinned < 0) break;
    retained.splice(oldestUnpinned, 1);
  }
  if (retained.length === 1 && serializedBytes(retained) > REPLAY_LIMITS.maxStoredBytes && !retained[0].pinned) return [];
  return retained;
}

export function getReplayStorageReport(save = {}) {
  const settings = normalizeReplaySettings(save.replaySettings);
  const records = normalizeReplayHistory(save.replayHistory);
  const serialized = JSON.stringify(records);
  const bytes = new TextEncoder().encode(serialized).length;
  return {
    count: records.length,
    pinnedCount: records.filter(record => record.pinned).length,
    bytes,
    budgetBytes: Math.min(REPLAY_LIMITS.maxStoredBytes, settings.maxStorageKB * 1024),
    retentionCount: settings.retentionCount,
    autoCleanup: settings.autoCleanup,
    overBudget: bytes > settings.maxStorageKB * 1024,
  };
}

export function previewReplayCleanup(save = {}) {
  const settings = normalizeReplaySettings(save.replaySettings);
  const records = cleanReplayCandidates(save.replayHistory);
  const removeIds = new Set();
  const pinnedCount = records.filter(record => record.pinned).length;
  const unpinned = records.filter(record => !record.pinned);
  const allowedUnpinned = Math.max(0, settings.retentionCount - pinnedCount);
  for (const record of unpinned.slice(0, Math.max(0, unpinned.length - allowedUnpinned))) removeIds.add(record.id);
  let retained = records.filter(record => !removeIds.has(record.id));
  const budget = Math.min(REPLAY_LIMITS.maxStoredBytes, settings.maxStorageKB * 1024);
  while (serializedBytes(retained) > budget) {
    const oldest = retained.find(record => !record.pinned);
    if (!oldest) break;
    removeIds.add(oldest.id);
    retained = retained.filter(record => record.id !== oldest.id);
  }
  const beforeBytes = serializedBytes(records);
  const afterBytes = serializedBytes(retained);
  return {
    settings,
    removeIds: [...removeIds],
    removeCount: removeIds.size,
    beforeBytes,
    afterBytes,
    bytesFreed: Math.max(0, beforeBytes - afterBytes),
    remainingCount: retained.length,
    overBudget: afterBytes > budget,
  };
}

export function applyReplayCleanup(save = {}) {
  if (!save || typeof save !== 'object') return { applied: false, removeCount: 0 };
  const preview = previewReplayCleanup(save);
  const remove = new Set(preview.removeIds);
  save.replaySettings = preview.settings;
  save.replayHistory = cleanReplayCandidates(save.replayHistory).filter(record => !remove.has(record.id));
  return { ...preview, applied: true };
}

export function setReplayPinned(save, replayId, pinned = true) {
  if (!save || typeof save !== 'object' || !Array.isArray(save.replayHistory)) return false;
  const record = save.replayHistory.find(item => item.id === replayId);
  if (!record) return false;
  record.pinned = Boolean(pinned);
  return true;
}

export function deleteReplayRecord(save, replayId) {
  if (!save || typeof save !== 'object' || !Array.isArray(save.replayHistory)) return false;
  const before = save.replayHistory.length;
  save.replayHistory = save.replayHistory.filter(item => item.id !== replayId);
  return save.replayHistory.length !== before;
}

export function clearReplayHistory(save) {
  if (!save || typeof save !== 'object') return false;
  save.replayHistory = [];
  return true;
}

export class MatchReplayRecorder {
  constructor(options = {}) {
    this.sampleIntervalMs = Math.max(100, Math.floor(finite(options.sampleIntervalMs, REPLAY_LIMITS.sampleIntervalMs)));
    this.maxDurationMs = Math.max(this.sampleIntervalMs, Math.floor(finite(options.maxDurationMs, REPLAY_LIMITS.maxDurationMs)));
    this.maxFrames = Math.max(1, Math.floor(finite(options.maxFrames, REPLAY_LIMITS.maxFrames)));
    this.maxEvents = Math.max(1, Math.floor(finite(options.maxEvents, REPLAY_LIMITS.maxEvents)));
    this.maxActorsPerFrame = Math.max(1, Math.floor(finite(options.maxActorsPerFrame, REPLAY_LIMITS.maxActorsPerFrame)));
    this.reset();
  }

  reset() {
    this.active = false;
    this.mode = '';
    this.mapId = '';
    this.startedAt = '';
    this.elapsedMs = 0;
    this.lastSampleMs = 0;
    this.samples = [];
    this.events = [];
    this.truncated = false;
    this.eventsTruncated = false;
  }

  start({ mode, mapId, startedAt = new Date().toISOString() } = {}) {
    this.reset();
    this.mode = textValue(mode, 32);
    this.mapId = textValue(mapId, 48);
    if (!this.mode || !this.mapId) return false;
    this.startedAt = textValue(startedAt, 40);
    this.active = true;
    this.event('match-start', { mode: this.mode, mapId: this.mapId });
    return true;
  }

  update(deltaSeconds, actors = []) {
    if (!this.active) return false;
    const delta = Math.max(0, Math.min(.5, finite(deltaSeconds)));
    this.elapsedMs = Math.min(this.maxDurationMs, this.elapsedMs + delta * 1000);
    if (this.elapsedMs <= this.lastSampleMs || this.elapsedMs - this.lastSampleMs + 1 < this.sampleIntervalMs) return false;
    const frame = [Math.floor(this.elapsedMs), (Array.isArray(actors) ? actors : []).slice(0, this.maxActorsPerFrame).map(cleanActor).filter(Boolean)];
    this.samples.push(frame);
    this.lastSampleMs = this.elapsedMs;
    if (this.samples.length > this.maxFrames) {
      this.samples.shift();
      this.truncated = true;
    }
    if (this.truncated) {
      const oldest = this.samples[0]?.[0] || 0;
      const retainedEvents = this.events.filter(event => event.timeMs >= oldest);
      if (retainedEvents.length !== this.events.length) this.eventsTruncated = true;
      this.events = retainedEvents;
    }
    return true;
  }

  event(type, payload = {}) {
    if (!this.active || typeof type !== 'string') return false;
    const name = type.trim().toLowerCase();
    if (!/^[a-z0-9-]{1,32}$/.test(name)) return false;
    this.events.push({ timeMs: Math.floor(this.elapsedMs), type: name, data: cleanPayload(payload) });
    if (this.events.length > this.maxEvents) {
      this.events.shift();
      this.eventsTruncated = true;
    }
    return true;
  }

  finish(result = {}, finalActors = null) {
    if (!this.active) return null;
    if (Array.isArray(finalActors)) {
      const terminalTime = Math.floor(this.elapsedMs);
      const terminalActors = finalActors.slice(0, this.maxActorsPerFrame * 4).map(cleanActor).filter(Boolean).slice(0, this.maxActorsPerFrame);
      const lastFrame = this.samples[this.samples.length - 1];
      if (lastFrame && lastFrame[0] === terminalTime) {
        lastFrame[1] = terminalActors;
      } else {
        this.samples.push([terminalTime, terminalActors]);
        if (this.samples.length > this.maxFrames) {
          this.samples.shift();
          this.truncated = true;
        }
      }
      this.lastSampleMs = this.elapsedMs;
    }
    if (!this.samples.length) this.samples.push([Math.floor(this.elapsedMs), []]);
    this.event('match-end', result);
    this.active = false;
    replaySequence++;
    const replay = normalizeReplayRecord({
      version: 1,
      id: 'replay-' + Date.now().toString(36) + '-' + replaySequence.toString(36),
      mode: this.mode,
      mapId: this.mapId,
      startedAt: this.startedAt,
      durationMs: this.elapsedMs,
      sampleIntervalMs: this.sampleIntervalMs,
      truncated: this.truncated || this.eventsTruncated,
      eventsTruncated: this.eventsTruncated,
      samples: this.samples,
      events: this.events,
      result,
    });
    return replay;
  }

  cancel() { this.reset(); }

  snapshot() {
    return { active: this.active, elapsedMs: Math.floor(this.elapsedMs), sampleCount: this.samples.length, eventCount: this.events.length, truncated: this.truncated || this.eventsTruncated, eventsTruncated: this.eventsTruncated };
  }
}

export function storeMatchReplay(save, replay) {
  if (!save || typeof save !== 'object' || !save.profile || typeof save.profile !== 'object') return { stored: false, reason: 'invalid-save' };
  const normalized = normalizeReplayRecord(replay);
  if (!normalized) return { stored: false, reason: 'invalid-replay' };
  const settings = normalizeReplaySettings(save.replaySettings);
  const records = [...normalizeReplayHistory(save.replayHistory), normalized];
  const candidate = { replayHistory: records, replaySettings: settings };
  const preview = previewReplayCleanup(candidate);
  let retained = records;
  if (settings.autoCleanup) {
    const remove = new Set(preview.removeIds);
    retained = records.filter(record => !remove.has(record.id));
    if (preview.overBudget || retained.length > REPLAY_LIMITS.maxRecords) return { stored: false, reason: 'pinned-storage-budget' };
  } else {
    const bytes = new TextEncoder().encode(JSON.stringify(records)).length;
    if (records.length > settings.retentionCount || records.length > REPLAY_LIMITS.maxRecords || bytes > settings.maxStorageKB * 1024 || bytes > REPLAY_LIMITS.maxStoredBytes) {
      return { stored: false, reason: 'cleanup-required' };
    }
  }
  if (!retained.some(record => record.id === normalized.id)) return { stored: false, reason: 'retention-limit' };
  save.replaySettings = settings;
  save.replayHistory = retained;
  return { stored: true, replayId: normalized.id, recordCount: retained.length };
}
