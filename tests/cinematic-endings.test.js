import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const readAudio = () => fs.readFileSync(new URL('../audio-system.js', import.meta.url), 'utf8');

test('match-ending cinematic overlay has mode title, subtitle and an accessible skip action', () => {
  assert.match(html, /id="match-cinematic"[^>]*aria-label="Match ending cinematic"/);
  assert.match(html, /id="match-cinematic-title"/);
  assert.match(html, /id="match-cinematic-subtitle"/);
  assert.match(html, /id="match-cinematic-skip"/);
});

test('cinematic uses the final eight seconds of actual saved replay samples', () => {
  assert.match(range, /function startMatchEndCinematic\(replay, title, subtitle\)/);
  assert.match(range, /const startMs = Math\.max\(record\.timelineOffsetMs \|\| 0, record\.durationMs - 8000\)/);
  assert.match(range, /replayPlayback = \{ record, eventIndex: createReplayEventIndex\(record\.events, \{ mapId: record\.mapId, durationMs: record\.durationMs \}\), elapsedMs: startMs/);
  assert.match(range, /normalizeReplayRecord\(replay\)/);
});

test('cinematic camera performs a smooth recorded-actor orbit and preserves character animation', () => {
  assert.match(range, /cameraMode === 'cinematic'/);
  assert.match(range, /cinematicCameraDistance: cinematicCamera\.distance/);
  assert.match(range, /record\.mode === 'zombies' \? \{ distance: 8\.2/);
  assert.match(range, /const progress = Math\.max\(0, Math\.min\(1,/);
  assert.match(range, /const orbit = target\.yaw \+ \(progress - \.5\) \* 1\.8/);
  assert.match(range, /camera\.lookAt\(target\.x, target\.y \+ 1\.15, target\.z\)/);
  assert.match(range, /animateCharacter\(model\.animation/);
});

test('match result and career save are committed before cinematic playback begins', () => {
  const standard = range.slice(range.indexOf('function finishMatch()'), range.indexOf('function resolvePlayerShot()'));
  const zombie = range.slice(range.indexOf('function finishZombiesMatch()'), range.indexOf('function finishMatch()'));
  assert.ok(standard.indexOf('writeSave(save)') < standard.indexOf('startMatchEndCinematic(replay'));
  assert.ok(zombie.indexOf('writeSave(save)') < zombie.indexOf('startMatchEndCinematic(replay'));
});

test('cinematic completion and skip reveal the existing results screen without re-awarding progression', () => {
  const cinematic = range.slice(range.indexOf('function startMatchEndCinematic'), range.indexOf('function playReplay(value)'));
  assert.match(cinematic, /function finishMatchEndCinematic/);
  assert.match(cinematic, /clearReplayActors\(\)/);
  assert.match(cinematic, /classList\.add\('visible'\)/);
  assert.doesNotMatch(cinematic, /awardProgressionXP|recordZombieMatch|writeSave\(/);
  assert.match(range, /match-cinematic-skip'\)\.onclick = \(\) => finishMatchEndCinematic\(true\)/);
});

test('cinematic auto-completes at replay end and supports keyboard and Xbox skip controls', () => {
  assert.match(range, /if \(replayPlayback\.cinematic\) \{ finishMatchEndCinematic\(\); return; \}/);
  assert.match(range, /if \(action === 'jump' \|\| action === 'crouch'\) finishMatchEndCinematic\(true\)/);
  assert.match(range, /event\.code === 'Space' \|\| event\.key === 'Enter'\) \{ event\.preventDefault\(\); finishMatchEndCinematic\(true\)/);
});

test('cinematic audio transitions and menu exit clean up replay-only resources', () => {
  assert.match(range, /audioSystem\.setScene\(record\.mode === 'zombies' \? 'zombies' : 'combat'\)/);
  assert.match(range, /audioSystem\.play\('cinematic-transition', \{ intensity: \.82 \}\)/);
  assert.match(readAudio(), /'cinematic-transition': \{ frequency:/);
  assert.match(range, /audioSystem\.setScene\('paused'\)/);
  assert.match(range, /\$\('match-cinematic'\)\.classList\.remove\('visible'\)/);
  assert.match(range, /clearReplayActors\(\)/);
});

test('standard modes and Zombies provide distinct cinematic titles and fallback without replay samples', () => {
  assert.match(range, /const cinematicTitle = draw \? 'MATCH DRAW' :/);
  assert.match(range, /'team-deathmatch': won \? 'TEAM VICTORY' : 'TEAM DEFEAT'/);
  assert.match(range, /tdm: won \? 'TEAM VICTORY' : 'TEAM DEFEAT'/);
  assert.doesNotMatch(range, /playerScore/);
  assert.match(range, /domination: won \? 'SECTOR SECURED' : 'SECTOR LOST'/);
  assert.match(range, /'search-destroy': won \? 'OPERATION COMPLETE' : 'OPERATION FAILED'/);
  assert.match(range, /startMatchEndCinematic\(replay, 'CONTAINMENT LOST'/);
  assert.match(range, /if \(!record \|\| !record\.samples\.length\) return false/);
});
