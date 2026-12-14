# Pasang Surut — Lanterns of the Strait

![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)
![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Usepcryto11/tactics-usepcrypto/rank.svg)
![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Usepcryto11/tactics-usepcrypto/reward.svg)

A complete, original turn-based tactics game for the
[make.fun best turn-based tactics game bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

Dusk on a tidal strait in the archipelago. Your lantern-boat militia —
spear fisher, net thrower, tidecaller, kite archer and lantern keeper —
faces Captain Jago's smugglers across a reef that floods and drains.
The tide turns every round (low → rising → high → falling): shallows
grow costly, then become deep, impassable water, so routes, cover and
high ground keep changing under both crews.

## How to play

- Units act in **turn order** (right sidebar), fastest first.
- On your unit's turn: move once on the teal tiles, then attack an
  enemy inside the red weapon rim, or use its special ability (`E`).
- Clicking an enemy shows a **damage preview** — hit chance with every
  modifier named (mangrove cover, high ground, flare mark, long shot),
  the damage band, and whether they will counterattack. Confirm with
  Enter or the Attack button. Misses tell you why they missed.
- Abilities combine: Flare Mark, Root Net, Tidal Shove into deep
  water, Spear Sweep, Mend Lantern.
- **Win** by defeating all six smugglers, or by ending 3 rounds with a
  unit holding the lighthouse. **Lose** if your crew falls, or if
  12 rounds pass and the smugglers escape on the ebb.

Keyboard: arrows/WASD move the cursor, Enter selects/confirms, Tab
cycles targets, `E` ability, Space waits, Esc cancels, `H` help,
`R` restart, `M` sound.

## Running it

The game is static files with no build step and no network requests.
Serve `game/` with any static HTTP server and open `index.html` in a
desktop browser, for example:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

`main.ts` at the repository root is the bounty hand-in program: it
copies `game/` and `screenshots/` to `/output` (or
`MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the kit's
`buildDossier` from `vendor/makefun-game.ts`.

## Source layout

- `game/src/config.js` — map, terrain, tide table, both crews
- `game/src/state.js` — the match state and turn order
- `game/src/rules.js` — movement, range, line of sight, hit maths, abilities
- `game/src/ai.js` — how the smugglers choose moves and targets
- `game/src/render-board.js` — reef, tide water, move/range overlays
- `game/src/render-units.js` — unit silhouettes, HP, combat feedback
- `game/src/render-ui.js` — header, turn-order sidebar, preview card
- `game/src/input.js` — mouse and keyboard intents
- `game/src/audio.js` — synthesised WebAudio feedback sounds
- `game/src/shots.js` — deterministic staging for screenshots
- `game/src/main.js` — boot, render loop, turn flow

MIT licensed; see `LICENSE`.
