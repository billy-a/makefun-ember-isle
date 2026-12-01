# Ember Isle

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/billy-a/ember-isle/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/billy-a/ember-isle/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A lone castaway. One small island. Three days to survive.

Ember Isle is a tiny top-down 2D survival game that plays offline in a desktop browser. Chop palms for wood, mine rocks for stone, pick emberberries, and build a campfire and a shelter before dark — the gloom wisps hunt at night. Keep your health and hunger up, cook meals at the fire, light a torch, and see three dawns.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome.

## Play

- **WASD / arrows** — move, **Shift** — sprint
- **Click** — swing the hatchet: chop palms, mine rocks, fight wisps
- **E** — pick berries, sleep in a shelter at night
- **1** — campfire (5 wood + 3 stone), **2** — shelter (8 wood + 6 fronds)
- **3** — torch (2 wood + 1 frond), **4** — cook a berry at the fire
- **Q** — eat a berry, **F** — eat a cooked meal, **P** — pause

Survive 3 days to win. Your best score is kept on the island (local storage).

## Layout

- `game/` — the playable game as static files: `index.html` and its ES modules under `game/src/`
- `main.ts` — the hand-in program (Node 22): copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — four real renders of the game's own code
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `shots.json` — the screenshot scenes (`?shot=day|dusk|night|dawn`)

---

<sub>Entered on [make.fun](https://make.fun/?ref=yest&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
