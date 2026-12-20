import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);
const axeSource = require('axe-core').source;
if (typeof axeSource !== 'string') throw new TypeError('axe-core browser source is unavailable.');
const baseURL = process.env.OPERATION_ZERO_URL || 'http://127.0.0.1:4173';
const reportPath = process.env.OPERATION_ZERO_REPORT || 'browser-qa-report.json';
const report = {
  url: baseURL,
  startedAt: new Date().toISOString(),
  checks: [],
  pageErrors: [],
  failedSameOriginRequests: [],
  accessibility: [],
  performance: null,
};
const record = (name, details = {}) => {
  report.checks.push({ name, status: 'passed', ...details });
  process.stdout.write('PASS ' + name + '\n');
};
const browser = await chromium.launch({
  headless: true,
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage',
  ],
});

let page;
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  });
  page = await context.newPage();
  page.on('pageerror', error => report.pageErrors.push(error.message));
  page.on('requestfailed', request => {
    if (!request.url().startsWith(baseURL)) return;
    const error = request.failure()?.errorText || 'request failed';
    // Browser cancellation is expected when the audio scene changes or a
    // navigation supersedes an in-flight request; it is not a missing asset.
    if (error === 'net::ERR_ABORTED') return;
    report.failedSameOriginRequests.push({ url: request.url(), error });
  });

  const response = await page.goto(baseURL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  assert.equal(response?.status(), 200, 'The static game entry point must return HTTP 200.');
  await page.waitForFunction(() => document.querySelector('#load-text')?.textContent.includes('READY.'), null, { timeout: 90000 });
  const canvas = page.locator('#game-container canvas').first();
  await canvas.waitFor({ state: 'attached', timeout: 15000 });
  const webgl = await canvas.evaluate(element => {
    const gl = element.getContext('webgl2') || element.getContext('webgl');
    return {
      present: Boolean(gl),
      version: gl?.getParameter(gl.VERSION) || '',
      renderer: gl?.getParameter(gl.RENDERER) || '',
      width: element.width,
      height: element.height,
    };
  });
  assert.equal(webgl.present, true, 'Three.js must create a working WebGL context in Chromium SwiftShader.');
  assert.ok(webgl.width > 0 && webgl.height > 0, 'The renderer canvas must have a non-zero drawing buffer.');
  record('Chromium launch and WebGL renderer initialization', webgl);

  const runtimeStatus = await page.evaluate(() => window.operationZeroDiagnostics?.getRuntimeStatus?.() || null);
  assert.equal(runtimeStatus?.reducedMotion, true, 'The renderer must detect the emulated reduced-motion preference.');
  record('Renderer reports reduced-motion preference', runtimeStatus);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForFunction(() => window.operationZeroDiagnostics?.getRuntimeStatus?.()?.reducedMotion === false);
  const motionDisabled = await page.evaluate(() => window.operationZeroDiagnostics.getRuntimeStatus());
  record('Renderer follows live reduced-motion preference removal', motionDisabled);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => window.operationZeroDiagnostics?.getRuntimeStatus?.()?.reducedMotion === true);
  const motionEnabled = await page.evaluate(() => window.operationZeroDiagnostics.getRuntimeStatus());
  record('Renderer follows live reduced-motion preference activation', motionEnabled);

  const viewportProfiles = [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'tablet portrait', width: 768, height: 1024 },
    { name: 'phone portrait', width: 390, height: 844 },
    { name: 'phone landscape', width: 844, height: 390 },
  ];
  for (const profile of viewportProfiles) {
    await page.setViewportSize({ width: profile.width, height: profile.height });
    await page.waitForFunction(() => {
      const canvas = document.querySelector('#game-container canvas');
      const rect = canvas?.getBoundingClientRect();
      return Boolean(rect && rect.width > 0 && rect.height > 0);
    });
    const dimensions = await page.locator('#game-container canvas').evaluate(canvas => {
      const rect = canvas.getBoundingClientRect();
      return { width: Math.round(rect.width), height: Math.round(rect.height), bufferWidth: canvas.width, bufferHeight: canvas.height };
    });
    assert.ok(dimensions.width > 0 && dimensions.height > 0, profile.name + ' renderer viewport must remain visible.');
    record('Responsive renderer viewport: ' + profile.name, dimensions);
  }
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.emulateMedia({ forcedColors: 'active' });
  const forcedColors = await page.evaluate(() => {
    const button = document.querySelector('#menu-list > button') || document.querySelector('#ui-container button');
    return {
      active: matchMedia('(forced-colors: active)').matches,
      adjustment: button ? getComputedStyle(button).forcedColorAdjust : '',
      color: button ? getComputedStyle(button).color : '',
    };
  });
  assert.equal(forcedColors.active, true, 'Forced-colors emulation must be active.');
  assert.equal(forcedColors.adjustment, 'auto', 'Interactive controls must retain native system color adaptation.');
  record('Operating-system forced-colors and high-contrast UI support', forcedColors);
  await page.emulateMedia({ forcedColors: 'none' });

  const contextRecovery = await page.evaluate(async () => {
    const canvasElement = document.querySelector('#game-container canvas');
    const gl = canvasElement?.getContext('webgl2') || canvasElement?.getContext('webgl');
    const extension = gl?.getExtension('WEBGL_lose_context');
    if (!extension) return { supported: false };
    extension.loseContext();
    await new Promise(resolve => setTimeout(resolve, 80));
    const lost = window.operationZeroDiagnostics?.getRuntimeStatus?.()?.contextLost;
    extension.restoreContext();
    return await new Promise(resolve => {
      const started = performance.now();
      const poll = () => {
        const restored = window.operationZeroDiagnostics?.getRuntimeStatus?.()?.contextLost === false;
        if (restored || performance.now() - started > 5000) resolve({ supported: true, lost, restored });
        else requestAnimationFrame(poll);
      };
      poll();
    });
  });
  if (contextRecovery.supported) {
    assert.equal(contextRecovery.lost, true, 'Renderer must pause while WebGL context is lost.');
    assert.equal(contextRecovery.restored, true, 'Renderer must resume after WebGL context restoration.');
    record('WebGL context-loss and restoration recovery', contextRecovery);
  } else {
    report.checks.push({ name: 'WebGL context-loss extension availability', status: 'skipped', reason: 'Browser does not expose WEBGL_lose_context.' });
  }

  await page.keyboard.press('Enter');
  await page.locator('#menu.active').waitFor({ state: 'visible', timeout: 15000 });
  const menuButtons = page.locator('#menu-list > button');
  assert.equal(await menuButtons.count(), 10, 'All ten main menu sections must be present.');
  assert.equal(await menuButtons.first().textContent(), 'PLAY');
  record('Loading screen and complete main menu');

  await menuButtons.first().focus();
  await page.keyboard.press('ArrowDown');
  assert.equal(await page.evaluate(() => document.activeElement?.textContent?.trim()), 'WEAPONS', 'Arrow Down must move keyboard focus to WEAPONS.');
  await page.keyboard.press('ArrowUp');
  assert.equal(await page.evaluate(() => document.activeElement?.textContent?.trim()), 'PLAY', 'Arrow Up must return keyboard focus to PLAY.');
  await page.keyboard.press('Enter');
  await page.locator('#panel.active').waitFor({ state: 'visible', timeout: 10000 });
  assert.equal((await page.locator('#panel-title').textContent()).trim(), 'PLAY');
  await page.keyboard.press('Escape');
  await page.locator('#menu.active').waitFor({ state: 'visible', timeout: 10000 });
  record('Keyboard-only menu focus, arrow navigation, selection and return');

  const gamepad = await page.evaluate(() => {
    const pad = {
      id: 'Xbox Wireless Controller (automated simulation)',
      index: 0,
      connected: true,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
      timestamp: 1,
    };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
    window.__operationZeroTestGamepad = pad;
    const connected = new Event('gamepadconnected');
    Object.defineProperty(connected, 'gamepad', { value: pad });
    window.dispatchEvent(connected);
    return true;
  });
  assert.equal(gamepad, true);
  await page.waitForFunction(() => document.getElementById('menu-controller')?.textContent.includes('CONNECTED'), null, { timeout: 10000 });
  await page.evaluate(() => {
    const button = window.__operationZeroTestGamepad.buttons[0];
    button.pressed = true;
    button.value = 1;
    window.__operationZeroTestGamepad.timestamp++;
  });
  await page.locator('#panel.active').waitFor({ state: 'visible', timeout: 10000 });
  assert.equal((await page.locator('#panel-title').textContent()).trim(), 'PLAY', 'Simulated Xbox A must select the focused menu item.');
  await page.evaluate(() => {
    const pad = window.__operationZeroTestGamepad;
    pad.buttons[0].pressed = false;
    pad.buttons[0].value = 0;
    pad.buttons[1].pressed = true;
    pad.buttons[1].value = 1;
    pad.timestamp++;
  });
  await page.locator('#menu.active').waitFor({ state: 'visible', timeout: 10000 });
  await page.evaluate(() => {
    const pad = window.__operationZeroTestGamepad;
    pad.buttons[1].pressed = false;
    pad.buttons[1].value = 0;
    pad.buttons[13].pressed = true;
    pad.buttons[13].value = 1;
    pad.timestamp++;
  });
  await page.waitForFunction(() => document.activeElement?.textContent?.trim() === 'WEAPONS', null, { timeout: 10000 });
  await page.evaluate(() => {
    const pad = window.__operationZeroTestGamepad;
    pad.buttons[13].pressed = false;
    pad.buttons[13].value = 0;
    pad.buttons[0].pressed = true;
    pad.buttons[0].value = 1;
    pad.timestamp++;
  });
  await page.locator('#panel.active').waitFor({ state: 'visible', timeout: 10000 });
  assert.equal((await page.locator('#panel-title').textContent()).trim(), 'WEAPONS', 'D-pad Down and A must open WEAPONS.');
  await page.evaluate(() => {
    const pad = window.__operationZeroTestGamepad;
    pad.buttons[0].pressed = false;
    pad.buttons[0].value = 0;
    pad.buttons[1].pressed = true;
    pad.buttons[1].value = 1;
    pad.timestamp++;
  });
  await page.locator('#menu.active').waitFor({ state: 'visible', timeout: 10000 });
  await page.evaluate(() => {
    const pad = window.__operationZeroTestGamepad;
    pad.buttons[1].pressed = false;
    pad.buttons[1].value = 0;
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [] });
    const disconnected = new Event('gamepaddisconnected');
    Object.defineProperty(disconnected, 'gamepad', { value: pad });
    window.dispatchEvent(disconnected);
  });
  await page.waitForFunction(() => document.getElementById('menu-controller')?.textContent.includes('SEARCHING'), null, { timeout: 10000 });
  record('Xbox-compatible Gamepad API connection, A-button menu selection and disconnect recovery');

  await page.addScriptTag({ content: axeSource });
  const runAccessibility = async label => {
    const result = await page.evaluate(async () => window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
    }));
    const violations = result.violations.map(item => ({
      id: item.id,
      impact: item.impact,
      description: item.description,
      nodes: item.nodes.map(node => ({ target: node.target, summary: node.failureSummary })),
    }));
    report.accessibility.push({ label, passes: result.passes.length, incomplete: result.incomplete.length, violations });
    const regionViolations = violations.filter(item => item.id === 'region');
    assert.deepEqual(regionViolations, [], label + ' contains content outside a named landmark region.');
    const blocking = violations.filter(item => item.impact === 'critical' || item.impact === 'serious');
    assert.deepEqual(blocking, [], label + ' has serious or critical axe accessibility violations.');
    record('Axe accessibility audit: ' + label, { passes: result.passes.length, violations: violations.length });
  };
  await runAccessibility('main menu');

  assert.equal(await page.locator('[role="main"]').count(), 1, 'The interface must expose exactly one named main landmark.');
  assert.equal(await page.locator('[role="main"]').getAttribute('aria-label'), 'Operation Zero game interface');
  await page.evaluate(() => document.getElementById('confirm-overlay').classList.add('visible'));
  await page.waitForFunction(() => document.getElementById('menu')?.inert === true &&
    document.getElementById('game-container')?.inert === true, null, { timeout: 5000 });
  await page.evaluate(() => document.getElementById('confirm-overlay').classList.remove('visible'));
  await page.waitForFunction(() => document.getElementById('menu')?.inert === false &&
    document.getElementById('game-container')?.inert === false, null, { timeout: 5000 });
  record('Main landmark and live modal background isolation/restoration');

  const labels = ['PLAY', 'WEAPONS', 'OPERATORS', 'SETTINGS', 'PLAYER PROFILE', 'MATCH HISTORY', 'REPLAYS', 'ZOMBIES CAREER', 'GAME INFORMATION', 'GAME CODE'];
  for (const label of labels) {
    const button = page.locator('#menu-list > button').filter({ hasText: label }).first();
    await button.click();
    await page.locator('#panel.active').waitFor({ state: 'visible', timeout: 15000 });
    assert.equal((await page.locator('#panel-title').textContent()).trim(), label, label + ' panel must open.');
    if (label === 'GAME INFORMATION' && baseURL.includes('127.0.0.1')) {
      await page.locator('[data-run-release-diagnostics]').click();
      const diagnosticText = await page.locator('#release-diagnostics-output').textContent();
      assert.match(diagnosticText, /LOCAL RELEASE DIAGNOSTICS/);
      assert.match(diagnosticText, /Browser save storage/);
      assert.match(diagnosticText, /Screen-reader review/);
      assert.match(diagnosticText, /not a release certification/i);
      record('Local release diagnostics report and manual hardware/accessibility boundaries');
    }
    if (label === 'PLAY') {
      assert.equal(await page.locator('[data-deploy-mode]').count(), 10, 'All ten deployment modes must be listed.');
      assert.ok(await page.locator('#map-select option').count() >= 10, 'All authored maps must be selectable.');
    }
    if (label === 'SETTINGS') {
      await page.locator('#graphics-quality').selectOption('balanced');
      await page.locator('#hud-scale').evaluate(element => {
        element.value = '1.1';
        element.dispatchEvent(new Event('input', { bubbles: true }));
        element.dispatchEvent(new Event('change', { bubbles: true }));
      });
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('operation-zero-graphics-settings') || 'null'));
      assert.equal(saved?.quality, 'balanced');
      assert.equal(saved?.hudScale, 1.1);
      await runAccessibility('settings panel');
    }
    if (label === 'GAME CODE') {
      await page.waitForFunction(() => document.getElementById('project-export-status')?.textContent.startsWith('Loaded '), null, { timeout: 120000 });
      const fileCount = await page.locator('#project-file-select option').count();
      assert.ok(fileCount > 100, 'The complete project source manifest must be loaded.');
      await page.locator('#project-file-select').selectOption({ index: fileCount - 1 });
      assert.ok((await page.locator('#project-file-content').inputValue()).length > 0, 'The selected source file must have content.');
      const zipDownloadPromise = page.waitForEvent('download');
      await page.locator('#project-download-zip').click();
      const zipDownload = await zipDownloadPromise;
      assert.equal(zipDownload.suggestedFilename(), 'operation-zero-project.zip');
      await page.waitForFunction(() => document.getElementById('project-export-status')?.textContent.includes('Downloaded complete project ZIP'));
      report.projectExportFiles = fileCount;
      record('Complete source manifest fetch and project ZIP export', { files: fileCount, archive: zipDownload.suggestedFilename() });
    }
    record('Main menu section: ' + label);
    await page.locator('#back-btn').click();
    await page.locator('#menu.active').waitFor({ state: 'visible', timeout: 10000 });
  }

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('#load-text')?.textContent.includes('READY.'), null, { timeout: 90000 });
  const bootStatus = await page.evaluate(() => window.operationZeroBootStatus || null);
  assert.equal(bootStatus?.rangeReady, true, 'The gameplay range must finish initializing: ' + JSON.stringify(bootStatus));
  assert.deepEqual(bootStatus?.failures, [], 'Boot must not silently continue after a failed subsystem initialization.');
  record('All core game systems initialized without degraded boot');
  await page.keyboard.press('Enter');
  await page.locator('#menu.active').waitFor({ state: 'visible', timeout: 15000 });
  await page.locator('#menu-list > button').filter({ hasText: 'SETTINGS' }).click();
  await page.locator('#panel.active').waitFor({ state: 'visible' });
  const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem('operation-zero-graphics-settings') || 'null'));
  assert.equal(persisted?.quality, 'balanced', 'Graphics quality must persist after reload.');
  assert.equal(persisted?.hudScale, 1.1, 'HUD scale must persist after reload.');
  record('Graphics and HUD settings persistence across reload');

  const launchMode = async (mode, expectedContext) => {
    if (!await page.locator('#menu.active').isVisible()) {
      if (await page.locator('#panel.active').isVisible()) await page.locator('#back-btn').click();
    }
    await page.locator('#menu-list > button').first().click();
    await page.locator('[data-deploy-mode="' + mode + '"]').click();
    await page.waitForFunction(() => document.body.classList.contains('playing') && document.querySelector('#game-hud')?.classList.contains('visible'), null, { timeout: 30000 });
    const contextText = (await page.locator('#match-context').textContent()).trim();
    assert.ok(contextText.includes(expectedContext), 'Expected mode context ' + expectedContext + ', got ' + contextText);
    record('Gameplay launch: ' + mode, { context: contextText });
    if (mode === 'ffa') {
      await page.waitForFunction(() => !document.querySelector('#combat-announcement')?.classList.contains('visible'), null, { timeout: 10000 }).catch(() => page.waitForTimeout(1500));
      const screenshotPath = reportPath.replace(/-report\.json$/i, '-ffa-gameplay.png');
      await page.screenshot({ path: screenshotPath, fullPage: false });
      report.gameplayScreenshot = screenshotPath;
      record('First-person gameplay screenshot captured', { file: screenshotPath });
    }
    await page.evaluate(() => {
      const pause = document.getElementById('range-pause');
      if (pause.classList.contains('visible')) document.getElementById('resume-range').click();
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
    });
    await page.locator('#range-pause.visible').waitFor({ state: 'visible', timeout: 10000 });
    await page.locator('#resume-range').click();
    await page.waitForFunction(() => !document.querySelector('#range-pause')?.classList.contains('visible'));
    await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true })));
    await page.locator('#range-pause.visible').waitFor({ state: 'visible', timeout: 10000 });
    await page.locator('#exit-range').click();
    if (mode === 'training') {
      await page.locator('#menu.active').waitFor({ state: 'visible', timeout: 15000 });
    } else {
      await page.locator('#ffa-result.visible').waitFor({ state: 'visible', timeout: 15000 });
      await page.locator('#ffa-menu').click();
      await page.locator('#menu.active').waitFor({ state: 'visible', timeout: 15000 });
    }
    record('Pause, resume and exit flow: ' + mode);
  };
  await launchMode('training', 'TRAINING RANGE');
  const plannedModes = [
    ['ffa', 'FREE-FOR-ALL'],
    ['tdm', 'TEAM DEATHMATCH'],
    ['domination', 'DOMINATION'],
    ['hardpoint', 'HARDPOINT'],
    ['kill-confirmed', 'KILL CONFIRMED'],
    ['king-of-hill', 'KING OF THE HILL'],
    ['search-destroy', 'SEARCH & DESTROY'],
    ['gun-game', 'GUN GAME'],
    ['zombies', 'ZOMBIES SURVIVAL'],
  ];
  for (const [mode, expectedContext] of plannedModes) await launchMode(mode, expectedContext);
  report.modeCoverage = plannedModes.map(([mode]) => mode);
  record('All nine planned game modes launched, paused, resumed and exited', { modes: report.modeCoverage });

  report.performance = await page.evaluate(() => window.operationZeroDiagnostics?.getPerformanceSnapshot?.() || null);
  assert.deepEqual(report.pageErrors, [], 'No uncaught browser JavaScript errors are allowed.');
  assert.deepEqual(report.failedSameOriginRequests, [], 'No same-origin game asset requests may fail.');
  record('No uncaught browser exceptions or failed local asset requests', {
    pageErrors: report.pageErrors.length,
    failedRequests: report.failedSameOriginRequests.length,
  });
  report.finishedAt = new Date().toISOString();
  report.status = 'passed';
  await writeFile(reportPath, JSON.stringify(report, null, 2));
  process.stdout.write('Browser QA passed: ' + report.checks.length + ' checks.\n');
} catch (error) {
  report.status = 'failed';
  report.failure = { name: error.name, message: error.message, stack: error.stack };
  report.finishedAt = new Date().toISOString();
  await writeFile(reportPath, JSON.stringify(report, null, 2));
  if (page) {
    try {
      await page.screenshot({ path: reportPath.replace(/\.json$/i, '-failure.png'), fullPage: true });
    } catch {}
  }
  throw error;
} finally {
  await browser.close();
}
