# Weapon Database

## Scope and implementation
The game uses an original fictional equipment catalogue in `weapon-system.js`. It currently defines **0 entries**. The catalogue is game fiction; it is not a real-world weapon reference or training guide. Weapon state, magazine/reserve values, reload timing, aim field of view, and fictional equipment behavior are owned by the existing weapon system.

The first-person visual builder uses `weapon-visual-profiles.js` and `weapon-viewmodel.js`. Gunsmith builds can alter visual signatures and supported fictional module effects. Weapon progression and saved loadouts are integrated through `progression-system.js`, `loadout-system.js`, `gunsmith.js`, and `saves.js`.

## Catalogue

| Name | Fictional class | ID |
|---|---|---|


## Visual and integration status
- Seven visual silhouette classes are supported: melee, pistol, scatter, precision, heavy, compact and carbine.
- Every catalogue entry has an individual visual signature and accent identity.
- Optic, cell and module choices affect the generated visual build.
- Weapon switching, aiming, recoil, reload, ammunition and loadout state are connected to the live weapon system.
- The current first-person view model shows the weapon but does not yet include a finished operator arm/hand rig. Stage 482 is addressing that presentation gap.
- Automated tests verify catalogue uniqueness and visual-profile coverage; rendered visual quality and physical-device performance still require browser/device review.
