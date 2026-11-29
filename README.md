# best-two-player-fighting-game-20261129-1200

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/dikadavidsatu/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/dikadavidsatu/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**Cinder Clash** — a complete two-player fighting game that runs offline in a desktop browser from its own static files. Two fighters share one keyboard on one screen: four original fighters (Ash, Flint, Gale, Lumen), each with distinct speed, power, health and a signature special move; two stages (Ember Forge and Storm Pier); health bars, round timer, best-of-three rounds, a meter that fuels specials, blocking, dashing, jumps, counter-hits, combos, hitstop, screen shake, hit sparks, damage numbers and a KO slow-mo finish. Play versus a friend on the same keyboard, or against the CPU on three difficulties — or watch the attract-mode demo fight behind the title screen.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

P1: WASD to move, F punch, G kick, H special. P2: arrow keys, J punch, K kick, L special. Hold away from your opponent to block, double-tap forward to dash, M mutes, Esc pauses. No build step and no network requests: every script, style and sound is a file in `game/` or synthesised live with WebAudio.

## The fighters

| Fighter | Style | Special |
|---|---|---|
| **Ash** — The Ember Brawler | Balanced, relentless | Cinder Rush — a lunging three-hit ember combo |
| **Flint** — The Mountain Anvil | Slow, huge damage | Quake Slam — an overhead slam that shakes the ground |
| **Gale** — The Storm Duelist | Fast, light hits | Cyclone Kick — a spinning advance that hits twice |
| **Lumen** — The Prism Sage | Ranged, tricky | Prism Bolt — a bolt of folded light, thrown far |

---

<sub>Entered on [make.fun](https://make.fun/?ref=vyqgkf3p&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
