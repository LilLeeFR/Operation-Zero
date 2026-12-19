import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const menu = fs.readFileSync(new URL('../menu.js', import.meta.url), 'utf8');

test('player profile exposes named operator, progression, reward and collection regions', () => {
  const start = menu.indexOf('function profileHtml()');
  const end = menu.indexOf('const INFO =', start);
  const profile = menu.slice(start, end);
  assert.match(profile, /aria-label="Selected operator profile"/);
  assert.match(profile, /role="region" aria-label="Player progression"/);
  assert.match(profile, /aria-label="Upcoming progression rewards"/);
  assert.match(profile, /aria-label="Unlocked player collection"/);
});

test('career statistics use a caption and row headers for understandable screen-reader navigation', () => {
  const start = menu.indexOf('function profileHtml()');
  const end = menu.indexOf('const INFO =', start);
  const profile = menu.slice(start, end);
  assert.match(profile, /<table class="career-statistics" aria-labelledby="career-record-heading">/);
  assert.match(profile, /<caption class="sr-only">Career statistics across all supported game modes<\/caption>/);
  assert.match(profile, /<th scope="row">\$\{row\[0\]\}<\/th>/);
});

test('Zombies career dashboard names and groups its personal best, modifier, run and campaign lists', () => {
  const start = menu.indexOf('function zombiesCareerHtml()');
  const end = menu.indexOf('function escapeReplayText', start);
  const career = menu.slice(start, end);
  assert.match(career, /aria-label="Zombies career dashboard"/);
  assert.match(career, /role="list" aria-label="Zombies personal bests"/);
  assert.match(career, /aria-label="Career records by match modifier"/);
  assert.match(career, /zombie-modifier-stats-list" role="list"/);
  assert.match(career, /zombie-career-run-list" role="list"/);
  assert.match(career, /zombie-career-milestones" role="list"/);
  assert.match(career, /zombie-campaign-chapters" role="list"/);
});

test('Zombies campaign cards and recent records expose listitem semantics', () => {
  const start = menu.indexOf('function zombiesCareerHtml()');
  const end = menu.indexOf('function escapeReplayText', start);
  const career = menu.slice(start, end);
  assert.match(career, /zombie-modifier-stat" role="listitem"/);
  assert.match(career, /zombie-career-run" role="listitem"/);
  assert.match(career, /return '<article role="listitem" class="zombie-campaign-chapter/);
  assert.match(career, /zombie-career-milestone[^>]*role="listitem"/);
});

test('profile and Zombies career show explicit empty states rather than blank sections', () => {
  const start = menu.indexOf('function profileHtml()');
  const profile = menu.slice(start, menu.indexOf('const INFO =', start));
  const careerStart = menu.indexOf('function zombiesCareerHtml()');
  const career = menu.slice(careerStart, menu.indexOf('function escapeReplayText', careerStart));
  assert.match(profile, /All progression rewards have been earned/);
  assert.match(profile, /No weapons unlocked/);
  assert.match(profile, /NO ACHIEVEMENTS ARE DEFINED IN THIS PROFILE VERSION/);
  assert.match(career, /NO COMPLETED ZOMBIES RUNS YET/);
  assert.match(career, /NO ANNEX CAMPAIGN COSMETICS UNLOCKED YET/);
});
