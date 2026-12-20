# Weapon Database

## Scope and implementation
The game uses an original fictional equipment catalogue in `weapon-system.js`. It currently defines **45 entries**. The catalogue is game fiction; it is not a real-world weapon reference or training guide. Weapon state, ammunition, timing and fictional equipment behavior are owned by the existing weapon system.

The first-person visual builder uses `weapon-visual-profiles.js` and `weapon-viewmodel.js`. Gunsmith builds can alter visual signatures and supported fictional module effects. Weapon progression and saved loadouts are integrated through `progression-system.js`, `loadout-system.js`, `gunsmith.js`, and `saves.js`.

## Catalogue

| Name | Fictional class | ID |
|---|---|---|
| HELIX REPEATER | ENERGY CARBINE | `helix-repeater` |
| PRISM SMG | PULSE SMG | `prism-smg` |
| NOVA BURST | BURST RIFLE | `nova-burst` |
| ION SCATTER | ENERGY SCATTERGUN | `ion-scatter` |
| RIFT DMR | PRECISION RIFLE | `rift-dmr` |
| ECLIPSE RAIL | RAIL RIFLE | `eclipse-rail` |
| SOLSTICE CARBINE | ENERGY RIFLE | `solstice-carbine` |
| VORTEX SMG | PULSE SMG | `vortex-smg` |
| AEGIS BURST | BURST RIFLE | `aegis-burst` |
| COMET DMR | PRECISION RIFLE | `comet-dmr` |
| TITAN CANNON | SUPPORT ENERGY CANNON | `titan-cannon` |
| LUMEN BEAM | BEAM RIFLE | `lumen-beam` |
| SPECTRE CARBINE | ENERGY RIFLE | `spectre-carbine` |
| CASCADE SMG | PULSE SMG | `cascade-smg` |
| QUASAR BURST | BURST RIFLE | `quasar-burst` |
| MONARCH DMR | PRECISION RIFLE | `monarch-dmr` |
| PALISADE RAIL | RAIL RIFLE | `palisade-rail` |
| EMBER CARBINE | ENERGY RIFLE | `ember-carbine` |
| CYCLONE SMG | PULSE SMG | `cyclone-smg` |
| ZENITH BURST | BURST RIFLE | `zenith-burst` |
| ATLAS DMR | PRECISION RIFLE | `atlas-dmr` |
| AURORA CANNON | SUPPORT ENERGY CANNON | `aurora-cannon` |
| PULSE LANCE | BEAM RIFLE | `pulse-lance` |
| TEMPEST CARBINE | ENERGY RIFLE | `tempest-carbine` |
| GLACIER SMG | PULSE SMG | `glacier-smg` |
| SOLAR BURST | BURST RIFLE | `solar-burst` |
| ORACLE DMR | PRECISION RIFLE | `oracle-dmr` |
| BASTION RAIL | RAIL RIFLE | `bastion-rail` |
| WILDFIRE CARBINE | ENERGY RIFLE | `wildfire-carbine` |
| MIRAGE SMG | PULSE SMG | `mirage-smg` |
| FALCON BURST | BURST RIFLE | `falcon-burst` |
| HORIZON DMR | PRECISION RIFLE | `horizon-dmr` |
| NOVA CANNON | SUPPORT ENERGY CANNON | `nova-cannon` |
| STARLIGHT BEAM | BEAM RIFLE | `starlight-beam` |
| NIGHTFALL CARBINE | ENERGY RIFLE | `nightfall-carbine` |
| RANGER SMG | PULSE SMG | `ranger-smg` |
| APEX BURST | BURST RIFLE | `apex-burst` |
| ARC CARBINE | ENERGY RIFLE | `arc-carbine` |
| ION SIDEARM | ENERGY SIDEARM | `ion-sidearm` |
| VANGUARD BURST | BURST RIFLE | `vanguard-burst` |
| VECTOR PULSE | PULSE SMG | `vector-pulse` |
| BREAKER SHOT | ENERGY SCATTERGUN | `breaker-shot` |
| LONGWATCH DMR | PRECISION RIFLE | `longwatch-dmr` |
| SENTINEL RAIL | RAIL RIFLE | `sentinel-rail` |
| CLOSEOUT BLADE | MELEE | `closeout-blade` |

## Visual and integration status
- Seven visual silhouette classes are supported: melee, pistol, scatter, precision, heavy, compact and carbine.
- Every catalogue entry has an individual visual signature and accent identity.
- Optic, cell and module choices affect the generated visual build.
- Weapon switching, aiming, recoil, reload, ammunition and loadout state are connected to the live weapon system.
- The current first-person view model shows the weapon but does not yet include a finished operator arm/hand rig. Stage 482 is addressing that presentation gap.
- Automated tests verify catalogue uniqueness and visual-profile coverage; rendered visual quality and physical-device performance still require browser/device review.
