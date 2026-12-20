import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RelayTerminalSystem } from '../relay-terminal-system.js';
import { getMapDefinition } from '../map-system.js';

test('only Relay exposes the communications terminal', () => {
  assert.equal(new RelayTerminalSystem('relay').snapshot().available, true);
  assert.equal(new RelayTerminalSystem('harbor').snapshot().available, false);
  assert.equal(new RelayTerminalSystem('training').start(), false);
});

test('Relay terminal pedestal is placed clear of authored map cover', () => {
  const terminal = new RelayTerminalSystem('relay');
  const map = getMapDefinition('relay');
  const { x, z } = terminal.position;
  const overlapsCover = map.cover.some(([coverX, coverZ, width, depth]) =>
    Math.abs(x - coverX) < width / 2 + 0.6 &&
    Math.abs(z - coverZ) < depth / 2 + 0.45);
  assert.equal(overlapsCover, false);
});

test('terminal interaction is proximity-limited and rejects invalid positions', () => {
  const terminal = new RelayTerminalSystem('relay');
  assert.equal(terminal.nearest(null), null);
  assert.equal(terminal.nearest({ x: NaN, z: 14 }), null);
  assert.equal(terminal.nearest({ x: -2, z: 14 }), null);
  assert.equal(terminal.nearest({ x: -7, z: 14 }).canStart, true);
});

test('transmission moves from idle to transmitting to complete exactly once', () => {
  const terminal = new RelayTerminalSystem('relay');
  assert.equal(terminal.start(), true);
  assert.equal(terminal.start(), false);
  assert.equal(terminal.snapshot().state, 'transmitting');
  for (let i = 0; i < 51; i++) assert.equal(terminal.update(0.1).completedNow, false);
  const completed = terminal.update(0.1);
  assert.equal(completed.state, 'complete');
  assert.equal(completed.progress, 1);
  assert.equal(completed.completedNow, true);
  assert.equal(terminal.update(0.1).completedNow, false);
  assert.equal(terminal.start(), false);
});

test('transmission clamps invalid or oversized frame deltas', () => {
  const terminal = new RelayTerminalSystem('relay');
  terminal.start();
  assert.equal(terminal.update(10).elapsedMs, 100);
  assert.equal(terminal.update(NaN).elapsedMs, 100);
  assert.equal(terminal.update(Infinity).elapsedMs, 100);
  assert.ok(Number.isFinite(terminal.snapshot().progress));
});

test('replay seeking reconstructs idle, in-progress and completed terminal states', () => {
  const terminal = new RelayTerminalSystem('relay');
  const events = [
    { type: 'relay-terminal', timeMs: 1000, data: { id: 'relay-communications-terminal', action: 'started' } },
    { type: 'relay-terminal', timeMs: 6200, data: { id: 'relay-communications-terminal', action: 'completed' } },
  ];
  assert.equal(terminal.setReplayState(events, 500).state, 'idle');
  const active = terminal.setReplayState(events, 3000);
  assert.equal(active.state, 'transmitting');
  assert.ok(active.progress > 0 && active.progress < 1);
  const complete = terminal.setReplayState(events, 7000);
  assert.equal(complete.state, 'complete');
  assert.equal(complete.progress, 1);
  assert.equal(terminal.setReplayState(null, 7000), false);
});

test('terminal reset clears the match-local operation without writing a save', () => {
  const terminal = new RelayTerminalSystem('relay');
  terminal.start();
  terminal.update(0.1);
  const reset = terminal.reset();
  assert.equal(reset.state, 'idle');
  assert.equal(reset.progress, 0);
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  assert.match(range, /function resetRelayTerminal\(\)/);
  assert.match(range, /relayTerminalSystem\?\.reset\(\)/);
});

test('live Relay terminal builds a readable display and uses accessible E/X interaction', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(range, /new RelayTerminalSystem\(activeMap\.id\)/);
  assert.match(range, /function buildRelayTerminal\(\)/);
  assert.match(range, /function drawRelayTerminalScreen\(snapshot\)/);
  assert.match(range, /CanvasTexture/);
  assert.match(range, /mapOwnedTextures\.push\(texture\)/);
  assert.match(range, /world\.addStaticMesh\(base\)/);
  assert.match(range, /for \(const texture of mapOwnedTextures\) texture\.dispose\?\.\(\)/);
  assert.match(range, /relayTerminalSystem\?\.nearest\(player\.position/);
  assert.match(range, /interactRelayTerminal\(\)/);
  assert.match(range, /replayRecorder\.event\('relay-terminal'/);
  assert.match(range, /setReplayState\\(getReplayEventStream\\(replayPlayback\\.eventIndex, 'relay', relayTerminalSystem\\.id\\), timeMs, true\\)/);
  assert.match(range, /RELAY TRANSMISSION COMPLETE/);
  assert.match(range, /RELAY TRANSMISSION STARTED/);
  const interaction = range.slice(range.indexOf('function interactRelayTerminal'), range.indexOf('function updateRelayTerminal(dt)'));
  assert.doesNotMatch(interaction, /writeSave|loadSave/);
  assert.match(html, /id="map-intel-interaction"/);
});

test('indexed Relay replay stream reconstructs latest terminal state and rejects negative time', () => {
  const terminal = new RelayTerminalSystem('relay');
  const events = [
    { timeMs: 100, sequence: 1, type: 'relay-terminal', data: { id: terminal.id, action: 'started' } },
    { timeMs: 400, sequence: 2, type: 'relay-terminal', data: { id: terminal.id, action: 'completed' } },
  ];
  assert.equal(terminal.setReplayState(events, 300, true).state, 'transmitting');
  assert.equal(terminal.setReplayState(events, 500, true).state, 'complete');
  assert.equal(terminal.setReplayState(events, -1, true), false);
});
