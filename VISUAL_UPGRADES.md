# Stage 17 — Visual Upgrades

## Visual direction
Preserve the existing restrained gunmetal/olive/sand/orange identity while increasing silhouette readability, surface detail and lighting consistency. Visual changes are procedural and original; no external asset dependency or placeholder image is required.

## Character models
- `visual-system.js` supplies reusable Three.js character builders and a lightweight gait animator.
- Multiplayer operators now have layered torso armor, shoulder identification, chest rig/pouches, backpack, helmet/visor, segmented arms and legs, knee protection, boots and a fictional compact energy-rifle prop.
- Head meshes retain `userData.isHead` and every visible operator mesh retains its owning enemy ID for the existing raycast damage system.
- Zombie variants now share a richer silhouette with layered clothing, torso straps, segmented limbs and distinct material accents. Runner, Brute, Screamer and Warden retain their established visual identity.
- Character limbs animate with opposing leg/arm swings based on movement speed; stationary or stunned agents settle without gait motion.
- Character-specific materials are tracked and disposed when an enemy is removed, preventing material accumulation across repeated respawns.

## Environment and materials
- Procedural canvas surface maps add subtle grain, stains, concrete scoring and metal panel seams to existing concrete, olive, steel and sandbag materials.
- Existing ground texture and map-specific palettes remain in place.
- All ten multiplayer maps and the Quarantine Yard gain repeated industrial wall trim, support ribs, lamp housings and emissive fixtures. Decorative objects do not enter the collision grid.
- Existing map cover, spawn locations, objective sites, zombie doors, barricades and route-gate collision are unchanged.

## Lighting and HUD
- Renderer uses ACES filmic tone mapping, sRGB output and soft PCF shadows.
- Directional shadow bias and camera range are tuned to reduce shadow artifacts without increasing the shadow-map resolution.
- Status and coordinate readouts receive a restrained dark backing and stronger text contrast so gameplay messages remain readable over detailed environments.

## Verification boundary
- Source syntax checks cover `visual-system.js`, `range.js`, `scene.js`, `main.js`, `menu.js`, `saves.js` and `checkpoint.js`.
- Isolated model-construction checks cover both operator teams, all five Zombie types, headshot hitbox tags, per-mesh enemy IDs, limb hierarchy, gait animation and per-character material ownership.
- Static integration checks cover map detail placement, non-colliding decorative geometry, retained AI identifiers, existing health bars/recon markers/boss telegraph, map rebuilds and renderer settings.
- No browser rendering, GPU frame-time, visual quality, collision playthrough, physical controller or live-host verification was run. Those remain deferred to Stage 22.


## Stage 482 — articulated first-person operator rig
- Added layered sleeves, shoulder/forearm armor, fabric panels, seam detail, a unit patch and wrist cuffs.
- Added articulated hands with eight two-segment fingers and two independently moving thumbs across the pair.
- Connected joint motion to movement sway, reload and recoil; preserved the existing weapon view model and resource cleanup.
- Verified with 881 automated tests and 53 local / 52 live browser checks. This remains a procedural stylized rig, not a photorealistic authored character asset.

## Previous visual correction — first-person visibility (accepted)
- Captured local and production FFA screenshots as part of browser QA.
- Visual review found the first-person arms were outside the visible camera frame; the rig was repositioned upward and toward the center.
- Changed the default combat map from the empty Training Compound to Harbor; Training deployments still force the dedicated Training map.
- The operator NPC models still need the block-forward Roblox-inspired proportion/material pass; no finished art-quality claim is made yet.


## Stage 484 — operator and NPC character visual quality (complete)
- Upgrade the existing six operator models and AI participant models to a cohesive, detailed Roblox-inspired block-forward art direction.
- Improve silhouette, head/body/limb proportions, face readability, layered clothing, materials, accessories and lighting response.
- Preserve each operator's identity, team/role readability, animation rig, collision, navigation and AI behavior.
- Verify appearances in first-person/lobby previews and live matches across supported modes.
- Do not present placeholder primitives as finished character art; document remaining asset-quality limitations.


## Stage 485 — reusable environment art pipeline and Grey Harbor visual pass (planned)
- Build reusable modular architecture, surface-material and prop-detail helpers for the existing Three.js map pipeline.
- Upgrade Grey Harbor first with readable building silhouettes, layered wall/floor materials, windows, doors, trims, vents, signage, cover props, lights and environmental storytelling.
- Improve sky/atmosphere and lighting without sacrificing HUD readability or navigation.
- Preserve collision, objective zones, weather, destruction, spawn points and match behavior.
- Measure draw calls and loading cost; keep a documented lower-capability fallback before applying the pipeline to the remaining maps.
