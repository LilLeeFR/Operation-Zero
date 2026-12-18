import { createMenuScene } from './scene.js';
import { createTestRange } from './range.js';
import { initMenu, returnToMainMenu, setPlayHandler } from './menu.js';
import { loadSave } from './saves.js';
import { GamepadController } from './controller.js';

const controller = new GamepadController();
controller.start();
let menuReady = false;
let startRequested = false;
let menuMusic = null;

function unlockMusic() {
  if (menuMusic) menuMusic.play().catch(() => {});
}
addEventListener('pointerdown', unlockMusic);
addEventListener('keydown', unlockMusic);

async function loadOptionalMusic() {
  try {
    const response = await fetch('assets/audio/menu-music.mp3', { method: 'HEAD' });
    if (!response.ok) return;
    menuMusic = new Audio('assets/audio/menu-music.mp3');
    menuMusic.loop = true;
    menuMusic.volume = Math.max(0, Math.min(1, 0.5));
  } catch {
    // The source export did not include its audio file; this does not block startup.
  }
}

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
    ['RENDERER', () => { viewport = createMenuScene(document.getElementById('game-container')); }],
    ['3D TEST RANGE', async () => {
      range = await createTestRange({ canvas: viewport.renderer.domElement, viewport, controller, onReturn: returnToMainMenu });
    }],
    ['SAVE DATA', () => loadSave()],
    ['OPTIONAL AUDIO', () => loadOptionalMusic()],
    ['INTERFACE', () => {
      setPlayHandler((mode, mapId) => range?.enter(mode, mapId));
      initMenu(controller);
    }],
  ];

  for (let i = 0; i < steps.length; i++) {
    const [name, run] = steps[i];
    text.textContent = `LOADING ${name}…`;
    try {
      await run();
    } catch (error) {
      console.error(error);
      text.textContent = `${name} FAILED: ${error.message}. Continuing with limited features.`;
      await new Promise(resolve => setTimeout(resolve, 900));
    }
    fill.style.width = `${Math.round(((i + 1) / steps.length) * 100)}%`;
    await new Promise(resolve => setTimeout(resolve, 180));
  }

  text.textContent = 'READY. PRESS ANY KEY, CLICK, OR PRESS A';
  document.getElementById('backdrop').classList.add('on');
  menuReady = true;
  updateControllerBadges();
  if (startRequested) showMenu();
  addEventListener('pointerdown', showMenu);
  addEventListener('keydown', showMenu);
}

boot();
