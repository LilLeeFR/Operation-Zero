# Map Discovery Status

## Implemented

- Ten original multiplayer maps each contain one authored environmental intel record and a nearby 3D terminal: Dustline, Floodgate, Blacksite, Foundry, Overpass, Quarry, Harbor, Relay, Scrapyard and Observatory.
- Terminals are created with the existing map lifecycle and map-owned material cleanup. Zombies' Blacksite arena explicitly opts out so it does not duplicate the separate Zombies secret/sector systems.
- A contextual prompt appears when the player approaches an unrecovered terminal. Keyboard interact and controller interact both collect it.
- Each record has an original title and short narrative. Recovery is announced accessibly and the terminal changes to a completed visual state.
- Collection is saved in `profile.mapIntelFound`. Save normalization filters unknown IDs, removes duplicates, and persists the default field when migrating older saves. If storage fails, the terminal remains recoverable and the game reports that the record was not saved.
- Player Profile contains a Map Intel Archive showing all ten records, recovered/ sealed states and narrative text for recovered files.

## Automated coverage

The map discovery test suite covers all ten map records, unique IDs, proximity boundaries, invalid inputs, one-time collection, snapshot state, save migration, deduplication, keyboard/controller range integration, archive visibility and persistence-failure ordering.

## Verification status

GitHub Actions run [50532073807](https://github.com/LilLeeFR/Operation-Zero/actions/runs/50532073807) passed Node.js 20 syntax validation and 459/459 automated tests, including Player Profile archive, migration, persistence and interaction integration coverage. Source changes are committed; browser/device verification remains outstanding.

## Remaining runtime checks

- Inspect terminal placement and visibility on each rendered multiplayer map.
- Verify prompt distance, keyboard and physical Xbox controller behavior in browser.
- Verify recovered terminal state and Player Profile archive after a full browser restart.
- Confirm no terminal obstructs collision, AI navigation or map objectives.
