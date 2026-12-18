# Special Zombies and Bosses — Stage 15

## Spawn schedule

Special hostiles are introduced gradually so the first two waves retain the original Stage 13 baseline.

| Enemy | First appears | Spawn rule | Identity |
|---|---:|---|---|
| Containment Infected | Wave 1 | Standard wave spawns | Baseline pursuit enemy |
| Runner | Wave 3 | Selected later spawn slots | Fast flanker, lower durability and lighter contact damage |
| Brute | Wave 4 | Selected later spawn slots | Heavy, slow-moving enemy with increased durability and impact damage |
| The Warden | Wave 5 | Final spawn slot of every fifth wave | Large multi-phase boss |
| Screamer | Wave 6 | Selected later spawn slots | Support unit that pulses a temporary movement-speed boost to nearby hostiles |

The existing wave system still controls total enemy count, spawn pacing, intermission and simultaneous-hostile cap. Special enemies occupy normal wave slots; they do not create an uncontrolled extra spawn stream.

## Enemy behaviors

### Runner
- 72% of the normal wave-scaled health.
- 148% of the normal wave-scaled movement speed, subject to a cap.
- 82% of normal contact damage.
- Periodically surges toward the operator when at range, with a cooldown.
- Worth an additional 75 points on elimination.

### Brute
- 235% of normal wave-scaled health.
- 66% of normal movement speed.
- 170% of normal contact damage.
- Larger visual silhouette and distinct armored shoulder plates.
- Worth an additional 150 points on elimination.

### Screamer
- 135% of normal wave-scaled health.
- 88% of normal movement speed.
- 90% of normal contact damage.
- Every 8.5 seconds, pulses a support effect that increases nearby hostile movement speed by 20% for 3.2 seconds.
- Has a distinct illuminated core and visible pulse ring.
- Worth an additional 125 points on elimination.

All three special types continue to use the shared A* navigation, obstacle-aware pursuit, weapon raycast, head-hit resolution, equipment effects and wave accounting.

## The Warden boss

The Warden is introduced in Wave 5 as that wave's final scheduled spawn. It has 960 health on the first boss appearance, scales with the wave's normal health curve, and awards an additional 1,000 points on defeat.

### Three phases

| Phase | Health threshold | Movement | Shockwave warning | Radius | Damage |
|---|---:|---:|---:|---:|---:|
| I — Pursuit | Above 66% | Base boss speed | 1.50 sec | 4.4 m | 18 |
| II — Overload | 66% or below | +18% | 1.25 sec | 5.2 m | 23 |
| III — Critical | 33% or below | +32% | 1.05 sec | 6.1 m | 28 |

The Warden periodically prepares a ground shockwave. A visible floor ring and HUD warning communicate the danger area before the effect resolves. The player can avoid the attack by moving outside the displayed radius. The attack has a phase-dependent cooldown; it is not an unavoidable scripted hit. The Fortified perk reduces its damage using the existing perk rule.

The boss HUD displays its name, current phase and health bar while it is active. The phase changes as health crosses thresholds, and the warning ring updates if a phase transition occurs during a telegraph.

## Rewards and profile

- Every special hostile grants the existing 100-point elimination award plus its archetype bonus.
- Headshot eliminations retain the existing +25-point bonus.
- Warden defeat adds 1,000 points.
- Special eliminations award additional profile XP.
- Player Profile tracks lifetime special-hostile eliminations and Warden defeats.
- Run results include special-hostile and boss totals.
- Save schema remains v3; older profiles receive zero defaults for both counters.

## Verification boundary

The special-archetype profile and boss controller passed isolated tests for wave-based spawn selection, stat multipliers, the Warden's three health phases, warning timing, shockwave hit/miss resolution and phase transitions. The existing Wave 1/2 progression test passed unchanged. Static checks covered range integration, boss HUD IDs, profile save/migration wiring and all DOM references. Browser gameplay, boss visual readability, actual AI movement, combat balance, controller hardware, browser storage, live deployment and performance remain unverified until Stage 22.
