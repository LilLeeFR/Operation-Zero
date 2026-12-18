// Live development checkpoint; distinguish source-reviewed implementation from deferred runtime QA.
export const CHECKPOINT = {
  version: '0.9.0',
  currentStage: '10 — Search and Destroy / Gun Game',
  lastCompletedStage: '09 — Objective modes (source review complete; runtime verification deferred to Stage 22)',
  nextStage: '10 — Search and Destroy / Gun Game',
  lastCompletedTask: 'Stage 9: Domination, Hardpoint, Kill Confirmed and King of the Hill with team objectives, scoring, timers, AI routing, HUD, results and saved profile statistics',
  nextRequiredTask: 'Stage 10: implement Search and Destroy round-based objective play and Gun Game weapon progression matches.',
  completed: [
    'Stage 1: project foundation, loading screen, menu and navigation restored from Stage 2 export',
    'Stage 2: reusable Three.js renderer and original 3D training compound restored from Stage 2 export',
    'Stage 2-compatible first-person controller module with keyboard/mouse movement, jump, sprint, gravity and collision',
    'Stage 3: Gamepad API detection, controller navigation, Xbox-compatible action map, remapping and persistent preferences',
    'Stage 4: standalone fictional weapon catalog, weapon state/event architecture, range controls and HUD',
    'Stage 5: Gunsmith workbench, per-platform saved builds, fictional modules, stat preview, equip selection and v1-to-v2 save migration',
    'Stage 6: AI state definitions, binary-heap A* navigation grid, LOS/FOV perception, per-agent target resolver, patrol/investigate/engage behavior and agent lifecycle',
    'Stage 7: Training/FFA deployment choice, four visible AI rivals, rival-vs-rival engagements, player hit detection, respawns, score, match rules/results and profile persistence',
    'Stage 8: Team Deathmatch deployment selection alongside Training and FFA',
    'Stage 8: 3v3 roster with player plus two BLUE AI teammates against three RED AI opponents',
    'Stage 8: team-aware visible-opponent targeting, same-team target exclusion and player friendly-fire prevention',
    'Stage 8: team-colored shoulder/beacon identifiers, team scoring, player/rival respawns, 30-point/four-minute/draw rules and results',
    'Stage 8: team-specific saved match/win/loss/draw counters and Player Profile display',
    'Stage 8: controller-compatible deployment, pause and result navigation; Team Deathmatch rules documented',
    'Stage 9: Domination with three capture zones, capture/neutralization progress and territory scoring',
    'Stage 9: Hardpoint with four rotating hill locations, active-point scoring and AI retargeting',
    'Stage 9: Kill Confirmed with team-colored tag drops, enemy confirmation, teammate denial and AI tag seeking',
    'Stage 9: King of the Hill with central hold zone and uncontested scoring',
    'Stage 9: objective HUD/3D markers, 3v3 team combat, results/rematch and saved objective profile statistics',
  ],
  incomplete: [
    'Stage 22: browser runtime, physical controller, gameplay, save persistence, AI pathfinding/perception, performance and release verification',
    'Stages 10–21 and 23: Search & Destroy/Gun Game, maps, zombies, loadouts, progression, graphics, audio, UI polish, saving/settings, performance and release',
    'Weapon animations, audio/impact effects, kill feed and advanced bot tactics remain future polish/integration',
  ],
  knownIssues: [
    'Current combat modes are local solo play with computer-controlled participants, not online multiplayer.',
    'FFA, Team Deathmatch and objective modes reuse the training compound; dedicated maps and AI difficulty selection are not implemented.',
    'AI navigation is flat and four-directional; multi-floor, jumping and moving obstacles are unsupported.',
    'The supplied export references menu-backdrop.webp and menu-music.mp3, but those assets were not included; the restored menu uses a CSS fallback and music is optional.',
    'The original rosie/roseblox.js implementation was not present; its lightweight Three.js AABB replacement must be runtime-verified in Stage 22.',
    'The authoring environment cannot execute the browser preview or connect a physical gamepad.',
  ],
  tests: 'Stage 8 changed JavaScript modules passed source syntax parsing after import/export stripping; static HTML IDs and menu/range wiring were checked; focused selectEnemyTarget helper tests passed. Stage 9 received source-level review of objective scoring, capture, timers, tags, AI routing, HUD, results and persistence. No browser runtime, automated browser test, physical controller test, live-host test or performance measurement was run.'
};

export const PROJECT_FILES = [
  'index.html', 'styles.css', 'main.js', 'scene.js', 'range.js', 'menu.js', 'objective-modes.js',
  'controller.js', 'weapon-system.js', 'gunsmith.js', 'ai-system.js', 'rosie/roseblox.js', 'checkpoint.js', 'saves.js',
  'PROJECT_STATUS.md', 'MASTER_ROADMAP.md', 'CONTROLLER_STATUS.md', 'AI_ARCHITECTURE.md', 'FFA_MODE.md', 'TEAM_DEATHMATCH.md',
  'DEVELOPMENT_LOG.md', 'CHANGELOG.md', 'TEST_RESULTS.md', 'OBJECTIVE_MODES.md', 'GAME_MODE_STATUS.md',
  'art_direction.md', 'sound_direction.md',
];
