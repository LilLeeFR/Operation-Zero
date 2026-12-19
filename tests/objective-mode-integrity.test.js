import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeEliminationTag, normalizeObjectiveAgents, normalizeObjectiveScore, normalizeObjectiveZones, normalizeObjectiveDeltaSeconds, normalizeObjectiveDuration } from '../objective-validation.js';
import { OBJECTIVE_DEFINITIONS, ObjectiveModeSystem, MAX_OBJECTIVE_TAGS } from '../objective-modes.js';

test('objective zone overrides require unique IDs and finite coordinates', () => {
  assert.deepEqual(normalizeObjectiveZones([{ id: 'A', x: 1, z: 2 }]), [{ id: 'A', name: 'A', x: 1, z: 2 }]);
  assert.equal(normalizeObjectiveZones([{ id: 'A', x: 1, z: 2 }, { id: 'A', x: 3, z: 4 }]), null);
  assert.equal(normalizeObjectiveZones([{ id: 'A', x: NaN, z: 2 }]), null);
  assert.equal(normalizeObjectiveZones([{ id: 'A', x: 1, z: Infinity }]), null);
  assert.equal(normalizeObjectiveZones([{ id: 'A', x: Symbol('bad'), z: 0 }]), null);
  assert.equal(normalizeObjectiveZones([]), null);
  assert.equal(normalizeObjectiveZones(Array.from({ length: 17 }, (_, i) => ({ id: String(i), x: i, z: 0 }))), null);
});

test('malformed map objective zones safely fall back to built-in mode geometry', () => {
  const mode = new ObjectiveModeSystem({ mode: 'domination', zoneOverrides: [{ id: 'A', x: NaN, z: 0 }] });
  assert.equal(mode.definition.zones.length, 3);
  assert.equal(mode.definition.zones[0].id, 'A');
});

test('valid map objective zones are normalized and isolated from caller mutation', () => {
  const zones = [{ id: 'X', name: 'Custom West', x: 4, z: -2 }];
  const mode = new ObjectiveModeSystem({ mode: 'domination', zoneOverrides: zones });
  zones[0].x = 900;
  assert.equal(mode.definition.zones[0].x, 4);
  assert.equal(mode.definition.zones[0].name, 'Custom West');
});

test('objective match duration and hardpoint rotation are finite and bounded', () => {
  assert.equal(new ObjectiveModeSystem({ mode: 'domination', duration: NaN }).duration, 240);
  assert.equal(new ObjectiveModeSystem({ mode: 'domination', duration: -5 }).duration, 240);
  assert.equal(new ObjectiveModeSystem({ mode: 'domination', duration: 9000 }).duration, 3600);
  assert.equal(new ObjectiveModeSystem({ mode: 'domination', duration: Symbol('bad') }).duration, 240);
  assert.equal(normalizeObjectiveDuration(30), 30);
  assert.equal(normalizeObjectiveDuration(Symbol('bad')), 240);
  const hardpoint = new ObjectiveModeSystem({ mode: 'hardpoint' });
  assert.equal(hardpoint.rotationRemaining, 45);
});

test('Kill Confirmed bounds uncollected tags and does not consume IDs on rejected drops', () => {
  const mode = new ObjectiveModeSystem({ mode: 'kill-confirmed' });
  const ids = Array.from({ length: MAX_OBJECTIVE_TAGS }, (_, i) => mode.addEliminationTag('red', { x: i, z: 0 }));
  assert.equal(new Set(ids).size, MAX_OBJECTIVE_TAGS);
  assert.equal(mode.tags.length, MAX_OBJECTIVE_TAGS);
  assert.equal(mode.addEliminationTag('red', { x: 100, z: 0 }), null);
  assert.equal(mode.tags.length, MAX_OBJECTIVE_TAGS);
});

test('objective score limit ends the match immediately and rejects later scoring', () => {
  const events = [];
  const mode = new ObjectiveModeSystem({ mode: 'kill-confirmed', onEvent: event => events.push(event) });
  assert.equal(mode.addScore('blue', 30, 'test'), true);
  assert.equal(mode.finished, true);
  assert.equal(mode.addScore('red', 1, 'late'), false);
  assert.equal(mode.addEliminationTag('red', { x: 0, z: 0 }), null);
  assert.equal(events.filter(event => event.type === 'score').length, 1);
  assert.equal(mode.snapshot().scores.blue, 30);
});

test('objective frame delta normalization rejects non-finite and hostile values', () => {
  assert.equal(normalizeObjectiveDeltaSeconds(0.05), 0.05);
  assert.equal(normalizeObjectiveDeltaSeconds(2), 0.1);
  assert.equal(normalizeObjectiveDeltaSeconds(-1), 0);
  assert.equal(normalizeObjectiveDeltaSeconds(NaN), 0);
  assert.equal(normalizeObjectiveDeltaSeconds(Infinity), 0);
  assert.equal(normalizeObjectiveDeltaSeconds(Symbol('bad')), 0);
});

test('objective match clock expires even while the player position is invalid', () => {
  const mode = new ObjectiveModeSystem({ mode: 'king-of-hill', duration: 0.05 });
  const snapshot = mode.update(0.1, { playerPosition: { x: NaN, y: 0, z: 0 } });
  assert.equal(snapshot.remaining, 0);
  assert.equal(snapshot.finished, true);
  assert.equal(snapshot.winner, 'draw');
});

test('objective snapshots report a winner only after completion', () => {
  const mode = new ObjectiveModeSystem({ mode: 'kill-confirmed' });
  assert.equal(mode.snapshot().winner, null);
  mode.addScore('red', 30);
  assert.equal(mode.snapshot().winner, 'red');
});

test('Hardpoint rotation continues on schedule during temporary invalid player-position frames', () => {
  const mode = new ObjectiveModeSystem({ mode: 'hardpoint' });
  mode.rotationRemaining = 0.05;
  const snapshot = mode.update(0.1, { playerPosition: null });
  assert.equal(snapshot.activeZone.id, '02');
  assert.ok(Math.abs(snapshot.rotationRemaining - 44.95) < 1e-9);
});

test('objective match completion emits one authoritative result event', () => {
  const events = [];
  const mode = new ObjectiveModeSystem({ mode: 'kill-confirmed', onEvent: event => events.push(event) });
  mode.addScore('blue', 30);
  mode.update(0.1, { playerPosition: null });
  const finished = events.filter(event => event.type === 'match-finished');
  assert.equal(finished.length, 1);
  assert.deepEqual(finished[0], { type: 'match-finished', reason: 'score-limit', winner: 'blue', scores: { blue: 30, red: 0 } });
  assert.equal(mode.snapshot().finishReason, 'score-limit');
});

test('live objective event handler presents a final match result to the player', async () => {
  const fs = await import('node:fs');
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /event\.type === 'match-finished'/);
  assert.match(range, /MATCH DRAW/);
  assert.match(range, /Objective match complete/);
  assert.match(range, /event\.scores\.blue/);
  assert.match(range, /event\.scores\.red/);
});

test('completed objective result is immutable and includes the authoritative outcome', () => {
  const mode = new ObjectiveModeSystem({ mode: 'kill-confirmed', duration: 0.05 });
  assert.equal(mode.getResult(), null);
  mode.update(0.1, { playerPosition: null });
  const result = mode.getResult();
  assert.deepEqual(result, {
    mode: 'kill-confirmed', winner: 'draw', reason: 'time-limit',
    scores: { blue: 0, red: 0 }, duration: 0.05, elapsed: 0.05, scoreLimit: 30,
  });
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.scores), true);
  assert.throws(() => { result.scores.blue = 10; }, TypeError);
});


test('objective tag and score normalization safely rejects throwing numeric coercions', () => {
  assert.equal(normalizeEliminationTag('red', { x: Symbol('x'), y: 0, z: 0 }), null);
  assert.equal(normalizeEliminationTag('blue', { x: 0, y: 0, z: Symbol('z') }), null);
  assert.equal(normalizeObjectiveScore(0, Symbol('points'), 30), null);
  assert.equal(normalizeObjectiveScore(0, 1, Symbol('limit')), null);
});

test('objective agent normalization skips malformed records and snapshots valid participants', () => {
  const position = { x: 0, y: 0, z: 0, distanceTo() { return 0; } };
  const valid = { id: 'bot-1', team: 'red', position };
  const throwing = Object.defineProperty({}, 'team', { get() { throw new Error('bad agent'); } });
  const normalized = normalizeObjectiveAgents([null, throwing, { team: 'green', position }, valid]);
  assert.equal(normalized.length, 1);
  assert.deepEqual({ id: normalized[0].id, team: normalized[0].team }, { id: 'bot-1', team: 'red' });
  assert.notEqual(normalized[0], valid);
  assert.notEqual(normalized[0].position, position);
  position.x = 900;
  assert.equal(normalized[0].position.x, 0);
  assert.equal(Object.isFrozen(normalized[0]), true);
});

test('objective mode accepts malformed constructor options without destructuring crashes', () => {
  assert.throws(() => new ObjectiveModeSystem(null), /Unsupported objective mode/);
  assert.throws(() => new ObjectiveModeSystem(Symbol('bad')), /Unsupported objective mode/);
});

test('objective mode event handler failures cannot interrupt gameplay or match completion', () => {
  const mode = new ObjectiveModeSystem({ mode: 'kill-confirmed', onEvent() { throw new Error('UI unavailable'); } });
  assert.equal(mode.addScore('blue', 30), true);
  assert.equal(mode.finished, true);
  assert.equal(mode.snapshot().eventErrors, 2);
  assert.equal(mode.snapshot().lastEventError, 'UI unavailable');
});

test('objective event payloads are immutable and cannot mutate internal match state', () => {
  let received;
  const mode = new ObjectiveModeSystem({ mode: 'kill-confirmed', onEvent(event) { received = event; } });
  mode.addScore('blue', 2, '  test reason  ');
  assert.equal(Object.isFrozen(received), true);
  assert.equal(Object.isFrozen(received.scores), true);
  assert.equal(received.reason, 'test reason');
  assert.equal(received.scores.blue, 2);
  assert.equal(mode.scores.blue, 2);
});

test('objective definitions and custom zone geometry are deeply immutable', () => {
  assert.equal(Object.isFrozen(OBJECTIVE_DEFINITIONS.domination.zones), true);
  assert.equal(Object.isFrozen(OBJECTIVE_DEFINITIONS.domination.zones[0]), true);
  const mode = new ObjectiveModeSystem({ mode: 'domination', zoneOverrides: [{ id: 'X', x: 1, z: 2 }] });
  assert.equal(Object.isFrozen(mode.definition), true);
  assert.equal(Object.isFrozen(mode.definition.zones[0]), true);
  const active = mode.activeZone;
  active.x = 900;
  assert.equal(mode.activeZone.x, 1);
});

test('objective scoring stops all further zone mutations after the match finishes', () => {
  const events = [];
  const mode = new ObjectiveModeSystem({ mode: 'domination', onEvent: event => events.push(event) });
  mode.scores.blue = 99.95;
  mode.zoneOwners.set('A', 'blue');
  mode.zoneOwners.set('B', 'blue');
  mode.update(0.1, { playerPosition: { x: 50, y: 0, z: 50, distanceTo() { return 100; } } });
  assert.equal(mode.finished, true);
  assert.equal(events.filter(event => event.type === 'match-finished').length, 1);
});

test('objective mode update safely ignores null state and malformed agent collections', () => {
  const mode = new ObjectiveModeSystem({ mode: 'king-of-hill' });
  assert.doesNotThrow(() => mode.update(0.05, null));
  assert.doesNotThrow(() => mode.update(0.05, { playerPosition: null, agents: Symbol('bad') }));
});

test('objective match result remains stable after repeated post-finish updates', () => {
  const mode = new ObjectiveModeSystem({ mode: 'kill-confirmed', duration: 0.05 });
  mode.update(0.1, null);
  const result = mode.getResult();
  for (let i = 0; i < 5; i++) mode.update(0.1, null);
  assert.deepEqual(mode.getResult(), result);
});

test('objective event reason is bounded and defaults safely for non-string values', () => {
  let event;
  const mode = new ObjectiveModeSystem({ mode: 'kill-confirmed', onEvent: value => { if (value.type === 'score') event = value; } });
  mode.addScore('blue', 1, 'R'.repeat(1000));
  assert.equal(event.reason.length, 48);
});

test('objective tag and zone normalization rejects throwing property accessors', () => {
  const badPosition = Object.defineProperty({}, 'x', { get() { throw new Error('bad coordinate'); } });
  const badZone = Object.defineProperty({ id: 'A', z: 0 }, 'x', { get() { throw new Error('bad zone'); } });
  assert.equal(normalizeEliminationTag('blue', badPosition), null);
  assert.equal(normalizeObjectiveZones([badZone]), null);
});

test('confirmed Kill Confirmed tag is announced before score-limit completion', () => {
  const events = [];
  const mode = new ObjectiveModeSystem({ mode: 'kill-confirmed', onEvent: event => events.push(event) });
  mode.scores.blue = 29;
  mode.addEliminationTag('red', { x: 0, y: 0, z: 0 });
  const player = { x: 0, y: 0, z: 0, distanceTo(other) { return Math.hypot(this.x - other.x, this.y - other.y, this.z - other.z); } };
  mode.update(0.01, { playerPosition: player });
  assert.deepEqual(events.filter(event => ['tag-confirmed', 'score', 'match-finished'].includes(event.type)).map(event => event.type),
    ['tag-confirmed', 'score', 'match-finished']);
  assert.equal(mode.scores.blue, 30);
});

test('objective zone maximum and duration fallback remain bounded with hostile options', () => {
  assert.equal(normalizeObjectiveZones(Array.from({ length: 16 }, (_, i) => ({ id: String(i), x: i, z: 0 })), { maxZones: Symbol('limit') }).length, 16);
  assert.equal(normalizeObjectiveDuration(Symbol('bad'), Symbol('fallback'), 60), 240);
});

test('objective event reasons reject objects and use the safe default', () => {
  let event;
  const mode = new ObjectiveModeSystem({ mode: 'kill-confirmed', onEvent: value => { if (value.type === 'score') event = value; } });
  mode.addScore('red', 1, { toString() { throw new Error('do not stringify'); } });
  assert.equal(event.reason, 'objective');
});

test('objective event isolation also handles hostile thrown values', () => {
  const mode = new ObjectiveModeSystem({ mode: 'kill-confirmed', onEvent() { throw Symbol('event failure'); } });
  assert.doesNotThrow(() => mode.addScore('blue', 1));
  assert.equal(mode.snapshot().eventErrors, 1);
  assert.equal(mode.snapshot().lastEventError, 'Objective event handler failed');
});

test('non-function objective event listeners safely fall back to a no-op', () => {
  const mode = new ObjectiveModeSystem({ mode: 'kill-confirmed', onEvent: null });
  assert.doesNotThrow(() => mode.addScore('blue', 1));
  assert.equal(mode.snapshot().scores.blue, 1);
  assert.equal(mode.snapshot().eventErrors, 0);
});


test('objective agents can capture and score when the player position is temporarily unavailable', () => {
  const mode = new ObjectiveModeSystem({ mode: 'king-of-hill' });
  const agent = { id: 'red-ai', team: 'red', position: { x: 0, y: 0.08, z: 0, distanceTo(other) { return Math.hypot(this.x - other.x, this.y - other.y, this.z - other.z); } } };
  const snapshot = mode.update(0.1, { playerPosition: null, agents: [agent] });
  assert.ok(snapshot.scores.red > 0);
  assert.equal(snapshot.scores.blue, 0);
});

test('Domination continues processing valid AI participants without a valid player vector', () => {
  const mode = new ObjectiveModeSystem({ mode: 'domination' });
  const agent = { id: 'blue-ai', team: 'blue', position: { x: -14, y: 0.08, z: 0, distanceTo(other) { return Math.hypot(this.x - other.x, this.y - other.y, this.z - other.z); } } };
  for (let i = 0; i < 91; i++) mode.update(0.1, { playerPosition: null, agents: [agent] });
  assert.equal(mode.zoneOwners.get('A'), 'blue');
});

test('Kill Confirmed AI collectors can confirm tags while player position is invalid', () => {
  const mode = new ObjectiveModeSystem({ mode: 'kill-confirmed' });
  mode.addEliminationTag('blue', { x: 0, y: 0.08, z: 0 });
  const agent = { id: 'red-ai', team: 'red', position: { x: 0, y: 0.08, z: 0, distanceTo(other) { return Math.hypot(this.x - other.x, this.y - other.y, this.z - other.z); } } };
  const snapshot = mode.update(0.1, { playerPosition: null, agents: [agent] });
  assert.equal(snapshot.scores.red, 1);
  assert.equal(snapshot.tags.length, 0);
});

test('normalized participant snapshots remain isolated from source mutation for the current tick', () => {
  const position = { x: 0, y: 0.08, z: 0, distanceTo() { return 0; } };
  const agent = { id: 'blue-ai', team: 'blue', position };
  const [snapshot] = normalizeObjectiveAgents([agent]);
  position.x = 1000;
  agent.team = 'red';
  assert.equal(snapshot.position.x, 0);
  assert.equal(snapshot.team, 'blue');
});

test('objective agent normalization enforces the participant limit and unique stable IDs', () => {
  const makeAgent = (id, x = 0) => ({ id, team: 'red', position: { x, y: 0, z: 0, distanceTo() { return 0; } } });
  const agents = [makeAgent('same'), makeAgent('same'), ...Array.from({ length: 80 }, (_, i) => makeAgent('bot-' + i))];
  const normalized = normalizeObjectiveAgents(agents);
  assert.equal(normalized.length, 64);
  assert.equal(new Set(normalized.map(agent => agent.id)).size, 64);
});

test('objective update safely contains throwing state accessors and hostile agent arrays', () => {
  const mode = new ObjectiveModeSystem({ mode: 'hardpoint' });
  const state = Object.defineProperty({}, 'agents', { get() { throw new Error('unavailable'); } });
  assert.doesNotThrow(() => mode.update(0.05, state));
  const hostile = new Proxy([], { get(target, key, receiver) { if (key === 'length') throw new Error('blocked'); return Reflect.get(target, key, receiver); } });
  assert.doesNotThrow(() => mode.update(0.05, { playerPosition: null, agents: hostile }));
});

test('invalid player coordinates are copied once and never read again during objective evaluation', () => {
  const mode = new ObjectiveModeSystem({ mode: 'king-of-hill' });
  let reads = 0;
  const playerPosition = {
    get x() { reads++; return 0; },
    get y() { reads++; return 0.08; },
    get z() { reads++; return 0; },
    distanceTo() { throw new Error('external vector should not be used after snapshot'); },
  };
  assert.doesNotThrow(() => mode.update(0.1, { playerPosition }));
  assert.equal(reads, 3);
});


test('objective participant scan remains bounded while filling unique slots after duplicates', () => {
  const makeAgent = id => ({ id, team: 'blue', position: { x: 0, y: 0, z: 0 } });
  const agents = [makeAgent('duplicate'), makeAgent('duplicate'), ...Array.from({ length: 70 }, (_, i) => makeAgent('unique-' + i))];
  const normalized = normalizeObjectiveAgents(agents);
  assert.equal(normalized.length, 64);
  assert.equal(new Set(normalized.map(agent => agent.id)).size, 64);
});

test('objective participant normalization safely skips sparse and hostile records within scan budget', () => {
  const agents = Array(300).fill(null);
  agents[1] = { id: 'ok', team: 'red', position: { x: 1, y: 2, z: 3 } };
  agents[2] = Object.defineProperty({}, 'position', { get() { throw new Error('unavailable'); } });
  const normalized = normalizeObjectiveAgents(agents);
  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].id, 'ok');
});

test('objective participant coordinates reject coercion that produces non-finite values', () => {
  const normalized = normalizeObjectiveAgents([
    { id: 'bad', team: 'red', position: { x: 'Infinity', y: 0, z: 0 } },
    { id: 'good', team: 'blue', position: { x: '2', y: 0, z: 3 } },
  ]);
  assert.deepEqual(normalized.map(agent => agent.id), ['good']);
  assert.equal(normalized[0].position.x, 2);
});


test('throwing player-position accessor does not discard valid AI objective participants', () => {
  const mode = new ObjectiveModeSystem({ mode: 'king-of-hill' });
  const agent = { id: 'red-ai', team: 'red', position: { x: 0, y: 0.08, z: 0 } };
  const state = {
    get playerPosition() { throw new Error('player transform unavailable'); },
    agents: [agent],
  };
  const snapshot = mode.update(0.1, state);
  assert.ok(snapshot.scores.red > 0);
  assert.equal(snapshot.scores.blue, 0);
});

test('throwing AI collection accessor does not discard a valid player objective position', () => {
  const mode = new ObjectiveModeSystem({ mode: 'king-of-hill' });
  const state = {
    playerPosition: { x: 0, y: 0.08, z: 0 },
    get agents() { throw new Error('AI collection unavailable'); },
  };
  const snapshot = mode.update(0.1, state);
  assert.ok(snapshot.scores.blue > 0);
  assert.equal(snapshot.scores.red, 0);
});

test('participant team accessor is read once and the captured team is used in the immutable snapshot', () => {
  let reads = 0;
  const agent = {
    id: 'stable-team',
    get team() { reads++; return reads === 1 ? 'blue' : 'green'; },
    position: { x: 1, y: 0, z: 2 },
  };
  const [snapshot] = normalizeObjectiveAgents([agent]);
  assert.equal(reads, 1);
  assert.equal(snapshot.team, 'blue');
  assert.equal(Object.isFrozen(snapshot), true);
});

test('player and AI objective state fields fail independently when both accessors are hostile', () => {
  const mode = new ObjectiveModeSystem({ mode: 'king-of-hill' });
  const state = Object.defineProperties({}, {
    playerPosition: { get() { throw new Error('player unavailable'); } },
    agents: { get() { return [{ id: 'red-ai', team: 'red', position: { x: 0, y: 0.08, z: 0 } }]; } },
  });
  const snapshot = mode.update(0.1, state);
  assert.ok(snapshot.scores.red > 0);
  assert.equal(snapshot.scores.blue, 0);
});


test('objective clock preserves bounded elapsed time across a slow frame', () => {
  const mode = new ObjectiveModeSystem({ mode: 'king-of-hill', duration: 30 });
  const snapshot = mode.update(0.8, { playerPosition: null });
  assert.equal(snapshot.remaining, 29.2);
});

test('objective simulation substeps preserve multiple hardpoint rotations after a slow frame', () => {
  const mode = new ObjectiveModeSystem({ mode: 'hardpoint', duration: 30 });
  mode.rotationRemaining = 0.05;
  const snapshot = mode.update(1.1, { playerPosition: null });
  assert.equal(snapshot.activeZone.id, '02');
  assert.ok(Math.abs(snapshot.rotationRemaining - 43.95) < 1e-9);
});

test('objective elapsed time is capped after a long suspended-tab interval', () => {
  const mode = new ObjectiveModeSystem({ mode: 'king-of-hill', duration: 30 });
  const snapshot = mode.update(1000, { playerPosition: null });
  assert.equal(snapshot.remaining, 25);
});


test('Kill Confirmed stops consuming tags and emitting collection events at the score limit', () => {
  const events = [];
  const mode = new ObjectiveModeSystem({ mode: 'kill-confirmed', onEvent: event => events.push(event) });
  assert.equal(mode.addScore('blue', 29, 'setup'), true);
  mode.addEliminationTag('red', { x: 0, y: 0.08, z: 0 });
  mode.addEliminationTag('red', { x: 0.5, y: 0.08, z: 0 });
  const snapshot = mode.update(0.1, { playerPosition: { x: 0, y: 0.08, z: 0 }, agents: [] });
  assert.equal(snapshot.finished, true);
  assert.equal(snapshot.finishReason, 'score-limit');
  assert.equal(snapshot.scores.blue, 30);
  assert.equal(snapshot.tags.length, 1);
  assert.equal(events.filter(event => event.type === 'tag-confirmed').length, 1);
  assert.equal(events.filter(event => event.type === 'match-finished').length, 1);
});


test('objective match result is immutable and preserves the exact finish reason and elapsed time', () => {
  const mode = new ObjectiveModeSystem({ mode: 'king-of-hill', duration: 12 });
  mode.update(0.1, { playerPosition: null });
  mode.update(5, { playerPosition: null });
  mode.update(5, { playerPosition: null });
  mode.update(1.9, { playerPosition: null });
  const result = mode.getResult();
  assert.equal(result.reason, 'time-limit');
  assert.equal(result.winner, 'draw');
  assert.equal(result.duration, 12);
  assert.ok(Math.abs(result.elapsed - 12) < 1e-9);
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.scores), true);
});

test('objective score-limit completion emits exactly one terminal event and remains idempotent', () => {
  const events = [];
  const mode = new ObjectiveModeSystem({ mode: 'kill-confirmed', onEvent: event => events.push(event) });
  mode.addScore('red', 30, 'test');
  mode.update(0.1, { playerPosition: null, agents: [] });
  mode.addScore('blue', 10, 'late');
  assert.equal(events.filter(event => event.type === 'match-finished').length, 1);
  assert.equal(mode.getResult().winner, 'red');
  assert.equal(mode.getResult().reason, 'score-limit');
  assert.equal(mode.snapshot().scores.blue, 0);
});
