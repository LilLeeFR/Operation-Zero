import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('match result dialog has a concise atomic status and a separate structured details group', () => {
  const html = read('index.html');
  assert.match(html, /id="ffa-result" role="dialog" aria-modal="true" aria-labelledby="ffa-result-title" aria-describedby="ffa-result-summary"/);
  assert.match(html, /id="ffa-result-summary" role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(html, /id="ffa-result-details" class="result-details" role="group" aria-label="Detailed match results"/);
  assert.doesNotMatch(html, /id="ffa-result-details"[^>]*aria-live/);
});

test('standard match results include win/draw/loss, score, combat statistics, mode details, progression, save and replay state', () => {
  const range = read('range.js');
  assert.match(range, /const outcomeText = draw \? 'DRAW' : won \? 'VICTORY' : 'DEFEAT'/);
  assert.match(range, /\['MODE \/ MAP', modeLabel \+ ' · ' \+ activeMap\.name\]/);
  assert.match(range, /\['FINAL SCORE', scoreLabel\]/);
  assert.match(range, /\['ELIMINATIONS \/ DEATHS', playerKills \+ ' \/ ' \+ playerDeaths\]/);
  assert.match(range, /\['HEADSHOTS', matchHeadshots\]/);
  assert.match(range, /\['ACCURACY'/);
  assert.match(range, /\['OBJECTIVE RESULT'/);
  assert.match(range, /\['GUN GAME TIER'/);
  assert.match(range, /\['PROGRESSION', progressionText\]/);
  assert.match(range, /\['CAREER SAVE', saveSucceeded \? 'SAVED LOCALLY'/);
  assert.match(range, /\['REPLAY', replayText\]/);
});

test('Zombies result retains detailed career and run records while keeping the live summary concise', () => {
  const range = read('range.js');
  assert.match(range, /CONTAINMENT LOST · ZOMBIES · WAVE/);
  assert.match(range, /\['WAVE REACHED'/);
  assert.match(range, /\['SURVIVAL TIME'/);
  assert.match(range, /\['CHALLENGES'/);
  assert.match(range, /\['HIDDEN SECRETS'/);
  assert.match(range, /\['SECTOR OBJECTIVES'/);
  assert.match(range, /\['CAREER BESTS'/);
  assert.match(range, /\['RUN POINTS'/);
  assert.match(range, /\['NEW MILESTONES'/);
  assert.match(range, /\['NEW CAMPAIGN CHAPTERS'/);
  assert.match(range, /\['CAREER SAVE', saveSucceeded \? 'SAVED LOCALLY'/);
  assert.match(range, /\['REPLAY', replayText\]/);
});

test('result detail rendering uses text nodes and preserves label/value semantics', () => {
  const range = read('range.js');
  assert.match(range, /function setMatchResultDetails\(entries\)/);
  assert.match(range, /document\.createElement\('dt'\)/);
  assert.match(range, /document\.createElement\('dd'\)/);
  assert.match(range, /term\.textContent = String\(label\)/);
  assert.match(range, /detail\.textContent = String\(value\)/);
  assert.match(range, /list\.replaceChildren\(fragment\)/);
});

test('cinematic dialog has a clear skip action and predictable focus return to results', () => {
  const html = read('index.html');
  const range = read('range.js');
  assert.match(html, /id="match-cinematic" role="dialog" aria-modal="true" aria-labelledby="match-cinematic-title"[^>]*aria-describedby="match-cinematic-subtitle"/);
  assert.match(html, /id="match-cinematic-skip"[^>]*aria-label="Skip the match ending cinematic and review final results"/);
  assert.match(range, /\$\('match-cinematic-skip'\)\.focus\(\{ preventScroll: true \}\)/);
  assert.match(range, /function finishMatchEndCinematic\(skipped = false\)/);
  assert.match(range, /if \(skipped\) \$\('ffa-result-summary'\)\.textContent \+= ' · CINEMATIC SKIPPED'/);
  assert.match(range, /\$\('match-cinematic-skip'\)\.onclick = \(\) => finishMatchEndCinematic\(true\)/);
  assert.match(range, /\$\('ffa-rematch'\)\.focus\(\{ preventScroll: true \}\)/);
});

test('result buttons remain named and provide rematch or return-to-menu paths', () => {
  const html = read('index.html');
  assert.match(html, /id="ffa-rematch" type="button">PLAY AGAIN/);
  assert.match(html, /id="ffa-menu" data-dialog-escape type="button">RETURN TO MAIN MENU/);
  const range = read('range.js');
  assert.match(range, /\$\('ffa-rematch'\)\.onclick/);
  assert.match(range, /\$\('ffa-menu'\)\.onclick/);
});

test('match statistics and replay record are written before the result dialog is displayed', () => {
  const range = read('range.js');
  const start = range.indexOf('function finishMatch()');
  const end = range.indexOf('function resolvePlayerShot()', start);
  const finish = range.slice(start, end);
  assert.ok(finish.indexOf('const saveSucceeded = writeSave(save)') < finish.indexOf("$('ffa-result').classList.add('visible')"));
  assert.ok(finish.indexOf('replayRecorder.finish(') < finish.indexOf("$('ffa-result').classList.add('visible')"));
  assert.match(finish, /matchRecorded = true/);
});

test('Zombies match statistics and replay record are written before its result dialog is displayed', () => {
  const range = read('range.js');
  const start = range.indexOf('function finishZombiesMatch()');
  const end = range.indexOf('function finishMatch()', start);
  const finish = range.slice(start, end);
  assert.ok(finish.indexOf('const saveSucceeded = writeSave(save)') < finish.indexOf("$('ffa-result').classList.add('visible')"));
  assert.ok(finish.indexOf('replayRecorder.finish(') < finish.indexOf("$('ffa-result').classList.add('visible')"));
});
