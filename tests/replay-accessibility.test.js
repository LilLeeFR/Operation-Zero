import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('replay event history is visual-only while a separate polite status announces meaningful events', () => {
  const html = read('index.html');
  const range = read('range.js');
  assert.match(html, /id="replay-event-feed" class="replay-event-feed" aria-live="off"/);
  assert.match(html, /id="replay-event-announcement"[^>]*role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(range, /replayPlayback\.lastAnnouncedEventKey !== eventKey/);
  assert.match(range, /replay-event-announcement'\)\.textContent/);
});

test('replay event status changes only when a new recorded event becomes current', () => {
  const range = read('range.js');
  assert.match(range, /const latestEvent = recent\[recent\.length - 1\]/);
  assert.match(range, /const eventKey = latestEvent \? String\(latestEvent\.eventId \|\| latestEvent\.sequence \|\| latestEvent\.timeMs\) \+ '\|' \+ latestEvent\.type : ''/);
  assert.match(range, /if \(eventKey && replayPlayback\.lastAnnouncedEventKey !== eventKey\)/);
  assert.match(range, /if \(\$\('replay-event-feed'\)\.textContent !== eventFeedText\)/);
});

test('replay timeline exposes readable value text and pauses when it receives keyboard focus', () => {
  const html = read('index.html');
  const range = read('range.js');
  assert.match(html, /id="replay-timeline" type="range"[^>]*aria-label="Replay timeline seek"/);
  assert.match(range, /timeline\.setAttribute\('aria-valuetext', \(replayPlayback\.paused \? 'Paused at ' : 'Playing at '\)/);
  assert.match(range, /replay-timeline'\)\.addEventListener\('focus', \(\) => \{ if \(replayPlayback && !replayPlayback\.paused\)/);
  assert.match(range, /replay-timeline'\)\.addEventListener\('input', event => seekReplay\(Number\(event\.target\.value\), true, false\)/);
});

test('match result and settings toast summaries remain accessible status feedback', () => {
  const html = read('index.html');
  assert.match(html, /id="ffa-result"[^>]*aria-describedby="ffa-result-summary"/);
  assert.match(html, /id="ffa-result-summary" role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(html, /id="toast" role="status" aria-live="polite"/);
  assert.match(html, /id="replay-viewer" role="dialog" aria-modal="true"/);
  assert.match(html, /id="replay-viewer-summary"/);
});

test('replay playback controls have associated labels and dialog focus semantics', () => {
  const html = read('index.html');
  assert.match(html, /<label for="replay-timeline">MATCH TIMELINE/);
  assert.match(html, /<label for="replay-speed">SPEED<select id="replay-speed"/);
  assert.match(html, /<label for="replay-camera">CAMERA<select id="replay-camera"/);
  assert.match(html, /aria-labelledby="replay-viewer-title"/);
  assert.match(html, /aria-describedby="replay-viewer-summary"/);
});


test('settings provide polite confirmation after audio, graphics and accessibility slider changes', () => {
  const menu = read('menu.js');
  assert.ok(menu.includes("control.name.toUpperCase() + ' VOLUME: '"));
  assert.match(menu, /hudScale\?\.addEventListener\('change', \(\) => toast\('HUD SCALE: '/);
  assert.match(menu, /weatherIntensity\?\.addEventListener\('change', \(\) => toast\('WEATHER INTENSITY: '/);
  assert.match(menu, /input\.addEventListener\('change', \(\) => \{ const value = Math\.round\(getAccessibilitySettings\(\)\[name\] \* 100\)/);
  assert.match(menu, /role="status" aria-live="polite"/);
});

test('controller, mute and accessibility toggles confirm committed setting values', () => {
  const menu = read('menu.js');
  assert.match(menu, /CONTROLLER SENSITIVITY: '/);
  assert.match(menu, /CONTROLLER DEAD ZONE: '/);
  assert.match(menu, /CONTROLLER VIBRATION: '/);
  assert.match(menu, /INVERT CONTROLLER Y: '/);
  assert.match(menu, /AUDIO MUTE: '/);
  assert.match(menu, /HIGH CONTRAST/);
  assert.match(menu, /REDUCED CAMERA MOTION/);
});

test('replay play, pause, seek, restart, speed and camera changes announce only user actions', () => {
  const range = read('range.js');
  assert.match(range, /function announceReplayStatus\(message\)/);
  assert.match(range, /Replay paused at/);
  assert.match(range, /Replay playing at/);
  assert.match(range, /Replay restarted from the beginning/);
  assert.match(range, /Replay speed set to/);
  assert.match(range, /Replay camera:/);
  assert.match(range, /Replay complete\. End of recorded match/);
  assert.match(range, /addEventListener\('input', event => seekReplay\(Number\(event\.target\.value\), true, false\)/);
  assert.match(range, /addEventListener\('change', \(\) => \{ if \(replayPlayback\) announceReplayStatus/);
});

test('audio and accessibility setting changes provide concise status confirmations after adjustment', () => {
  const menu = read('menu.js');
  assert.ok(menu.includes("control.name.toUpperCase() + ' VOLUME: '"));
  assert.match(menu, /input\.addEventListener\('change', \(\) => \{ const value = Math\.round\(getAccessibilitySettings\(\)\[name\] \* 100\)/);
  assert.match(menu, /const labels = \{ colorVision:/);
  assert.match(menu, /const message = \(labels\[name\] \|\| name\.toUpperCase\(\)\)/);
  assert.match(menu, /accessibilityStatus\.textContent = message/);
  assert.match(menu, /getAccessibilitySaveStatus\(\)/);
});


test('replay cleanup requires explicit confirmation and restores focus when cancelled', () => {
  const menu = read('menu.js');
  assert.match(menu, /id="replay-cleanup-confirmation"[^>]*role="alertdialog"/);
  assert.match(menu, /This permanently deletes the unpinned replay record/);
  assert.match(menu, /data-replay-cleanup-confirm/);
  assert.match(menu, /data-replay-cleanup-cancel/);
  assert.match(menu, /if \(!preview\.removeCount\) \{ \$\('replay-cleanup-preview'\)/);
  assert.match(menu, /cleanupCancel/);
  assert.match(menu, /\(apply \|\| preview \|\| \$\('replay-cleanup-preview'\)\)\?\.focus/);
});

test('Replay Library exposes an explicitly labelled estimated storage value', () => {
  const menu = read('menu.js');
  assert.match(menu, /aria-label="Replay storage usage estimate and saved record count"/);
  assert.match(menu, /KiB ESTIMATED/);
  assert.match(menu, /Math\.round\(storageBytes \/ 1024\)/);
});

test('replay cleanup is a separate consequence-confirmed destructive action', () => {
  const menu = read('menu.js');
  assert.match(menu, /id="replay-cleanup-confirmation" class="replay-delete-confirmation" role="alertdialog"/);
  assert.match(menu, /This permanently deletes ' \+ preview\.removeCount \+ ' unpinned replay record/);
  assert.match(menu, /data-replay-cleanup-confirm/);
  assert.match(menu, /data-replay-cleanup-cancel/);
  assert.match(menu, /const cleanupConfirm = event\.target\.closest\('\[data-replay-cleanup-confirm\]'\)/);
  assert.match(menu, /\(apply \|\| preview \|\| \$\('replay-cleanup-preview'\)\)\?\.focus/);
});

test('replay storage estimates are explicitly labelled in KiB', () => {
  const menu = read('menu.js');
  assert.match(menu, /aria-label="Replay storage usage estimate and saved record count"/);
  assert.match(menu, /KiB ESTIMATED/);
});
