# Glimmer: a snowglobe adventure

A Christmas physics puzzle game. Turn the snowglobe to change gravity, roll Glimmer through falling-sand snow, collect the stars, then roll into the wreath.

## Develop

```sh
npm install
npm run build          # bundle src/ into dist/game.js
npm run watch          # rebuild on save
npm run typecheck      # strict tsc, no output
npm run check          # typecheck + build
npm run check:levels   # bot plays every level and reports what it reached
```

Open `index.html` in a browser after building. `dist/game.js` is the only script the page loads.

`npm run check:levels -- 2,6 30 120 0.4` checks globes 3 and 7 (zero-based indexes) with 30 runs of 120 seconds each, turning at 40% speed.

## Layout

| Path | What it holds |
|---|---|
| `index.html` | Markup and styles |
| `src/core/` | The simulation (snow, ball, stars, exit). No DOM, so it also runs in Node |
| `src/levels.ts` | The eight globes and the title scene |
| `src/game/render.ts` | Canvas drawing |
| `src/game/audio.ts` | Synthesised music and sound effects |
| `src/game/storage.ts` | Saved progress and sound settings (localStorage) |
| `src/game/main.ts` | Game flow, input and the main loop |
| `scripts/check-levels.ts` | The solvability bot |

## Making a level

A level is a 32x32 character map, a `build` function, or both (see `SceneDef` in `src/core/types.ts`). Each map character is a 4x4 block of cells: `#` wall, `*` snow, `I` ice, `B` candy cane, `H` holly, `G` gingerbread, `S` star, `E` wreath, `P` start. Run `npm run check:levels` afterwards to make sure every star and the wreath can be reached.
