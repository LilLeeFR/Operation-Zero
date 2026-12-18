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
