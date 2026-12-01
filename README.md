# Ember Isle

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
- **Q** — eat a berry, **F** — eat a cooked meal, **X** — toggle screen shake, **P** — pause
- **Touch** — tap the island to walk there (tap a palm, rock or bush to walk to it and act), big Chop / Pick / Eat buttons

Survive 3 days to win. Your best score is kept on the island (local storage).

## What this fresh build does differently

- **Smooth camera:** exponential follow with a deadzone and look-ahead in the direction of travel, instead of a hard-clamped snap to the player.
- **Input buffering:** a swing or gather pressed during the cooldown is held for 0.15 s instead of being dropped.
- **Touch controls that work:** tap-to-move, tap-a-resource to walk to it and act, and big on-screen Chop / Pick / Eat buttons.
- **HUD that teaches:** a day dial (clock), a recipe-progress chip showing the next build and what is still missing, and the seed on the title screen and HUD.
- **Wisps at the firelight edge:** a wisp that reaches the fire circles its edge instead of rushing in, so the night shot keeps the threat visible.
- **Audio buses:** SFX and ambience on separate buses, with a low night drone and a small pitch wobble on every impact so repeated chops never sound identical.
- **Particles:** a fixed, capped (240) pool reused every frame — no per-frame allocation in the hot loop.
- **The hard lessons, kept:** rocks crack after the 1st hit, crack again and chip after the 2nd, break on the 3rd; the campfire is a stone-ringed fireplace with a tall flickering flame, embers and a halo, drawn on top of foliage and darkness; felled palms regrow after 90 s and broken rocks after 120 s, only while you are 320+ units away; hunger warnings at 30 and 15, once per crossing; first-gain toasts teach the recipe ladder; `?seed=N` replays the same island, validated and regenerated from a derived seed when the layout is bad.

## Layout

- `game/` — the playable game as static files: `index.html` and its ES modules under `game/src/`
- `main.ts` — the hand-in program (Node 22): copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — four real renders of the game's own code
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `shots.json` — the screenshot scenes (`?shot=day|dusk|night|dawn`)
