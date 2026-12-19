import test from 'node:test';
import assert from 'node:assert/strict';
import { ZOMBIE_CAREER_MILESTONES, getZombieCareerMilestones, ZOMBIE_ANNEX_CAMPAIGN_CHAPTERS, getZombieAnnexCampaignChapters, recordZombieMatch } from '../zombie-progression.js';

test('Annex campaign milestone catalog defines staged long-term requirements and cosmetic-only rewards', () => {
  const milestones = ZOMBIE_CAREER_MILESTONES.filter(item => item.id.startsWith('zombie-annex-'));
  assert.equal(milestones.length, 4);
  assert.ok(milestones.every(item => item.cosmeticId && item.xp > 0 && typeof item.test === 'function'));
  assert.equal(new Set(milestones.map(item => item.cosmeticId)).size, milestones.length);
});

test('first tactical operation unlocks the Annex Commander milestone and its profile cosmetic', () => {
  const save = { profile: {} };
  const record = recordZombieMatch(save, { annexTacticalOperationsCompleted: 1 });
  const unlock = record.newMilestones.find(item => item.id === 'zombie-annex-first-command');
  assert.ok(unlock);
  assert.equal(unlock.cosmeticId, 'annex-command-patch');
  assert.ok(save.profile.zombieAnnexCampaignCosmetics.includes('annex-command-patch'));
  assert.equal(getZombieCareerMilestones(save).find(item => item.id === 'zombie-annex-first-command').unlocked, true);
});

test('surge veteran milestone requires both five surges and five cleared formations across runs', () => {
  const save = { profile: {} };
  recordZombieMatch(save, { annexSurgesCompleted: 4, annexFormationsCleared: 5 });
  assert.equal(getZombieCareerMilestones(save).find(item => item.id === 'zombie-annex-surge-veteran').unlocked, false);
  const record = recordZombieMatch(save, { annexSurgesCompleted: 1 });
  assert.ok(record.newMilestones.some(item => item.id === 'zombie-annex-surge-veteran'));
  assert.ok(save.profile.zombieAnnexCampaignCosmetics.includes('vent-warden-emblem'));
});

test('milestone unlocks and cosmetic rewards are one-time and survive additional career records', () => {
  const save = { profile: {} };
  recordZombieMatch(save, { annexTacticalOperationsCompleted: 1 });
  const second = recordZombieMatch(save, { annexTacticalOperationsCompleted: 10, annexEventContractsCompleted: 10, annexSurgesCompleted: 10, annexAdaptiveChallengesCompleted: 10, annexFormationsCleared: 10 });
  const ids = second.newMilestones.map(item => item.id);
  assert.equal(ids.includes('zombie-annex-first-command'), false);
  assert.ok(ids.includes('zombie-annex-operation-master'));
  assert.ok(ids.includes('zombie-annex-campaign-elite'));
  assert.equal(save.profile.zombieAnnexCampaignCosmetics.filter(id => id === 'annex-command-patch').length, 1);
  assert.ok(save.profile.zombieAnnexCampaignCosmetics.includes('annex-strategist-crest'));
  assert.ok(save.profile.zombieAnnexCampaignCosmetics.includes('quarantine-legend-banner'));
});

test('Zombies Career displays Annex campaign milestone rewards and the cosmetic collection', async () => {
  const fs = await import('node:fs');
  const menu = fs.readFileSync(new URL('../menu.js', import.meta.url), 'utf8');
  assert.match(menu, /ANNEX CAMPAIGN COSMETICS/);
  assert.match(menu, /COSMETIC ONLY/);
  assert.match(menu, /zombieAnnexCampaignCosmetics/);
});

test('save migration initializes and validates persistent Annex campaign collections', async () => {
  const fs = await import('node:fs');
  const saves = fs.readFileSync(new URL('../saves.js', import.meta.url), 'utf8');
  assert.match(saves, /zombieAnnexCampaignCosmetics: \[\]/);
  assert.match(saves, /zombieCareerTotals: \{\}/);
  assert.match(saves, /data\.profile\.zombieAnnexCampaignCosmetics/);
  assert.match(saves, /data\.zombieCareerMilestones/);
});

test('Annex campaign chapters unlock in order from lifetime cross-match objectives', () => {
  const save = { profile: {} };
  const first = recordZombieMatch(save, { secretsFound: 1, sectorsUnlocked: 1, bossesDefeated: 1 });
  assert.deepEqual(first.newChapters.map(item => item.id), ['chapter-01-containment-breach']);
  assert.equal(getZombieAnnexCampaignChapters(save)[0].intelRecovered, true);
  assert.equal(save.profile.zombieAnnexStoryIntel.length, 1);
  const second = recordZombieMatch(save, { secretsFound: 2, annexEventContractsCompleted: 1, annexOperationsCompleted: 1 });
  assert.deepEqual(second.newChapters.map(item => item.id), ['chapter-02-black-ledger']);
  const third = recordZombieMatch(save, { annexTacticalOperationsCompleted: 3, annexSurgesCompleted: 5, annexAdaptiveChallengesCompleted: 5 });
  assert.deepEqual(third.newChapters.map(item => item.id), ['chapter-03-quiet-directive']);
  const fourth = recordZombieMatch(save, { annexTacticalOperationsCompleted: 7, annexEventContractsCompleted: 9, annexFormationsCleared: 10 });
  assert.deepEqual(fourth.newChapters.map(item => item.id), ['chapter-04-zero-protocol']);
  assert.equal(save.profile.zombieAnnexCampaignChapters.length, 4);
  assert.equal(save.profile.zombieAnnexStoryIntel.length, 4);
  assert.equal(save.profile.zombieAnnexCampaignChapterXP, ZOMBIE_ANNEX_CAMPAIGN_CHAPTERS.reduce((sum, chapter) => sum + chapter.rewardXP, 0));
});

test('Annex chapter rewards and intel are one-time across repeated records and malformed legacy collections', () => {
  const save = { profile: { zombieAnnexCampaignChapters: ['chapter-01-containment-breach', 'chapter-01-containment-breach', 'unknown-chapter'], zombieAnnexStoryIntel: ['intel-containment-breach', 'intel-containment-breach', 'unrecognized-intel'], zombieAnnexCampaignChapterXP: 600, zombieCareerTotals: { secretsFound: 1, sectorsUnlocked: 1, bossesDefeated: 1 } } };
  const record = recordZombieMatch(save, { secretsFound: 0 });
  assert.deepEqual(record.newChapters, []);
  assert.deepEqual(save.profile.zombieAnnexCampaignChapters, ['chapter-01-containment-breach']);
  assert.deepEqual(save.profile.zombieAnnexStoryIntel, ['intel-containment-breach']);
  assert.equal(save.profile.zombieAnnexCampaignChapterXP, 600);
  const chapters = getZombieAnnexCampaignChapters(save);
  assert.equal(chapters[0].completed, true);
  assert.equal(chapters[0].intelRecovered, true);
});

test('campaign chapter definitions have unique IDs and valid sequential prerequisites', () => {
  assert.equal(ZOMBIE_ANNEX_CAMPAIGN_CHAPTERS.length, 4);
  assert.equal(new Set(ZOMBIE_ANNEX_CAMPAIGN_CHAPTERS.map(item => item.id)).size, 4);
  for (let index = 1; index < ZOMBIE_ANNEX_CAMPAIGN_CHAPTERS.length; index++) {
    assert.equal(ZOMBIE_ANNEX_CAMPAIGN_CHAPTERS[index].requiresChapter, ZOMBIE_ANNEX_CAMPAIGN_CHAPTERS[index - 1].id);
  }
});

test('Zombies Career renders the campaign chapter timeline and recovered story intel', async () => {
  const fs = await import('node:fs');
  const menu = fs.readFileSync(new URL('../menu.js', import.meta.url), 'utf8');
  assert.match(menu, /ANNEX CAMPAIGN TIMELINE/);
  assert.match(menu, /chapter\.intelRecovered \? chapter\.intel/);
  assert.match(menu, /zombie-campaign-chapter/);
});