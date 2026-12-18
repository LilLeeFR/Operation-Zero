# Stage 10 — Search and Destroy / Gun Game

## Search and Destroy
- Solo 3v3 match: one human BLUE operator, two BLUE AI teammates and three RED AI opponents.
- Seven-round maximum; first team to four round wins takes the match.
- Attack and defense roles alternate each round.
- Each side has one life per operator per round. Eliminated operators remain out until the next round.
- Attackers can plant at Site A or Site B by holding X on controller or E on keyboard while in the marked site area. R remains available for reloading; controller X reloads outside the interaction radius. Defenders can defuse a planted objective using the same interaction.
- Planting and defusing each require a sustained interaction. Once planted, the bomb countdown awards the attacking side if it expires; a successful defuse awards the defenders.
- If the round clock expires before a plant, defenders win. Eliminating the entire opposing side also ends the round.
- AI patrol goals direct operators toward their assigned site; after planting, both teams move toward the active site so defenders can contest the objective and attackers can protect it.
- Round wins, eliminations and deaths are included in match results and saved player profile statistics.

## Gun Game
- Solo free-for-all with five AI rivals; all rivals are independent opponents.
- Eight distinct fictional weapon profiles form the progression ladder: ARC CARBINE, ION SIDEARM, VANGUARD BURST, VECTOR PULSE, BREAKER SHOT, LONGWATCH DMR, SENTINEL RAIL and CLOSEOUT BLADE.
- Every elimination advances the credited operator by one tier. The first operator to the final tier wins.
- AI operators also advance when they eliminate another opponent; their current tier influences their game-only damage output.
- The final melee tier uses close-range hit validation and does not consume ammunition.
- A four-minute match timer provides a fallback result based on the highest tier reached.
- Manual weapon switching is disabled during Gun Game so the ladder cannot be bypassed. Tier changes refill the newly assigned weapon.

## Integration
- Both modes use the existing Three.js range, player movement, AI navigation/perception, combat health, hit detection, HUD and result/rematch flow.
- Existing save data is retained; new Search and Destroy and Gun Game statistics are added with default/migration values.
- The existing Gunsmith now lists all eight weapon profiles. The broader 45+ weapon target and final weapon/character art remain later-stage work.

## Verification boundary
The deterministic match rules and weapon state logic have isolated tests. Source syntax, menu wiring and DOM references are checked. Browser gameplay, actual controller hardware, balance, visual animation, live hosting and performance remain deferred to Stage 22.
