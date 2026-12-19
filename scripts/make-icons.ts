// Draws the globe icons for the menu and the end-of-globe cards from each level's real layout,
// in the same frame as the hand-drawn icons for globes 1 to 8 (which this leaves alone).
//
// Usage: npm run icons            (writes assets/globe-9.svg onwards)

import { writeFileSync } from 'node:fs';
import { Cell, H, W } from '../src/core/constants';
import { createSim } from '../src/core/sim';
import { CHAPTERS, LEVELS } from '../src/levels';

/** The first globe drawn here; earlier ones are hand-drawn. */
const FIRST = 8;
/** Icon pixels per globe cell: the glass is radius 26 in the icon and 63 in the globe. */
const K = 26 / 63;
const BLOCK = 4;

const COLORS: Partial<Record<number, string>> = {
  [Cell.SNOW]: '#eef6ff', [Cell.WALL]: '#3a4f7c', [Cell.ICE]: '#9ad8f0',
  [Cell.CANDY]: '#ee4a5c', [Cell.HOLLY]: '#1f7a46', [Cell.GINGER]: '#b8692f',
};
/** Sky colours, centre then edge, by chapter. */
const SKIES: readonly (readonly [string, string])[] = [
  ['#41969b', '#122343'], ['#3f8f6a', '#0f2a2a'], ['#c0527a', '#2a1036'], ['#c98a3c', '#3a1a10'], ['#6a5bc4', '#120f33'],
];

const n = (v: number): string => String(Math.round(v * 100) / 100);
const ix = (x: number): number => 32 + (x - 64) * K;
const iy = (y: number): number => 30 + (y - 64) * K;

function starPath(x: number, y: number, r: number): string {
  let d = '';
  for (let k = 0; k < 10; k++) {
    const a = (k * Math.PI) / 5 - Math.PI / 2, rr = k & 1 ? r * 0.45 : r;
    d += (k ? 'L' : 'M') + n(x + Math.cos(a) * rr) + ' ' + n(y + Math.sin(a) * rr);
  }
  return d + 'Z';
}

for (let i = FIRST; i < LEVELS.length; i++) {
  const level = LEVELS[i]!;
  const sim = createSim();
  sim.load(level, i + 1);
  // Let the snow settle, as it does in the first moments of play.
  for (let f = 0; f < 240; f++) sim.step(1 / 60);
  const chapter = CHAPTERS.findIndex((c) => i >= c.first && i < c.first + c.count);
  const [sky0, sky1] = SKIES[Math.max(0, chapter)]!;

  // Each 4 x 4 block of cells takes its most common material, if enough of it is filled.
  const blocks: number[][] = [];
  for (let by = 0; by < H / BLOCK; by++) {
    const row: number[] = [];
    for (let bx = 0; bx < W / BLOCK; bx++) {
      const count = new Map<number, number>();
      for (let y = by * BLOCK; y < (by + 1) * BLOCK; y++) {
        for (let x = bx * BLOCK; x < (bx + 1) * BLOCK; x++) {
          const t = sim.cells[y * W + x]!;
          if (COLORS[t]) count.set(t, (count.get(t) ?? 0) + 1);
        }
      }
      let best = Cell.EMPTY as number, most = 4;
      for (const [t, c] of count) if (c > most) { best = t; most = c; }
      row.push(best);
    }
    blocks.push(row);
  }
  // Runs of the same material along each row become one rectangle.
  const byColor = new Map<string, string>();
  const s = BLOCK * K;
  blocks.forEach((row, by) => {
    for (let bx = 0; bx < row.length;) {
      const t = row[bx]!;
      let end = bx + 1;
      while (end < row.length && row[end] === t) end++;
      if (t !== Cell.EMPTY) {
        const c = COLORS[t]!;
        byColor.set(c, (byColor.get(c) ?? '') + `M${n(ix(bx * BLOCK))} ${n(iy(by * BLOCK))}h${n((end - bx) * s + 0.05)}v${n(s + 0.05)}h${n(-(end - bx) * s - 0.05)}Z`);
      }
      bx = end;
    }
  });
  const shapes = [...byColor].map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join('');
  const stars = sim.S.stars.map((st) => starPath(ix(st.x), iy(st.y), 2.6)).join('');
  const exit = sim.S.exit;
  const wreath = exit
    ? `<circle cx="${n(ix(exit.x))}" cy="${n(iy(exit.y))}" r="2.3" fill="none" stroke="#2f9a5e" stroke-width="1.6"/><circle cx="${n(ix(exit.x))}" cy="${n(iy(exit.y) + 2.2)}" r=".8" fill="#e23a44"/>`
    : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" stroke-linecap="round" stroke-linejoin="round">
<defs><linearGradient id="gold" x2="0" y2="1"><stop stop-color="#fff2aa"/><stop offset="1" stop-color="#e59930"/></linearGradient><radialGradient id="sky" cy=".8" r=".8"><stop stop-color="${sky0}"/><stop offset="1" stop-color="${sky1}"/></radialGradient><clipPath id="glass"><circle cx="32" cy="30" r="26"/></clipPath></defs>
<circle cx="32" cy="30" r="27" fill="url(#sky)" stroke="#bdebf6" stroke-width="2"/>
<g clip-path="url(#glass)">${shapes}${wreath}<path fill="#ffd34d" stroke="#fff2b0" stroke-width=".5" d="${stars}"/>
<path fill="none" stroke="white" opacity=".7" stroke-width="3" d="M11 24Q14 14 23 11"/></g>
<path fill="#8c3840" stroke="url(#gold)" stroke-width="3" d="M15 51H49L53 59H11Z"/></svg>
`;
  writeFileSync(`assets/globe-${i + 1}.svg`, svg);
}
console.log(`Drew globes ${FIRST + 1} to ${LEVELS.length}.`);
