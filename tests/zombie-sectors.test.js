import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ZombieProgressionSystem, ZOMBIE_MAP_SECTORS, ZOMBIE_MAP_SECRETS, recordZombieMatch } from '../zombie-progression.js';

test('Records Annex is a defined sector behind the Research Wing route', () => {
  assert.equal(ZOMBIE_MAP_SECTORS.length, 1);
  const sector = ZOMBIE_MAP_SECTORS[0];
  assert.equal(sector.id, 'records-annex');
  assert.equal(sector.routeId, 'north-gate');
  assert.ok(sector.description);
  assert.ok(ZOMBIE_MAP_SECRETS.some(secret => secret.routeId === sector.routeId));
});

test('locked sector discoveries remain unavailable until the route is purchased', () => {
  const progression = new ZombieProgressionSystem({ startingPoints: 0 });
  const secret = ZOMBIE_MAP_SECRETS.find(item => item.id === 'annex-black-ledger');
  assert.ok(secret);
  assert.equal(progression.nearestInteractable(secret.position, 5.8)?.id === secret.id, false);
  assert.equal(progression.collectSecret(secret.id), false);
});

test('unlocking Research Wing exposes the annex discovery and permits collection', () => {
  const progression = new ZombieProgressionSystem({ startingPoints: 1800 });
  const secret = ZOMBIE_MAP_SECRETS.find(item => item.id === 'annex-black-ledger');
  const route = progression.unlockRoute('north-gate');
  assert.equal(route.id, 'north-gate');
  const nearby = progression.nearestInteractable(secret.position, 5.8);
  assert.equal(nearby.id, secret.id);
  const found = progression.collectSecret(secret.id);
  assert.equal(found.reward, 1500);
  assert.equal(progression.points, 1500);
});

test('sector unlock totals are retained in modifier-specific career history', () => {
  const save = { profile: {}, zombieMatchHistory: [] };
  const record = recordZombieMatch(save, { modifierId: 'blitz', wave: 4, sectorsUnlocked: 1 });
  assert.equal(record.sectorsUnlocked, 1);
  assert.equal(save.profile.zombieModifierStats.blitz.sectorsUnlocked, 1);
});

test('the live arena builds and reveals the annex only when its route opens', () => {
  const range = fs.readFileSync(new URL('../range.js', import.meta.url), 'utf8');
  const menu = fs.readFileSync(new URL('../menu.js', import.meta.url), 'utf8');
  assert.match(range, /ZOMBIE_MAP_SECTORS/);
  assert.match(range, /zombieSectorObjects\.set/);
  assert.match(range, /sector\.routeId === id/);
  assert.match(range, /object\.visible = true/);
  assert.match(range, /sectorsUnlocked: ZOMBIE_MAP_SECTORS/);
  assert.match(menu, /SECTORS OPENED/);
  assert.match(menu, /New sectors opened/);
});
