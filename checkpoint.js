// Live development checkpoint; distinguish source-reviewed implementation from deferred runtime QA.
export const CHECKPOINT = {
  version: '0.7.0',
  currentStage: '08 — Team modes',
  lastCompletedStage: '07 — Free-For-All (source review complete; runtime verification deferred to Stage 22)',
  nextStage: '08 — Team modes',
  lastCompletedTask: 'Stage 7: Training/FFA deployment selection, four rival agents, team-free combat target selection, hitscan, damage, respawns, score, match timer/results and profile persistence',
  nextRequiredTask: 'Stage 8: implement team modes with player/team assignment, team-aware AI target selection, team score and match rules. Do not claim online multiplayer.',
  completed: [
    'Stage 1: project foundation, loading screen, menu and navigation restored from Stage 2 export',
    'Stage 2: reusable Three.js renderer and original 3D training compound restored from Stage 2 export',
    'Stage 2-compatible first-person controller module with keyboard/mouse movement, jump, sprint, gravity and collision',
    'Stage 3: Gamepad API detection, controller navigation, Xbox-compatible action map, remapping and persistent preferences',
    'Stage 4: standalone fictional weapon catalog, weapon state/event architecture, range controls and HUD',
    'Stage 5: Gunsmith workbench, per-platform saved builds, fictional modules, stat preview, equip selection and v1-to-v2 save migration',
    'Stage 6: AI state definitions, binary-heap A* navigation grid, LOS/FOV perception, per-agent target resolver, patrol/investigate/engage behavior and agent lifecycle',
    'Stage 7: Training/FFA deployment choice and selected mode forwarding into the game range',
    'Stage 7: four visible AI rivals with patrols, per-agent target resolution, rival-vs-rival and player engagements',
    'Stage 7: player raycast hit detection with nearest-scene obstruction, fictional damage and head-hit balance',
    'Stage 7: rival health, elimination, respawn, score tracking; player health, deaths, respawn and protection window',
    'Stage 7: four-minute/20-elimination rules, FFA HUD, result screen, rematch, menu return and controller result navigation',
    'Stage 7: completed-match statistics and XP persisted to existing local profile; death stat defaults for older saves',
    'Stage 7: FFA rules and control guide documented',
  ],
  incomplete: [
    'Stage 22: browser runtime, physical controller, gameplay, save persistence, AI pathfinding/perception, performance and release verification',
    'Stage 8: team modes and team-aware AI',
    'Stages 9–21 and 23: objective modes, Search & Destroy/Gun Game, maps, zombies, loadouts, progression, graphics, audio, UI polish, saving/settings, performance and release',
    'Weapon animations, audio/impact effects, kill feed and advanced bot tactics remain future polish/integration',
  ],
  knownIssues: [
    'Stage 7 is local solo play against AI, not online multiplayer.',
    'FFA reuses the training compound; dedicated maps and AI difficulty selection are not implemented.',
    'AI navigation is flat and four-directional; multi-floor, jumping and moving obstacles are unsupported.',
    'The supplied export references menu-backdrop.webp and menu-music.mp3, but those assets were not included; the restored menu uses a CSS fallback and music is optional.',
    'The original rosie/roseblox.js implementation was not present; its lightweight Three.js AABB replacement must be runtime-verified in Stage 22.',
    'The authoring environment cannot execute the browser preview or connect a physical gamepad.',
  ],
  tests: 'Stage 7 changed JavaScript modules passed source syntax parsing after import/export stripping. Mock-vector AI tests passed for obstacle routing, LOS blocking, duplicate IDs and removal. FFA DOM wiring, mode forwarding, combat, match flow, cleanup and save paths were reviewed at source level. No browser runtime, automated browser test, physical controller test or live-host test was run.'
};

export const PROJECT_FILES = [
  'index.html', 'styles.css', 'main.js', 'scene.js', 'range.js', 'menu.js',
  'controller.js', 'weapon-system.js', 'gunsmith.js', 'ai-system.js', 'rosie/roseblox.js', 'checkpoint.js', 'saves.js',
  'PROJECT_STATUS.md', 'MASTER_ROADMAP.md', 'CONTROLLER_STATUS.md', 'AI_ARCHITECTURE.md', 'FFA_MODE.md',
  'DEVELOPMENT_LOG.md', 'CHANGELOG.md', 'TEST_RESULTS.md',
  'art_direction.md', 'sound_direction.md',
];
