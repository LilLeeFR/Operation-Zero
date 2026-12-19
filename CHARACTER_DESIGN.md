## Stage 79 animation integration

The shared animation controller now blends gait on movement start/stop, adds restrained idle breathing/head movement, and transitions between idle, moving, alert, engage and stunned poses. Pose blending drives torso lean, arm raise and head tilt. Live AI opponents, Zombies and replay actors pass state-derived pose names to the controller. The pure animation math lives in `character-animation.js`; `visual-system.js` re-exports it for existing callers.

Automated verification: [GitHub Actions run 50531515020](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50531515020) passed Node.js 20 syntax validation and 444/444 tests. Visual clipping, timing and GPU cost still require browser runtime review.
# Character Design and Animation

## Operator roster

The persistent operator roster is defined in `operator-system.js`:

| ID | Name | Callsign | Role |
|---|---|---|---|
| sentinel | Sentinel | Field Lead | Command |
| vesper | Vesper | Recon Specialist | Recon |
| atlas | Atlas | Breach Support | Support |
| wraith | Wraith | Infiltration | Stealth |
| solace | Solace | Field Medic | Support |
| kestrel | Kestrel | Mobility | Mobility |

The selected operator is validated and persisted through the existing save system. The roster is original Operation Zero fiction.

## Current 3D character implementation

`visual-system.js` constructs operator and Zombies models from Three.js geometry and materials. Operator rigs include torso, head, helmet/visor, armor and team-color elements, articulated arm and leg pivots, and a carried visual prop. Zombies use a shared rig with archetype-specific proportions and details for Runner, Brute, Screamer and boss variants.

These are procedural in-engine models. They are not artist-authored photorealistic human meshes, scanned faces, detailed hand rigs or motion-captured animation assets. Their visual quality must be inspected in a WebGL browser before release.

## Shared animation rig

`character-animation.js` is the dependency-free animation controller shared by live opponents, Zombies and replay actors. It provides:
- Smoothed gait blending when movement starts and stops, with bounded frame delta and finite input normalization.
- Opposing arm/leg swing, low-amplitude idle breathing and head movement.
- Contextual pose targets for `idle`, `moving`, `alert`, `engage` and `stunned`.
- Smoothed torso lean, arm raise and head tilt when an actor changes presentation state.
- A safe neutral fallback for unsupported pose names.

`range.js` supplies state-derived poses to live AI and Zombies and reconstructs presentation state for replay actors. Model creation and animation logic remain separate so gait and pose transitions can be tested without loading Three.js.

## Verification and limitations

Automated coverage exercises gait easing, return to idle, opposing limb motion, breathing, pose blending, invalid input handling, and live/replay integration. GitHub Actions run **50531515020** is the current integration verification target; its final result is recorded in the project checkpoint after completion.

Outstanding release checks include browser-rendered pose quality, character-to-ground alignment, animation clipping, replay seek behavior, GPU cost, and physical-device performance. Additional bespoke operator meshes, facial expressions, detailed hand articulation, and recorded dialogue are not claimed as complete.
