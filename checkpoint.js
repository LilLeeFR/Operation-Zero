// Live development checkpoint; keep this aligned with the verified implementation.
export const CHECKPOINT = {
  version: '0.3.0',
  currentStage: '03 (implementation refined; controller hardware playtest pending)',
  lastCompletedStage: '02',
  nextStage: '03 verification',
  lastCompletedTask: 'Stage 2: Three.js FPS test range, first-person movement and look, jump, collision, lighting and pause/resume flow',
  nextRequiredTask: 'Run browser playtests with an Xbox-compatible controller: verify detection, mapping, menu focus, settings persistence, gameplay movement/look, pause/resume and disconnect/reconnect. Confirm input prompts return to keyboard mode when polling detects a missed disconnect event.',
  completed: [
    'Stage 1: project foundation, loading screen, menu and navigation restored from the Stage 2 export',
    'Stage 2: reusable Three.js renderer and original 3D training compound restored from the Stage 2 export',
    'Stage 2-compatible first-person controller module with keyboard/mouse movement, jump, sprint, gravity and solid mesh collision',
    'Stage 3 implementation: Gamepad API detection and disconnect/reconnect handling',
    'Stage 3 implementation: controller menu navigation, panel focus, loading-screen start and pause/resume/return navigation',
    'Stage 3 implementation: Xbox-standard gameplay action map, adjustable dead zone and sensitivity, vibration toggle and button remapping',
    'Controller settings persist in localStorage; button prompts switch between keyboard/mouse and controller, including polling-detected disconnect fallback',
    'Stage 2 range HUD, coordinate/speed readout, pause/resume and return-to-menu flow retained',
    'COPY ALL GAME CODE export updated to include the restored modules and controller checkpoint',
  ],
  incomplete: [
    'Physical controller and browser runtime verification for Stage 3',
    'Weapon combat actions are mapped and exposed but will become gameplay features in Stages 4–5',
    'Stages 4–23: weapons, AI, match modes, maps, zombies, loadouts, progression, full settings and release testing',
  ],
  knownIssues: [
    'The supplied export references menu-backdrop.webp and menu-music.mp3, but those assets were not included in the active project; the restored menu uses a matching CSS/Three.js fallback and music is optional.',
    'The original rosie/roseblox.js implementation was not present; an API-compatible controller with lightweight Three.js AABB collision was recreated, not the original Rapier backend, and needs browser playtesting against the range.',
    'The authoring environment cannot connect a physical gamepad or execute the browser preview.',
  ],
  tests: 'Controller disconnect fallback reviewed and patched; static syntax/build and browser runtime tests were not executable in this authoring environment. Physical controller tests remain pending.'
};

export const PROJECT_FILES = [
  'index.html', 'styles.css', 'main.js', 'scene.js', 'range.js', 'menu.js',
  'controller.js', 'rosie/roseblox.js', 'checkpoint.js', 'saves.js',
  'PROJECT_STATUS.md', 'MASTER_ROADMAP.md', 'CONTROLLER_STATUS.md',
  'DEVELOPMENT_LOG.md', 'CHANGELOG.md', 'TEST_RESULTS.md',
  'art_direction.md', 'sound_direction.md',
];
