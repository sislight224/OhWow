// Drawing helpers shared by the level chapters. Coordinates are globe cells: the globe is 128 x 128,
// centred on (64, 64) with radius 63. Angles are degrees, clockwise from +x, so 90 is the bottom and -90 the top.

import { Cell, type CellType } from '../core/constants';
import type { BuildApi } from '../core/types';

export const { EMPTY, SNOW, WALL, ICE, CANDY, HOLLY, GINGER } = Cell;

type Gap = readonly [from: number, to: number];

/** A ring of t between radii r0 and r1, left open across each gap's angles. */
export function ring(a: BuildApi, r0: number, r1: number, t: CellType, ...gaps: Gap[]): void {
  a.polar(r0, r1, 0, 360, t);
  for (const [g0, g1] of gaps) a.polar(r0, r1, g0, g1, EMPTY);
}

/** A filled disc. */
export function disc(a: BuildApi, x: number, y: number, r: number, t: CellType): void {
  for (let yy = Math.floor(y - r); yy <= y + r; yy++) {
    for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
      if ((xx + 0.5 - x) ** 2 + (yy + 0.5 - y) ** 2 < r * r) a.set(xx, yy, t);
    }
  }
}

/** A thick straight stroke from (x0, y0) to (x1, y1). */
export function line(a: BuildApi, x0: number, y0: number, x1: number, y1: number, w: number, t: CellType): void {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
  for (let k = 0; k <= n; k++) disc(a, x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, w / 2, t);
}

/** A block of w x h cells centred on a point given by angle and radius. */
export function blockAt(a: BuildApi, angle: number, radius: number, w: number, h: number, t: CellType): void {
  const [x, y] = a.at(angle, radius);
  a.rect(Math.round(x - w / 2), Math.round(y - h / 2), Math.round(x + w / 2), Math.round(y + h / 2), t);
}

/** n stars evenly around a circle, the first at the offset angle. */
export function starRing(a: BuildApi, n: number, r: number, offset = 0): void {
  for (let k = 0; k < n; k++) a.starAt(offset + (k * 360) / n, r);
}

/** n bars from radius r0 out to r1, each w degrees wide, like the spokes of a wheel. */
export function spokes(a: BuildApi, n: number, r0: number, r1: number, w: number, t: CellType, offset = 0): void {
  for (let k = 0; k < n; k++) {
    const c = offset + (k * 360) / n;
    a.polar(r0, r1, c - w / 2, c + w / 2, t);
  }
}

/** A fir tree: a triangle h cells tall with its tip at (cx, top), on a short trunk. */
export function tree(a: BuildApi, cx: number, top: number, h: number, t: CellType, trunk: CellType = t): void {
  for (let y = 0; y < h; y++) {
    const half = 1 + y * 0.55;
    a.rect(Math.round(cx - half), top + y, Math.round(cx + half), top + y + 1, t);
  }
  a.rect(cx - 2, top + h, cx + 2, top + h + 5, trunk);
}

/** A little house: walls of t with a door gap at the bottom, a roof of roof, and a window gap. */
export function house(a: BuildApi, x: number, y: number, w: number, h: number, t: CellType, roof: CellType, door = true): void {
  a.rect(x, y, x + w, y + 3, t);
  a.rect(x, y + h - 3, x + w, y + h, t);
  a.rect(x, y, x + 3, y + h, t);
  a.rect(x + w - 3, y, x + w, y + h, t);
  if (door) a.rect(x + w / 2 - 5, y + h - 3, x + w / 2 + 5, y + h, EMPTY);
  // The roof: widest just above the walls, narrowing to a peak.
  for (let k = 0; k < w / 2; k++) {
    const ry = y - 1 - Math.floor(k * 0.6);
    a.rect(x + k, ry, x + w - k, ry + 1, roof);
  }
}
