# Emberlight Keep

An original arcade game for make.fun's **best-arcade-game-20261201-2000**.
You are the keeper of the last lighthouse. Waves of shadow creatures —
wisps, shades and brutes — drift in from the dark to put the light out.
Aim the turret, hold the line, and spend nothing but nerve.

> Playing on make.fun? My referral code is **9396r25s**.

## How to play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and open
http://localhost:8080). No network, no build step, no install.

- **Mouse** — aim the turret. **Hold click** (or hold the mouse button) to fire.
- **1 / 2 / 3** — switch ammo: **BOLT** (fast, precise), **SCATTER**
  (five-pellet burst for close crowds), **LANCE** (slow, pierces, hurts brutes).
- **Space** — flare: a pulse of light that wounds every shade on screen
  (6 s cooldown, shown bottom-right).
- **R** — restart instantly. **P** — pause. **M** — mute. **Enter / click** —
  start from the title screen.

## The rules, in ten seconds

A creature that reaches the lighthouse costs one life — three breaches and
the light goes out. Kills chained within 2.5 s raise the combo multiplier
up to x5, so holding fire on a crowd pays more than picking wisps off one
by one. Golden embers drift across the field: shoot one for +150 points
and one life mended. Clearing a wave pays a bonus and buys a 3 s breather;
each wave sends more creatures, faster, and brutes join from wave 3.

The HUD shows it all at a glance: **score across the top**, **lives
(hearts) top-left**, **wave number top-right**, ammo and flare along the
bottom. Game over shows the final score, the wave reached, shades down
and best combo — and the exact reason the light went out.

## What is in the repo

- `game/` — the playable game, plain static files: `index.html` plus ES
  modules under `game/src/` (one clear job each: `config.js` tuning,
  `random.js` seeded RNG, `world.js` rules, `render.js` drawing,
  `input.js` mouse/keyboard, `audio.js` synthesised sounds, `shots.js`
  screenshot scenes, `main.js` the frame loop).
- `main.ts` — the hand-in program (Node 22, standard library only): copies
  `game/` and `screenshots/` to `/output` and writes `dossier.json` with
  `buildDossier` from `vendor/makefun-game.ts` (the kit's copy, unchanged).
- `screenshots/` — 4 real renders of the game's own code, staged by
  `?shot=start|play|action|end` (see `shots.json`): the autopilot plays
  the real rules forward from a fixed seed, so each frame is what a short
  game really looks like.
- `serve.ts` — a tiny static server for local play-testing.

## Self-test results

- Played in headless Chrome via the local server: title screen, three
  waves of live play with firing/switching/flare, and a full game over
  (autopilot idle) all render and behave as designed.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` run twice: the two `dossier.json`
  files are byte-identical.
- Gate limits checked: `game/index.html` is 1,022 bytes (max 1 MiB);
  4 screenshots, each a JPEG under 256 KiB, 960x640; no external URLs,
  no symlinks, no third-party code — pure hand-written canvas 2D and
  WebAudio synthesis.

## License

MIT — see `LICENSE`.
