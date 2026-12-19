# Objective Modes — Stage 9

All modes are solo local matches. The human player is BLUE, supported by two BLUE AI teammates, against three RED AI opponents. They reuse the current training compound and shared weapon, health, respawn, perception and collision systems.

## Domination
- Three capture zones: A (West Relay), B (Central Yard), C (East Relay).
- Presence within a neutral zone's capture radius contributes to a nine-second capture.
- To take an enemy-held zone, a team must first neutralize it over nine seconds; a separate nine-second capture then establishes new ownership.
- Contested zones pause capture progress; leaving the zone resets incomplete progress.
- Contested zones stop capture progress and passive scoring.
- Each owned, uncontested zone scores for its team over time.
- First team to 100 points wins; otherwise the four-minute clock decides, with ties recorded as draws.

## Hardpoint
- One active zone at a time, rotating among four map locations every 45 seconds.
- Uncontested team presence within the hill radius scores two points per second.
- If both teams are present, the hill is contested and neither scores.
- First to 100 points or highest score at four minutes wins.

## Kill Confirmed
- AI eliminations and player eliminations drop a visible tag carrying the eliminated character's team.
- An opposing-team pickup confirms the elimination and awards one point.
- A same-team pickup denies the tag and awards no point.
- AI agents route toward nearby tags when not actively engaging a visible opponent.
- First to 30 confirmed tags or highest score at four minutes wins.

## King of the Hill
- One central hill remains active for the full match.
- Uncontested presence within the hill radius scores two points per second.
- Simultaneous BLUE and RED presence contests the hill and pauses scoring.
- First to 100 points or highest score at four minutes wins.

## Controls and presentation
- Existing movement, aim, fire, reload, switch, pause and controller navigation are reused.
- The objective HUD shows mode, team score, current objective/status and match time.
- 3D rings/beacons show capture zones; Kill Confirmed tags appear as team-colored pickups.
- Match results provide rematch and return-to-menu controls.
- Objective match/win/loss/draw totals persist in the player profile.

## Runtime resilience
- Objective evaluation continues from valid AI participants during temporary missing or invalid player-position frames.
- Player and AI coordinates are snapshotted before evaluation; malformed state accessors and hostile participant collections are safely ignored.
- Up to 64 unique AI participants are processed per update with bounded scanning and duplicate-ID filtering.

## Verification boundary
Stages 173–182 passed 633/633 automated tests, 32 local browser checks and 31 live Worker browser checks. The 211-file source evidence audit passed. Physical GPU, controller hardware, screen-reader, representative-device performance and deployment-provenance gates remain open.
