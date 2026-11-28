# Gobble Getaway

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/dongjiayu65-coder/turkey-game-makefun/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/dongjiayu65-coder/turkey-game-makefun/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

**GOBBLE GETAWAY** — this Thanksgiving, YOU are not on the menu. You are Tom, a
turkey with three tail feathers, one freak-out meter and ninety seconds to live.
Farmer Fred wants you for dinner: he pokes with a fork, dives with a net, and he
has backup — Grandma Gertie and her rolling pin, Biscuit the corgi, a brake-less
tractor, and, for the finale, Chef Pierre and a preheating oven.

Dodge every attack *by a feather*: grazing a danger zone triggers slow motion, a
white flash, a spray of feathers and a fat CLOSE CALL bonus — the closer the
call, the fatter the points. Chain three without a scratch for a FEATHER STORM,
fill the FREAK-OUT meter and go TURBO TURKEY, smash hay bales, pumpkin piles and
the chicken coop into chain reactions, and when the dinner table slides in and
the oven hits 425°F, run for the gate and fly the coop.

- **Move** — the mouse. Tom follows, fast but not smart.
- **Dash** — SPACE or left click. Panic is a valid strategy.
- **GOBBLE (turbo)** — right click or SHIFT, once the FREAK-OUT meter is full.
- **Pause** — P or Esc.

Everything is drawn with canvas paths at runtime: no image, font or audio
assets, no build step, no network. The source under `game/src/` is split into
one file per job — config, strings, input, turkey, enemies, director, hazards,
props, score, render, ui and the game loop.

## Run it

Serve the `game/` folder with any static file server and open it in a desktop
browser, or use the bundled dev server (Node.js 22.18 or later):

```sh
node serve.ts
# then open http://localhost:8080
```

To produce the hand-in output exactly as the grader runs it:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/) in the
[turkey-run-game-01](https://make.fun/bounty/turkey-run-game-01) bounty.</sub>
