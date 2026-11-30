# Emberwild

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/zhongjunq/best-survival-game-bot/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/zhongjunq/best-survival-game-bot/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete, original survival game that runs offline in a desktop browser from
its own files. You are the last survivor of a burned-out camp in the Emberwild:
gather wood, stone, berries and fiber by day, build a campfire before dark, and
hold the line when the wolves come with the night.

## How to play

Serve the game and open it in desktop Chrome:

```sh
node serve.ts
# open http://localhost:8080
```

| Key | Action |
| --- | --- |
| WASD / arrows | Walk |
| Mouse (hold) | Gather a tree, rock, bush or grass — or swing the axe at a wolf |
| 1–6 / click | Select a hotbar slot (click a food twice to eat it) |
| Q | Eat the selected food |
| F | Build a campfire (5 wood · 3 stone) |
| G | Build a wooden wall (4 wood) |
| H | Build a shelter (6 wood · 4 fiber) |
| E | Rest in a shelter at night · feed a log to a campfire |
| P / Esc | Pause |
| R | Restart after the wilds claim you |

## Surviving the Emberwild

Days are safe and short: chop trees, crack rocks, pick berries, cut fiber.
Hunger drains all the time, so berries are life — and raw wolf meat is a bad
deal unless you cook it by standing near a lit campfire, where it slowly turns
into a proper meal. A campfire's light burns wolves that press into it and
keeps the rest circling outside the glow; a wooden wall buys time while they
claw through it; a shelter lets you sleep the night away — at the cost of a
hungry morning. A fire burns down as it burns, so feed it logs (E) or it goes
out and the dark comes back in. Rain comes one day in four, dimming the world
and shrinking every fire's light. Each dawn the pack grows by one wolf. How
many days can you last?

## What's inside

- `game/` — the playable game as static files: `index.html` plus ES modules in
  `game/src/` (tuning, seeded world, player, wolves, renderer, input,
  synthesised WebAudio sounds, screenshot staging). No library, no network.
- `screenshots/` — 3 screenshots taken from the game itself in a browser
  (`?shot=day`, `?shot=night`, `?shot=build` stage each scene).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` with the vendored make.fun
  library (`vendor/makefun-game.ts`).
- `serve.ts` — a tiny static server for local play-testing.

Hand it in locally with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

<sub>Entered on [make.fun](https://make.fun/?ref=yean4thj&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
