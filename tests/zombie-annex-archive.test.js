import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../', import.meta.url);

test('Records Annex archive is a physical route-gated terminal with a live beacon', () => {
  const range = fs.readFileSync(new URL('range.js', root), 'utf8');
  assert.match(range, /zombieCampaignArchiveObject = \{ base: terminal, screen, beacon: archiveBeacon \}/);
  assert.match(range, /zombieCampaignArchiveObject\.base\.visible = unlocked/);
  assert.match(range, /unlockedDoors\.has\('north-gate'\)/);
  assert.match(range, /campaignArchiveAction = campaignArchiveReady/);
});

test('campaign archive displays chapter objectives, status and unlocked story intel', () => {
  const range = fs.readFileSync(new URL('range.js', root), 'utf8');
  const html = fs.readFileSync(new URL('index.html', root), 'utf8');
  assert.match(range, /function renderAnnexCampaignArchiveChapter/);
  assert.match(range, /RECOVERED STORY INTEL/);
  assert.match(range, /campaign-archive-objectives/);
  assert.match(html, /id="zombies-campaign-archive-detail"[^>]*aria-live="polite"/);
  assert.match(html, /id="zombies-campaign-archive-tabs"/);
});

test('campaign archive supports keyboard and Xbox navigation and closes without advancing simulation', () => {
  const range = fs.readFileSync(new URL('range.js', root), 'utf8');
  assert.match(range, /zombieCampaignArchiveOpen = true/);
  assert.match(range, /zombieCampaignArchiveOpen\) return/);
  assert.match(range, /event\.key === 'Escape'.*closeAnnexCampaignArchive/);
  assert.match(range, /if \(action === 'jump'\).*if \(action === 'crouch'\) closeAnnexCampaignArchive/);
  assert.match(range, /zombieAnnexOperationBoardOpen \|\| zombieCampaignArchiveOpen/);
});

test('campaign archive is connected to the existing keyboard/controller interact action', () => {
  const range = fs.readFileSync(new URL('range.js', root), 'utf8');
  assert.match(range, /item\.type === 'annex-campaign-archive'.*openAnnexCampaignArchive/);
  assert.match(range, /campaignArchiveAction \|\| recoveryAction \|\| nearestZombieBaseInteraction/);
  assert.match(range, /zombies-campaign-archive-close/);
});

test('archive dialog keeps keyboard focus inside its modal while open', () => {
  const range = fs.readFileSync(new URL('range.js', root), 'utf8');
  assert.match(range, /event\.key !== 'Tab'/);
  assert.match(range, /event\.shiftKey && document\.activeElement === first/);
  assert.match(range, /document\.activeElement === last/);
  assert.match(range, /last\.focus\(\)/);
  assert.match(range, /first\.focus\(\)/);
});
