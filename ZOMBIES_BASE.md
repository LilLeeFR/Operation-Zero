# Zombies Base — Stage 13

## Mode overview

Zombies is a solo endless-survival deployment. It uses a dedicated Quarantine Yard environment, separate from the selectable multiplayer maps. The run ends when the operator's condition reaches zero.

## Quarantine Yard

The arena is built from the Blacksite environment base and then rebuilt with Zombies-only containment architecture: sealed side lanes, reinforced barricades, quarantine cells, a central containment core and emergency alarm lighting. The selected multiplayer map is rebuilt when the player leaves Zombies and deploys into another mode.

## Wave rules

| Rule | Stage 13 value |
|---|---:|
| First wave | 6 hostiles |
| Additional hostiles per wave | +2 |
| Intermission between cleared waves | 8 seconds |
| Simultaneous hostile cap | 6 initially, increasing gradually to 12 |
| Starting hostile health | 100 |
| Health increase per wave | 15 |
| Starting movement speed | 1.85 |
| Starting contact damage | 12 |

Hostile health, speed and contact damage increase as waves advance, with movement speed and damage capped by the wave system configuration. Spawns are paced rather than appearing all at once. The system waits until every pending and active hostile is cleared before starting the intermission.

## Hostile AI and combat

Zombies use the existing A* navigation grid and line-of-sight perception. Their moving patrol destination follows the operator, so they can keep navigating toward the player when a wall blocks direct sight. Each hostile has a distinct model, health state and contact-attack cooldown. The player can damage them through the normal weapon raycast; head hits receive the existing bonus damage. Eliminated hostiles count toward wave completion and saved totals.

## Equipment

- Recon Pulse marks active hostiles.
- Signal Disruptor briefly stalls nearby hostiles.
- Fortified reduces incoming Zombie contact damage by 20%.
- Arc Charge applies area damage.
- Pulse Mine triggers when a hostile approaches the placed device.

## HUD and results

The dedicated HUD displays current wave, remaining hostiles (pending plus active), run eliminations, elapsed time, operator condition and current phase/intermission. When the operator is defeated, the run ends and a results panel offers rematch or return to menu.

## Saved profile statistics

- Cumulative Zombies eliminations
- Highest wave reached
- Zombies matches played
- Zombies defeats
- XP earned from eliminations and wave reached

The existing save schema remains version 3. New statistics use defaults when older version-3 profiles are loaded; no profile reset or schema bump is required.

## Verification boundary

The wave-state module passed isolated tests for first-wave spawning/clear, Wave 2 escalation, active-hostile cap and end-state transition. Source syntax, deployment wiring, DOM IDs, save-stat wiring and equipment integration passed static checks. Actual browser gameplay, rendered collisions, AI navigation, controller hardware, browser persistence, balance, live hosting and performance have not been verified and remain in the Stage 22 QA backlog.
