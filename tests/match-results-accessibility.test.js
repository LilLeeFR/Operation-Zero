import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('match result dialog has a concise atomic status and a separate structured details group', () => {
  const html = read('index.html');
  assert.match(html, /id="ffa-result" role="dialog" aria-modal="true" aria-labelledby="ffa-result-title" aria-describedby="ffa-result-summary"/);
  assert.match(html, /id="ffa-result-summary" role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(html, /id="ffa-result-details" class="result-details" role="group" aria-label="Detailed match results"/);
  assert.match(html, /id="match-result-announcement" class="sr-only" role="status" aria-live="polite" aria-atomic="true"/);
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

test('replay result never claims local persistence when the career save write failed', () => {
  const range = read('range.js');
  assert.match(range, /function getReplayResultLabel\(replay, replayStored, saveSucceeded\)/);
  assert.match(range, /CREATED BUT NOT PERSISTED · SAVE FAILED/);
  assert.match(range, /NOT SAVED · STORAGE UNAVAILABLE/);
  assert.match(range, /getReplayResultLabel\(replay, replayStored, saveSucceeded\)/);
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
  assert.match(range, /if \(skipped\) \$\('match-result-announcement'\)\.textContent = 'Cinematic skipped\. Final match results are ready\.'/);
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

test('incomplete match exits are recorded without awarding a win, loss, match XP or replay', () => {
  const range = read('range.js');
  const saves = read('saves.js');
  const menu = read('menu.js');
  assert.match(saves, /incompleteMatches: 0/);
  assert.match(saves, /data\.profile\.incompleteMatches/);
  assert.match(menu, /\['Incomplete matches', profile\.incompleteMatches \|\| 0\]/);
  assert.match(range, /function exitActiveMatch\(\)/);
  assert.match(range, /save\.profile\.incompleteMatches = Math\.max\(0, Number\(save\.profile\.incompleteMatches\) \|\| 0\) \+ 1/);
  assert.match(range, /MATCH INCOMPLETE/);
  assert.match(range, /NO WIN\/LOSS OR MATCH XP AWARDED/);
  assert.match(range, /NOT SAVED · MATCH WAS NOT COMPLETED/);
  assert.match(range, /\$\('exit-range'\)\.onclick = exitActiveMatch/);
  assert.match(range, /if \(action === 'crouch'\) exitActiveMatch\(\)/);
});

test('incomplete exits expose detailed status and return focus to the main-menu action', () => {
  const range = read('range.js');
  assert.match(range, /\['OUTCOME', 'INCOMPLETE · NO WIN OR LOSS'\]/);
  assert.match(range, /\['CAREER SAVE', saved \? 'SAVED LOCALLY'/);
  assert.match(range, /resultFocus = 1/);
  assert.match(range, /\$\('ffa-menu'\)\.focus\(\{ preventScroll: true \}\)/);
});

test('skipping a cinematic announces the action separately without rewriting the final result summary', () => {
  const range = read('range.js');
  const html = read('index.html');
  assert.match(html, /id="match-result-announcement" class="sr-only" role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(range, /if \(skipped\) \$\('match-result-announcement'\)\.textContent = 'Cinematic skipped\. Final match results are ready\.'/);
  assert.doesNotMatch(range, /if \(skipped\) \$\('ffa-result-summary'\)\.textContent \+=/);
  assert.match(range, /\$\('match-cinematic-skip'\)\.onclick = \(\) => finishMatchEndCinematic\(true\)/);
});

test('keyboard and Xbox cinematic skips announce the action without changing the final summary', () => {
  const range = read('range.js');
  assert.match(range, /if \(action === 'jump' \|\| action === 'crouch'\) finishMatchEndCinematic\(true\)/);
  assert.match(range, /event\.preventDefault\(\); finishMatchEndCinematic\(true\); \} return/);
  assert.match(range, /\$\('match-result-announcement'\)\.textContent = ''/);
});

test('incomplete match exit never updates completed-match wins, losses, match count or XP', () => {
  const range = read('range.js');
  const start = range.indexOf('function exitActiveMatch()');
  const end = range.indexOf('function finishMatch()', start);
  const exit = range.slice(start, end);
  assert.match(exit, /replayRecorder\.cancel\(\)/);
  assert.doesNotMatch(exit, /profile\.(?:matches|wins|losses)\s*(?:\+\+|\+=)/);
  assert.doesNotMatch(exit, /awardProgressionXP|recordZombieMatch|replayRecorder\.finish/);
  assert.match(exit, /NO WIN\/LOSS OR MATCH XP AWARDED/);
});

test('completed match summaries are assigned once while detailed results remain outside the live region', () => {
  const range = read('range.js');
  const html = read('index.html');
  const standard = range.slice(range.indexOf('function finishMatch()'), range.indexOf('function resolvePlayerShot()'));
  const zombie = range.slice(range.indexOf('function finishZombiesMatch()'), range.indexOf('function exitActiveMatch()'));
  assert.equal((standard.match(/\$\('ffa-result-summary'\)\.textContent =/g) || []).length, 1);
  assert.equal((zombie.match(/\$\('ffa-result-summary'\)\.textContent =/g) || []).length, 1);
  assert.doesNotMatch(standard + zombie, /ffa-result-summary'\)\.textContent \+=/);
  assert.match(html, /id="ffa-result-details"[^>]*role="group"[^>]*aria-label="Detailed match results"/);
  assert.doesNotMatch(html, /id="ffa-result-details"[^>]*aria-live/);
});
