import type { CellType } from './constants';

export interface Vec {
  x: number;
  y: number;
}

export interface Ball extends Vec {
  vx: number;
  vy: number;
  /** Rolling angle, radians. */
  spin: number;
  spinRate: number;
  alive: boolean;
  /** Last contact normal. */
  nx: number;
  ny: number;
  ground: boolean;
}

export interface Star extends Vec {
  taken: boolean;
}

/** A snow grain thrown into the air by a shake. */
export interface Flake extends Vec {
  vx: number;
  vy: number;
  life: number;
  /** Shade of the grain, kept so it looks the same when it lands. */
  s: number;
  stuck: number;
}

export type Status = 'demo' | 'play' | 'won' | 'lost';

/** What popped Glimmer, or ended the run. */
export type DeathCause = 'holly' | 'smash' | 'frozen' | 'time';

/** Drawing tools a level's build function receives. Angles are degrees, clockwise from +x. */
export interface BuildApi {
  set(x: number, y: number, t: CellType): void;
  rect(x0: number, y0: number, x1: number, y1: number, t: CellType): void;
  /** Fill the ring section between radii r0..r1 and angles a0..a1. */
  polar(r0: number, r1: number, a0: number, a1: number, t: CellType): void;
  at(angle: number, radius: number): [number, number];
  star(x: number, y: number): void;
  starAt(angle: number, radius: number): void;
  exit(x: number, y: number): void;
  exitAt(angle: number, radius: number): void;
  start(x: number, y: number): void;
}

/**
 * A scene: an optional 32x32 character map (each character is a 4x4 block of cells)
 * plus an optional build function that draws on top of it.
 * Map characters: # wall, * snow, I ice, B candy, H holly, G gingerbread,
 * S star, E exit wreath, P start, anything else empty.
 */
export interface SceneDef {
  map?: readonly string[];
  build?: (api: BuildApi) => void;
  /** A decorative scene with no ball (the title screen). */
  demo?: boolean;
  /** Seconds allowed before the run ends; no limit if absent. */
  limit?: number;
}

export interface Level extends SceneDef {
  name: string;
  /** Seconds for a three-snowflake rating. */
  par: number;
  hint: string;
  touchHint?: string;
  /** What Rose and Ivy say as the globe starts, and Glimmer's opening line (with an optional face). */
  talk?: { rose: string; ivy: string; glimmer: string; mood?: string };
}

export type SimEvent =
  | { type: 'star'; x: number; y: number; left: number }
  | { type: 'open'; exit: Vec | null }
  | { type: 'win'; time: number }
  | { type: 'die'; x: number; y: number; cause: DeathCause; lives: number }
  | { type: 'lost'; cause: DeathCause }
  | { type: 'respawn'; x: number; y: number }
  | { type: 'bump'; impact: number; ginger: boolean }
  | { type: 'boing'; impact: number }
  | { type: 'break'; x: number; y: number; n: number }
  | { type: 'shake' };

export type EmitFn = (e: SimEvent) => void;

export interface SimState {
  /** Globe rotation, radians. Gravity in globe space is (sin θ, cos θ). */
  theta: number;
  ball: Ball;
  stars: Star[];
  exit: Vec | null;
  exitOpen: boolean;
  flakes: Flake[];
  time: number;
  status: Status;
  /** Shake charges, 0..2, refilling over time. */
  charge: number;
  frame: number;
  /** Snow cells that moved in the last step (drives the hiss sound). */
  snowMoved: number;
  def: SceneDef | null;
  start: Vec;
  pops: number;
  /** Seconds until Glimmer reappears after a pop, 0 when alive. */
  respawnT: number;
  /** Lives left in this run; at 0 the run is lost. */
  lives: number;
  /** Seconds allowed for the run, 0 for none. */
  limit: number;
  /** Seconds Glimmer has been stuck deep in snow; it freezes at FREEZE_TIME. */
  buried: number;
  /** Why the run was lost, once it is. */
  lostCause: DeathCause | null;
}

export interface GravityInfo {
  gx: number;
  gy: number;
  /** Gravity angle in eighths of a turn, 0..8. */
  f: number;
}

export interface Sim {
  readonly S: SimState;
  readonly cells: Uint8Array;
  readonly shade: Uint8Array;
  load(def: SceneDef, seed?: number): void;
  step(dt: number): void;
  shake(): boolean;
  gravityOctant(): GravityInfo;
}
