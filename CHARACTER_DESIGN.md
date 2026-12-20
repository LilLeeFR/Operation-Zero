## Stage 79 animation integration

The shared animation controller now blends gait on movement start/stop, adds restrained idle breathing/head movement, and transitions between idle, moving, alert, engage and stunned poses. Pose blending drives torso lean, arm raise and head tilt. Live AI opponents, Zombies and replay actors pass state-derived pose names to the controller. The pure animation math lives in `character-animation.js`; `visual-system.js` re-exports it for existing callers.

Automated verification: [GitHub Actions run 50531530060](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50531530060) passed Node.js 20 syntax validation and 447/447 tests. Visual clipping, timing and GPU cost still require browser runtime review.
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

These are procedural in-engine models. The first-person view now includes a procedural articulated glove rig with independently moving fingers and thumbs, but the roster models are not artist-authored photorealistic human meshes, scanned faces, facial-expression rigs or motion-captured animation assets. Their visual quality must be inspected in a WebGL browser before release.

## Shared animation rig

`character-animation.js` is the dependency-free animation controller shared by live opponents, Zombies and replay actors. It provides:
- Smoothed gait blending when movement starts and stops, with bounded frame delta and finite input normalization.
- Opposing arm/leg swing, low-amplitude idle breathing and head movement.
- Contextual pose targets for `idle`, `moving`, `alert`, `engage` and `stunned`.
- Smoothed torso lean, arm raise and head tilt when an actor changes presentation state.
- A safe neutral fallback for unsupported pose names.

`range.js` supplies state-derived poses to live AI and Zombies and reconstructs presentation state for replay actors. Model creation and animation logic remain separate so gait and pose transitions can be tested without loading Three.js.

## Verification and limitations

Automated coverage exercises gait easing, return to idle, opposing limb motion, breathing, pose blending, invalid input handling, and live/replay integration. GitHub Actions run **50531530060** passed Node.js 20 syntax validation and 447/447 automated tests.

Outstanding release checks include browser-rendered pose quality, character-to-ground alignment, animation clipping, replay seek behavior, GPU cost, and physical-device performance. Additional bespoke operator meshes, facial expressions, detailed hand articulation, and recorded dialogue are not claimed as complete.


## Stage 482 — first-person operator arm and hand rig
- The first-person view model now builds layered shoulder and sleeve silhouettes, fabric panels, stitched seams, an original unit patch, forearm reinforcement and wrist cuffs.
- Each hand has a palm, four independently articulated two-segment fingers and a separate thumb pivot.
- The forearm, hand, finger and thumb joints react to movement sway, reload and recoil.
- The selected operator is not yet reflected in these materials; Stage 483 will connect saved operator identity/accent to the first-person kit.
- Automated acceptance: 881/881 tests; 53 local and 52 live browser checks passed. Physical-device and final visual-quality review remain open.


## Stage 483 — operator-specific first-person kit
- Added a pure visual-palette resolver for all six operator roster entries.
- The saved selected operator is passed into the first-person view model when a match range is created.
- Role controls sleeve, panel and armor colors; each operator contributes a distinct accent used on seams and insignia.
- The arm group records the resolved operator id, role and accent for debugging and visual inspection.
- The save schema is unchanged; selection continues to use the existing persisted operator profile.
- Stage 484 will address the larger operator/NPC model quality gap; this stage only differentiates the first-person kit.



## Stage 484 — AI operator model and roster integration
- The human AI participant model now uses a squared torso and helmet/head assembly with visor, faceplate, ear cups and helmet shell.
- Added layered vest/armor, shoulder yoke, belt pouches, team patch, operator accent insignia, backpack/radio detail, gloves and boots.
- Added articulated forearm and hand pivots and subtle gait/pose-driven wrist motion.
- Each AI participant is assigned one of the six existing roster identities deterministically from its stable enemy identifier.
- Role-based palette values control sleeve, webbing and armor materials; the selected roster entry's accent controls trim and insignia.
- The model remains procedural stylized geometry. It is not a scanned or photorealistic human mesh, and final art review remains open.
- Zombies continue to use their separate model system and are not covered by this human-operator stage.

