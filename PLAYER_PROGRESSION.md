# Player Progression — Stage 16

## Global XP

Player XP is cumulative and shared across all combat deployments. XP is awarded once when a match or Zombies run ends. Existing match formulas are preserved:

| Mode/result | XP earned |
|---|---|
| Standard mode victory | 100 per player elimination + 250 |
| Standard mode defeat | 75 per player elimination |
| Standard mode draw | 75 per player elimination + 50 |
| Zombies run | 20 per hostile eliminated + 50 per highest wave reached + 40 per special hostile + 300 per Warden defeated |

The progression controller clamps negative/invalid awards to zero and keeps cumulative XP as the canonical value. The level is derived from XP, not incremented independently, so reloads and old saves cannot drift out of sync.

## Level curve

- Maximum player level: 50.
- Level 1 begins at 0 XP.
- The XP required to advance from level N to N+1 is 500 + (N - 1) × 250.
- The threshold for a level is the sum of all previous level requirements.
- Excess XP carries forward when a match crosses multiple levels.
- At Level 50 the XP bar displays maximum rank; cumulative XP continues to be recorded.

Examples:
| Level reached | Total XP threshold |
|---:|---:|
| 2 | 500 |
| 3 | 1,250 |
| 4 | 2,250 |
| 5 | 3,500 |
| 8 | 8,750 |
| 10 | 13,500 |
| 20 | 52,250 |
| 30 | 116,000 |
| 40 | 204,750 |
| 50 | 318,500 |

## Operator ranks

| Level | Rank |
|---:|---|
| 1 | Recruit |
| 5 | Field Operative |
| 10 | Specialist |
| 15 | Veteran |
| 20 | Elite |
| 30 | Vanguard |
| 40 | Commander |
| 50 | Apex |

## Starter arsenal and unlock milestones

Existing loadouts remain usable from the beginning. Starter weapon access includes ARC CARBINE, ION SIDEARM, VANGUARD BURST, LONGWATCH DMR and CLOSEOUT BLADE.

| Level | Reward |
|---:|---|
| 2 | Flux Optic Gunsmith option |
| 3 | VECTOR PULSE weapon platform |
| 4 | Expanded Cell Gunsmith option |
| 5 | BREAKER SHOT weapon platform + Field Operative achievement |
| 6 | Pulse Capacitor Gunsmith option |
| 7 | Quick-Cycle Module Gunsmith option |
| 8 | SENTINEL RAIL weapon platform |
| 10 | Specialist achievement |
| 15 | Veteran achievement |
| 20 | Elite achievement |
| 30 | Vanguard achievement |
| 40 | Commander achievement |
| 50 | Apex achievement |

The standard Gunsmith configurations remain available at every level. Locked weapons are hidden from the Gunsmith and primary/secondary loadout selectors. The save/action layer also rejects attempts to equip or configure a locked reward.

## Profile and match results

The Player Profile displays:
- Current rank and level.
- XP progress within the current level and XP remaining to the next level.
- The next five upcoming milestone rewards.
- Unlocked weapon platforms and Gunsmith options.
- Earned milestone achievements and existing combat statistics.

Match results display XP earned, resulting level/rank, level-up status and any newly unlocked rewards. Standard multiplayer modes and Zombies both use the same progression controller.

## Save compatibility

- Save schema remains version 3.
- Existing cumulative XP is retained and converted into the corresponding level whenever the save is loaded.
- Starter weapon access is added without deleting existing weapon choices.
- Previously equipped weapons, saved loadout weapons and attachments already used in existing Gunsmith builds are preserved as unlocked, preventing older configurations from becoming inaccessible.
- Existing profile statistics, loadouts, weapon builds, achievements and settings remain intact.
- New saves start with the five starter weapons and standard Gunsmith options.

## Verification boundary

Isolated tests cover XP thresholds, level/rank derivation, crossing multiple levels in one award, milestone rewards, duplicate prevention, maximum level, preservation of legacy equipped/loadout/Gunsmith selections and locked-item rejection. Static checks cover standard-mode and Zombies XP awards, result summaries, profile display and progression-gated menus. Browser profile rendering, browser localStorage, actual gameplay reward cadence, controller navigation, balance and live-host deployment remain deferred to Stage 22.


## Stage 72 — career analytics
The Career Analytics section combines saved lifetime profile counters with the latest 20 validated completed-match records. It reports lifetime completed matches, W/L/D, K/D, accuracy, headshots and XP; mode-specific retained-history totals; recent form; elimination and XP trends; Zombies personal bests; and replay-linked recent match details. Incomplete exits are shown separately and never included as completed results. Undefined ratios and inconsistent legacy counters display N/A. Exact trend values are available in accessible tables alongside the visual charts.

Verification: GitHub Actions run [50525195921](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50525195921), 412/412 automated tests passed.
