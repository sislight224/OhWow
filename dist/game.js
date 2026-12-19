"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // src/core/constants.ts
  var W = 128;
  var H = 128;
  var N = W * H;
  var CX = 64;
  var CY = 64;
  var GR = 63;
  var BR = 3.4;
  var DX = [1, 1, 0, -1, -1, -1, 0, 1];
  var DY = [0, 1, 1, 1, 0, -1, -1, -1];
  var Cell = {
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
    BALL: 8
  };

  // src/core/sim.ts
  var G = 165;
  var MAXV = 150;
  var GBREAK = 55;
  var { EMPTY, SNOW, WALL, ICE, CANDY, HOLLY, GINGER, GLASS, BALL } = Cell;
  var MAP_CELLS = { "#": WALL, "*": SNOW, I: ICE, B: CANDY, H: HOLLY, G: GINGER };
  function rng(seed) {
    return () => {
      seed = seed + 1831565813 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function inArc(a, a0, a1) {
    const d = ((a - a0) % 360 + 360) % 360;
    let span = ((a1 - a0) % 360 + 360) % 360;
    if (span === 0) span = 360;
    return d <= span;
  }
  function polarPoint(angle, radius) {
    return [CX + Math.cos(angle * Math.PI / 180) * radius, CY + Math.sin(angle * Math.PI / 180) * radius];
  }
  function newBall(x, y, alive) {
    return { x, y, vx: 0, vy: 0, spin: 0, spinRate: 0, alive, nx: 0, ny: -1, ground: false };
  }
  function createSim(emit = () => {
  }) {
    const cells = new Uint8Array(N);
    const shade = new Uint8Array(N);
    const moved = new Uint8Array(N);
    const S = {
      theta: 0,
      ball: newBall(64, 20, false),
      stars: [],
      exit: null,
      exitOpen: false,
      flakes: [],
      time: 0,
      status: "demo",
      charge: 2,
      frame: 0,
      snowMoved: 0,
      def: null,
      start: { x: 64, y: 20 },
      pops: 0,
      respawnT: 0
    };
    let stamp = 1;
    function load(def, seed = 1) {
      S.def = def;
      cells.fill(EMPTY);
      const r = rng(seed * 9973 + 7);
      for (let i = 0; i < N; i++) shade[i] = r() * 256 | 0;
      S.stars = [];
      S.exit = null;
      let start = { x: 64, y: 20 };
      const api = {
        set(x, y, t) {
          x |= 0;
          y |= 0;
          if (x >= 0 && y >= 0 && x < W && y < H) cells[y * W + x] = t;
        },
        rect(x0, y0, x1, y1, t) {
          for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) api.set(x, y, t);
        },
        polar(r0, r1, a0, a1, t) {
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const dx = x + 0.5 - CX, dy = y + 0.5 - CY, d = Math.hypot(dx, dy);
            if (d < r0 || d >= r1) continue;
            if (inArc(Math.atan2(dy, dx) * 180 / Math.PI, a0, a1)) cells[y * W + x] = t;
          }
        },
        at: polarPoint,
        star(x, y) {
          S.stars.push({ x, y, taken: false });
        },
        starAt(angle, radius) {
          const [x, y] = polarPoint(angle, radius);
          api.star(x, y);
        },
        exit(x, y) {
          S.exit = { x, y };
        },
        exitAt(angle, radius) {
          const [x, y] = polarPoint(angle, radius);
          api.exit(x, y);
        },
        start(x, y) {
          start = { x, y };
        }
      };
      def.map?.forEach((row, ry) => {
        for (let cx = 0; cx < 32; cx++) {
          const ch = row[cx] ?? ".", px2 = cx * 4 + 2, py = ry * 4 + 2;
          const t = MAP_CELLS[ch];
          if (t !== void 0) api.rect(cx * 4, ry * 4, cx * 4 + 4, ry * 4 + 4, t);
          else if (ch === "S") api.star(px2, py);
          else if (ch === "E") api.exit(px2, py);
          else if (ch === "P") start = { x: px2, y: py };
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
      S.status = def.demo ? "demo" : "play";
      S.charge = 2;
      S.theta = 0;
      S.frame = 0;
      S.pops = 0;
      S.respawnT = 0;
    }
    function markBall(on) {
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
    function gravityOctant() {
      const gx = Math.sin(S.theta), gy = Math.cos(S.theta);
      let a = Math.atan2(gy, gx);
      if (a < 0) a += Math.PI * 2;
      return { gx, gy, f: a / (Math.PI / 4) };
    }
    function stepSand() {
      const { gx, gy, f } = gravityOctant();
      const kb = Math.floor(f), fr = f - kb;
      markBall(true);
      stamp = stamp >= 255 ? 1 : stamp + 1;
      const xRev = Math.abs(gx) < 0.25 ? (S.frame & 1) === 1 : gx > 0;
      const yRev = Math.abs(gy) < 0.25 ? (S.frame & 2) === 2 : gy > 0;
      let count = 0;
      for (let yi = 0; yi < H; yi++) {
        const y = yRev ? H - 1 - yi : yi;
        for (let xi = 0; xi < W; xi++) {
          const x = xRev ? W - 1 - xi : xi, i = y * W + x;
          if (cells[i] !== SNOW || moved[i] === stamp) continue;
          if (Math.random() < 0.06) continue;
          const k = (Math.random() < fr ? kb + 1 : kb) & 7;
          if (tryMove(i, x, y, k)) {
            count++;
            continue;
          }
          const s = Math.random() < 0.5 ? 1 : 7;
          if (tryMove(i, x, y, k + s & 7) || tryMove(i, x, y, k + 8 - s & 7)) count++;
        }
      }
      markBall(false);
      return count;
    }
    function tryMove(i, x, y, k) {
      const nx = x + DX[k], ny = y + DY[k];
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) return false;
      const j = ny * W + nx;
      if (cells[j] !== EMPTY) return false;
      if (k & 1) {
        const a = cells[y * W + nx], b = cells[ny * W + x];
        if (a >= WALL && a !== BALL && b >= WALL && b !== BALL) return false;
      }
      cells[j] = SNOW;
      cells[i] = EMPTY;
      moved[j] = stamp;
      const t = shade[i];
      shade[i] = shade[j];
      shade[j] = t;
      return true;
    }
    function shake() {
      if (S.charge < 1 || S.status !== "play" && S.status !== "demo") return false;
      S.charge -= 1;
      const gx = Math.sin(S.theta), gy = Math.cos(S.theta);
      for (let i = 0; i < N; i++) {
        if (cells[i] !== SNOW || Math.random() > 0.62) continue;
        cells[i] = EMPTY;
        const x = i % W, y = i / W | 0, a = Math.random() * 6.2832, sp = 12 + Math.random() * 40, up = 25 + Math.random() * 45;
        S.flakes.push({
          x: x + 0.5,
          y: y + 0.5,
          vx: Math.cos(a) * sp - gx * up,
          vy: Math.sin(a) * sp - gy * up,
          life: 0.9 + Math.random() * 1.7,
          s: shade[i],
          stuck: 0
        });
      }
      const b = S.ball;
      if (b.alive) {
        b.vx -= gx * 38;
        b.vy -= gy * 38;
      }
      emit({ type: "shake" });
      return true;
    }
    function stepFlakes(dt) {
      const gx = Math.sin(S.theta) * G * 0.1, gy = Math.cos(S.theta) * G * 0.1, damp = Math.pow(0.25, dt), b = S.ball;
      const fl = S.flakes;
      for (let k = fl.length - 1; k >= 0; k--) {
        const f = fl[k];
        f.vx = (f.vx + (gx + (Math.random() - 0.5) * 70) * dt) * damp;
        f.vy = (f.vy + (gy + (Math.random() - 0.5) * 70) * dt) * damp;
        const nx = f.x + f.vx * dt, ny = f.y + f.vy * dt, xi = nx | 0, yi = ny | 0;
        if (xi >= 0 && yi >= 0 && xi < W && yi < H && cells[yi * W + xi] === EMPTY) {
          f.x = nx;
          f.y = ny;
        } else {
          f.vx *= -0.4;
          f.vy *= -0.4;
        }
        f.life -= dt;
        if (f.life > 0) continue;
        const i = (f.y | 0) * W + (f.x | 0);
        const clear = !b.alive || Math.hypot(f.x - b.x, f.y - b.y) > BR + 0.8;
        if (cells[i] === EMPTY && clear) {
          cells[i] = SNOW;
          shade[i] = f.s;
          fl[k] = fl[fl.length - 1];
          fl.pop();
        } else {
          f.life = 0.04;
          if (++f.stuck > 20) {
            const j = findEmpty(f.x | 0, f.y | 0);
            if (j >= 0) {
              cells[j] = SNOW;
              shade[j] = f.s;
            }
            fl[k] = fl[fl.length - 1];
            fl.pop();
          }
        }
      }
    }
    function findEmpty(x0, y0) {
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
    function breakGinger(px2, py) {
      let n = 0;
      for (let y = Math.floor(py - 6); y <= py + 6; y++) for (let x = Math.floor(px2 - 6); x <= px2 + 6; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const i = y * W + x;
        if (cells[i] === GINGER && (x + 0.5 - px2) ** 2 + (y + 0.5 - py) ** 2 < 30) {
          cells[i] = EMPTY;
          n++;
        }
      }
      return n;
    }
    function collide(b, h) {
      let ax = 0, ay = 0, types = 0, holly = false;
      for (let it = 0; it < 2; it++) {
        const x0 = Math.floor(b.x - BR), x1 = Math.floor(b.x + BR), y0 = Math.floor(b.y - BR), y1 = Math.floor(b.y + BR);
        for (let y = y0; y <= y1; y++) {
          if (y < 0 || y >= H) continue;
          for (let x = x0; x <= x1; x++) {
            if (x < 0 || x >= W) continue;
            const t = cells[y * W + x];
            if (t < SNOW || t > GINGER) continue;
            const px2 = b.x < x ? x : b.x > x + 1 ? x + 1 : b.x;
            const py = b.y < y ? y : b.y > y + 1 ? y + 1 : b.y;
            let dx = b.x - px2, dy = b.y - py;
            const d2 = dx * dx + dy * dy;
            if (d2 >= BR * BR) continue;
            let d = Math.sqrt(d2), pen;
            if (d < 1e-6) {
              dx = b.x - (x + 0.5);
              dy = b.y - (y + 0.5);
              d = Math.hypot(dx, dy) || 1;
              pen = 0.6;
            } else pen = BR - d;
            const ux = dx / d, uy = dy / d;
            if (t === HOLLY && pen > 0.25) holly = true;
            b.x += ux * pen;
            b.y += uy * pen;
            ax += ux * pen;
            ay += uy * pen;
            types |= 1 << t;
          }
        }
        const gx = b.x - CX, gy = b.y - CY, gd = Math.hypot(gx, gy), lim = GR - BR;
        if (gd > lim) {
          const ux = -gx / gd, uy = -gy / gd, pen = gd - lim;
          b.x += ux * pen;
          b.y += uy * pen;
          ax += ux * pen;
          ay += uy * pen;
          types |= 1 << GLASS;
        }
      }
      if (!types) return 0;
      if (holly) {
        die();
        return types;
      }
      const L = Math.hypot(ax, ay);
      if (L < 1e-6) return types;
      const nx = ax / L, ny = ay / L, vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        const impact = -vn;
        if (types & 1 << GINGER && impact > GBREAK) {
          const n = breakGinger(b.x - nx * BR, b.y - ny * BR);
          if (n) {
            b.vx *= 0.6;
            b.vy *= 0.6;
            emit({ type: "break", x: b.x - nx * BR, y: b.y - ny * BR, n });
            return types;
          }
        }
        const candy = (types & 1 << CANDY) !== 0;
        const e = candy ? 1 : 0.22;
        b.vx -= (1 + e) * vn * nx;
        b.vy -= (1 + e) * vn * ny;
        if (candy && impact > 6) {
          b.vx += nx * 42;
          b.vy += ny * 42;
          emit({ type: "boing", impact });
        } else if (impact > 28) emit({ type: "bump", impact, ginger: (types & 1 << GINGER) !== 0 });
      }
      const icy = types & 1 << ICE && !(types & (1 << SNOW | 1 << WALL | 1 << GLASS));
      const c = icy ? 0.08 : types & 1 << SNOW ? 2.6 : 1;
      const tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty, nvt = vt * Math.exp(-c * h);
      b.vx += (nvt - vt) * tx;
      b.vy += (nvt - vt) * ty;
      b.spinRate = nvt / BR;
      b.nx = nx;
      b.ny = ny;
      return types;
    }
    function die() {
      const b = S.ball;
      if (S.status !== "play" || !b.alive) return;
      b.alive = false;
      S.respawnT = 1.1;
      S.pops++;
      emit({ type: "die", x: b.x, y: b.y });
    }
    function respawn() {
      const b = S.ball, st = S.start;
      b.x = st.x;
      b.y = st.y;
      b.vx = 0;
      b.vy = 0;
      b.spinRate = 0;
      b.alive = true;
      for (let y = Math.floor(st.y - 6); y <= st.y + 6; y++) for (let x = Math.floor(st.x - 6); x <= st.x + 6; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const i = y * W + x;
        if (cells[i] === SNOW && Math.hypot(x + 0.5 - st.x, y + 0.5 - st.y) < BR + 1.5) {
          cells[i] = EMPTY;
          const j = findEmpty(x, y);
          if (j >= 0) {
            cells[j] = SNOW;
            shade[j] = shade[i];
          }
        }
      }
      emit({ type: "respawn", x: b.x, y: b.y });
    }
    function stepBall(dt) {
      const b = S.ball;
      if (!b.alive) return;
      b.vx += Math.sin(S.theta) * G * dt;
      b.vy += Math.cos(S.theta) * G * dt;
      const air = Math.exp(-0.05 * dt);
      b.vx *= air;
      b.vy *= air;
      let sp = Math.hypot(b.vx, b.vy);
      if (sp > MAXV) {
        b.vx *= MAXV / sp;
        b.vy *= MAXV / sp;
        sp = MAXV;
      }
      const n = Math.max(1, Math.ceil(sp * dt / 0.4)), h = dt / n;
      let touched = false;
      for (let s = 0; s < n; s++) {
        b.x += b.vx * h;
        b.y += b.vy * h;
        if (collide(b, h)) touched = true;
        if (!b.alive) return;
        b.spin += b.spinRate * h;
      }
      b.ground = touched;
      if (!touched) b.spinRate *= 0.995;
      for (const st of S.stars) {
        if (!st.taken && Math.hypot(st.x - b.x, st.y - b.y) < BR + 3.2) {
          st.taken = true;
          const left = S.stars.filter((q) => !q.taken).length;
          emit({ type: "star", x: st.x, y: st.y, left });
          if (!left && !S.exitOpen) {
            S.exitOpen = true;
            emit({ type: "open", exit: S.exit });
          }
        }
      }
      if (S.exitOpen && S.exit && Math.hypot(S.exit.x - b.x, S.exit.y - b.y) < 7) {
        S.status = "won";
        emit({ type: "win", time: S.time });
      }
    }
    function step(dt) {
      S.frame++;
      if (S.status === "play") S.time += dt;
      S.charge = Math.min(2, S.charge + dt / 2.5);
      S.snowMoved = stepSand();
      stepFlakes(dt);
      if (S.status === "play") {
        if (S.ball.alive) stepBall(dt);
        else if (S.respawnT > 0) {
          S.respawnT -= dt;
          if (S.respawnT <= 0) respawn();
        }
      }
    }
    return { S, cells, shade, load, step, shake, gravityOctant };
  }

  // src/levels.ts
  var { EMPTY: EMPTY2, SNOW: SNOW2, WALL: WALL2, ICE: ICE2, CANDY: CANDY2, HOLLY: HOLLY2, GINGER: GINGER2 } = Cell;
  var LEVELS = [
    {
      name: "First Snowfall",
      par: 25,
      hint: "Turn the globe with \u2190 \u2192 or A D, or drag around it. Gather every star, then roll into the wreath.",
      touchHint: "Hold the turn buttons or drag around the globe. Gather every star, then roll into the wreath.",
      map: [
        "................................",
        "................................",
        "...............E................",
        "................................",
        "................................",
        "................................",
        "..........P.....................",
        ".......S........................",
        "......#########.................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "..................S.............",
        "..............########..........",
        "..............########..........",
        "................................",
        ".............................S..",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "............********............",
        "............********............",
        "................................",
        "...............S................",
        "................................",
        "................................"
      ]
    },
    {
      name: "Snowdrift",
      par: 40,
      hint: "Snow follows gravity just like you. Stars buried in it? Press Space to shake the globe and let the flakes fly.",
      map: [
        "................................",
        "................................",
        "................................",
        "................................",
        "...............P................",
        ".............#####..............",
        "................................",
        "................................",
        "................................",
        "................................",
        "..S..........................S..",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "...........********.............",
        ".........************...........",
        ".......****************.........",
        "......******************........",
        ".....********************.......",
        "....**********************......",
        "....**********************......",
        "....************************....",
        "....S********************S......",
        "......******************........",
        ".......****************.........",
        ".........*************..........",
        "...........****E****............",
        "................................",
        "................................"
      ]
    },
    {
      name: "Holly Hollow",
      par: 55,
      hint: "Holly pops baubles! Flip the globe fast to throw snow over it, then roll across the snow.",
      build(a) {
        a.polar(38, 60, 50, 130, SNOW2);
        a.rect(22, 58, 46, 62, WALL2);
        a.rect(26, 55, 42, 58, HOLLY2);
        a.rect(82, 58, 106, 62, WALL2);
        a.rect(86, 55, 102, 58, HOLLY2);
        a.polar(44, 63, 197, 203, WALL2);
        a.polar(44, 63, 337, 343, WALL2);
        a.rect(52, 34, 76, 38, WALL2);
        a.start(60, 29);
        a.star(72, 31);
        a.star(34, 50);
        a.star(94, 50);
        a.starAt(180, 57);
        a.starAt(0, 57);
        a.exitAt(-90, 56);
      }
    },
    {
      name: "Candy Lane",
      par: 50,
      hint: "Candy canes fling you across the globe. Ice is slippery.",
      build(a) {
        a.polar(58, 63, 40, 60, CANDY2);
        a.polar(58, 63, 120, 140, CANDY2);
        a.polar(58, 63, 220, 240, CANDY2);
        a.polar(58, 63, 300, 320, CANDY2);
        a.rect(30, 44, 56, 48, ICE2);
        a.rect(72, 44, 98, 48, ICE2);
        a.rect(40, 84, 88, 88, ICE2);
        a.rect(60, 60, 68, 68, CANDY2);
        a.polar(44, 56, 80, 100, SNOW2);
        a.start(64, 80);
        a.star(43, 40);
        a.star(85, 40);
        a.star(64, 80);
        a.star(64, 50);
        a.starAt(180, 57);
        a.exitAt(-90, 56);
      }
    },
    {
      name: "Gingerbread Gate",
      par: 60,
      hint: "Gingerbread crumbles when you crash into it hard. Build up speed first.",
      build(a) {
        a.polar(48, 63, 70, 110, GINGER2);
        a.polar(52, 63, 78, 102, EMPTY2);
        a.polar(50, 63, 160, 200, GINGER2);
        a.polar(54, 63, 166, 194, EMPTY2);
        a.polar(50, 63, 340, 20, GINGER2);
        a.polar(54, 63, 346, 14, EMPTY2);
        a.rect(44, 40, 84, 44, WALL2);
        a.rect(56, 70, 72, 74, GINGER2);
        a.start(64, 34);
        a.starAt(180, 58);
        a.starAt(0, 58);
        a.starAt(-60, 57);
        a.starAt(-120, 57);
        a.star(64, 66);
        a.polar(30, 46, 120, 150, SNOW2);
        a.exitAt(90, 58);
      }
    },
    {
      name: "Ring of Bells",
      par: 60,
      hint: "You start in the middle. Drop outward through the gaps, but grab the inner stars first: there is no way back in.",
      build(a) {
        a.polar(42, 46, 0, 360, WALL2);
        a.polar(42, 46, -10, 10, EMPTY2);
        a.polar(22, 26, 0, 360, WALL2);
        a.polar(22, 26, 164, 196, EMPTY2);
        a.polar(28, 41, 250, 290, SNOW2);
        a.polar(48, 62, 60, 120, SNOW2);
        a.start(64, 64);
        a.starAt(-90, 17);
        a.starAt(30, 17);
        a.starAt(90, 37);
        a.starAt(-120, 37);
        a.starAt(150, 57);
        a.starAt(-60, 57);
        a.exitAt(45, 57);
      }
    },
    {
      name: "Avalanche",
      par: 80,
      hint: "A whole winter of snow at once. Dig out the stars, mind the holly ledges, and shake when you get stuck.",
      map: [
        "................................",
        "...............S................",
        "................................",
        "...........**********...........",
        ".........**************.........",
        ".......******************.......",
        "......********************......",
        ".....**********************.....",
        "....************************....",
        "................................",
        ".........#..........#...........",
        "......S..#..........#..S........",
        ".........#..........#...........",
        "##########..........############",
        "................................",
        "..P.............................",
        "######......................####",
        "..........HHHH......HHHH........",
        "..........####......####........",
        "................................",
        "................................",
        "........S.............S.........",
        "IIIIIIIIIII..........IIIIIIIIIII",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "...............E................",
        "................................",
        "................................"
      ]
    },
    {
      name: "Silent Night",
      par: 100,
      hint: "The last globe. Everything you have learned, all at once. Merry Christmas, Glimmer.",
      map: [
        "................................",
        "................................",
        "...............S................",
        "................................",
        "..........BB........BB..........",
        "................................",
        "IIIIIII..................IIIIIIII",
        "................................",
        "....S..........P...........S....",
        "..............###...............",
        "................................",
        "................................",
        "................................",
        "......HHHH..........HHHH........",
        "......####..........####........",
        "................................",
        "........****************........",
        "........****************........",
        "................................",
        "...............GG...............",
        "..S...........GGGG...........S..",
        ".............GG..GG.............",
        "............GG....GG............",
        "...........GG......GG...........",
        "...........G........G...........",
        "...........G........G...........",
        "...........G........G...........",
        "...........G........G...........",
        "...........G........G...........",
        "...........G...E....G...........",
        "...........##########...........",
        "...........##########..........."
      ]
    }
  ];
  var DEMO = {
    demo: true,
    map: [
      "................................",
      "................................",
      "................................",
      "................................",
      "..........*.*..*.*..*...........",
      ".........*.*.**.*.**.*..........",
      "........*****************.......",
      ".......*******************......",
      "......**********************....",
      "................................",
      "................................",
      "................................",
      "................................",
      "................................",
      "...............H................",
      "..............HHH...............",
      ".............HHHHH..............",
      "..............HHH...............",
      ".............HHHHH..............",
      "....GGG.....HHHHHHH.............",
      "...GGGGG.....HHHHH......GGG.....",
      "..GGGGGGG...HHHHHHH....GGGGG....",
      "...G...G...HHHHHHHHH..GGGGGGG...",
      "...G.G.G.......##......G.G.G....",
      "...G...G.......##......G...G....",
      "..#############################.",
      "................................",
      "................................",
      "................................",
      "................................",
      "................................",
      "................................"
    ]
  };
  function rating(i, t) {
    const p = LEVELS[i]?.par ?? 60;
    return t <= p ? 3 : t <= p * 1.8 ? 2 : 1;
  }

  // src/game/audio.ts
  var graph = null;
  var muted = false;
  var musicOn = true;
  var musicNext = 0;
  var musicStep = 0;
  var MASTER = 0.8;
  var MUSIC = 0.32;
  var mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  var MEL = [
    76,
    79,
    84,
    83,
    81,
    76,
    77,
    81,
    84,
    86,
    0,
    83,
    84,
    88,
    86,
    83,
    79,
    76,
    81,
    79,
    77,
    76,
    0,
    0,
    81,
    84,
    88,
    89,
    88,
    84,
    86,
    84,
    81,
    83,
    0,
    79,
    79,
    84,
    88,
    86,
    84,
    81,
    79,
    83,
    86,
    84,
    0,
    0
  ];
  var CHORDS = [
    [48, 60, 64, 67],
    [45, 57, 60, 64],
    [41, 57, 60, 65],
    [43, 55, 59, 62],
    [48, 60, 64, 67],
    [40, 55, 59, 64],
    [41, 57, 60, 65],
    [48, 60, 64, 67],
    [45, 57, 60, 64],
    [41, 57, 60, 65],
    [38, 57, 62, 65],
    [43, 55, 59, 62],
    [48, 60, 64, 67],
    [41, 57, 60, 65],
    [43, 55, 59, 62],
    [48, 60, 64, 67]
  ];
  function configureAudio(prefs) {
    muted = prefs.muted;
    musicOn = prefs.music;
    applyLevels();
  }
  function initAudio() {
    if (graph) {
      if (graph.ac.state === "suspended") graph.ac.resume().catch(() => {
      });
      return;
    }
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return;
    let ac;
    try {
      ac = new Ctor();
    } catch {
      return;
    }
    const master = ac.createGain();
    master.gain.value = muted ? 0 : MASTER;
    master.connect(ac.destination);
    const sfx2 = ac.createGain();
    sfx2.gain.value = 0.9;
    sfx2.connect(master);
    const music = ac.createGain();
    music.gain.value = musicOn ? MUSIC : 0;
    const delay = ac.createDelay();
    delay.delayTime.value = 0.33;
    const feedback = ac.createGain();
    feedback.gain.value = 0.32;
    const wet = ac.createGain();
    wet.gain.value = 0.35;
    music.connect(master);
    music.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(master);
    const noise2 = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise2.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = noise2;
    src.loop = true;
    const bp = ac.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 2600;
    bp.Q.value = 0.7;
    const hiss = ac.createGain();
    hiss.gain.value = 0;
    src.connect(bp);
    bp.connect(hiss);
    hiss.connect(sfx2);
    src.start();
    graph = { ac, master, sfx: sfx2, music, noise: noise2, hiss };
    musicNext = ac.currentTime + 0.2;
    setInterval(scheduleMusic, 90);
  }
  function suspendAudio() {
    graph?.ac.suspend().catch(() => {
    });
  }
  function resumeAudio() {
    graph?.ac.resume().catch(() => {
    });
  }
  function isMuted() {
    return muted;
  }
  function isMusicOn() {
    return musicOn;
  }
  function setMuted(m) {
    muted = m;
    applyLevels();
  }
  function setMusicOn(on) {
    musicOn = on;
    applyLevels();
  }
  function setHiss(level) {
    if (graph) graph.hiss.gain.setTargetAtTime(level * 0.05, graph.ac.currentTime, level ? 0.08 : 0.1);
  }
  function applyLevels() {
    if (!graph) return;
    graph.master.gain.setTargetAtTime(muted ? 0 : MASTER, graph.ac.currentTime, 0.05);
    graph.music.gain.setTargetAtTime(musicOn ? MUSIC : 0, graph.ac.currentTime, 0.1);
  }
  function tone(g, f, t, dur, type, vol, dest = g.sfx) {
    const o = g.ac.createOscillator(), env = g.ac.createGain();
    o.type = type;
    o.frequency.value = f;
    env.gain.setValueAtTime(1e-4, t);
    env.gain.exponentialRampToValueAtTime(vol, t + 8e-3);
    env.gain.exponentialRampToValueAtTime(1e-4, t + dur);
    o.connect(env);
    env.connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }
  function bell(g, f, t, vol, dest = g.sfx, dur = 1.1) {
    tone(g, f, t, dur, "sine", vol, dest);
    tone(g, f * 2.76, t, dur * 0.4, "sine", vol * 0.25, dest);
    tone(g, f * 2, t, dur * 0.6, "triangle", vol * 0.15, dest);
  }
  function noise(g, t, dur, f, q, vol, type = "bandpass") {
    const s = g.ac.createBufferSource();
    s.buffer = g.noise;
    const fl = g.ac.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = f;
    fl.Q.value = q;
    const env = g.ac.createGain();
    env.gain.setValueAtTime(vol, t);
    env.gain.exponentialRampToValueAtTime(1e-4, t + dur);
    s.connect(fl);
    fl.connect(env);
    env.connect(g.sfx);
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }
  function scheduleMusic() {
    const g = graph;
    if (!g) return;
    const beat = 60 / 96;
    while (musicNext < g.ac.currentTime + 0.4) {
      const t = musicNext, i = musicStep % MEL.length, chord = CHORDS[Math.floor(i / 3)], b = i % 3, note = MEL[i];
      if (note) bell(g, mtof(note), t, 0.16, g.music, 1.4);
      if (b === 0) tone(g, mtof(chord[0]), t, 1.6, "triangle", 0.12, g.music);
      else tone(g, mtof(chord[b]), t, 0.8, "sine", 0.05, g.music);
      musicNext += beat;
      musicStep++;
    }
  }
  function sfx(name, v = 0) {
    const g = graph;
    if (!g || muted) return;
    const t = g.ac.currentTime;
    switch (name) {
      case "star":
        [0, 4, 7, 12].forEach((s, k) => bell(g, mtof(84 + s + v), t + k * 0.06, 0.18));
        break;
      case "open":
        [72, 76, 79, 84, 88].forEach((m, k) => bell(g, mtof(m), t + k * 0.09, 0.16, g.sfx, 1.6));
        break;
      case "win":
        [72, 76, 79, 84, 79, 84, 88, 91].forEach((m, k) => bell(g, mtof(m), t + k * 0.1, 0.17, g.sfx, 1.8));
        break;
      case "die":
        noise(g, t, 0.35, 5e3, 1.2, 0.5, "highpass");
        [96, 91, 87, 84].forEach((m, k) => tone(g, mtof(m), t + k * 0.05, 0.25, "triangle", 0.08));
        break;
      case "bump":
        noise(g, t, 0.12, 300, 1, Math.min(0.35, v / 300), "lowpass");
        tone(g, 110, t, 0.12, "sine", Math.min(0.25, v / 400));
        break;
      case "boing":
        tone(g, 300, t, 0.3, "sine", 0.2).frequency.exponentialRampToValueAtTime(820, t + 0.18);
        break;
      case "break":
        noise(g, t, 0.3, 900, 0.8, 0.5);
        noise(g, t + 0.05, 0.25, 1800, 1, 0.25);
        break;
      case "shake":
        noise(g, t, 0.5, 1800, 0.6, 0.25);
        for (let k = 0; k < 9; k++) bell(g, mtof(88 + [0, 3, 7, 10, 12][k % 5]), t + Math.random() * 0.45, 0.05, g.sfx, 0.4);
        break;
      case "click":
        tone(g, 1200, t, 0.06, "sine", 0.08);
        break;
    }
  }

  // src/game/dom.ts
  function $(id) {
    const el = document.getElementById(id);
    if (!el) throw new Error(`Missing element #${id}`);
    return el;
  }
  function fmt(t) {
    t = Math.max(0, t);
    const m = Math.floor(t / 60), s = Math.floor(t % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  }

  // src/game/render.ts
  var px = (r, g, b) => (255 << 24 | b << 16 | g << 8 | r) >>> 0;
  var lerp = (a, b, t) => Math.round(a + (b - a) * t);
  function palette(c0, c1) {
    const p = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      const t = i / 255;
      p[i] = px(lerp(c0[0], c1[0], t), lerp(c0[1], c1[1], t), lerp(c0[2], c1[2], t));
    }
    return p;
  }
  var P = {
    snow: palette([206, 220, 246], [236, 243, 255]),
    snowTop: palette([246, 250, 255], [255, 255, 255]),
    wall: palette([46, 62, 98], [66, 88, 126]),
    frost: palette([168, 190, 222], [196, 214, 238]),
    ice: palette([132, 198, 232], [172, 226, 246]),
    holly: palette([20, 92, 50], [38, 134, 70]),
    ginger: palette([140, 78, 36], [176, 104, 52])
  };
  var C_RED = px(214, 36, 52);
  var C_WHITE = px(252, 242, 236);
  var C_BERRY = px(230, 36, 48);
  var C_ICING = px(255, 249, 238);
  var C_SPARK = px(246, 255, 255);
  var C_DOTR = px(232, 60, 70);
  var C_DOTG = px(60, 200, 120);
  function context2d(c) {
    const g = c.getContext("2d");
    if (!g) throw new Error("Canvas 2D is not available");
    return g;
  }
  function starPath(g, x, y, r, rot) {
    g.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = rot + k * Math.PI / 5 - Math.PI / 2, rr = k & 1 ? r * 0.45 : r;
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
  }
  function makeBackdrop() {
    const back = document.createElement("canvas");
    back.width = back.height = 512;
    const g = context2d(back);
    const rg = g.createRadialGradient(256, 200, 20, 256, 256, 256);
    rg.addColorStop(0, "#2a3f7a");
    rg.addColorStop(1, "#0e1638");
    g.fillStyle = rg;
    g.fillRect(0, 0, 512, 512);
    let seed = 3;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(255,255,240,${0.2 + rnd() * 0.5})`;
      const s = rnd() < 0.15 ? 3 : 2;
      g.fillRect(rnd() * 512, rnd() * 512, s, s);
    }
    g.fillStyle = "rgba(255,246,214,0.85)";
    g.beginPath();
    g.arc(360, 130, 26, 0, 7);
    g.fill();
    g.fillStyle = "#25386e";
    g.beginPath();
    g.arc(372, 122, 22, 0, 7);
    g.fill();
    const silhouette = "rgba(20,32,70,0.9)";
    g.fillStyle = silhouette;
    for (let x = 40; x < 480; x += 46) {
      const h = 40 + rnd() * 50, base = 420 + rnd() * 20;
      if (rnd() < 0.5) {
        g.beginPath();
        g.moveTo(x, base);
        g.lineTo(x + 18, base - h);
        g.lineTo(x + 36, base);
        g.fill();
      } else {
        g.fillRect(x, base - h * 0.6, 34, h * 0.6);
        g.beginPath();
        g.moveTo(x - 4, base - h * 0.6);
        g.lineTo(x + 17, base - h);
        g.lineTo(x + 38, base - h * 0.6);
        g.fill();
        g.fillStyle = "rgba(255,200,110,0.35)";
        g.fillRect(x + 12, base - h * 0.4, 8, 8);
        g.fillStyle = silhouette;
      }
    }
    return back;
  }
  var Renderer = class {
    constructor(canvas2, sim2) {
      __publicField(this, "canvas", canvas2);
      __publicField(this, "sim", sim2);
      /** Globe centre and outer radius in CSS pixels (input uses these too). */
      __publicField(this, "gcx", 0);
      __publicField(this, "gcy", 0);
      __publicField(this, "R", 100);
      __publicField(this, "ctx");
      __publicField(this, "grid", document.createElement("canvas"));
      __publicField(this, "gctx");
      __publicField(this, "img");
      __publicField(this, "buf");
      __publicField(this, "backdrop", makeBackdrop());
      __publicField(this, "bg", null);
      __publicField(this, "lights", []);
      __publicField(this, "Wd", 0);
      __publicField(this, "Hd", 0);
      __publicField(this, "dpr", 1);
      __publicField(this, "Ri", 95);
      __publicField(this, "sc", 1);
      this.ctx = context2d(canvas2);
      this.grid.width = W;
      this.grid.height = H;
      this.gctx = context2d(this.grid);
      this.img = this.gctx.createImageData(W, H);
      this.buf = new Uint32Array(this.img.data.buffer);
    }
    layout() {
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.Wd = innerWidth;
      this.Hd = innerHeight;
      this.canvas.width = Math.round(this.Wd * this.dpr);
      this.canvas.height = Math.round(this.Hd * this.dpr);
      const avail = this.Hd - 84;
      this.R = Math.max(60, Math.min(this.Wd * (this.Wd < 600 ? 0.465 : 0.44), (avail - 30) / 2.5));
      this.gcx = this.Wd / 2;
      this.gcy = Math.max(this.R + 64, (avail - 2.5 * this.R) / 2 + this.R + 30);
      this.Ri = this.R * 0.95;
      this.sc = this.Ri / 64;
      this.bg = this.makeBackground();
    }
    /** Redraw the static background (after web fonts load, for example). */
    refreshBackground() {
      this.bg = this.makeBackground();
    }
    makeBackground() {
      const { Wd, Hd, dpr, R, gcy } = this;
      const c = document.createElement("canvas");
      c.width = this.canvas.width;
      c.height = this.canvas.height;
      const g = context2d(c);
      g.scale(dpr, dpr);
      let gr = g.createLinearGradient(0, 0, 0, Hd);
      gr.addColorStop(0, "#7c1527");
      gr.addColorStop(1, "#3f0912");
      g.fillStyle = gr;
      g.fillRect(0, 0, Wd, Hd);
      const fw = Math.max(46, Wd / 14);
      for (let x = -fw; x < Wd + fw; x += fw) {
        const f = g.createLinearGradient(x, 0, x + fw, 0);
        f.addColorStop(0, "rgba(0,0,0,0.16)");
        f.addColorStop(0.45, "rgba(255,120,130,0.05)");
        f.addColorStop(1, "rgba(0,0,0,0.16)");
        g.fillStyle = f;
        g.fillRect(x, 0, fw, Hd);
      }
      let seed = 7;
      const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      const cols = ["255,210,120", "255,240,210", "120,220,160", "255,110,110"];
      for (let i = 0; i < 34; i++) {
        const x = rnd() * Wd, y = rnd() * Hd * 0.75, r = (8 + rnd() * 30) * Math.max(0.7, R / 260), c0 = cols[i % 4];
        const rg = g.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, `rgba(${c0},${0.1 + rnd() * 0.16})`);
        rg.addColorStop(1, `rgba(${c0},0)`);
        g.fillStyle = rg;
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.fill();
      }
      const shelfY = gcy + R * 1.5;
      gr = g.createLinearGradient(0, shelfY, 0, Hd);
      gr.addColorStop(0, "#6e3d1f");
      gr.addColorStop(0.08, "#552c14");
      gr.addColorStop(1, "#2a140a");
      g.fillStyle = gr;
      g.fillRect(0, shelfY, Wd, Hd - shelfY);
      g.fillStyle = "rgba(255,220,170,0.25)";
      g.fillRect(0, shelfY, Wd, 2);
      this.lights = [];
      const sw = Wd / 2;
      for (let k = 0; k < 2; k++) {
        const x0 = k * sw, x1 = x0 + sw, sag = Math.min(70, Hd * 0.08);
        g.strokeStyle = "#173f30";
        g.lineWidth = 12;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(x0, -4);
        g.quadraticCurveTo((x0 + x1) / 2, sag * 2, x1, -4);
        g.stroke();
        g.strokeStyle = "#24604a";
        g.lineWidth = 5;
        g.stroke();
        for (let t = 0.08; t < 0.95; t += 0.12) {
          const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * (x0 + x1) / 2 + t * t * x1;
          const y = (1 - t) * (1 - t) * -4 + 2 * (1 - t) * t * sag * 2 + t * t * -4;
          const n = this.lights.length;
          this.lights.push({ x, y: y + 6, c: ["#ffd27a", "#ff5a5a", "#fff2d0", "#7fe0a8"][n % 4], p: n * 1.7 });
        }
      }
      return c;
    }
    /** Paint the cell grid into the 128x128 image, lighting surfaces that face "up" on screen. */
    paintGrid() {
      const { cells, shade } = this.sim, buf = this.buf;
      const o = this.sim.gravityOctant(), uk = Math.round(o.f) + 4 & 7, up = DY[uk] * W + DX[uk];
      for (let i = 0; i < N; i++) {
        const t = cells[i];
        if (t === 0 || t >= 7) {
          buf[i] = 0;
          continue;
        }
        const s = shade[i], j = i + up, above = j >= 0 && j < N ? cells[j] : 7;
        const open = above === 0 || above === 7 || above === 8;
        switch (t) {
          case 1:
            buf[i] = open ? P.snowTop[s] : P.snow[s];
            break;
          case 2:
            buf[i] = open ? P.frost[s] : above === 1 ? P.frost[s >> 1] : P.wall[s];
            break;
          case 3:
            buf[i] = s > 238 || open ? C_SPARK : P.ice[s];
            break;
          case 4: {
            const x = i % W, y = i / W | 0;
            buf[i] = x + y >> 1 & 1 ? C_RED : C_WHITE;
            break;
          }
          case 5:
            buf[i] = s > 232 ? C_BERRY : P.holly[s];
            break;
          case 6:
            buf[i] = open ? C_ICING : s > 246 ? s & 1 ? C_DOTR : C_DOTG : P.ginger[s];
            break;
        }
      }
      this.gctx.putImageData(this.img, 0, 0);
    }
    render(v) {
      const g = this.ctx, S = this.sim.S, t = v.animT, { R, Ri, gcx, gcy } = this;
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (this.bg) g.drawImage(this.bg, 0, 0);
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      for (const l of this.lights) {
        const a = 0.55 + Math.sin(t * 2 + l.p) * 0.4;
        g.globalAlpha = a;
        g.fillStyle = l.c;
        g.beginPath();
        g.arc(l.x, l.y, 4, 0, 7);
        g.fill();
        g.globalAlpha = a * 0.25;
        g.beginPath();
        g.arc(l.x, l.y, 10, 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
      this.drawBase();
      const shakeX = v.globeShake > 0 ? (Math.random() - 0.5) * v.globeShake * R * 0.08 : 0;
      const shakeY = v.globeShake > 0 ? (Math.random() - 0.5) * v.globeShake * R * 0.05 : 0;
      g.save();
      g.translate(gcx + shakeX, gcy + shakeY);
      g.save();
      g.beginPath();
      g.arc(0, 0, Ri, 0, 7);
      g.clip();
      g.rotate(S.theta);
      g.drawImage(this.backdrop, -Ri, -Ri, Ri * 2, Ri * 2);
      this.paintGrid();
      g.imageSmoothingEnabled = false;
      g.scale(this.sc, this.sc);
      g.translate(-CX, -CY);
      g.drawImage(this.grid, 0, 0, W, H);
      g.imageSmoothingEnabled = true;
      g.fillStyle = "rgba(255,255,255,0.92)";
      for (const f of S.flakes) g.fillRect(f.x - 0.5, f.y - 0.5, 1, 1);
      if (v.mode !== "menu") {
        if (S.exit) this.drawWreath(S.exit, S.exitOpen, t);
        for (const st of S.stars) {
          if (st.taken) continue;
          const bob = Math.sin(t * 2.5 + st.x) * 0.4;
          g.save();
          g.translate(st.x, st.y);
          g.rotate(-S.theta);
          const rg2 = g.createRadialGradient(0, bob, 0.5, 0, bob, 6);
          rg2.addColorStop(0, "rgba(255,224,120,0.75)");
          rg2.addColorStop(1, "rgba(255,224,120,0)");
          g.fillStyle = rg2;
          g.beginPath();
          g.arc(0, bob, 6, 0, 7);
          g.fill();
          starPath(g, 0, bob, 2.9, Math.sin(t * 1.5 + st.y) * 0.2);
          g.fillStyle = "#ffd34d";
          g.fill();
          g.strokeStyle = "#fff2b0";
          g.lineWidth = 0.4;
          g.stroke();
          g.restore();
        }
        if (S.ball.alive || S.status === "won") this.drawBall(S.ball, v);
        else if (S.respawnT > 0) {
          g.globalAlpha = 0.5 + Math.sin(t * 12) * 0.3;
          g.strokeStyle = "#ffe08a";
          g.lineWidth = 0.5;
          g.beginPath();
          g.arc(S.start.x, S.start.y, BR * (1 + S.respawnT), 0, 7);
          g.stroke();
          g.globalAlpha = 1;
        }
      }
      for (const p of v.parts) {
        g.globalAlpha = Math.max(0, Math.min(1, p.life / p.max * 1.5));
        g.fillStyle = p.c;
        g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      g.globalAlpha = 1;
      g.restore();
      const rg = g.createRadialGradient(0, 0, Ri * 0.75, 0, 0, R);
      rg.addColorStop(0, "rgba(190,220,255,0)");
      rg.addColorStop(0.75, "rgba(190,220,255,0.12)");
      rg.addColorStop(1, "rgba(220,236,255,0.38)");
      g.fillStyle = rg;
      g.beginPath();
      g.arc(0, 0, R, 0, 7);
      g.fill();
      g.strokeStyle = "rgba(255,255,255,0.35)";
      g.lineWidth = Math.max(1.5, R * 0.012);
      g.beginPath();
      g.arc(0, 0, R - 1, 0, 7);
      g.stroke();
      g.strokeStyle = "rgba(255,255,255,0.16)";
      g.lineWidth = R * 0.035;
      g.lineCap = "round";
      g.beginPath();
      g.arc(0, 0, R * 0.9, Math.PI * 1.1, Math.PI * 1.34);
      g.stroke();
      g.lineWidth = R * 0.016;
      g.beginPath();
      g.arc(0, 0, R * 0.9, Math.PI * 1.4, Math.PI * 1.47);
      g.stroke();
      g.strokeStyle = "rgba(255,255,255,0.12)";
      g.lineWidth = R * 0.03;
      g.beginPath();
      g.arc(0, 0, R * 0.88, Math.PI * 0.1, Math.PI * 0.32);
      g.stroke();
      g.restore();
      const top = gcy + R * 0.9;
      const cg = g.createLinearGradient(0, top - R * 0.02, 0, top + R * 0.16);
      cg.addColorStop(0, "#f6d77c");
      cg.addColorStop(0.35, "#c9952f");
      cg.addColorStop(1, "#6e4a10");
      g.fillStyle = cg;
      g.beginPath();
      g.moveTo(gcx - R * 0.5, gcy + R * 0.975);
      g.quadraticCurveTo(gcx, gcy + R * 1.03, gcx + R * 0.5, gcy + R * 0.975);
      g.lineTo(gcx + R * 0.6, gcy + R * 1.06);
      g.quadraticCurveTo(gcx, gcy + R * 1.12, gcx - R * 0.6, gcy + R * 1.06);
      g.closePath();
      g.fill();
      this.drawPlaque(v);
    }
    drawBase() {
      const g = this.ctx, { R, gcx, gcy } = this;
      const top = gcy + R * 0.9, bot = gcy + R * 1.5, wTop = R * 0.98, wBot = R * 1.22;
      g.fillStyle = "rgba(0,0,0,0.35)";
      g.beginPath();
      g.ellipse(gcx, bot + 2, wBot * 1.05, R * 0.07, 0, 0, 7);
      g.fill();
      let gr = g.createLinearGradient(gcx - wBot, 0, gcx + wBot, 0);
      gr.addColorStop(0, "#3b1d0c");
      gr.addColorStop(0.3, "#7a4422");
      gr.addColorStop(0.55, "#8d5229");
      gr.addColorStop(1, "#2e160a");
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(gcx - wTop, top);
      g.lineTo(gcx + wTop, top);
      g.lineTo(gcx + wBot, bot);
      g.lineTo(gcx - wBot, bot);
      g.closePath();
      g.fill();
      g.fillStyle = "#c9952f";
      g.fillRect(gcx - wBot, bot - R * 0.05, wBot * 2, R * 0.05);
      g.fillStyle = "rgba(255,230,160,0.5)";
      g.fillRect(gcx - wBot, bot - R * 0.05, wBot * 2, 1.5);
      gr = g.createLinearGradient(0, top - R * 0.06, 0, top + R * 0.08);
      gr.addColorStop(0, "#f6d77c");
      gr.addColorStop(0.5, "#c9952f");
      gr.addColorStop(1, "#7c5413");
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(gcx, top + R * 0.02, wTop * 1.02, R * 0.08, 0, 0, 7);
      g.fill();
    }
    drawPlaque(v) {
      const g = this.ctx, S = this.sim.S, { R, gcx, gcy } = this;
      const y0 = gcy + R * 1.08, w = R * 1.04, h = R * 0.3;
      const gr = g.createLinearGradient(0, y0, 0, y0 + h);
      gr.addColorStop(0, "#ffebac");
      gr.addColorStop(1, "#d69b42");
      g.fillStyle = gr;
      g.beginPath();
      g.roundRect(gcx - w / 2, y0, w, h, h * 0.22);
      g.fill();
      g.strokeStyle = "#7a5313";
      g.lineWidth = 1.5;
      g.stroke();
      g.fillStyle = "#4a1a0a";
      g.textAlign = "center";
      g.textBaseline = "middle";
      const title = v.mode === "menu" ? "Glimmer" : `Globe ${v.levelIndex + 1} \xB7 ${LEVELS[v.levelIndex]?.name ?? ""}`;
      let fs = Math.max(13, R * 0.085);
      g.font = `700 ${fs}px "Mountains of Christmas", cursive`;
      while (g.measureText(title).width > w * 0.9 && fs > 11) {
        fs -= 1;
        g.font = `700 ${fs}px "Mountains of Christmas", cursive`;
      }
      g.fillText(title, gcx, y0 + h * 0.32);
      if (v.mode === "menu") {
        g.font = `800 ${Math.max(12, R * 0.05)}px Nunito, sans-serif`;
        g.fillText("a snowglobe adventure", gcx, y0 + h * 0.72);
        return;
      }
      const n = S.stars.length, ss = Math.max(5, R * 0.032), lineY = y0 + h * 0.72;
      const tw = n * ss * 2.6, timeW = R * 0.2, start = gcx - (tw + timeW) / 2 + ss;
      S.stars.forEach((st, k) => {
        starPath(g, start + k * ss * 2.6, lineY, ss, 0);
        g.fillStyle = st.taken ? "#8a1020" : "rgba(74,26,10,0.25)";
        g.fill();
      });
      g.fillStyle = "#4a1a0a";
      g.font = `800 ${Math.max(12, R * 0.055)}px Nunito, sans-serif`;
      g.textAlign = "left";
      g.fillText(fmt(S.time), start + tw - ss * 0.5, lineY + 1);
      for (let k = 0; k < 2; k++) {
        const x = gcx + (k ? 1 : -1) * R * 0.74, y = gcy + R * 1.26, full = S.charge >= k + 1, part = Math.min(1, Math.max(0, S.charge - k));
        g.save();
        g.translate(x, y);
        g.strokeStyle = full ? "#fff6e8" : `rgba(255,246,232,${0.15 + part * 0.35})`;
        g.lineWidth = Math.max(1.5, R * 0.012);
        g.lineCap = "round";
        for (let a = 0; a < 3; a++) {
          g.rotate(Math.PI / 3);
          g.beginPath();
          g.moveTo(0, -R * 0.05);
          g.lineTo(0, R * 0.05);
          g.stroke();
        }
        g.restore();
      }
    }
    drawWreath(e, open, t) {
      const g = this.ctx, r = 5.4;
      g.save();
      g.translate(e.x, e.y);
      g.rotate(-this.sim.S.theta);
      if (open) {
        const pulse = 0.6 + Math.sin(t * 4) * 0.25;
        const rg = g.createRadialGradient(0, 0, 1, 0, 0, r * 2.4);
        rg.addColorStop(0, `rgba(255,230,140,${pulse})`);
        rg.addColorStop(1, "rgba(255,230,140,0)");
        g.fillStyle = rg;
        g.beginPath();
        g.arc(0, 0, r * 2.4, 0, 7);
        g.fill();
      }
      g.globalAlpha = open ? 1 : 0.55;
      for (let k = 0; k < 14; k++) {
        const a = k / 14 * Math.PI * 2;
        g.fillStyle = k & 1 ? "#1f7a4c" : "#2f9a5e";
        g.beginPath();
        g.ellipse(Math.cos(a) * r, Math.sin(a) * r, 1.9, 1.2, a + 0.8, 0, 7);
        g.fill();
      }
      g.fillStyle = "#e23a44";
      for (let k = 0; k < 5; k++) {
        const a = k / 5 * Math.PI * 2 + 0.3;
        g.beginPath();
        g.arc(Math.cos(a) * r, Math.sin(a) * r, 0.7, 0, 7);
        g.fill();
      }
      g.fillStyle = "#d42633";
      g.beginPath();
      g.moveTo(0, r);
      g.lineTo(-2.6, r - 1.6);
      g.lineTo(-2.6, r + 1.6);
      g.closePath();
      g.fill();
      g.beginPath();
      g.moveTo(0, r);
      g.lineTo(2.6, r - 1.6);
      g.lineTo(2.6, r + 1.6);
      g.closePath();
      g.fill();
      g.fillRect(-1.2, r, 0.9, 3);
      g.fillRect(0.3, r, 0.9, 3);
      if (open) {
        g.fillStyle = "#fff6cf";
        for (let k = 0; k < 6; k++) {
          const a = t * 1.5 + k * 1.047;
          g.fillRect(Math.cos(a) * (r - 2.4) - 0.4, Math.sin(a) * (r - 2.4) - 0.4, 0.8, 0.8);
        }
      }
      g.restore();
    }
    /** Glimmer: a red bauble whose cap and band roll, with an upright face that looks where it is going. */
    drawBall(b, v) {
      let s = 1;
      if (v.popIn > 0) s = Math.min(1, v.popIn / 0.3) * (1 + Math.sin(Math.min(1, v.popIn / 0.4) * Math.PI) * 0.15);
      if (v.winAnim > 0) s = Math.max(0, 1 - v.winAnim / 0.9);
      if (s <= 0) return;
      const g = this.ctx, r = BR * s, th = this.sim.S.theta;
      g.save();
      g.translate(b.x, b.y);
      g.rotate(-th);
      g.save();
      g.rotate(b.spin + th);
      g.fillStyle = "#d9a93a";
      g.fillRect(-1.1 * s, -r - 1.1 * s, 2.2 * s, 1.6 * s);
      g.strokeStyle = "#d9a93a";
      g.lineWidth = 0.4 * s;
      g.beginPath();
      g.arc(0, -r - 1.6 * s, 0.7 * s, 0, 7);
      g.stroke();
      g.restore();
      const rg = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
      rg.addColorStop(0, "#ff8a8a");
      rg.addColorStop(0.45, "#e0313b");
      rg.addColorStop(1, "#7c0d19");
      g.fillStyle = rg;
      g.beginPath();
      g.arc(0, 0, r, 0, 7);
      g.fill();
      g.save();
      g.beginPath();
      g.arc(0, 0, r, 0, 7);
      g.clip();
      g.rotate(b.spin + th);
      g.strokeStyle = "rgba(242,193,78,0.9)";
      g.lineWidth = 0.7 * s;
      g.beginPath();
      g.moveTo(-r, r * 0.45);
      g.lineTo(r, r * 0.45);
      g.stroke();
      g.fillStyle = "rgba(255,240,190,0.9)";
      for (let k = -2; k <= 2; k++) {
        g.beginPath();
        g.arc(k * r * 0.4, r * 0.45, 0.35 * s, 0, 7);
        g.fill();
      }
      g.restore();
      const svx = b.vx * Math.cos(th) - b.vy * Math.sin(th), svy = b.vx * Math.sin(th) + b.vy * Math.cos(th);
      const sp = Math.hypot(svx, svy) || 1, look = Math.min(1, sp / 40) * 0.45 * s, lx = svx / sp * look, ly = svy / sp * look;
      const ey = v.blink > 0 ? 0.15 : 1;
      for (const ex of [-1.05, 1.05]) {
        g.fillStyle = "#fff";
        g.beginPath();
        g.ellipse(ex * s + lx * 0.5, -0.5 * s + ly * 0.5, 0.75 * s, 0.95 * s * ey, 0, 0, 7);
        g.fill();
        if (ey > 0.5) {
          g.fillStyle = "#2a0a10";
          g.beginPath();
          g.arc(ex * s + lx, -0.4 * s + ly, 0.42 * s, 0, 7);
          g.fill();
        }
      }
      g.strokeStyle = "rgba(42,10,16,0.75)";
      g.lineWidth = 0.35 * s;
      g.beginPath();
      g.arc(0, 0.6 * s, 0.7 * s, 0.15 * Math.PI, 0.85 * Math.PI);
      g.stroke();
      g.fillStyle = "rgba(255,255,255,0.7)";
      g.beginPath();
      g.ellipse(-r * 0.42, -r * 0.5, r * 0.26, r * 0.16, -0.6, 0, 7);
      g.fill();
      g.restore();
    }
  };

  // src/game/storage.ts
  var PROGRESS_KEY = "glimmer.v1";
  var AUDIO_KEY = "glimmer.audio";
  function read(key) {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "null");
    } catch {
      return null;
    }
  }
  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
    }
  }
  function loadProgress() {
    const p = read(PROGRESS_KEY);
    if (p && typeof p.unlocked === "number" && p.best && typeof p.best === "object") return { unlocked: p.unlocked, best: p.best };
    return { unlocked: 1, best: {} };
  }
  function saveProgress(p) {
    write(PROGRESS_KEY, p);
  }
  function loadAudioPrefs() {
    const m = read(AUDIO_KEY);
    return { muted: !!m?.muted, music: m?.music !== false };
  }
  function saveAudioPrefs(p) {
    write(AUDIO_KEY, p);
  }

  // src/game/main.ts
  var STEP = 1 / 60;
  var MAXW = 2.4;
  var OVERLAYS = ["oMenu", "oPause", "oDone"];
  var canvas = $("c");
  var sim = createSim(onSimEvent);
  var renderer = new Renderer(canvas, sim);
  var progress = loadProgress();
  var coarsePointer = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  var game = {
    mode: "menu",
    levelIndex: 0,
    paused: false,
    animT: 0,
    popIn: 0,
    winAnim: 0,
    globeShake: 0,
    blink: 0,
    blinkT: 3,
    toastT: 0,
    demoShakeT: 5,
    firstPop: true,
    parts: []
  };
  var input = { keyDir: 0, padDir: 0, omega: 0, targetTheta: 0, dragging: false, lastAng: 0 };
  function hintFor(i) {
    const L = LEVELS[i];
    if (!L) return "";
    return coarsePointer && L.touchHint || L.hint;
  }
  function toast(msg, ms = 4e3) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.add("on");
    game.toastT = ms / 1e3;
  }
  function burst(x, y, n, colors, speed, life, size) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = speed * (0.3 + Math.random());
      game.parts.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: life * (0.6 + Math.random() * 0.6),
        max: life,
        c: colors[i % colors.length],
        size: size * (0.6 + Math.random() * 0.8)
      });
    }
  }
  function onSimEvent(e) {
    if (game.mode !== "play") return;
    switch (e.type) {
      case "star":
        sfx("star", (sim.S.stars.length - e.left) * 2);
        burst(e.x, e.y, 18, ["#ffe08a", "#fff6cf", "#f2c14e"], 30, 0.7, 1.4);
        if (e.left) toast(`${e.left} ${e.left === 1 ? "star" : "stars"} to go`, 1600);
        break;
      case "open":
        setTimeout(() => sfx("open"), 250);
        toast("The wreath is glowing. Roll into it!", 3500);
        if (e.exit) burst(e.exit.x, e.exit.y, 30, ["#ffe08a", "#7fe0a8", "#ff6b6b"], 26, 1.1, 1.3);
        break;
      case "win":
        sfx("win");
        game.winAnim = 1e-3;
        break;
      case "die":
        sfx("die");
        burst(e.x, e.y, 26, ["#e0313b", "#ff8a8a", "#f2c14e", "#ffffff"], 45, 1, 1.6);
        if (game.firstPop) {
          toast("Pop! Holly is prickly. Glimmer is back at the start, and your stars are safe.", 3500);
          game.firstPop = false;
        }
        break;
      case "respawn":
        game.popIn = 1e-3;
        sfx("click");
        break;
      case "bump":
        sfx("bump", e.impact);
        break;
      case "boing":
        sfx("boing");
        break;
      case "break":
        sfx("break");
        burst(e.x, e.y, 20, ["#b0682f", "#8c4e24", "#fff6e8"], 30, 0.8, 1.5);
        break;
      case "shake":
        sfx("shake");
        game.globeShake = 0.45;
        break;
    }
  }
  function startLevel(i) {
    const level = LEVELS[i];
    if (!level) return;
    game.levelIndex = i;
    game.mode = "play";
    game.paused = false;
    game.winAnim = 0;
    game.popIn = 1e-3;
    game.parts = [];
    sim.load(level, i + 1);
    input.targetTheta = 0;
    input.omega = 0;
    showOverlay(null);
    toast(hintFor(i), 7e3);
    snapshot();
  }
  function toMenu() {
    game.mode = "menu";
    game.paused = false;
    sim.load(DEMO, 99);
    renderLevels();
    showOverlay("oMenu");
    snapshot();
  }
  function showOverlay(id) {
    for (const o of OVERLAYS) $(o).classList.toggle("on", o === id);
    if (id) {
      $("toast").classList.remove("on");
      game.toastT = 0;
    }
    $("target").hidden = !!id;
    if (id === "oDone" || id === "oPause") {
      $(id === "oDone" ? "doneArt" : "pauseArt").setAttribute("src", "assets/globe-" + (game.levelIndex + 1) + ".svg");
    }
    $("pads").style.display = id ? "none" : "flex";
    $("bPause").style.display = id ? "none" : "grid";
    if (id) $(id).querySelector(".btn")?.focus({ preventScroll: true });
  }
  var FLAKE = '<svg viewBox="0 0 24 24"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 2 3-2M9 20l3-2 3 2"/></svg>';
  function flakesHtml(n, cls = "flakes") {
    let s = "";
    for (let k = 0; k < 3; k++) s += FLAKE.replace("<svg", `<svg class="${k < n ? "" : "off"}"`);
    return `<span class="${cls}">${s}</span>`;
  }
  function renderLevels() {
    const lit = LEVELS.filter((_, i) => progress.best[i] != null).length;
    $("collection").textContent = `${lit} of ${LEVELS.length} globes lit`;
    const current = Math.min(progress.unlocked - 1, LEVELS.length - 1);
    $("levels").innerHTML = LEVELS.map((L, i) => {
      const best = progress.best[i], locked = i >= progress.unlocked;
      return `<button class="lv${i === current ? " cur" : ""}" data-i="${i}"${locked ? " disabled" : ""} aria-label="Globe ${i + 1}: ${L.name}"><img src="assets/globe-${i + 1}.svg" alt="" width="52" height="52"><b>${i + 1}</b><small>${L.name}</small>${best != null ? flakesHtml(rating(i, best)) : ""}</button>`;
    }).join("");
    $("bPlay").textContent = progress.unlocked > 1 ? `Continue: globe ${Math.min(progress.unlocked, LEVELS.length)}` : "Play first globe";
  }
  function finishLevel() {
    const t = sim.S.time, i = game.levelIndex, level = LEVELS[i];
    const prev = progress.best[i];
    if (prev == null || t < prev) progress.best[i] = t;
    progress.unlocked = Math.max(progress.unlocked, Math.min(LEVELS.length, i + 2));
    saveProgress(progress);
    const last2 = i === LEVELS.length - 1;
    $("doneTitle").textContent = last2 ? "Every globe is glowing. Merry Christmas!" : `Globe ${i + 1} lit!`;
    $("achievement").textContent = level.name + "  \xB7  " + (prev == null ? "First clear" : t < prev ? "New personal best!" : rating(i, t) + " / 3 flakes");
    $("doneFlakes").setAttribute("aria-label", rating(i, t) + " of 3 flakes");
    $("doneFlakes").innerHTML = flakesHtml(rating(i, t), "big");
    $("doneTime").textContent = fmt(t);
    $("doneBest").textContent = fmt(progress.best[i]);
    $("donePar").textContent = fmt(level.par);
    $("bNext").style.display = last2 ? "none" : "";
    game.mode = "done";
    showOverlay("oDone");
    snapshot();
  }
  function setPause(p) {
    if (game.mode !== "play") return;
    game.paused = p;
    if (p) {
      $("pauseHint").textContent = `Globe ${game.levelIndex + 1}: ${LEVELS[game.levelIndex].name}. ${hintFor(game.levelIndex)}`;
      const { stars, time } = sim.S;
      $("pauseStats").textContent = stars.filter((star) => star.taken).length + "/" + stars.length + " stars  \xB7  " + fmt(time) + " elapsed  \xB7  " + fmt(LEVELS[game.levelIndex].par) + " target";
      showOverlay("oPause");
    } else showOverlay(null);
  }
  function snapshot() {
    try {
      window.claude?.hot?.snapshot?.(() => ({ levelIndex: game.levelIndex, state: game.mode === "menu" ? "menu" : "play" }));
    } catch {
    }
  }
  function applySoundUi() {
    $("bSound").setAttribute("aria-label", isMuted() ? "Enable sound" : "Mute sound");
    $("sndIcon").innerHTML = isMuted() ? '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 8a5 5 0 0 1 0 8"/>';
    saveAudioPrefs({ muted: isMuted(), music: isMusicOn() });
  }
  var LEFT_KEYS = /* @__PURE__ */ new Set(["ArrowLeft", "a", "A", "q", "Q"]);
  var RIGHT_KEYS = /* @__PURE__ */ new Set(["ArrowRight", "d", "D", "e", "E"]);
  var SHAKE_KEYS = /* @__PURE__ */ new Set([" ", "ArrowUp", "ArrowDown", "w", "W", "s", "S"]);
  var playing = () => game.mode === "play" && !game.paused;
  addEventListener("keydown", (e) => {
    initAudio();
    const k = e.key;
    if (playing()) {
      if (LEFT_KEYS.has(k)) {
        input.keyDir = -1;
        e.preventDefault();
      } else if (RIGHT_KEYS.has(k)) {
        input.keyDir = 1;
        e.preventDefault();
      } else if (SHAKE_KEYS.has(k)) {
        if (!e.repeat) sim.shake();
        e.preventDefault();
      } else if (k === "r" || k === "R") startLevel(game.levelIndex);
      else if (k === "h" || k === "H") toast(hintFor(game.levelIndex), 6e3);
    }
    if (k === "Escape" || k === "p" || k === "P") setPause(!game.paused);
    if (k === "m" || k === "M") {
      setMusicOn(!isMusicOn());
      applySoundUi();
    }
    if (k === "Enter" && game.mode === "menu" && document.activeElement === document.body) $("bPlay").click();
  });
  addEventListener("keyup", (e) => {
    if (LEFT_KEYS.has(e.key) && input.keyDir < 0) input.keyDir = 0;
    if (RIGHT_KEYS.has(e.key) && input.keyDir > 0) input.keyDir = 0;
  });
  function pointerPolar(e) {
    const r = canvas.getBoundingClientRect();
    const dx = e.clientX - r.left - renderer.gcx, dy = e.clientY - r.top - renderer.gcy;
    return { a: Math.atan2(dy, dx), d: Math.hypot(dx, dy) };
  }
  canvas.addEventListener("pointerdown", (e) => {
    initAudio();
    if (!playing()) return;
    input.dragging = true;
    input.lastAng = pointerPolar(e).a;
    input.targetTheta = sim.S.theta;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!input.dragging) return;
    const p = pointerPolar(e);
    if (p.d < renderer.R * 0.12) {
      input.lastAng = p.a;
      return;
    }
    let d = p.a - input.lastAng;
    if (d > Math.PI) d -= Math.PI * 2;
    else if (d < -Math.PI) d += Math.PI * 2;
    input.targetTheta += d;
    input.lastAng = p.a;
  });
  var endDrag = () => {
    input.dragging = false;
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("dblclick", () => {
    if (playing()) sim.shake();
  });
  function holdPad(el, dir) {
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      initAudio();
      input.padDir = dir;
      el.classList.add("down");
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
      }
    });
    const release = () => {
      if (input.padDir === dir) input.padDir = 0;
      el.classList.remove("down");
    };
    for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) el.addEventListener(ev, release);
  }
  holdPad($("pL"), -1);
  holdPad($("pR"), 1);
  $("pS").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    initAudio();
    if (playing()) sim.shake();
  });
  $("bPause").addEventListener("click", () => {
    initAudio();
    setPause(true);
  });
  $("bSound").addEventListener("click", () => {
    initAudio();
    setMuted(!isMuted());
    applySoundUi();
  });
  $("bPlay").addEventListener("click", () => {
    initAudio();
    sfx("click");
    startLevel(Math.min(progress.unlocked, LEVELS.length) - 1);
  });
  $("levels").addEventListener("click", (e) => {
    const b = e.target.closest(".lv");
    if (!b || b.disabled) return;
    initAudio();
    sfx("click");
    startLevel(Number(b.dataset["i"]));
  });
  $("bResume").addEventListener("click", () => setPause(false));
  $("bRestart").addEventListener("click", () => startLevel(game.levelIndex));
  $("bLevels").addEventListener("click", toMenu);
  $("bNext").addEventListener("click", () => {
    initAudio();
    startLevel(Math.min(LEVELS.length - 1, game.levelIndex + 1));
  });
  $("bAgain").addEventListener("click", () => startLevel(game.levelIndex));
  $("bDoneLevels").addEventListener("click", toMenu);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (playing()) setPause(true);
      suspendAudio();
    } else resumeAudio();
  });
  addEventListener("resize", () => renderer.layout());
  function turnGlobe(dt) {
    const S = sim.S, dir = input.keyDir || input.padDir;
    if (dir) {
      input.omega += dir * 9 * dt;
      input.omega = Math.max(-MAXW, Math.min(MAXW, input.omega));
      if (input.omega * dir < 0) input.omega += dir * 9 * dt;
      S.theta += input.omega * dt;
      input.targetTheta = S.theta;
    } else if (input.dragging || Math.abs(input.targetTheta - S.theta) > 5e-4) {
      const diff = input.targetTheta - S.theta, m = MAXW * 1.25 * dt;
      S.theta += Math.max(-m, Math.min(m, diff));
      input.omega = 0;
    } else {
      input.omega *= Math.pow(5e-4, dt);
      S.theta += input.omega * dt;
      input.targetTheta = S.theta;
    }
  }
  function update(dt) {
    game.animT += dt;
    const S = sim.S;
    if (game.toastT > 0) {
      game.toastT -= dt;
      if (game.toastT <= 0) $("toast").classList.remove("on");
    }
    if (game.mode === "menu") {
      S.theta = Math.sin(game.animT * 0.3) * 0.75;
      game.demoShakeT -= dt;
      if (game.demoShakeT <= 0) {
        sim.shake();
        game.demoShakeT = 9;
      }
      sim.step(dt);
    } else if (game.mode === "play") {
      if (game.paused) return;
      turnGlobe(dt);
      sim.step(dt);
      if (game.popIn > 0) {
        game.popIn += dt;
        if (game.popIn > 0.4) game.popIn = 0;
      }
      if (S.status === "won") {
        game.winAnim += dt;
        const b = S.ball, ex = S.exit;
        if (ex) {
          b.x += (ex.x - b.x) * Math.min(1, dt * 6);
          b.y += (ex.y - b.y) * Math.min(1, dt * 6);
          if (Math.random() < 0.6) burst(ex.x, ex.y, 2, ["#ffe08a", "#ffffff", "#7fe0a8"], 30, 0.8, 1.2);
        }
        if (game.winAnim > 1.2) finishLevel();
      }
    } else {
      sim.step(dt);
    }
    setHiss(game.mode === "play" ? Math.min(1, S.snowMoved / 700) : 0);
    game.globeShake = Math.max(0, game.globeShake - dt);
    game.blinkT -= dt;
    if (game.blinkT <= 0) {
      game.blink = 0.14;
      game.blinkT = 2.5 + Math.random() * 3;
    }
    if (game.blink > 0) game.blink -= dt;
    const gx = Math.sin(S.theta) * 40, gy = Math.cos(S.theta) * 40, parts = game.parts;
    for (let k = parts.length - 1; k >= 0; k--) {
      const p = parts[k];
      p.vx = (p.vx + gx * dt) * 0.97;
      p.vy = (p.vy + gy * dt) * 0.97;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        parts[k] = parts[parts.length - 1];
        parts.pop();
      }
    }
  }
  var acc = 0;
  var last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1e3);
    last = now;
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 6) {
      update(STEP);
      acc -= STEP;
      n++;
    }
    if (n === 6) acc = 0;
    if (playing()) {
      const target = $("target");
      const i = game.levelIndex, t = sim.S.time, par = LEVELS[i].par;
      const n2 = rating(i, t);
      const label = n2 === 1 ? "\u2744  Finish the globe" : "\u2744".repeat(n2) + "  \xB7  " + fmt(Math.ceil((n2 === 3 ? par : par * 1.8) - t)) + " left";
      if (target.textContent !== label) target.textContent = label;
    }
    renderer.render(game);
    requestAnimationFrame(frame);
  }
  function boot(data) {
    renderer.layout();
    configureAudio(loadAudioPrefs());
    applySoundUi();
    if (data.state === "play" && typeof data.levelIndex === "number" && data.levelIndex < progress.unlocked) startLevel(data.levelIndex);
    else toMenu();
    document.fonts?.ready.then(() => renderer.refreshBackground());
    requestAnimationFrame((t) => {
      last = t;
      frame(t);
    });
  }
  window.__glimmer = { sim, startLevel, get state() {
    return game.mode;
  }, LEVELS };
  var hot = window.claude?.hot;
  if (hot?.ready) hot.ready(boot);
  else boot(hot?.data ?? {});
})();
//# sourceMappingURL=game.js.map
