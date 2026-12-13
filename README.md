# Lanterns of the Ninth Ford

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/esanaufalalghifari-hue/lanterns-of-the-ninth-ford/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/esanaufalalghifari-hue/lanterns-of-the-ninth-ford/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game for the make.fun bounty
["Make the best turn-based tactics game"](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

At dusk, five lantern-keepers hold a river ford and its shrine against the
tide-husks rising from the water. A 3-map campaign (~15–25 minutes) with
individual initiative, damage forecasts, terrain that changes the plan, and
combos: soak a husk, then burn it; oil the ground, then push husks into the
flames; flank with the Scout; clear the red zone before the Bell Warden tolls.

## How to play

- **Mouse:** click blue tiles to move, hover a husk for the damage forecast
  (hit %, damage, crit, counter, every modifier labelled), click it to strike.
  Right-click / Esc cancels.
- **Keyboard:** arrows/WASD move the cursor, Enter confirms, 1–2 abilities,
  E wait/end turn, U undo move, T threat overlay, M mute, R restart map.
- **Win:** clear all 3 maps and destroy the Bell Warden.
  **Lose:** every keeper falls, or the shrine goes dark.
- Between maps you rest, recover half your wounds, and draft 1 of 3 boons
  that stack for the whole watch.

The five keepers (Warden, Archer, Pyre Adept, Tidecaller, Scout) face husks,
skitters, poison spitters, a healing acolyte and the Bell Warden, whose 3×3
bell toll is telegraphed a full round ahead. Terrain matters: ford water
soaks, reeds cover against ranged fire, high ground stretches bows, braziers
scorch, pines block line of sight.

## Run it

Static files, no build step, zero network requests, all art and sound drawn /
synthesized in code:

```
node serve.ts          # then open http://localhost:8765/
```

Deterministic seeds: `?seed=42`. Staged screenshot states:
`?shot=battle|ability|boon|victory&seed=1`.

## Structure

`game/src/` is split one job per file: `config`, `rng`, `maps`, `units`,
`state` (initiative/campaign), `pathfinding`, `combat` (forecast + resolution),
`ai` (scored enemy decisions), `sprites`, `render`, `effects`, `audio`,
`input`, `ui`, `shots`, and `main` to orchestrate. `main.ts` is the make.fun
hand-in program; `vendor/makefun-game.ts` is the kit library, unchanged.

MIT licensed — see `LICENSE`.
