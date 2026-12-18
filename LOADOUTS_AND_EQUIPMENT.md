# Loadouts, Equipment and Perks

## Three persistent loadout profiles

Stage 12 adds three locally saved configurations: Alpha, Bravo and Charlie. Each stores:
- One primary weapon selected from the six primary platforms.
- One secondary weapon selected from the Ion Sidearm or Closeout Blade.
- One tactical equipment choice.
- One lethal equipment choice.
- Three distinct perks.

Selecting SET THIS LOADOUT ACTIVE makes it the configuration used on the next deployment. Changes to each profile save automatically. The Stage 5 Gunsmith remains available; its primary-platform equips update the active primary slot, while sidearm/melee equips update the active secondary slot.

## Tactical equipment

| Equipment | Control | In-game effect |
|---|---|---|
| Recon Pulse | LB / G | Highlights active rivals for six seconds with a visible marker. |
| Signal Disruptor | LB / G | Interrupts rival firing systems within 18 metres for 4.5 seconds. |

## Lethal equipment

| Equipment | Control | In-game effect |
|---|---|---|
| Arc Charge | RB / F | Creates a short-range pulse that damages opposing operators within seven metres. |
| Pulse Mine | RB / F | Places a visible proximity device; it triggers when an opposing operator comes within 2.8 metres. |

One tactical and one lethal charge are available per life. Charges replenish on respawn and at the start of each Search and Destroy round. Equipment is available in combat modes, not the non-combat Training deployment.

## Perks

| Perk | Effect |
|---|---|
| Mobility | Increases walk and sprint speed by 10%. |
| Fortified | Reduces incoming rival damage by 20%. |
| Quick Hands | Reduces reload duration by 20%; it stacks multiplicatively with the Gunsmith Quick-Cycle Module. |
| Scavenger | Restores up to eight reserve rounds after a credited elimination, subject to reserve capacity. |

Three perk slots must contain distinct perk selections.

## Controls

- Keyboard: Q switches between the selected primary and secondary weapons; G activates tactical equipment; F activates lethal equipment.
- Xbox-compatible controller: Y switches weapons; LB activates tactical equipment; RB activates lethal equipment.
- Existing controller remapping supports the tactical and lethal actions.

## Save compatibility

Save schema v3 adds activeLoadoutId and the three loadouts records. Version 1 and version 2 profiles migrate forward without resetting profile progress, weapon builds, match statistics or the legacy equipped weapon. The legacy equipped-weapon field is retained for Gunsmith and compatibility.

## Verification boundary

Stage 12 source and isolated module checks cover save migration, three-slot loadout persistence, active selection, primary/secondary switching, reload timing, reserve restoration, perk catalog effects and range/menu/controller wiring. Browser input, rendered equipment effects, match balance, localStorage persistence in an actual browser and hardware controller checks remain deferred to Stage 22.
