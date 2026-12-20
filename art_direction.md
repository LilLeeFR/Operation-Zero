# Art Direction — Operation Zero
- Cinematic military look: dusk haze, gritty, restrained colors.
- Palette: gunmetal #0d1114, olive #4a5a3a, sand #c9b98a, orange signal accent #ff7a1a.
- Fonts: Black Ops One (titles), Rajdhani (body).
- UI: angled panels, thin orange hairlines, monospace tags, scanline overlay.
- Original export references a 16:9 menu backdrop of a soldier silhouette at a ruined outpost, smoke and dusk; that image was not included with the uploaded export, so the CSS and Three.js scene provide the fallback.

## Stage 17 realism refinements
- Operator silhouettes use layered armor, helmet/visor, load-bearing equipment, segmented limbs and team identification rather than capsule-only bodies.
- Hostile silhouettes use layered cloth, straps and archetype-specific armor/core accents without graphic injury detail.
- Surfaces use subtle procedural material variation; avoid high-frequency noise that competes with target readability.
- Industrial arena trim, support ribs and emissive lamps reinforce scale and environmental depth while remaining outside gameplay collision.
- Use filmic highlight rolloff, sRGB output and soft directional shadows. Maintain readable status text over changing scene brightness.
- Preserve restrained gunmetal, olive, sand and orange accents; avoid excessive bloom, saturation or visual distortion.


## Roblox-inspired presentation direction (independent Three.js implementation)
Roblox is an artistic reference only. Operation Zero remains an independent browser game and must not use Roblox Studio, Roblox services, Roblox assets, Luau, or Roblox multiplayer.

- Character proportions should be block-forward and readable: squared torso, head, limbs, boots and equipment, with slightly exaggerated but coherent proportions and strong silhouettes.
- Keep original operator designs, insignias, equipment and materials. Do not copy Roblox avatar templates, branded assets or another game's protected characters.
- First-person presentation should show the operator's gloved hands and forearms holding the selected fictional equipment. Hands must stay visible during idle, movement, aim, recoil, reload and weapon switching.
- Environments should have distinct landmarks, layered architecture, surface variation, lighting, shadows, vegetation/props where appropriate and believable scale. Avoid empty training-grid scenes as the default combat presentation.
- Animation should be readable and slightly expressive while remaining stable and comfortable in first person.
- UI may borrow the clear hierarchy and friendly readability of premium Roblox experiences, but retains Operation Zero's original typography, colors and identity.
- Use high-quality PBR materials and performance-aware geometry; do not claim realism or visual quality without reviewing captured gameplay frames on actual browser output.

## Current visual QA finding
The Stage 483 screenshot showed the first-person arm rig below the visible camera frame and the Training Compound as the default combat map. Stage 484 raises/centers the arms and selects Harbor as the default combat map while keeping Training explicitly on its own map. Full model and environment art upgrades remain in progress.
