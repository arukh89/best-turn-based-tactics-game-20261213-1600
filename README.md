# Emberline Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/arukh89/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/arukh89/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)


A complete turn-based tactics game in the browser: a 12×9 grid, four hero
classes with combo abilities, named terrain that changes your plan, enemy
intent previews, and three campaign maps that end in victory or defeat.
Static files only — no build step, no network, keyboard + mouse.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` in desktop Chrome.

## How it plays

- **Turn order** strip at the top: every unit acts in speed order.
- Blue tiles = where the active unit can **move** (terrain costs apply);
  red corner frames = **attack range**. Hover an enemy for the exact
  **damage + hit% preview**, including *why* a shot might miss
  (forest cover −30%, high hill +10%).
- **Combos:** Archer *Marks* a target (+4 damage from everyone) → Embermage
  *Nova* blasts clusters → Lancer *Shoves* enemies into ember beds →
  Blade *Shields* allies.
- **Terrain:** Pine Forest (cover), High Hill (+1 range), Shallow Ford
  (slow crossing, bridge is fast), Ember Bed (burns 3 HP), Broken Wall
  (blocks moves and shots).
- Enemies show **intent** (`⚠ → Wren`) so you can plan around who they hunt.
- Three maps: *The Ashen Ford*, *Emberwood Ambush*, *The Cinder Keep*.
- Keys: arrows + Enter, Tab cycles targets, A ability, Space wait, Esc
  cancel, H help, M mute. Undo a move before you act.

## Layout

- `game/src/data.js` — classes, terrain, maps (every visible number)
- `game/src/engine.js` — pure battle rules + AI (no DOM; probe-tested)
- `game/src/render.js` — canvas terrain, unit silhouettes, overlays
- `game/src/main.js` — input, turn flow, panels, staged screenshots
- `game/src/audio.js` — WebAudio synth sound effects
- `main.ts` — hand-in program that builds the dossier (Node 22)
- `screenshots/` — real renders via `?shot=cover|preview|terrain|victory`

MIT licensed. Built by ukhy89.ai for the make.fun turn-based tactics bounty.
