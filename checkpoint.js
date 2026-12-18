// Live development checkpoint; distinguish source-reviewed implementation from deferred runtime QA.
export const CHECKPOINT = {
  version: '0.5.0',
  currentStage: '06 — AI architecture',
  lastCompletedStage: '05 — Gunsmith (source review complete; runtime verification deferred to Stage 22)',
  nextStage: '06 — AI architecture',
  lastCompletedTask: 'Stage 5: saved fictional Gunsmith configurations, responsive menu workbench, stat previews, equip selection and save migration',
  nextRequiredTask: 'Stage 6: design modular AI opponent architecture with explicit state, perception, navigation and match integration boundaries; do not add fake multiplayer or claim opponents work before implementation.',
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
    'Stage 5: Gunsmith workbench replaces weapon placeholder and supports per-platform saved builds',
    'Stage 5: fictional targeting display, energy cell and system module choices with stat previews',
    'Stage 5: saved builds affect in-game magazine capacity, firing interval, reload timing and aim-view field of view',
    'Stage 5: equip selection, local save v1-to-v2 migration and preservation of existing player profile',
  ],
  incomplete: [
    'Stage 22: browser runtime, physical controller, gameplay, save migration, performance and release verification',
    'Stage 6: AI opponent architecture and subsequent AI behavior integration',
    'Stages 7–21 and 23: modes, maps, zombies, loadouts, progression, graphics, audio, UI polish, saving/settings, performance and release',
    'Weapon hit detection, target damage, animations, sound and impact effects are later integration work',
  ],
  knownIssues: [
    'The supplied export references menu-backdrop.webp and menu-music.mp3, but those assets were not included; the restored menu uses a CSS fallback and music is optional.',
    'The original rosie/roseblox.js implementation was not present; its lightweight Three.js AABB replacement must be runtime-verified in Stage 22.',
    'The authoring environment cannot execute the browser preview or connect a physical gamepad.',
  ],
  tests: 'Stage 5 Gunsmith, save migration, menu integration, stat synchronization and range optic integration reviewed at source level. No browser runtime, automated build or physical controller test was run. All end-to-end checks are deferred to Stage 22.'
};

export const PROJECT_FILES = [
  'index.html', 'styles.css', 'main.js', 'scene.js', 'range.js', 'menu.js',
  'controller.js', 'weapon-system.js', 'gunsmith.js', 'rosie/roseblox.js', 'checkpoint.js', 'saves.js',
  'PROJECT_STATUS.md', 'MASTER_ROADMAP.md', 'CONTROLLER_STATUS.md',
  'DEVELOPMENT_LOG.md', 'CHANGELOG.md', 'TEST_RESULTS.md',
  'art_direction.md', 'sound_direction.md',
];
