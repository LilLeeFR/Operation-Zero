# OPERATION ZERO — Map Database

## Multiplayer map roster

Stage 11 adds ten original multiplayer arenas. The original Training Compound remains available as a separate practice environment; it is not counted among the ten multiplayer maps.

| Map | Environment | Layout identity |
|---|---|---|
| Dustline Outpost | Arid border station | Dispersed outpost cover, exposed market lane, water-tank landmark and shade canopy |
| Floodgate | Canal control works | Long water channel, segmented retaining walls, crossing bridge and pump-side routes |
| Blacksite 09 | Underground research facility | Compact lab blocks, central security core, hard cover and side access lanes |
| Iron Foundry | Industrial casting plant | Furnace stacks, casting-floor landmark, heavy industrial cover and loading lanes |
| North Overpass | Elevated road interchange | Overhead roadway, support pillars, underpass routes and staggered roadside cover |
| Redstone Quarry | Open-pit extraction site | Quarry berms, crusher approaches, long sightlines and low extraction cover |
| Grey Harbor | Container terminal | Container stacks, crane gantry, pier lanes and intersecting cargo routes |
| Skyline Relay | Remote communications array | Four antenna/dish landmarks, relay-control structure and open approach lanes |
| Coldwatch Observatory | High-altitude sensor station | Observatory dome, perimeter sensor structures and balanced approach routes |
| Echo Scrapyard | Decommissioned vehicle depot | Wreck piles, dismantling pad, salvage lanes and irregular cover |

## Shared gameplay integration

Every multiplayer arena supplies:
- A distinct ground/fog palette and authored landmark geometry.
- Boundary walls and collidable cover generated from map-specific data.
- A BLUE player deployment position and separated AI spawn roster.
- Five AI roster entries for team and round-based modes (two BLUE teammates and three RED opponents); FFA uses four AI rivals.
- Two Search and Destroy sites.
- Three Domination zones, four Hardpoint positions and one King of the Hill location.
- Patrol waypoints and clear routes from the player deployment area to objective/site locations.
- Runtime objective/site positions moved to nearby open ground if an authored point intersects a collidable cover piece.

## Selection and implementation

The PLAY panel includes a map selector with Training Compound plus all ten multiplayer arenas. The selected map is forwarded with the selected game mode. On deployment, the current map geometry and static collision bounds are replaced, the player and AI spawns are updated, and map-specific objective and bomb-site coordinates are passed into the relevant systems.

Map geometry is procedural Three.js work built from reusable primitives and original layouts. This is functional map blockout/arena geometry, not a claim of final photorealistic environmental art. Distinct textures, detailed set dressing, optimized LOD and final visual polish remain part of later graphics/performance stages.

## Verification boundary

Source/data checks verify ten unique multiplayer maps, eleven total selectable environments including Training, map-specific objective and site data, spawn separation, no spawn positions intersecting authored cover, open objective centers, and grid-route reachability from the player spawn to every objective/site. Actual rendered collision, AI navigation, visual readability, match balance, controller-only selection and browser performance remain deferred to Stage 22.
