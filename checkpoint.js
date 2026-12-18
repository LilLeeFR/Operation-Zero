// Live development checkpoint; distinguish source-reviewed implementation from deferred runtime QA.
export const CHECKPOINT = {
  version: '0.6.0',
  currentStage: '07 — FFA integration',
  lastCompletedStage: '06 — AI architecture (source review complete; runtime verification deferred to Stage 22)',
  nextStage: '07 — FFA integration',
  lastCompletedTask: 'Stage 6: modular AI states, A* navigation, LOS/FOV perception, patrol/investigate/engage behavior, manager lifecycle and integration documentation',
  nextRequiredTask: 'Stage 7: integrate visible AI opponents into a playable solo Free-For-All mode with combat, scoring and match flow; do not imply online multiplayer.',
  completed: [
    'Stage 1: project foundation, loading screen, menu and navigation restored from Stage 2 export',
    'Stage 2: reusable Three.js renderer and original 3D training compound restored from Stage 2 export',
    'Stage 2-compatible first-person controller module with keyboard/mouse movement, jump, sprint, gravity and collision',
    'Stage 3: Gamepad API detection, controller navigation, Xbox-compatible action map, remapping and persistent preferences',
    'Stage 4: standalone fictional weapon catalog and reusable weapon state/event architecture with range controls and HUD',
    'Stage 5: Gunsmith workbench, per-platform saved builds, fictional modules, stat preview and equip selection',
    'Stage 5: local save v1-to-v2 migration preserving existing profile progress',
    'Stage 6: AI state definitions, navigation grid, A* pathfinding and world-collider-derived blocked cells',
    'Stage 6: LOS/FOV/range perception, patrol/investigate/engage/disabled agent state machine and bounded investigation timer',
    'Stage 6: multi-agent manager with unique IDs, lifecycle/state events, snapshots and disposal',
    'Stage 6: AI architecture and later-stage integration contract documented',
  ],
  incomplete: [
    'Stage 22: browser runtime, physical controller, gameplay, save migration, AI pathfinding/perception, performance and release verification',
    'Stage 7: visible AI opponents, FFA combat, scoring and match flow',
    'Stages 8–21 and 23: team/objective modes, maps, zombies, loadouts, progression, graphics, audio, UI polish, saving/settings, performance and release',
    'Weapon hit detection, target damage, animations, sound and impact effects remain to be integrated',
  ],
  knownIssues: [
    'Stage 6 AI is an architecture module only and is not yet connected to a live game mode.',
    'Navigation is flat and four-directional; multi-floor, jumping and moving obstacles are unsupported.',
    'The supplied export references menu-backdrop.webp and menu-music.mp3, but those assets were not included; the restored menu uses a CSS fallback and music is optional.',
    'The original rosie/roseblox.js implementation was not present; its lightweight Three.js AABB replacement must be runtime-verified in Stage 22.',
    'The authoring environment cannot execute the browser preview or connect a physical gamepad.',
  ],
  tests: 'Stage 6 AI state, pathfinding, perception, lifecycle and integration APIs reviewed at source level. No browser runtime, automated build or physical controller test was run. All end-to-end checks are deferred to Stage 22.'
};

export const PROJECT_FILES = [
  'index.html', 'styles.css', 'main.js', 'scene.js', 'range.js', 'menu.js',
  'controller.js', 'weapon-system.js', 'gunsmith.js', 'ai-system.js', 'rosie/roseblox.js', 'checkpoint.js', 'saves.js',
  'PROJECT_STATUS.md', 'MASTER_ROADMAP.md', 'CONTROLLER_STATUS.md', 'AI_ARCHITECTURE.md',
  'DEVELOPMENT_LOG.md', 'CHANGELOG.md', 'TEST_RESULTS.md',
  'art_direction.md', 'sound_direction.md',
];
