import { createMenuScene } from './scene.js';
import { createTestRange } from './range.js';
import { initMenu, returnToMainMenu, setPlayHandler, setReplayHandler } from './menu.js';
import { loadSave } from './saves.js';
import { GamepadController } from './controller.js';
import { audioSystem } from './audio-system.js';
import { installAccessibleDialogFocus } from './accessible-dialogs.js';
import { getGraphicsSettings, applyGraphicsSettings } from './settings-system.js';
import { runReleaseDiagnostics } from './release-diagnostics.js';

installAccessibleDialogFocus();
const controller = new GamepadController();
controller.start();
let menuReady = false;
let startRequested = false;
const bootFailures = [];
function unlockAudio() {
  audioSystem.unlock();
}
addEventListener('pointerdown', unlockAudio);
addEventListener('keydown', unlockAudio);

function updateControllerBadges() {
  const connected = controller.connected;
  const text = connected ? `CONTROLLER: ${controller.getStatus()}` : 'CONTROLLER: SEARCHING · CONNECT VIA USB OR BLUETOOTH';
  for (const id of ['loading-controller', 'menu-controller']) {
    const badge = document.getElementById(id);
    badge.textContent = text;
    badge.classList.toggle('connected', connected);
  }
}

function showMenu() {
  const loading = document.getElementById('loading');
  if (!loading.classList.contains('active')) return;
  if (!menuReady) {
    startRequested = true;
    return;
  }
  requestAnimationFrame(() => {
    if (!loading.classList.contains('active')) return;
    loading.classList.remove('active');
    document.getElementById('menu').classList.add('active');
  });
}

controller.on('connection', updateControllerBadges);
controller.on('buttonpress', ({ action }) => {
  if (action === 'jump' && !menuReady) startRequested = true;
  else if (action === 'jump' && document.getElementById('loading').classList.contains('active')) showMenu();
});

async function boot() {
  const fill = document.getElementById('load-fill');
  const text = document.getElementById('load-text');
  let viewport;
  let range;
  const steps = [
    ['RENDERER', () => {
      viewport = createMenuScene(document.getElementById('game-container'));
      applyGraphicsSettings(viewport.renderer, getGraphicsSettings());
      window.operationZeroDiagnostics = Object.freeze({
        getPerformanceSnapshot: () => viewport?.getPerformanceSnapshot?.() || null,
        getRuntimeStatus: () => viewport?.getRuntimeStatus?.() || null,
        runReleaseDiagnostics: () => runReleaseDiagnostics({ controller }),
      });
    }],
    ['3D TEST RANGE', async () => {
      range = await createTestRange({ canvas: viewport.renderer.domElement, viewport, controller, onReturn: returnToMainMenu });
    }],
    ['SAVE DATA', () => loadSave()],
    ['AUDIO ENGINE', () => audioSystem.setScene('menu')],
    ['INTERFACE', () => {
      setPlayHandler((mode, mapId, modifierId) => range?.enter(mode, mapId, modifierId));
      setReplayHandler(replay => range?.playReplay(replay));
      initMenu(controller, { applyGraphicsQuality: quality => viewport?.setGraphicsQuality(quality) });
    }],
  ];

  for (let i = 0; i < steps.length; i++) {
    const [name, run] = steps[i];
    text.textContent = `LOADING ${name}…`;
    try {
      await run();
    } catch (error) {
      console.error(error);
      bootFailures.push({ step: name, message: String(error?.message || error) });
      text.textContent = `${name} FAILED: ${error.message}. Continuing with limited features.`;
      await new Promise(resolve => setTimeout(resolve, 900));
    }
    fill.style.width = `${Math.round(((i + 1) / steps.length) * 100)}%`;
    await new Promise(resolve => setTimeout(resolve, 180));
  }

  window.operationZeroBootStatus = Object.freeze({
    ready: true,
    rangeReady: Boolean(range && typeof range.enter === 'function'),
    failures: Object.freeze(bootFailures.map(failure => Object.freeze({ ...failure }))),
  });
  text.textContent = 'READY. PRESS ANY KEY, CLICK, OR PRESS A';
  document.getElementById('backdrop').classList.add('on');
  menuReady = true;
  updateControllerBadges();
  if (startRequested) showMenu();
  addEventListener('pointerdown', showMenu);
  addEventListener('keydown', showMenu);
}

boot();
