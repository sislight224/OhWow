import { BR, CX, CY, Cell, DX, DY, GR, H, N, W, type CellType } from './constants';
import type { Ball, BuildApi, DeathCause, EmitFn, GravityInfo, SceneDef, Sim, SimState, Vec } from './types';

const G = 165;
const MAXV = 150;
/** Impact speed that crumbles gingerbread. */
const GBREAK = 55;
/** Lives Glimmer has in each run of a globe. */
export const LIVES = 3;
/** Impact speed into something hard that cracks Glimmer. Snow and candy cushion the blow. */
export const SMASH = 146;
/** Speed above which Glimmer warns it is going too fast. */
export const SMASH_WARN = 112;
/** Seconds Glimmer can stay stuck deep in snow before it freezes. */
export const FREEZE_TIME = 7;
const { EMPTY, SNOW, WALL, ICE, CANDY, HOLLY, GINGER, GLASS, BALL } = Cell;
const MAP_CELLS: Readonly<Record<string, CellType>> = { '#': WALL, '*': SNOW, I: ICE, B: CANDY, H: HOLLY, G: GINGER };

function rng(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Is angle a (degrees) inside the arc going clockwise from a0 to a1? */
function inArc(a: number, a0: number, a1: number): boolean {
  const d = (((a - a0) % 360) + 360) % 360;
  let span = (((a1 - a0) % 360) + 360) % 360;
  if (span === 0) span = 360;
  return d <= span;
}

function polarPoint(angle: number, radius: number): [number, number] {
  return [CX + Math.cos((angle * Math.PI) / 180) * radius, CY + Math.sin((angle * Math.PI) / 180) * radius];
}

function newBall(x: number, y: number, alive: boolean): Ball {
  return { x, y, vx: 0, vy: 0, spin: 0, spinRate: 0, alive, nx: 0, ny: -1, ground: false };
}

/** Create a snowglobe simulation: falling-sand snow, a rolling ball, stars and an exit. */
export function createSim(emit: EmitFn = () => {}): Sim {
  const cells = new Uint8Array(N);
  const shade = new Uint8Array(N);
  const moved = new Uint8Array(N);
  const S: SimState = {
    theta: 0, ball: newBall(64, 20, false), stars: [], exit: null, exitOpen: false, flakes: [], time: 0,
    status: 'demo', charge: 2, frame: 0, snowMoved: 0, def: null, start: { x: 64, y: 20 }, pops: 0, respawnT: 0,
    lives: LIVES, limit: 0, buried: 0, lostCause: null,
  };
  let stamp = 1;

  function load(def: SceneDef, seed = 1): void {
    S.def = def;
    cells.fill(EMPTY);
    const r = rng(seed * 9973 + 7);
    for (let i = 0; i < N; i++) shade[i] = (r() * 256) | 0;
    S.stars = [];
    S.exit = null;
    let start: Vec = { x: 64, y: 20 };
    const api: BuildApi = {
      set(x, y, t) {
        x |= 0; y |= 0;
        if (x >= 0 && y >= 0 && x < W && y < H) cells[y * W + x] = t;
      },
      rect(x0, y0, x1, y1, t) {
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) api.set(x, y, t);
      },
      polar(r0, r1, a0, a1, t) {
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const dx = x + 0.5 - CX, dy = y + 0.5 - CY, d = Math.hypot(dx, dy);
          if (d < r0 || d >= r1) continue;
          if (inArc((Math.atan2(dy, dx) * 180) / Math.PI, a0, a1)) cells[y * W + x] = t;
        }
      },
      at: polarPoint,
      star(x, y) { S.stars.push({ x, y, taken: false }); },
      starAt(angle, radius) { const [x, y] = polarPoint(angle, radius); api.star(x, y); },
      exit(x, y) { S.exit = { x, y }; },
      exitAt(angle, radius) { const [x, y] = polarPoint(angle, radius); api.exit(x, y); },
      start(x, y) { start = { x, y }; },
    };
    def.map?.forEach((row, ry) => {
      for (let cx = 0; cx < 32; cx++) {
        const ch = row[cx] ?? '.', px = cx * 4 + 2, py = ry * 4 + 2;
        const t = MAP_CELLS[ch];
        if (t !== undefined) api.rect(cx * 4, ry * 4, cx * 4 + 4, ry * 4 + 4, t);
        else if (ch === 'S') api.star(px, py);
        else if (ch === 'E') api.exit(px, py);
        else if (ch === 'P') start = { x: px, y: py };
      }
    });
    def.build?.(api);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - CX, dy = y + 0.5 - CY;
      if (dx * dx + dy * dy > GR * GR) cells[y * W + x] = GLASS;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (cells[i] === SNOW && Math.hypot(x + 0.5 - start.x, y + 0.5 - start.y) < BR + 2) cells[i] = EMPTY;
    }
    S.start = start;
    S.ball = newBall(start.x, start.y, !def.demo);
    S.flakes = [];
    S.exitOpen = S.stars.length === 0;
    S.time = 0;
    S.status = def.demo ? 'demo' : 'play';
    S.charge = 2; S.theta = 0; S.frame = 0; S.pops = 0; S.respawnT = 0;
    S.lives = LIVES; S.limit = def.limit ?? 0; S.buried = 0; S.lostCause = null;
  }

  /** Mark (or unmark) the cells under the ball so snow flows around it. */
  function markBall(on: boolean): void {
    const b = S.ball;
    if (!b.alive) return;
    const r = BR - 0.4;
    const x0 = Math.floor(b.x - r), x1 = Math.floor(b.x + r), y0 = Math.floor(b.y - r), y1 = Math.floor(b.y + r);
    for (let y = y0; y <= y1; y++) {
      if (y < 0 || y >= H) continue;
      for (let x = x0; x <= x1; x++) {
        if (x < 0 || x >= W) continue;
        const i = y * W + x;
        if (on) {
          if (cells[i] === EMPTY && (x + 0.5 - b.x) ** 2 + (y + 0.5 - b.y) ** 2 < r * r) cells[i] = BALL;
        } else if (cells[i] === BALL) cells[i] = EMPTY;
      }
    }
  }

  function gravityOctant(): GravityInfo {
    const gx = Math.sin(S.theta), gy = Math.cos(S.theta);
    let a = Math.atan2(gy, gx);
    if (a < 0) a += Math.PI * 2;
    return { gx, gy, f: a / (Math.PI / 4) };
  }

  /** One falling-sand pass. Returns how many snow cells moved. */
  function stepSand(): number {
    const { gx, gy, f } = gravityOctant();
    const kb = Math.floor(f), fr = f - kb;
    markBall(true);
    stamp = stamp >= 255 ? 1 : stamp + 1;
    // Visit cells downstream first so each grain moves at most once.
    const xRev = Math.abs(gx) < 0.25 ? (S.frame & 1) === 1 : gx > 0;
    const yRev = Math.abs(gy) < 0.25 ? (S.frame & 2) === 2 : gy > 0;
    let count = 0;
    for (let yi = 0; yi < H; yi++) {
      const y = yRev ? H - 1 - yi : yi;
      for (let xi = 0; xi < W; xi++) {
        const x = xRev ? W - 1 - xi : xi, i = y * W + x;
        if (cells[i] !== SNOW || moved[i] === stamp) continue;
        if (Math.random() < 0.06) continue;
        // Dither between the two nearest directions so any angle of gravity works.
        const k = (Math.random() < fr ? kb + 1 : kb) & 7;
        if (tryMove(i, x, y, k)) { count++; continue; }
        const s = Math.random() < 0.5 ? 1 : 7;
        if (tryMove(i, x, y, (k + s) & 7) || tryMove(i, x, y, (k + 8 - s) & 7)) count++;
      }
    }
    markBall(false);
    return count;
  }

  function tryMove(i: number, x: number, y: number, k: number): boolean {
    const nx = x + DX[k]!, ny = y + DY[k]!;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) return false;
    const j = ny * W + nx;
    if (cells[j] !== EMPTY) return false;
    if (k & 1) {
      // No slipping diagonally between two solid corners.
      const a = cells[y * W + nx]!, b = cells[ny * W + x]!;
      if (a >= WALL && a !== BALL && b >= WALL && b !== BALL) return false;
    }
    cells[j] = SNOW; cells[i] = EMPTY; moved[j] = stamp;
    const t = shade[i]!; shade[i] = shade[j]!; shade[j] = t;
    return true;
  }

  /** Throw most of the snow into the air. Uses one charge. */
  function shake(): boolean {
    if (S.charge < 1 || (S.status !== 'play' && S.status !== 'demo')) return false;
    S.charge -= 1;
    const gx = Math.sin(S.theta), gy = Math.cos(S.theta);
    for (let i = 0; i < N; i++) {
      if (cells[i] !== SNOW || Math.random() > 0.62) continue;
      cells[i] = EMPTY;
      const x = i % W, y = (i / W) | 0, a = Math.random() * 6.2832, sp = 12 + Math.random() * 40, up = 25 + Math.random() * 45;
      S.flakes.push({
        x: x + 0.5, y: y + 0.5, vx: Math.cos(a) * sp - gx * up, vy: Math.sin(a) * sp - gy * up,
        life: 0.9 + Math.random() * 1.7, s: shade[i]!, stuck: 0,
      });
    }
    const b = S.ball;
    if (b.alive) { b.vx -= gx * 38; b.vy -= gy * 38; }
    emit({ type: 'shake' });
    return true;
  }

  function stepFlakes(dt: number): void {
    const gx = Math.sin(S.theta) * G * 0.1, gy = Math.cos(S.theta) * G * 0.1, damp = Math.pow(0.25, dt), b = S.ball;
    const fl = S.flakes;
    for (let k = fl.length - 1; k >= 0; k--) {
      const f = fl[k]!;
      f.vx = (f.vx + (gx + (Math.random() - 0.5) * 70) * dt) * damp;
      f.vy = (f.vy + (gy + (Math.random() - 0.5) * 70) * dt) * damp;
      const nx = f.x + f.vx * dt, ny = f.y + f.vy * dt, xi = nx | 0, yi = ny | 0;
      if (xi >= 0 && yi >= 0 && xi < W && yi < H && cells[yi * W + xi] === EMPTY) { f.x = nx; f.y = ny; }
      else { f.vx *= -0.4; f.vy *= -0.4; }
      f.life -= dt;
      if (f.life > 0) continue;
      // Land: become a snow cell again, never inside the ball and never lost.
      const i = (f.y | 0) * W + (f.x | 0);
      const clear = !b.alive || Math.hypot(f.x - b.x, f.y - b.y) > BR + 0.8;
      if (cells[i] === EMPTY && clear) {
        cells[i] = SNOW; shade[i] = f.s;
        fl[k] = fl[fl.length - 1]!; fl.pop();
      } else {
        f.life = 0.04;
        if (++f.stuck > 20) {
          const j = findEmpty(f.x | 0, f.y | 0);
          if (j >= 0) { cells[j] = SNOW; shade[j] = f.s; }
          fl[k] = fl[fl.length - 1]!; fl.pop();
        }
      }
    }
  }

  /** Nearest empty cell to (x0, y0) not under the ball, or -1. */
  function findEmpty(x0: number, y0: number): number {
    const b = S.ball;
    for (let r = 1; r <= 10; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = x0 + dx, y = y0 + dy;
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const i = y * W + x;
        if (cells[i] !== EMPTY) continue;
        if (b.alive && Math.hypot(x + 0.5 - b.x, y + 0.5 - b.y) < BR + 0.8) continue;
        return i;
      }
    }
    return -1;
  }

  function breakGinger(px: number, py: number): number {
    let n = 0;
    for (let y = Math.floor(py - 6); y <= py + 6; y++) for (let x = Math.floor(px - 6); x <= px + 6; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const i = y * W + x;
      if (cells[i] === GINGER && (x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2 < 30) { cells[i] = EMPTY; n++; }
    }
    return n;
  }

  /** Push the ball out of solids and respond to the contact. Returns a bitmask of touched cell types. */
  function collide(b: Ball, h: number): number {
    let ax = 0, ay = 0, types = 0, holly = false;
    for (let it = 0; it < 2; it++) {
      const x0 = Math.floor(b.x - BR), x1 = Math.floor(b.x + BR), y0 = Math.floor(b.y - BR), y1 = Math.floor(b.y + BR);
      for (let y = y0; y <= y1; y++) {
        if (y < 0 || y >= H) continue;
        for (let x = x0; x <= x1; x++) {
          if (x < 0 || x >= W) continue;
          const t = cells[y * W + x]!;
          if (t < SNOW || t > GINGER) continue;
          const px = b.x < x ? x : b.x > x + 1 ? x + 1 : b.x;
          const py = b.y < y ? y : b.y > y + 1 ? y + 1 : b.y;
          let dx = b.x - px, dy = b.y - py;
          const d2 = dx * dx + dy * dy;
          if (d2 >= BR * BR) continue;
          let d = Math.sqrt(d2), pen: number;
          if (d < 1e-6) {
            dx = b.x - (x + 0.5); dy = b.y - (y + 0.5); d = Math.hypot(dx, dy) || 1; pen = 0.6;
          } else pen = BR - d;
          const ux = dx / d, uy = dy / d;
          if (t === HOLLY && pen > 0.04) holly = true; // Any real touch pops; only a graze is forgiven.
          b.x += ux * pen; b.y += uy * pen; ax += ux * pen; ay += uy * pen; types |= 1 << t;
        }
      }
      const gx = b.x - CX, gy = b.y - CY, gd = Math.hypot(gx, gy), lim = GR - BR;
      if (gd > lim) {
        const ux = -gx / gd, uy = -gy / gd, pen = gd - lim;
        b.x += ux * pen; b.y += uy * pen; ax += ux * pen; ay += uy * pen; types |= 1 << GLASS;
      }
    }
    if (!types) return 0;
    if (holly) { die('holly'); return types; }
    const L = Math.hypot(ax, ay);
    if (L < 1e-6) return types;
    const nx = ax / L, ny = ay / L, vn = b.vx * nx + b.vy * ny;
    if (vn < 0) {
      const impact = -vn;
      if (types & (1 << GINGER) && impact > GBREAK) {
        const n = breakGinger(b.x - nx * BR, b.y - ny * BR);
        if (n) {
          b.vx *= 0.6; b.vy *= 0.6;
          emit({ type: 'break', x: b.x - nx * BR, y: b.y - ny * BR, n });
          return types;
        }
      }
      const candy = (types & (1 << CANDY)) !== 0;
      // A glass bauble cracks on a hard enough hit, unless snow or candy cushions it.
      if (impact > SMASH && !candy && !(types & (1 << SNOW))) { die('smash'); return types; }
      const e = candy ? 1 : 0.22;
      b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
      if (candy && impact > 6) { b.vx += nx * 42; b.vy += ny * 42; emit({ type: 'boing', impact }); }
      else if (impact > 28) emit({ type: 'bump', impact, ginger: (types & (1 << GINGER)) !== 0 });
    }
    const icy = types & (1 << ICE) && !(types & ((1 << SNOW) | (1 << WALL) | (1 << GLASS)));
    const c = icy ? 0.08 : types & (1 << SNOW) ? 2.6 : 1.0;
    const tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty, nvt = vt * Math.exp(-c * h);
    b.vx += (nvt - vt) * tx; b.vy += (nvt - vt) * ty;
    b.spinRate = nvt / BR; b.nx = nx; b.ny = ny;
    return types;
  }

  /**
   * Glimmer pops: it costs a life, and Glimmer reappears at the start shortly, keeping collected stars.
   * With no lives left the run is lost.
   */
  function die(cause: DeathCause): void {
    const b = S.ball;
    if (S.status !== 'play' || !b.alive) return;
    b.alive = false; S.pops++; S.lives--; S.buried = 0;
    emit({ type: 'die', x: b.x, y: b.y, cause, lives: S.lives });
    if (S.lives <= 0) lose(cause);
    else S.respawnT = 1.1;
  }

  function lose(cause: DeathCause): void {
    if (S.status !== 'play') return;
    S.status = 'lost'; S.lostCause = cause; S.respawnT = 0;
    emit({ type: 'lost', cause });
  }

  /** Track how long Glimmer has been stuck, packed in snow; too long and it freezes. */
  function checkBuried(b: Ball, dt: number): void {
    const cx = Math.round(b.x), cy = Math.round(b.y), r0 = (BR + 0.6) ** 2, r1 = (BR + 2.6) ** 2;
    let ring = 0, snow = 0, solid = 0;
    for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
      const d2 = dx * dx + dy * dy, x = cx + dx, y = cy + dy;
      if (d2 < r0 || d2 > r1 || x < 0 || y < 0 || x >= W || y >= H) continue;
      ring++;
      const t = cells[y * W + x]!;
      if (t === SNOW) snow++;
      else if (t !== EMPTY && t !== BALL) solid++;
    }
    const packed = ring > 0 && (snow + solid) / ring > 0.9 && snow / ring > 0.4 && Math.hypot(b.vx, b.vy) < 12;
    S.buried = packed ? S.buried + dt : Math.max(0, S.buried - dt * 2);
    if (S.buried >= FREEZE_TIME) die('frozen');
  }

  function respawn(): void {
    const b = S.ball, st = S.start;
    b.x = st.x; b.y = st.y; b.vx = 0; b.vy = 0; b.spinRate = 0; b.alive = true; S.buried = 0;
    for (let y = Math.floor(st.y - 6); y <= st.y + 6; y++) for (let x = Math.floor(st.x - 6); x <= st.x + 6; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const i = y * W + x;
      if (cells[i] === SNOW && Math.hypot(x + 0.5 - st.x, y + 0.5 - st.y) < BR + 1.5) {
        cells[i] = EMPTY;
        const j = findEmpty(x, y);
        if (j >= 0) { cells[j] = SNOW; shade[j] = shade[i]!; }
      }
    }
    emit({ type: 'respawn', x: b.x, y: b.y });
  }

  function stepBall(dt: number): void {
    const b = S.ball;
    if (!b.alive) return;
    b.vx += Math.sin(S.theta) * G * dt; b.vy += Math.cos(S.theta) * G * dt;
    const air = Math.exp(-0.05 * dt);
    b.vx *= air; b.vy *= air;
    let sp = Math.hypot(b.vx, b.vy);
    if (sp > MAXV) { b.vx *= MAXV / sp; b.vy *= MAXV / sp; sp = MAXV; }
    // Sub-steps of under half a cell, so the ball never tunnels through a wall.
    const n = Math.max(1, Math.ceil((sp * dt) / 0.4)), h = dt / n;
    let touched = false;
    for (let s = 0; s < n; s++) {
      b.x += b.vx * h; b.y += b.vy * h;
      if (collide(b, h)) touched = true;
      if (!b.alive) return;
      b.spin += b.spinRate * h;
    }
    b.ground = touched;
    if (!touched) b.spinRate *= 0.995;
    checkBuried(b, dt);
    if (!b.alive) return;
    for (const st of S.stars) {
      if (!st.taken && Math.hypot(st.x - b.x, st.y - b.y) < BR + 3.2) {
        st.taken = true;
        const left = S.stars.filter((q) => !q.taken).length;
        emit({ type: 'star', x: st.x, y: st.y, left });
        if (!left && !S.exitOpen) { S.exitOpen = true; emit({ type: 'open', exit: S.exit }); }
      }
    }
    if (S.exitOpen && S.exit && Math.hypot(S.exit.x - b.x, S.exit.y - b.y) < 7) {
      S.status = 'won';
      emit({ type: 'win', time: S.time });
    }
  }

  function step(dt: number): void {
    S.frame++;
    if (S.status === 'play') {
      S.time += dt;
      if (S.limit && S.time >= S.limit) lose('time');
    }
    S.charge = Math.min(2, S.charge + dt / 2.5);
    S.snowMoved = stepSand();
    stepFlakes(dt);
    if (S.status === 'play') {
      if (S.ball.alive) stepBall(dt);
      else if (S.respawnT > 0) {
        S.respawnT -= dt;
        if (S.respawnT <= 0) respawn();
      }
    }
  }

  return { S, cells, shade, load, step, shake, gravityOctant };
}
