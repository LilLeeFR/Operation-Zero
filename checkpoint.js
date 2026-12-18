// Live development checkpoint; distinguish source-reviewed implementation from deferred runtime QA.
export const CHECKPOINT = {
  version: '0.4.0',
  currentStage: '05 — Gunsmith',
  lastCompletedStage: '04 — weapon architecture (source review complete; runtime verification deferred to Stage 22)',
  nextStage: '05 — Gunsmith',
  lastCompletedTask: 'Stage 4: modular fictional weapon catalog/state system, controller edge-press input, range integration and weapon HUD',
  nextRequiredTask: 'Stage 5: build Gunsmith configuration and UI on top of the weapon catalog/state interface; persist allowed configurations and integrate them with the existing profile.',
  completed: [
    'Stage 1: project foundation, loading screen, menu and navigation restored from Stage 2 export',
    'Stage 2: reusable Three.js renderer and original 3D training compound restored from Stage 2 export',
    'Stage 2-compatible first-person controller module with keyboard/mouse movement, jump, sprint, gravity and collision',
    'Stage 3: Gamepad API detection, controller navigation, Xbox-compatible action map, remapping and persistent preferences',
    'Stage 3: disconnect fallback resets active input source to keyboard/mouse; runtime/hardware verification deferred to Stage 22',
    'Stage 4: standalone fictional weapon catalog and reusable weapon state/event architecture',
    'Stage 4: per-item magazine/reserve state, cooldown, reload timing, aim state and weapon switching',
    'Stage 4: controller edge-press data exposed through gameplay input',
    'Stage 4: range integration for controller/mouse fire and aim, keyboard/controller reload and switching',
    'Stage 4: weapon/ammo/reload HUD and aim camera field-of-view response',
  ],
  incomplete: [
    'Stage 22: browser runtime, physical controller, gameplay, save/load, performance and release verification',
    'Stage 5: Gunsmith customization and configuration persistence',
    'Stages 6–21 and 23: AI, modes, maps, zombies, loadouts, progression, graphics, audio, UI polish, saving/settings, performance and release',
    'Hit detection, target damage, weapon animations, sound and impact effects are later integration work',
  ],
  knownIssues: [
    'The supplied export references menu-backdrop.webp and menu-music.mp3, but those assets were not included; the restored menu uses a CSS/Three.js fallback and music is optional.',
    'The original rosie/roseblox.js implementation was not present; its lightweight Three.js AABB replacement must be runtime-verified in Stage 22.',
    'The authoring environment cannot execute the browser preview or connect a physical gamepad.',
  ],
  tests: 'Stage 4 source integration reviewed only. No browser runtime, automated build or physical controller test was run. All end-to-end checks are deferred to Stage 22.'
};

export const PROJECT_FILES = [
  'index.html', 'styles.css', 'main.js', 'scene.js', 'range.js', 'menu.js',
  'controller.js', 'weapon-system.js', 'rosie/roseblox.js', 'checkpoint.js', 'saves.js',
  'PROJECT_STATUS.md', 'MASTER_ROADMAP.md', 'CONTROLLER_STATUS.md',
  'DEVELOPMENT_LOG.md', 'CHANGELOG.md', 'TEST_RESULTS.md',
  'art_direction.md', 'sound_direction.md',
];
