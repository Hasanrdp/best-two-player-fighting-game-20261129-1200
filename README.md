# Senja Duel — Bayu vs Agni

[![make.fun bounty](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Hasanrdp/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Hasanrdp/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

A complete two-player fighting game that runs offline in a desktop
browser from static files. Two original fighters — **Bayu**, wind of
the rooftops, and **Agni**, ember of the forge — duel on a Jakarta
rooftop at sunset. Best of three rounds, 60 seconds a round, health
bars, a meter that buys a special, and a round that ends with a
winner.

## How to play

Open `game/index.html` in desktop Chrome (or run `node serve.ts`
and open http://localhost:8080). No network, no build step.

- **Player 1:** A / D move, W jump, S crouch / block, F jab, G kick,
  T uppercut, H special (needs 50 meter)
- **Player 2:** ← / → move, ↑ jump, ↓ crouch / block, J jab, K kick,
  ; uppercut, L special (needs 50 meter)
- **Enter** starts, **C** on the title screen toggles 1P vs CPU /
  2 players, **M** mutes, **Esc** returns to the menu.

## The moves

Each attack has its own reach and recovery: the jab pokes, the kick
spaces, the sweep punishes a whiff from low, the uppercut launches,
and the air kick covers a jump-in. Holding away from your opponent
blocks (chip damage only); landing hits builds meter, and a full
meter buys a projectile — Bayu's Gale Slash or Agni's Ember Wave.
Hits freeze the action for a frame, sparks fly, and a KO slows the
world down before the winner is named.

## Files

| File | What it does |
| --- | --- |
| `main.ts` | hand-in program: copies `game/` + `screenshots/` to `/output`, writes `dossier.json` |
| `serve.ts` | static server for local play and screenshots |
| `shoot.mjs` | takes the 4 screenshots with headless Chrome + ffmpeg |
| `shots.json` | the 4 screenshot scenes |
| `game/index.html` | the page a browser opens |
| `game/src/main.js` | game loop and screens (title, select, fight) |
| `game/src/world.js` | the match: rounds, timer, projectiles, particles, the CPU opponent |
| `game/src/fighter.js` | one fighter's state machine and moves |
| `game/src/render.js` | the rooftop stage, the fighters, the HUD |
| `game/src/config.js` | constants and the two fighters' movesets |
| `game/src/input.js` | keyboard and mouse input |
| `game/src/audio.js` | synthesised sound effects (WebAudio, no files) |
| `game/src/random.js` | seeded random generator |
| `game/src/shots.js` | staged scenes for the screenshots |
| `screenshots/` | 4 renders of the game's own code (1280x720 JPEG, <256 KiB) |
| `vendor/makefun-game.ts` | the kit's library, unchanged |

## Checks

```sh
node shoot.mjs              # regenerates screenshots/ via headless Chrome over CDP
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

## License

MIT — see [LICENSE](LICENSE).
