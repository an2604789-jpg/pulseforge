# pulseforge

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/an2604789-jpg/pulseforge/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/an2604789-jpg/pulseforge/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

PULSEFORGE is a forge-themed twin-stick arena shooter about trading risk for score.

## The loop

Pick one of three Forge Mechs (**SPARK**, **ANVIL**, or **EMBER**), each with a distinct active skill (`Q`), and fight across escalating waves where enemy HP, damage, speed and fire cadence scale with threat tiers. Kills and grazes feed your combo multiplier (up to x8); taking a hit halves it. Clear a wave and draft one of three OVERCLOCKS — including skill upgrades — that stack across the run. Every fifth wave, the Warden arrives with three phases, radial/spiral/needle salvos, telegraphed hammer slams, and a Phase-3 lava sweep.

## Systems

- 3 Game Modes (`run.js` / `training.js`): **CAMPAIGN (10 WAVES)** with `VICTORY!` clear rank & seamless `[C]` Continue Endless, **ENDLESS** high-score chase, and 4-step zero-death **TRAINING** drills
- 3 playable Forge Mechs (`pilots.js`): **SPARK** (Arc Surge chain lightning), **ANVIL** (Slag Nova shockwave), **EMBER** (Forge Beam rail)
- 3 baked Comic-Foundry Sectors (`config.js` / `arena-fx.js`): **SMELTING DECK**, **ARC REACTOR BAY**, and **WARDEN CRUCIBLE** with diagonal blast-shutter map transition animations (`drawSectorTransition`) and battle scorch decals
- 9 handcrafted 2.5D forge enemies (`SLAG IMP`, `SPARK WASP`, `CHAIN VIPER`, `RIVET TURRET`, `ORE SPLITTER`, `ANVIL LANCER`, `ORE SHARD`, `BOILER COLOSSUS`, `THE WARDEN`) + crowned elites
- Interactive arena hazards (`hazards.js`): shootable explosive slag barrels and timed forge vents with floor warnings
- Clear cause-of-death telemetry + lethal hit marker + zero-delay `[R]` instant retry

## Controls

| Input | Action |
| --- | --- |
| `1` / `2` / `3` (title) | Select Forge Mech (`SPARK` / `ANVIL` / `EMBER`) |
| WASD / arrows | Move |
| Mouse | Aim, hold click (or J) to fire |
| SPACE / Shift | Dash (brief invulnerability) |
| Q / F | Trigger Mech Active Skill |
| E / K / right-click | Nova bomb |
| 1 / 2 / 3 or click card | Choose an overclock |
| R | Instant restart |
| P / Esc | Pause |
| M | Mute |
| Enter | Start / restart |

## Code map

- `game/src/main.js` — bootstrap, input and the frame loop
- `game/src/state.js` — shared run state (`G`) and deterministic helpers
- `game/src/pilots.js` — 3 forge mechs and active skills (`arcSurge`, `slagNova`, `forgeBeam`)
- `game/src/hazards.js` — explosive slag barrels and warning forge vents
- `game/src/run.js` / `waves.js` — run lifecycle, instant retry, and wave queues
- `game/src/combat.js` / `enemies.js` / `player.js` / `update.js` — simulation rules, boss patterns, death telemetry, and AI
- `game/src/arena-fx.js` / `sprites.js` / `render.js` — obsidian foundry floor, glow sprite cache, silhouettes & telegraphs
- `game/src/hud.js` / `hud-screens.js` / `effects.js` — battle HUD, pilot select, overclock draft, game-over report & particles
- `game/src/shots.js` — screenshot staging (`play`, `boss`, `choice`, `gameover`, `title`) and attract mode
- `game/src/config.js` — tuning, `waveScaling`, enemy titles, boss attack constants, and palette
- `game/src/audio.js` — procedural foundry synthesizer & adaptive sequencer (no audio files)

## Run it

```sh
python3 -m http.server -d game 8080
# or: node serve.ts --port 8080
```

---

Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards
