import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');

test('objective tag visuals share one safe cleanup path across mode transitions', () => {
  assert.match(source, /function clearObjectiveTagMeshes\(\)/);
  assert.match(source, /mesh\.geometry\?\.dispose\(\)/);
  assert.match(source, /Array\.isArray\(mesh\.material\)/);
  assert.match(source, /clearObjectiveTagMeshes\(\);/);
});

test('terminal match cleanup cancels delayed respawns and queued player shots', () => {
  const finish = source.slice(source.indexOf('  function finishMatch()'), source.indexOf('  function resolvePlayerShot()'));
  assert.match(finish, /matchOver = true/);
  assert.match(finish, /matchActive = false/);
  assert.match(finish, /clearCombatRuntimeActors\(\)/);
  const cleanup = source.slice(source.indexOf('  function clearCombatRuntimeActors()'), source.indexOf('  function clearObjectiveTagMeshes()'));
  assert.match(cleanup, /respawnTimers\.clear\(\)/);
  assert.match(cleanup, /pendingPlayerShot = null/);
  assert.match(finish, /clearObjectiveTagMeshes\(\)/);
});

test('enemy removal never schedules respawns after a match has ended', () => {
  const remove = source.slice(source.indexOf('  function removeEnemy('), source.indexOf('  function startCombatMatch()'));
  assert.match(remove, /else if \(activeMode === 'gun-game'\)/);
  assert.match(remove, /if \(scheduleEnemyRespawn\(id\)\) gunGame\?\.register\(id\)/);
  assert.doesNotMatch(remove, /else if \(activeMode !== 'gun-game'\)\s*\{\s*respawnTimers\.set/);
});

test('match startup, zombie transition and menu return reuse objective-tag cleanup', () => {
  const start = source.slice(source.indexOf('  function startCombatMatch()'), source.indexOf('  function resolvePlayerShot()'));
  const zombies = source.slice(source.indexOf('  function startZombiesMatch('), source.indexOf('  function renderGunGameHud()'));
  const menu = source.slice(source.indexOf('  function returnToMenu()'), source.indexOf('  function updatePrompts()'));
  assert.match(start, /clearObjectiveTagMeshes\(\)/);
  assert.match(zombies, /clearObjectiveTagMeshes\(\)/);
  assert.match(menu, /clearObjectiveTagMeshes\(\)/);
});


test('enemy respawn scheduling rejects terminal, round-based and malformed requests', () => {
  const helper = source.slice(source.indexOf('  function scheduleEnemyRespawn('), source.indexOf('  function spawnEnemy('));
  assert.match(helper, /!matchActive \|\| matchOver \|\| searchDestroy/);
  assert.match(helper, /typeof id !== 'string'/);
  assert.match(helper, /Number\.isFinite\(delay\)/);
  assert.match(helper, /Math\.min\(30, delay\)/);
});

test('Gun Game progression registers an opponent only when its respawn is accepted', () => {
  const remove = source.slice(source.indexOf('  function removeEnemy('), source.indexOf('  function startCombatMatch()'));
  assert.match(remove, /if \(scheduleEnemyRespawn\(id\)\) gunGame\?\.register\(id\)/);
});


test('new combat matches restore player health, counters, score and invulnerability state', () => {
  const start = source.slice(source.indexOf('  function startCombatMatch()'), source.indexOf('  function resolvePlayerShot()'));
  assert.match(start, /playerHealth = 100/);
  assert.match(start, /playerKills = 0/);
  assert.match(start, /playerDeaths = 0/);
  assert.match(start, /blueTeamScore = 0/);
  assert.match(start, /redTeamScore = 0/);
  assert.match(start, /playerInvulnerable = 0/);
  assert.match(start, /matchActive = true/);
  assert.match(start, /matchOver = false/);
});

test('match completion is idempotent and stops all further combat updates', () => {
  const finish = source.slice(source.indexOf('  function finishMatch()'), source.indexOf('  function resolvePlayerShot()'));
  assert.match(finish, /if \(matchOver\) return/);
  assert.match(finish, /matchOver = true/);
  assert.match(finish, /matchActive = false/);
  assert.match(finish, /player\.stop\(\)/);
});

test('Search and Destroy round transition clears prior respawns and restores a fresh player state', () => {
  const nextRound = source.slice(source.indexOf('  function beginNextSearchDestroyRound()'), source.indexOf('  function renderFfaHud()'));
  assert.match(nextRound, /respawnTimers\.clear\(\)/);
  assert.match(nextRound, /playerAlive = true/);
  assert.match(nextRound, /playerHealth = 100/);
  assert.match(nextRound, /player\.position\.copy\(playerSpawn\)/);
  assert.match(nextRound, /player\.start\(\)/);
});


test('terminal objective completion hides remaining objective markers', () => {
  const finish = source.slice(source.indexOf('  function finishMatch()'), source.indexOf('  function resolvePlayerShot()'));
  assert.match(finish, /objectiveMarkerGroup\.visible = false/);
});

test('enemy respawn scheduler does not overwrite an existing pending timer', () => {
  const helper = source.slice(source.indexOf('  function scheduleEnemyRespawn('), source.indexOf('  function spawnEnemy('));
  assert.match(helper, /respawnTimers\.has\(id\)/);
});


test('objective marker cleanup disposes every material variant and resets marker state', () => {
  const helper = source.slice(source.indexOf('  function clearObjectiveMarkers()'), source.indexOf('  function clearObjectiveTagMeshes()'));
  assert.match(helper, /object\.geometry\?\.dispose\?\.\(\)/);
  assert.match(helper, /Array\.isArray\(object\.material\)/);
  assert.match(helper, /material\?\.dispose\?\.\(\)/);
  assert.match(helper, /objectiveMarkers\.clear\(\)/);
  assert.match(helper, /objectiveMarkerGroup\.visible = false/);
});

test('incomplete match exit disposes combat actors and cancels pending activity', () => {
  const exit = source.slice(source.indexOf('  function exitActiveMatch()'), source.indexOf('  function finishMatch()'));
  for (const pattern of [/clearCombatRuntimeActors\(\)/,/clearZombies\(\)/,/clearObjectiveTagMeshes\(\)/,/clearObjectiveMarkers\(\)/,/replayRecorder\.cancel\(\)/]) assert.match(exit, pattern);
  const cleanup = source.slice(source.indexOf('  function clearCombatRuntimeActors()'), source.indexOf('  function clearObjectiveTagMeshes()'));
  assert.match(cleanup, /respawnTimers\.clear\(\)/);
  assert.match(cleanup, /pendingPlayerShot = null/);
  assert.match(exit, /const wave = zombieWaves\?\.snapshot\?\.\(\)\.wave \|\| 1/);
});

test('objective marker cleanup is shared by combat and Zombies startup', () => {
  const startCombat = source.slice(source.indexOf('  function startCombatMatch()'), source.indexOf('  function renderGunGameHud()'));
  const startZombies = source.slice(source.indexOf('  function startZombiesMatch('), source.indexOf('  function spawnEnemy('));
  assert.match(startCombat, /clearObjectiveMarkers\(\)/);
  assert.match(startZombies, /clearObjectiveMarkers\(\)/);
});


test('combat runtime actor cleanup is shared by match start, finish and incomplete exit', () => {
  const helper = source.slice(source.indexOf('  function clearCombatRuntimeActors()'), source.indexOf('  function clearObjectiveTagMeshes()'));
  for (const pattern of [/respawnTimers\.clear\(\)/,/pendingPlayerShot = null/,/aiSystem\?\.dispose\(\)/,/aiSystem = null/,/disposeEnemyModel\(enemy\.group\)/,/enemies\.clear\(\)/]) assert.match(helper, pattern);
  const start = source.slice(source.indexOf('  function startCombatMatch()'), source.indexOf('  function renderGunGameHud()'));
  const finish = source.slice(source.indexOf('  function finishMatch()'), source.indexOf('  function resolvePlayerShot()'));
  const exit = source.slice(source.indexOf('  function exitActiveMatch()'), source.indexOf('  function finishMatch()'));
  assert.match(start, /clearCombatRuntimeActors\(\)/);
  assert.match(finish, /clearCombatRuntimeActors\(\)/);
  assert.match(exit, /clearCombatRuntimeActors\(\)/);
});


test('Zombies startup reuses combat teardown before constructing its new AI system', () => {
  const start = source.slice(source.indexOf('  function startZombiesMatch('), source.indexOf('  function spawnEnemy('));
  assert.match(start, /clearCombatRuntimeActors\(\)/);
  assert.match(start, /botRecords\.clear\(\)/);
  assert.match(start, /clearZombies\(\)/);
  assert.match(start, /aiSystem = new AISystem/);
});


test('incomplete match exit records an incomplete departure without awarding completion progression', () => {
  const exit = source.slice(source.indexOf('  function exitActiveMatch()'), source.indexOf('  function finishMatch()'));
  assert.match(exit, /incompleteMatches = Math\.max\(0, Number\(save\.profile\.incompleteMatches\) \|\| 0\) \+ 1/);
  assert.match(exit, /NO WIN OR LOSS/);
  assert.doesNotMatch(exit, /awardProgressionXP\(/);
  assert.doesNotMatch(exit, /recordMatchHistory\(/);
  assert.doesNotMatch(exit, /replayRecorder\.finish\(/);
});

test('completed match captures the final replay actors before disposing live combat actors', () => {
  const finish = source.slice(source.indexOf('  function finishMatch()'), source.indexOf('  function resolvePlayerShot()'));
  assert.ok(finish.indexOf('const terminalReplayActors = collectReplayActors()') < finish.indexOf('clearCombatRuntimeActors()'));
  assert.match(finish, /replayRecorder\.finish\([\s\S]*terminalReplayActors\)/);
});

test('Zombies completion captures the final hostile actors in its replay', () => {
  const finish = source.slice(source.indexOf('  function finishZombiesMatch()'), source.indexOf('  function exitActiveMatch()'));
  assert.match(finish, /replayRecorder\.finish\([\s\S]*collectReplayActors\(\)\)/);
  assert.match(finish, /wave: state\?\.wave \|\| 1/);
});


test('completed objective matches dispose marker resources instead of only hiding them', () => {
  const finish = source.slice(source.indexOf('  function finishMatch()'), source.indexOf('  function resolvePlayerShot()'));
  assert.match(finish, /clearObjectiveMarkers\(\)/);
  assert.doesNotMatch(finish, /objectiveMarkerGroup\.visible = false/);
});
