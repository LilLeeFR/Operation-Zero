export const REPLAY_LIMITS = Object.freeze({
  sampleIntervalMs: 333,
  maxDurationMs: 14400000,
  maxFrames: 450,
  maxActorsPerFrame: 12,
  maxEvents: 600,
  maxRecords: 4,
  maxStoredBytes: 850000,
});

let replaySequence = 0;

const textValue = (value, limit = 48) => typeof value === 'string' ? value.slice(0, limit) : '';
const finite = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const quantize = value => Math.round(finite(value) * 10) / 10;
const quantizeAngle = value => Math.round(finite(value) * 100) / 100;

function cleanPayload(payload = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return {};
  const clean = {};
  for (const [key, value] of Object.entries(payload).slice(0, 8)) {
    if (typeof value === 'string') clean[key.slice(0, 32)] = value.slice(0, 48);
    else if (typeof value === 'boolean') clean[key.slice(0, 32)] = value;
    else if (Number.isFinite(value)) clean[key.slice(0, 32)] = Math.round(value * 100) / 100;
  }
  return clean;
}

function cleanActor(actor) {
  if (!actor || typeof actor !== 'object') return null;
  if (Array.isArray(actor)) {
    if (actor.length < 7) return null;
    const id = textValue(actor[0], 24);
    return id ? [id, textValue(actor[1], 12), quantize(actor[2]), quantize(actor[3]), quantize(actor[4]), quantizeAngle(actor[5]), textValue(actor[6], 16), quantizeAngle(actor[7])] : null;
  }
  const id = textValue(actor.id, 24);
  if (!id) return null;
  const position = actor.position || actor;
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
  const timeMs = Math.max(0, Math.floor(finite(frame[0])));
  const actors = Array.isArray(frame[1]) ? frame[1].slice(0, REPLAY_LIMITS.maxActorsPerFrame).map(cleanActor).filter(Boolean) : [];
  return [timeMs, actors];
}

export function normalizeReplayRecord(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || value.version !== 1) return null;
  const samples = Array.isArray(value.samples) ? value.samples.slice(-REPLAY_LIMITS.maxFrames).map(cleanFrame).filter(Boolean) : [];
  if (!samples.length) return null;
  const events = Array.isArray(value.events) ? value.events.slice(-REPLAY_LIMITS.maxEvents).filter(item => item && typeof item === 'object' && typeof item.type === 'string').map(item => ({
    timeMs: Math.max(0, Math.floor(finite(item.timeMs))),
    type: textValue(item.type, 32),
    data: cleanPayload(item.data),
  })) : [];
  const mode = textValue(value.mode, 32);
  const mapId = textValue(value.mapId, 48);
  const id = textValue(value.id, 96);
  if (!id || !mode || !mapId) return null;
  return {
    version: 1,
    id,
    mode,
    mapId,
    startedAt: textValue(value.startedAt, 40),
    durationMs: Math.max(0, Math.min(REPLAY_LIMITS.maxDurationMs, Math.floor(finite(value.durationMs)))),
    sampleIntervalMs: Math.max(100, Math.min(1000, Math.floor(finite(value.sampleIntervalMs, REPLAY_LIMITS.sampleIntervalMs)))),
    timelineOffsetMs: samples[0]?.[0] || 0,
    truncated: Boolean(value.truncated),
    samples,
    events,
    result: cleanPayload(value.result),
  };
}

export function normalizeReplayHistory(value) {
  if (!Array.isArray(value)) return [];
  const records = value.map(normalizeReplayRecord).filter(Boolean).slice(-REPLAY_LIMITS.maxRecords);
  while (records.length > 1 && JSON.stringify(records).length > REPLAY_LIMITS.maxStoredBytes) records.shift();
  if (records.length === 1 && JSON.stringify(records).length > REPLAY_LIMITS.maxStoredBytes) return [];
  return records;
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
    if (this.elapsedMs - this.lastSampleMs + 1 < this.sampleIntervalMs) return false;
    const frame = [Math.floor(this.elapsedMs), (Array.isArray(actors) ? actors : []).slice(0, this.maxActorsPerFrame).map(cleanActor).filter(Boolean)];
    this.samples.push(frame);
    this.lastSampleMs = this.elapsedMs;
    if (this.samples.length > this.maxFrames) {
      this.samples.shift();
      this.truncated = true;
    }
    if (this.truncated) {
      const oldest = this.samples[0]?.[0] || 0;
      this.events = this.events.filter(event => event.timeMs >= oldest);
    }
    return true;
  }

  event(type, payload = {}) {
    if (!this.active) return false;
    const name = textValue(type, 32);
    if (!name) return false;
    this.events.push({ timeMs: Math.floor(this.elapsedMs), type: name, data: cleanPayload(payload) });
    if (this.events.length > this.maxEvents) this.events.shift();
    return true;
  }

  finish(result = {}) {
    if (!this.active) return null;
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
      truncated: this.truncated,
      samples: this.samples,
      events: this.events,
      result,
    });
    return replay;
  }

  cancel() { this.reset(); }

  snapshot() {
    return { active: this.active, elapsedMs: Math.floor(this.elapsedMs), sampleCount: this.samples.length, eventCount: this.events.length, truncated: this.truncated };
  }
}

export function storeMatchReplay(save, replay) {
  if (!save || typeof save !== 'object' || !save.profile || typeof save.profile !== 'object') return { stored: false, reason: 'invalid-save' };
  const normalized = normalizeReplayRecord(replay);
  if (!normalized) return { stored: false, reason: 'invalid-replay' };
  const records = normalizeReplayHistory(save.replayHistory);
  records.push(normalized);
  while (records.length > REPLAY_LIMITS.maxRecords) records.shift();
  while (records.length > 1 && JSON.stringify(records).length > REPLAY_LIMITS.maxStoredBytes) records.shift();
  if (JSON.stringify(records).length > REPLAY_LIMITS.maxStoredBytes) return { stored: false, reason: 'size-limit' };
  save.replayHistory = records;
  return { stored: true, replayId: normalized.id, recordCount: records.length };
}
