import test from 'node:test';
import assert from 'node:assert/strict';
import { formatObjectiveScore, formatObjectiveZoneStatus, formatObjectiveTimer, formatObjectiveFinishReason, formatObjectiveResult } from '../objective-feedback.js';

test('objective score feedback safely formats both team scores', () => {
  assert.equal(formatObjectiveScore({ blue: 12.4, red: 9.6 }), 'BLUE 12  —  RED 10');
  assert.equal(formatObjectiveScore({ blue: Infinity, red: -4 }), 'BLUE 0  —  RED 0');
  assert.equal(formatObjectiveScore(null), 'BLUE 0  —  RED 0');
});

test('Domination feedback uses the active map zone definitions and their owners', () => {
  const customZones = [{ id: 'NORTH', name: 'North Relay' }, { id: 'SOUTH', name: 'South Relay' }];
  assert.equal(formatObjectiveZoneStatus(customZones, { NORTH: 'blue', SOUTH: null }), 'NORTH:BLUE  ·  SOUTH:NEUTRAL');
  assert.equal(formatObjectiveZoneStatus([], {}), 'NO CONTROL ZONES');
});

test('objective timer clamps invalid and negative values and formats minute boundaries', () => {
  assert.equal(formatObjectiveTimer(61.1), '1:02');
  assert.equal(formatObjectiveTimer(0), '0:00');
  assert.equal(formatObjectiveTimer(-5), '0:00');
  assert.equal(formatObjectiveTimer(Infinity), '0:00');
});

test('objective result feedback distinguishes score-limit and time-limit endings', () => {
  assert.equal(formatObjectiveFinishReason('score-limit'), 'SCORE LIMIT');
  assert.equal(formatObjectiveFinishReason('time-limit'), 'TIME LIMIT');
  assert.equal(formatObjectiveFinishReason('unexpected'), 'MATCH COMPLETE');
  assert.equal(formatObjectiveResult({ scores: { blue: 100, red: 72 }, reason: 'score-limit' }), 'BLUE 100  —  RED 72 · SCORE LIMIT');
  assert.equal(formatObjectiveResult(null), 'OBJECTIVE RESULT UNAVAILABLE');
});
