// Live development checkpoint; distinguish source-reviewed implementation from deferred runtime QA.
export const CHECKPOINT = {
  version: '0.3.0',
  currentStage: '04 — Weapon architecture',
  lastCompletedStage: '03 — controller implementation (runtime/hardware verification deferred to Stage 22)',
  nextStage: '04 — Weapon architecture',
  lastCompletedTask: 'Stage 3: Gamepad API integration, Xbox-compatible action mapping, controller navigation/settings, and disconnect fallback source review',
  nextRequiredTask: 'Stage 4: design a modular fictional weapon architecture integrated with the player controller, HUD, and save model. Preserve the existing controller action interface.',
  completed: [
    'Stage 1: project foundation, loading screen, menu and navigation restored from the Stage 2 export',
    'Stage 2: reusable Three.js renderer and original 3D training compound restored from the Stage 2 export',
    'Stage 2-compatible first-person controller module with keyboard/mouse movement, jump, sprint, gravity and solid mesh collision',
    'Stage 3 implementation: Gamepad API detection and connection/disconnection handling',
    'Stage 3 implementation: controller menu navigation, panel focus, loading-screen start and pause/resume/return navigation',
    'Stage 3 implementation: Xbox-compatible action map, adjustable dead zone and sensitivity, vibration preference and button remapping',
    'Controller settings persist in localStorage; input prompts switch between keyboard/mouse and controller, including polling-detected disconnect fallback',
    'Stage 3 source review completed; browser runtime and physical-controller verification deferred to Stage 22',
    'Stage 2 range HUD, coordinate/speed readout, pause/resume and return-to-menu flow retained',
    'COPY ALL GAME CODE export updated to include the restored modules and controller checkpoint',
  ],
  incomplete: [
    'Stage 22: browser runtime, physical controller, gameplay, save/load, performance and release verification',
    'Weapon systems and gameplay effects (Stages 4–5)',
    'Stages 5–21 and 23: gunsmith, AI, match modes, maps, zombies, loadouts, progression, graphics, audio, UI polish, saving/settings, performance and release',
  ],
  knownIssues: [
    'The supplied export references menu-backdrop.webp and menu-music.mp3, but those assets were not included; the restored menu uses a CSS/Three.js fallback and music is optional.',
    'The original rosie/roseblox.js implementation was not present; an API-compatible controller with lightweight Three.js AABB collision was recreated, not the original Rapier backend; verify in Stage 22.',
    'The authoring environment cannot connect a physical gamepad or execute the browser preview.',
  ],
  tests: 'Stage 3 source review and disconnect fallback patch recorded. Browser runtime and physical controller tests were not run; both are deferred to Stage 22. No build command is configured for this static project.'
};

export const PROJECT_FILES = [
  'index.html', 'styles.css', 'main.js', 'scene.js', 'range.js', 'menu.js',
  'controller.js', 'rosie/roseblox.js', 'checkpoint.js', 'saves.js',
  'PROJECT_STATUS.md', 'MASTER_ROADMAP.md', 'CONTROLLER_STATUS.md',
  'DEVELOPMENT_LOG.md', 'CHANGELOG.md', 'TEST_RESULTS.md',
  'art_direction.md', 'sound_direction.md',
];
