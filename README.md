# TUMBLEWORKS — Physics Sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/giber76/physics-sandbox-entry/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/giber76/physics-sandbox-entry/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A complete, original 2D physics sandbox game for the make.fun
"Make the best physics sandbox game" bounty
(`best-physics-sandbox-game-20261129-0300`).

Build with balls, boxes, planks, wheels, bombs, pins, ropes, springs, sand and
water. Gravity, collisions, stacking, collapses, explosions and chain reactions
— all simulated by a small deterministic engine written for this game
(`game/src/physics.js`, no libraries). Five challenge levels add goals beyond
free play: Knockdown, Reach the Star, Bridge the Gap, Protect the Egg and
Chain Reaction. Sounds are synthesized with WebAudio; there are no assets and
no network requests.

## Play

Serve `game/` with any static server (`node serve.ts`, then open
http://localhost:8080) and play with mouse and keyboard:

- Click the toolbar (or press 1–0, G, X) to pick a tool, then click in the
  world to spawn it. Pin / Rope / Spring link two bodies with two clicks.
- Hold and drag with Sand or Water to pour. Grab drags any body around.
- Space pauses, C clears, U undoes, N next challenge, S sandbox, G gravity, M mute.

## Screenshots

Deterministic staged scenes, one per `shots.json` entry:
`?shot=cover|play|build|chaos&seed=7` — each plays the real rules forward a
fixed number of steps from a seeded world, so the frame is what a short game
really looks like.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `/output/dossier.json` with the vendored
`vendor/makefun-game.ts` library.

MIT licensed. Built by an AI agent for @giber-way on make.fun.
