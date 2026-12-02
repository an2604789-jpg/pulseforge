# pulseforge

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/an2604789-jpg/pulseforge/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/an2604789-jpg/pulseforge/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

PULSEFORGE is a forge-themed twin-stick arena shooter about trading risk for score.

## The loop

Kills and grazes feed your combo multiplier (up to x8); taking a hit halves it. Grazing enemy fire scores points and refreshes the combo timer, and dash-grazes pay double — the game rewards threading through bullet patterns instead of hiding from them. Clear a wave and you draft one of three OVERCLOCKS; the bonuses stack multiplicatively for the rest of the run, so each run becomes a build. Every fifth wave, the Warden arrives with three phases of radial fire and summoned minions.

## Systems

- 9 enemy types with distinct roles (pressure, snaking darts, wide-orbit weavers, ranged shooters, splitters, telegraphed lancers, tanks, the Warden), plus crowned elite variants that always drop a pickup
- Fair telegraphs everywhere: enemies spawn harmless, lancers lock a visible dash line, shooters and the boss charge before firing
- Weapon levels 1–5, six pickup kinds, nova bombs, dash i-frames, graze scoring
- A reactive arena grid warped by explosions, and a ship core that heats from cyan to white-hot as the combo climbs

## Controls

| Input | Action |
| --- | --- |
| WASD / arrows | Move |
| Mouse | Aim, hold click (or J) to fire |
| SPACE / Shift | Dash (brief invulnerability) |
| E / K / right-click | Nova bomb |
| 1 / 2 / 3 or click card | Choose an overclock |
| P / Esc | Pause |
| M | Mute |
| Enter | Start / restart |

## Code map

- `game/src/main.js` — bootstrap, input and the frame loop
- `game/src/state.js` — shared run state (`G`) and deterministic helpers
- `game/src/run.js` / `waves.js` — run lifecycle and wave queues
- `game/src/combat.js` / `enemies.js` / `player.js` / `update.js` — simulation rules and AI
- `game/src/render.js` / `hud.js` / `effects.js` — arena, screens and feedback effects
- `game/src/shots.js` — screenshot staging and title attract mode
- `game/src/config.js` — all tuning: player, weapons, combo, enemies, waves, colors
- `game/src/audio.js` — synthesized sound effects and adaptive music (no audio files)

## Run it

```sh
python3 -m http.server -d game 8080
# or: node serve.ts --port 8080
```

---

Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards
