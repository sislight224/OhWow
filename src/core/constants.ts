/** Grid size in cells. The globe is a circle inscribed in this square. */
export const W = 128;
export const H = 128;
export const N = W * H;
/** Globe centre and inner glass radius, in cells. */
export const CX = 64;
export const CY = 64;
export const GR = 63;
/** Glimmer's radius, in cells. */
export const BR = 3.4;

/** The eight neighbour directions, indexed clockwise from +x (y points down). */
export const DX: readonly number[] = [1, 1, 0, -1, -1, -1, 0, 1];
export const DY: readonly number[] = [0, 1, 1, 1, 0, -1, -1, -1];

export const Cell = {
  EMPTY: 0,
  SNOW: 1,
  WALL: 2,
  ICE: 3,
  CANDY: 4,
  HOLLY: 5,
  GINGER: 6,
  /** Outside the globe. */
  GLASS: 7,
  /** Temporary marker for cells under Glimmer while snow moves. */
  BALL: 8,
} as const;

export type CellType = (typeof Cell)[keyof typeof Cell];
