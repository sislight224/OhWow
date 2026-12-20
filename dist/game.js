"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // src/game/effects.ts
  var reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function sparkle(g, x, y, r) {
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, d = i % 2 ? r * 0.25 : r;
      g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    g.closePath();
    g.fill();
  }
  var Trail = class {
    constructor() {
      __publicField(this, "points", []);
    }
    add(x, y, time) {
      if (reduced.matches) return;
      const last2 = this.points[this.points.length - 1];
      if (last2 && time - last2.time < 8e-3) return;
      this.points.push({ x, y, time });
      if (this.points.length > 48) this.points.shift();
    }
    draw(g, now, width) {
      while (this.points.length && now - this.points[0].time > 0.42) this.points.shift();
      g.save();
      g.lineCap = "round";
      g.globalCompositeOperation = "lighter";
      for (let i = 1; i < this.points.length; i++) {
        const a = this.points[i - 1], b = this.points[i];
        const age = (now - b.time) / 0.42, fade = 1 - age;
        const speed = Math.min(1, Math.hypot(b.x - a.x, b.y - a.y) / width * 3);
        if (speed < 0.04 || b.time - a.time > 0.08) continue;
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
        g.strokeStyle = "#55dbff";
        g.globalAlpha = speed * fade * 0.27;
        g.lineWidth = width * fade;
        g.stroke();
        g.strokeStyle = "#ffe6a1";
        g.globalAlpha = speed * fade * 0.78;
        g.lineWidth *= 0.32;
        g.stroke();
        const seed = Math.floor(b.time * 1e3);
        if (seed % 3 === 0) {
          g.fillStyle = seed % 2 ? "#fff5ac" : "#99eeff";
          sparkle(g, b.x + Math.sin(seed) * age * width * 2, b.y + Math.cos(seed) * age * width * 2, width * 0.48 * fade);
        }
      }
      g.restore();
    }
  };
  var ballTrail = new Trail();
  var pointer = new Trail();
  var lobby = document.createElement("canvas");
  lobby.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:1";
  lobby.setAttribute("aria-hidden", "true");
  var menu = document.getElementById("oMenu");
  menu.append(lobby);
  menu.addEventListener("pointermove", (e) => pointer.add(e.clientX, e.clientY, performance.now() / 1e3));
  function atmosphere(g, w, h, t, menuMode) {
    if (menuMode) {
      if (lobby.width !== w || lobby.height !== h) {
        lobby.width = w;
        lobby.height = h;
      }
      g = lobby.getContext("2d");
      g.clearRect(0, 0, w, h);
    }
    if (reduced.matches) return;
    g.save();
    const count = Math.min(150, Math.ceil(w * h / 8500));
    for (let i = 0; i < count; i++) {
      const z = i * 0.618034 % 1;
      const x = z * w + 22 * Math.sin(t * 0.65 + i);
      const y = (i * 173.71 + t * (12 + 32 * (i % 7) / 7)) % (h + 16) - 8;
      const light = i % 5 === 0;
      g.globalAlpha = (0.45 + 0.28 * Math.sin(i + t * 2)) * (menuMode ? 0.62 : 1);
      g.fillStyle = light ? "#ffe39b" : "#e3faff";
      if (light) sparkle(g, x, y, 3 + i % 4);
      else {
        g.beginPath();
        g.arc(x, y, 0.7 + i % 4 * 0.45, 0, Math.PI * 2);
        g.fill();
      }
    }
    if (menuMode) {
      for (let k = 0; k < 2; k++) {
        const phase = (t + k * 4) % 8;
        if (phase > 2.2) continue;
        const x = w * (phase * 0.67 - 0.2), y = h * (k ? 0.94 : 0.06) + 12 * Math.sin(phase * 4);
        const glow = g.createLinearGradient(x - 135, y, x, y);
        glow.addColorStop(0, "#ffd77800");
        glow.addColorStop(1, "#ffedb0");
        g.globalAlpha = 0.76;
        g.fillStyle = glow;
        g.beginPath();
        g.moveTo(x - 135, y + 7);
        g.lineTo(x, y - 2);
        g.lineTo(x, y + 2);
        g.fill();
        g.fillStyle = "#fff8cd";
        sparkle(g, x, y, 10);
      }
      pointer.draw(g, performance.now() / 1e3, 7);
    }
    g.restore();
  }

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
  var LIVES = 3;
  var SMASH = 146;
  var SMASH_WARN = 112;
  var FREEZE_TIME = 7;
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
      respawnT: 0,
      lives: LIVES,
      limit: 0,
      buried: 0,
      lostCause: null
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
      S.lives = LIVES;
      S.limit = def.limit ?? 0;
      S.buried = 0;
      S.lostCause = null;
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
            if (t === HOLLY && pen > 0.04) holly = true;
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
        die("holly");
        return types;
      }
      const L2 = Math.hypot(ax, ay);
      if (L2 < 1e-6) return types;
      const nx = ax / L2, ny = ay / L2, vn = b.vx * nx + b.vy * ny;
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
        if (impact > SMASH && !candy && !(types & 1 << SNOW)) {
          die("smash");
          return types;
        }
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
    function die(cause) {
      const b = S.ball;
      if (S.status !== "play" || !b.alive) return;
      b.alive = false;
      S.pops++;
      S.lives--;
      S.buried = 0;
      emit({ type: "die", x: b.x, y: b.y, cause, lives: S.lives });
      if (S.lives <= 0) lose(cause);
      else S.respawnT = 1.1;
    }
    function lose(cause) {
      if (S.status !== "play") return;
      S.status = "lost";
      S.lostCause = cause;
      S.respawnT = 0;
      emit({ type: "lost", cause });
    }
    function checkBuried(b, dt) {
      const cx = Math.round(b.x), cy = Math.round(b.y), r0 = (BR + 0.6) ** 2, r1 = (BR + 2.6) ** 2;
      let ring2 = 0, snow = 0, solid = 0;
      for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
        const d2 = dx * dx + dy * dy, x = cx + dx, y = cy + dy;
        if (d2 < r0 || d2 > r1 || x < 0 || y < 0 || x >= W || y >= H) continue;
        ring2++;
        const t = cells[y * W + x];
        if (t === SNOW) snow++;
        else if (t !== EMPTY && t !== BALL) solid++;
      }
      const packed = ring2 > 0 && (snow + solid) / ring2 > 0.9 && snow / ring2 > 0.4 && Math.hypot(b.vx, b.vy) < 12;
      S.buried = packed ? S.buried + dt : Math.max(0, S.buried - dt * 2);
      if (S.buried >= FREEZE_TIME) die("frozen");
    }
    function respawn() {
      const b = S.ball, st = S.start;
      b.x = st.x;
      b.y = st.y;
      b.vx = 0;
      b.vy = 0;
      b.spinRate = 0;
      b.alive = true;
      S.buried = 0;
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
      checkBuried(b, dt);
      if (!b.alive) return;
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
      if (S.status === "play") {
        S.time += dt;
        if (S.limit && S.time >= S.limit) lose("time");
      }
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

  // src/chapters/kit.ts
  var { EMPTY: EMPTY2, SNOW: SNOW2, WALL: WALL2, ICE: ICE2, CANDY: CANDY2, HOLLY: HOLLY2, GINGER: GINGER2 } = Cell;
  function ring(a, r0, r1, t, ...gaps) {
    a.polar(r0, r1, 0, 360, t);
    for (const [g0, g1] of gaps) a.polar(r0, r1, g0, g1, EMPTY2);
  }
  function disc(a, x, y, r, t) {
    for (let yy = Math.floor(y - r); yy <= y + r; yy++) {
      for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
        if ((xx + 0.5 - x) ** 2 + (yy + 0.5 - y) ** 2 < r * r) a.set(xx, yy, t);
      }
    }
  }
  function line(a, x0, y0, x1, y1, w, t) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
    for (let k = 0; k <= n; k++) disc(a, x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, w / 2, t);
  }
  function starRing(a, n, r, offset = 0) {
    for (let k = 0; k < n; k++) a.starAt(offset + k * 360 / n, r);
  }
  function tree(a, cx, top, h, t, trunk = t) {
    for (let y = 0; y < h; y++) {
      const half = 1 + y * 0.55;
      a.rect(Math.round(cx - half), top + y, Math.round(cx + half), top + y + 1, t);
    }
    a.rect(cx - 2, top + h, cx + 2, top + h + 5, trunk);
  }
  function house(a, x, y, w, h, t, roof, door = true) {
    a.rect(x, y, x + w, y + 3, t);
    a.rect(x, y + h - 3, x + w, y + h, t);
    a.rect(x, y, x + 3, y + h, t);
    a.rect(x + w - 3, y, x + w, y + h, t);
    if (door) a.rect(x + w / 2 - 5, y + h - 3, x + w / 2 + 5, y + h, EMPTY2);
    for (let k = 0; k < w / 2; k++) {
      const ry = y - 1 - Math.floor(k * 0.6);
      a.rect(x + k, ry, x + w - k, ry + 1, roof);
    }
  }

  // src/chapters/candy.ts
  var CANDY_WORKSHOP = [
    {
      name: "Peppermint Pinball",
      par: 40,
      hint: "Welcome to the Candy Workshop! Every peppermint is a bumper. Bounce between them to reach the stars.",
      talk: {
        rose: "Ding ding ding! High score!",
        ivy: "The peppermints bounce you hard. Small turns.",
        glimmer: "Pinball! I'm the ball! I'm always the ball.",
        mood: "happy"
      },
      build(a) {
        for (const [x, y] of [[44, 40], [84, 40], [64, 56], [36, 72], [92, 72], [64, 88], [48, 104], [80, 104]]) disc(a, x, y, 4, CANDY2);
        a.start(64, 20);
        a.star(64, 36);
        a.star(40, 56);
        a.star(88, 56);
        a.star(64, 72);
        a.star(30, 94);
        a.star(98, 94);
        a.exitAt(90, 56);
      }
    },
    {
      name: "Ice Rink",
      par: 45,
      hint: "The rink wall is ice with four gaps. Slide round the inside for three stars, then out for the rest.",
      talk: {
        rose: "Twirl, Glimmer! Twirl!",
        ivy: "Four gaps in the rink. Line up before you slide.",
        glimmer: "Round and round and round... I'm getting dizzy already.",
        mood: "dizzy"
      },
      build(a) {
        a.polar(46, 62, 60, 120, SNOW2);
        ring(a, 38, 42, ICE2, [37, 53], [127, 143], [217, 233], [307, 323]);
        a.rect(40, 74, 88, 78, ICE2);
        a.start(64, 30);
        a.star(52, 66);
        a.star(76, 66);
        a.star(64, 48);
        a.starAt(0, 52);
        a.starAt(180, 52);
        a.starAt(90, 52);
        a.exitAt(-90, 54);
      }
    },
    {
      name: "Sugar Slide",
      par: 60,
      hint: "Icy slides zigzag down to a soft snowdrift. Glimmer picks up speed fast on ice: watch for the red glow!",
      talk: {
        rose: "Whee! Can I go next?",
        ivy: "Ice is fast. Watch for the bounce at the bottom.",
        glimmer: "A sugar slide! The sweetest way down.",
        mood: "happy"
      },
      build(a) {
        line(a, 10, 34, 90, 50, 4, ICE2);
        line(a, 122, 62, 38, 78, 4, WALL2);
        line(a, 10, 90, 90, 104, 4, ICE2);
        disc(a, 112, 48, 3, CANDY2);
        a.polar(50, 62, 60, 120, SNOW2);
        a.start(30, 26);
        a.star(64, 24);
        a.star(100, 40);
        a.star(24, 80);
        a.star(100, 96);
        a.star(44, 112);
        a.exitAt(90, 56);
      }
    },
    {
      name: "Lollipop Grove",
      par: 65,
      hint: "Lollipops on tall sticks. Their round tops are bouncy: land gently to grab the stars above them.",
      talk: {
        rose: "A whole grove of lollipops!",
        ivy: "The tops are candy. They will bounce you off.",
        glimmer: "Lollipops taller than me! This is the best workshop ever.",
        mood: "love"
      },
      build(a) {
        a.rect(22, 20, 42, 26, SNOW2);
        a.rect(86, 20, 106, 26, SNOW2);
        for (const [x, y] of [[36, 72], [64, 58], [92, 72]]) {
          a.rect(x - 1, y + 7, x + 1, 128, WALL2);
          disc(a, x, y, 7, CANDY2);
        }
        a.start(64, 22);
        a.star(36, 58);
        a.star(64, 44);
        a.star(92, 58);
        a.star(50, 98);
        a.star(78, 98);
        a.exitAt(-90, 56);
      }
    },
    {
      name: "Toy Conveyor",
      par: 50,
      hint: "Icy shelves, like conveyor belts, each ending in a candy cap that throws you back. Stars wait at the far ends.",
      talk: {
        rose: "Toys coming down the line!",
        ivy: "The candy caps bounce you back the way you came.",
        glimmer: "Am I a toy now? I feel like a very shiny toy.",
        mood: "wow"
      },
      build(a) {
        a.rect(20, 36, 84, 40, ICE2);
        a.rect(84, 30, 88, 40, CANDY2);
        a.rect(44, 60, 108, 64, ICE2);
        a.rect(40, 54, 44, 64, CANDY2);
        a.rect(20, 84, 84, 88, ICE2);
        a.rect(84, 78, 88, 88, CANDY2);
        a.start(50, 24);
        a.star(28, 30);
        a.star(108, 28);
        a.star(100, 54);
        a.star(28, 78);
        a.star(64, 108);
        a.exitAt(90, 56);
      }
    },
    {
      name: "Bouncy Castle",
      par: 30,
      hint: "The whole rim is candy: every touch of the glass bounces you back in. The wreath is on the castle roof.",
      talk: {
        rose: "Shoes off for the bouncy castle!",
        ivy: "The edge bounces. Small turns keep you in control.",
        glimmer: "Boing! Boing! I could do this all day!",
        mood: "happy"
      },
      build(a) {
        ring(a, 57, 63, CANDY2);
        a.rect(48, 60, 80, 92, WALL2);
        a.rect(44, 48, 52, 60, WALL2);
        a.rect(76, 48, 84, 60, WALL2);
        a.start(64, 24);
        starRing(a, 6, 49, 0);
        a.exit(64, 53);
      }
    },
    {
      name: "Gumdrop Hills",
      par: 55,
      hint: "Three snowy hills with gumdrops on top. Stars are buried inside the hills.",
      talk: {
        rose: "Gumdrops! Save me a green one.",
        ivy: "Dig into each hill. Shake if Glimmer gets stuck.",
        glimmer: "Snow hills AND sweets? Someone here knows me well.",
        mood: "love"
      },
      build(a) {
        disc(a, 34, 100, 20, SNOW2);
        disc(a, 94, 100, 20, SNOW2);
        disc(a, 64, 112, 18, SNOW2);
        disc(a, 34, 76, 4, CANDY2);
        disc(a, 94, 76, 4, CANDY2);
        a.start(64, 30);
        a.star(34, 100);
        a.star(94, 100);
        a.star(64, 110);
        a.star(64, 60);
        a.star(20, 60);
        a.exitAt(-90, 56);
      }
    },
    {
      name: "Ribbon Stripes",
      par: 45,
      hint: "Three rows of ribbon with gaps just wide enough for Glimmer. Find the gaps to drop through.",
      talk: {
        rose: "Like a parcel all tied up!",
        ivy: "The gaps are narrow. Line up, then drop.",
        glimmer: "Ribbons! I am basically a present now.",
        mood: "happy"
      },
      build(a) {
        a.rect(30, 20, 98, 30, SNOW2);
        for (const [y, x0] of [[36, 2], [60, 11], [84, 2]]) {
          for (let x = x0, k = 0; x < 128; x += 18, k++) a.rect(x, y, x + 10, y + 4, k % 2 ? ICE2 : WALL2);
        }
        a.start(64, 14);
        a.star(24, 48);
        a.star(100, 48);
        a.star(64, 72);
        a.star(30, 96);
        a.star(98, 96);
        a.star(40, 24);
        a.exitAt(90, 56);
      }
    },
    {
      name: "Nutcracker March",
      par: 55,
      hint: "Four nutcracker soldiers stand guard with candy hats. Stars hide between them under the snow.",
      talk: {
        rose: "Left, right, left! Look at them march.",
        ivy: "The hats are bouncy. You can pass under the soldiers too.",
        glimmer: "Ten-hut! Glimmer reporting for duty!",
        mood: "happy"
      },
      build(a) {
        a.rect(20, 24, 108, 32, SNOW2);
        for (const x of [28, 50, 72, 94]) {
          a.rect(x, 56, x + 6, 100, WALL2);
          a.rect(x - 1, 48, x + 7, 56, CANDY2);
        }
        a.start(40, 16);
        a.star(42, 78);
        a.star(64, 78);
        a.star(86, 78);
        a.star(64, 36);
        a.star(64, 110);
        a.exitAt(180, 56);
      }
    },
    {
      name: "Workshop Floor",
      par: 55,
      hint: "The end of the workshop: ice, candy, snow, holly and a gingerbread box with a star inside. Smash in!",
      talk: {
        rose: "The whole workshop at once!",
        ivy: "The star in the box: hit it hard to break in.",
        glimmer: "This is where all the toys get made! Including... me?",
        mood: "wow"
      },
      build(a) {
        a.rect(78, 60, 98, 69, SNOW2);
        a.rect(14, 44, 70, 48, ICE2);
        a.rect(70, 40, 74, 48, CANDY2);
        a.rect(58, 72, 116, 76, WALL2);
        a.rect(80, 69, 96, 72, HOLLY2);
        a.rect(24, 84, 48, 88, GINGER2);
        a.rect(24, 84, 27, 104, GINGER2);
        a.rect(45, 84, 48, 104, GINGER2);
        a.rect(24, 101, 48, 104, GINGER2);
        disc(a, 64, 100, 4, CANDY2);
        a.start(50, 30);
        a.star(36, 94);
        a.star(88, 64);
        a.star(24, 36);
        a.star(104, 84);
        a.star(64, 22);
        a.exitAt(90, 56);
      }
    }
  ];

  // src/chapters/ginger.ts
  var GINGER_TOWN = [
    {
      name: "Cookie Jar",
      par: 65,
      hint: "Welcome to Gingerbread Town! Three stars are in the cookie jar. Drop on the gingerbread lid hard to break in.",
      talk: {
        rose: "Hands out of the cookie jar! Well... baubles out.",
        ivy: "Hit the lid hard and it crumbles.",
        glimmer: "Cookies! I can not eat them, but I can smash them.",
        mood: "happy"
      },
      build(a) {
        a.rect(40, 56, 44, 100, WALL2);
        a.rect(84, 56, 88, 100, WALL2);
        a.rect(40, 96, 88, 100, WALL2);
        a.rect(44, 56, 84, 60, GINGER2);
        a.start(64, 46);
        a.star(50, 90);
        a.star(64, 90);
        a.star(78, 90);
        a.starAt(0, 54);
        a.starAt(-90, 54);
        a.exitAt(90, 56);
      }
    },
    {
      name: "Crumb Trail",
      par: 55,
      hint: "Three gingerbread walls split the globe. Build up speed across each room and crash through.",
      talk: {
        rose: "Follow the crumbs!",
        ivy: "Turn the globe on its side to get a long run up.",
        glimmer: "Crash through walls? This is my kind of town.",
        mood: "wow"
      },
      build(a) {
        for (const x of [40, 62, 84]) a.rect(x, 0, x + 4, 128, GINGER2);
        a.start(24, 44);
        a.star(22, 76);
        a.star(53, 84);
        a.star(53, 40);
        a.star(75, 112);
        a.star(104, 64);
        a.exitAt(0, 56);
      }
    },
    {
      name: "Gingerbread Houses",
      par: 55,
      hint: "A star in every house. The doors are in the floors, or you can make a door of your own.",
      talk: {
        rose: "Knock knock! Is anybody home?",
        ivy: "Doors are underneath. Or just break a wall.",
        glimmer: "Little houses! Do the people inside have tiny baubles too?",
        mood: "love"
      },
      build(a) {
        a.rect(16, 40, 44, 50, SNOW2);
        a.rect(84, 40, 112, 50, SNOW2);
        house(a, 16, 62, 28, 24, GINGER2, GINGER2);
        house(a, 50, 76, 28, 24, GINGER2, GINGER2);
        house(a, 84, 62, 28, 24, GINGER2, GINGER2);
        a.start(64, 24);
        a.star(30, 74);
        a.star(64, 88);
        a.star(98, 74);
        a.star(64, 44);
        a.star(64, 114);
        a.exitAt(-90, 56);
      }
    },
    {
      name: "Icing Rooftops",
      par: 75,
      hint: "The roofs are iced and slippery. Stars sit on top of both houses and inside them.",
      talk: {
        rose: "Fresh icing! Do not slip!",
        ivy: "Ice on the roofs. Roll slowly over the peaks.",
        glimmer: "Iced roofs! Like a cake. A big, slippery cake.",
        mood: "wow"
      },
      build(a) {
        house(a, 20, 64, 30, 24, GINGER2, ICE2);
        house(a, 78, 64, 30, 24, GINGER2, ICE2);
        a.rect(60, 40, 68, 100, WALL2);
        a.start(40, 104);
        a.star(35, 48);
        a.star(93, 48);
        a.star(35, 80);
        a.star(93, 80);
        a.star(64, 34);
        a.star(64, 112);
        a.exitAt(-90, 56);
      }
    },
    {
      name: "Baker's Oven",
      par: 70,
      hint: "The round oven is all gingerbread. Smash in for the stars, then smash out again.",
      talk: {
        rose: "Something smells delicious!",
        ivy: "Break in, then break out. The oven is closed all round.",
        glimmer: "Is it warm in there? I could use warming up.",
        mood: "happy"
      },
      build(a) {
        a.polar(46, 62, 30, 150, SNOW2);
        ring(a, 20, 26, GINGER2);
        a.polar(10, 20, 40, 140, SNOW2);
        a.start(64, 14);
        a.star(64, 56);
        a.star(56, 70);
        a.star(72, 70);
        a.starAt(-45, 44);
        a.starAt(-135, 44);
        a.starAt(90, 46);
        a.exitAt(180, 56);
      }
    },
    {
      name: "Shortbread Stairs",
      par: 60,
      hint: "Shortbread steps go down to the right. Under the snow at the bottom there is holly, so keep it covered.",
      talk: {
        rose: "Step, step, step... crunch!",
        ivy: "Holly lies under that snow. Keep it buried.",
        glimmer: "Stairs made of biscuits! Mind if I take them two at a time?",
        mood: "happy"
      },
      build(a) {
        a.polar(57, 63, 72, 108, HOLLY2);
        a.polar(42, 57, 62, 118, SNOW2);
        for (let k = 0; k < 5; k++) a.rect(16 + k * 18, 36 + k * 14, 34 + k * 18, 40 + k * 14, GINGER2);
        a.start(30, 24);
        for (let k = 0; k < 5; k++) a.star(25 + k * 18, 29 + k * 14);
        a.exitAt(0, 54);
      }
    },
    {
      name: "Sweet Street",
      par: 40,
      hint: "Candy walls at both ends of the street fling you into the gingerbread. Use the bounce to break through.",
      talk: {
        rose: "The sweetest street in town!",
        ivy: "Bounce off the candy for the speed to break the walls.",
        glimmer: "Candy at both ends? Boing, crunch, boing, crunch!",
        mood: "happy"
      },
      build(a) {
        a.rect(10, 80, 118, 84, WALL2);
        a.rect(58, 80, 70, 84, EMPTY2);
        a.rect(36, 56, 40, 80, GINGER2);
        a.rect(88, 56, 92, 80, GINGER2);
        a.rect(4, 56, 14, 80, CANDY2);
        a.rect(114, 56, 124, 80, CANDY2);
        a.start(50, 30);
        a.star(24, 70);
        a.star(64, 70);
        a.star(104, 70);
        a.star(64, 100);
        a.star(64, 36);
        a.exitAt(90, 56);
      }
    },
    {
      name: "Ginger Maze",
      par: 90,
      hint: "A maze of walls. Some doorways are blocked by gingerbread: smash them for a shortcut.",
      talk: {
        rose: "Which way? This way! No, that way!",
        ivy: "Gingerbread doors are shortcuts. Grey walls are not.",
        glimmer: "A maze! I am going to get so delightfully lost.",
        mood: "wow"
      },
      build(a) {
        for (const y of [44, 84]) a.rect(0, y - 1, 128, y + 2, WALL2);
        for (const x of [44, 84]) a.rect(x - 1, 0, x + 2, 128, WALL2);
        const door = (x0, y0, x1, y1, ginger) => a.rect(x0, y0, x1, y1, ginger ? GINGER2 : EMPTY2);
        door(57, 43, 71, 46, false);
        door(43, 57, 46, 71, false);
        door(14, 43, 28, 46, false);
        door(14, 83, 28, 86, false);
        door(43, 92, 46, 106, false);
        door(83, 92, 86, 106, false);
        door(100, 83, 114, 86, false);
        door(83, 57, 86, 71, true);
        door(57, 83, 71, 86, true);
        door(100, 43, 114, 46, true);
        a.start(64, 26);
        a.star(26, 34);
        a.star(104, 66);
        a.star(64, 74);
        a.star(26, 100);
        a.star(102, 104);
        a.exit(64, 104);
      }
    },
    {
      name: "Crumbling Bridge",
      par: 50,
      hint: "A gingerbread bridge over a holly pit. Smash the bridge too hard and there is nothing under you but holly!",
      talk: {
        rose: "Gently over the bridge... gently...",
        ivy: "Hit the bridge hard and it breaks. Holly waits below.",
        glimmer: "Crumbling? Holly underneath? Who builds these bridges?",
        mood: "scared"
      },
      build(a) {
        a.polar(54, 63, 55, 125, HOLLY2);
        a.polar(48, 62, 220, 320, SNOW2);
        a.rect(20, 76, 44, 80, GINGER2);
        a.rect(52, 84, 76, 88, GINGER2);
        a.rect(84, 76, 108, 80, GINGER2);
        a.start(30, 70);
        a.star(64, 78);
        a.star(98, 70);
        a.starAt(180, 54);
        a.starAt(0, 54);
        a.starAt(-90, 54);
        a.exitAt(-90, 56);
      }
    },
    {
      name: "Town Hall",
      par: 60,
      hint: "The end of Gingerbread Town! Three stars inside the hall and three outside. Break in through any wall.",
      talk: {
        rose: "The town hall clock is about to strike!",
        ivy: "Every wall of the hall is gingerbread. Pick one and smash.",
        glimmer: "A whole town hall, just for us? I feel very important.",
        mood: "love"
      },
      build(a) {
        a.polar(40, 62, 200, 340, SNOW2);
        house(a, 34, 60, 60, 40, GINGER2, WALL2);
        a.rect(58, 26, 70, 44, WALL2);
        disc(a, 64, 32, 3, CANDY2);
        a.rect(18, 86, 22, 96, GINGER2);
        a.rect(106, 86, 110, 96, GINGER2);
        a.start(64, 112);
        a.star(48, 86);
        a.star(80, 86);
        a.star(64, 72);
        a.starAt(180, 50);
        a.starAt(0, 50);
        a.starAt(-120, 50);
        a.exitAt(-90, 56);
      }
    }
  ];

  // src/chapters/summit.ts
  var SUMMIT = [
    {
      name: "Holly Garden",
      par: 65,
      hint: "Welcome to the Starlit Summit! Holly beds line the floor under a blanket of snow. Keep them covered.",
      talk: {
        rose: "A whole garden of holly. Lovely to look at...",
        ivy: "...and terrible to touch. Keep the snow on it.",
        glimmer: "So much holly. I will be extra careful, {name}. Promise.",
        mood: "scared"
      },
      build(a) {
        a.polar(56, 63, 60, 80, HOLLY2);
        a.polar(56, 63, 100, 120, HOLLY2);
        a.polar(44, 56, 55, 125, SNOW2);
        a.rect(40, 42, 44, 72, WALL2);
        a.rect(84, 42, 88, 72, WALL2);
        disc(a, 42, 38, 3, HOLLY2);
        disc(a, 86, 38, 3, HOLLY2);
        a.start(64, 24);
        a.star(64, 52);
        a.star(24, 60);
        a.star(104, 60);
        a.starAt(70, 48);
        a.starAt(110, 48);
        a.exitAt(90, 52);
      }
    },
    {
      name: "Mistletoe Arch",
      par: 60,
      hint: "An arch of holly overhead with stars beneath it. Pour snow up onto the arch before you go up there yourself.",
      talk: {
        rose: "Stars under the mistletoe!",
        ivy: "Snow first, then Glimmer. Always snow first.",
        glimmer: "Mistletoe? Does that mean someone has to kiss a bauble?",
        mood: "love"
      },
      build(a) {
        a.polar(10, 30, 30, 150, SNOW2);
        a.polar(46, 50, 200, 340, HOLLY2);
        a.start(64, 84);
        a.starAt(-90, 38);
        a.starAt(-130, 38);
        a.starAt(-50, 38);
        a.star(64, 98);
        a.starAt(0, 40);
        a.starAt(180, 40);
        a.exitAt(90, 56);
      }
    },
    {
      name: "Prickly Pass",
      par: 60,
      hint: "A narrow pass with holly teeth above and below. Roll through the middle, slow and straight.",
      talk: {
        rose: "Teeth! The pass has teeth!",
        ivy: "Stay in the middle of the pass. Slow and straight.",
        glimmer: "Deep breath, Glimmer. You can do this. We can do this!",
        mood: "scared"
      },
      build(a) {
        a.rect(30, 30, 98, 40, SNOW2);
        a.rect(20, 52, 108, 56, WALL2);
        a.rect(20, 74, 108, 78, WALL2);
        for (let x = 30; x < 98; x += 16) a.rect(x, 56, x + 4, 59, HOLLY2);
        a.start(40, 22);
        a.star(36, 68);
        a.star(64, 68);
        a.star(92, 68);
        a.star(64, 26);
        a.star(64, 100);
        a.exitAt(90, 56);
      }
    },
    {
      name: "Northern Lights",
      par: 55,
      hint: "A calm night under the northern lights. Three icy arcs, and stars between them.",
      talk: {
        rose: "Look up! The sky is dancing.",
        ivy: "No holly tonight. Just ice. Enjoy it.",
        glimmer: "Green, blue, purple... the sky is glowing like me!",
        mood: "love"
      },
      build(a) {
        a.polar(24, 27, 225, 315, ICE2);
        a.polar(36, 39, 210, 330, ICE2);
        a.polar(48, 51, 195, 345, ICE2);
        disc(a, 44, 92, 4, CANDY2);
        disc(a, 84, 92, 4, CANDY2);
        a.start(64, 64);
        a.starAt(-90, 32);
        a.starAt(-90, 44);
        a.starAt(-90, 56);
        a.starAt(-150, 44);
        a.starAt(-30, 44);
        a.star(64, 104);
        a.exitAt(90, 56);
      }
    },
    {
      name: "Snow Angel",
      par: 60,
      hint: "A snow angel with holly wings. The stars are round its edges. Mind the wings!",
      talk: {
        rose: "Make a snow angel! Arms up, arms down!",
        ivy: "Her wings are holly. Go round, not through.",
        glimmer: "An angel! She is watching over us. Hi, angel!",
        mood: "happy"
      },
      build(a) {
        a.polar(40, 62, 30, 150, SNOW2);
        a.polar(46, 62, 200, 340, SNOW2);
        disc(a, 64, 40, 6, WALL2);
        tree(a, 64, 48, 30, WALL2);
        line(a, 34, 54, 50, 62, 3, HOLLY2);
        line(a, 94, 54, 78, 62, 3, HOLLY2);
        a.start(64, 24);
        a.star(28, 40);
        a.star(100, 40);
        a.star(40, 92);
        a.star(88, 92);
        a.star(64, 110);
        a.exitAt(-90, 56);
      }
    },
    {
      name: "Comet Tail",
      par: 55,
      hint: "A holly pit below and candy walls at the sides. Bounce off the candy and fly over the pit for the stars.",
      talk: {
        rose: "A comet! Make a wish!",
        ivy: "The snow over the pit will not last. Be quick.",
        glimmer: "I wish... for us to reach that wreath! Wish granted?",
        mood: "wow"
      },
      build(a) {
        a.polar(40, 60, 220, 320, SNOW2);
        a.polar(53, 63, 62, 118, HOLLY2);
        a.polar(56, 63, 150, 175, CANDY2);
        a.polar(56, 63, 5, 30, CANDY2);
        a.rect(54, 48, 74, 52, WALL2);
        a.start(64, 42);
        a.starAt(90, 40);
        a.starAt(70, 36);
        a.starAt(110, 36);
        a.starAt(-90, 54);
        a.starAt(-150, 54);
        a.starAt(-30, 54);
        a.exitAt(-90, 56);
      }
    },
    {
      name: "Reindeer Ridge",
      par: 55,
      hint: "Three peaks with holly on top. Stars wait in the valleys below. Roll under the peaks, never over them!",
      talk: {
        rose: "Reindeer were here! Look at the hoof prints.",
        ivy: "The tops of the peaks are holly. Stay in the valleys.",
        glimmer: "Mountains! I can see the whole valley from... no, I can not. I am inside a globe.",
        mood: "happy"
      },
      build(a) {
        a.polar(44, 62, 210, 330, SNOW2);
        tree(a, 26, 88, 20, WALL2);
        tree(a, 64, 76, 32, WALL2);
        tree(a, 102, 88, 20, WALL2);
        disc(a, 26, 87, 2.5, HOLLY2);
        disc(a, 64, 75, 2.5, HOLLY2);
        disc(a, 102, 87, 2.5, HOLLY2);
        a.start(64, 24);
        a.star(44, 116);
        a.star(84, 116);
        a.starAt(-90, 54);
        a.starAt(200, 54);
        a.starAt(-20, 54);
        a.exitAt(180, 56);
      }
    },
    {
      name: "Frostbite",
      par: 65,
      hint: "Icy shelves that end in holly. On ice Glimmer slides, so brake early and turn gently.",
      talk: {
        rose: "Ice and holly together? That is just mean.",
        ivy: "Brake early. Ice does not forgive.",
        glimmer: "Slippery AND prickly. My two least favourite things.",
        mood: "scared"
      },
      build(a) {
        a.rect(24, 36, 40, 44, SNOW2);
        a.rect(20, 44, 80, 48, ICE2);
        a.rect(80, 40, 84, 48, HOLLY2);
        a.rect(48, 72, 108, 76, ICE2);
        a.rect(44, 68, 48, 76, HOLLY2);
        a.polar(54, 63, 30, 150, ICE2);
        a.start(40, 24);
        a.star(30, 32);
        a.star(68, 38);
        a.star(100, 66);
        a.star(60, 64);
        a.star(64, 104);
        a.star(100, 30);
        a.exitAt(90, 56);
      }
    },
    {
      name: "Midnight Bells",
      par: 75,
      hint: "Three gingerbread bells, each with a star inside and a holly clapper. Get in from below, carefully.",
      talk: {
        rose: "It is nearly midnight! Ring the bells!",
        ivy: "The clappers are holly. Slip past them.",
        glimmer: "Ding dong! Almost Christmas, {name}. I can feel it.",
        mood: "love"
      },
      build(a) {
        a.polar(46, 62, 30, 150, SNOW2);
        for (const [x, y] of [[36, 44], [92, 44], [64, 80]]) {
          disc(a, x, y, 10, GINGER2);
          disc(a, x, y + 2, 7, EMPTY2);
          a.rect(x - 10, y + 3, x + 11, y + 11, EMPTY2);
          disc(a, x, y + 6, 1.5, HOLLY2);
        }
        a.start(64, 58);
        a.star(36, 42);
        a.star(92, 42);
        a.star(64, 78);
        a.star(64, 24);
        a.starAt(150, 50);
        a.starAt(30, 50);
        a.exitAt(-90, 56);
      }
    },
    {
      name: "Christmas Morning",
      par: 90,
      hint: "The very last globe! Climb up through the heart of the tree, put the star on top, then bring Glimmer home to the presents.",
      talk: {
        rose: "It is Christmas morning! Wake up, wake up!",
        ivy: "One last tree to light. Together, Rose.",
        glimmer: "Christmas morning, {name}! Our very last globe. Let us make it the brightest.",
        mood: "love"
      },
      build(a) {
        a.polar(52, 62, 225, 315, SNOW2);
        a.polar(56, 63, 60, 120, ICE2);
        line(a, 58, 26, 40, 46, 3, WALL2);
        line(a, 70, 26, 88, 46, 3, WALL2);
        line(a, 57, 48, 32, 68, 3, WALL2);
        line(a, 71, 48, 96, 68, 3, WALL2);
        line(a, 57, 70, 24, 92, 3, WALL2);
        line(a, 71, 70, 104, 92, 3, WALL2);
        for (const [x, y] of [[40, 46], [88, 46], [32, 68], [96, 68], [24, 92], [104, 92]]) disc(a, x, y, 2.5, HOLLY2);
        a.rect(60, 92, 68, 108, GINGER2);
        a.rect(34, 98, 44, 106, CANDY2);
        a.rect(84, 98, 94, 106, CANDY2);
        a.start(50, 114);
        a.star(64, 36);
        a.star(64, 58);
        a.star(64, 80);
        a.starAt(190, 54);
        a.starAt(-10, 54);
        a.starAt(-90, 54);
        a.exitAt(90, 56);
      }
    }
  ];

  // src/chapters/village.ts
  var VILLAGE = [
    {
      name: "Lantern Row",
      par: 45,
      hint: "Three shelves, lanterns at every end. Tip the globe gently so Glimmer rolls along a shelf instead of flying off it.",
      talk: {
        rose: "Every lantern on the row is out!",
        ivy: "Roll along each shelf. The stars sit right at the ends.",
        glimmer: "Lanterns! I love a lantern. Light them all, {name}!",
        mood: "happy"
      },
      build(a) {
        a.rect(32, 32, 68, 38, SNOW2);
        a.rect(60, 56, 96, 62, SNOW2);
        a.rect(32, 80, 68, 86, SNOW2);
        a.rect(28, 38, 72, 42, WALL2);
        a.rect(56, 62, 100, 66, WALL2);
        a.rect(28, 86, 72, 90, WALL2);
        a.start(50, 24);
        a.star(22, 34);
        a.star(84, 40);
        a.star(106, 58);
        a.star(22, 80);
        a.star(50, 104);
        a.exitAt(90, 56);
      }
    },
    {
      name: "Village Square",
      par: 50,
      hint: "The square is split four ways. Each corner hides a star: go round the ends of the cross to reach them.",
      talk: {
        rose: "Four corners, four stars. Which first?",
        ivy: "Round the ends of the cross. The middle is solid.",
        glimmer: "The village square! I can see every corner from here.",
        mood: "wow"
      },
      build(a) {
        a.polar(40, 60, 100, 170, SNOW2);
        a.polar(40, 60, 280, 350, SNOW2);
        a.rect(61, 30, 67, 98, WALL2);
        a.rect(30, 61, 98, 67, WALL2);
        a.start(40, 28);
        a.star(48, 48);
        a.star(82, 46);
        a.star(46, 82);
        a.star(82, 82);
        a.starAt(135, 50);
        a.exitAt(-90, 54);
      }
    }
  ];

  // src/chapters/woods.ts
  var WOODS = [
    {
      name: "Pine Needles",
      par: 45,
      hint: "Welcome to the Frosted Woods! Snow slides off the pines. Weave between the trees for the stars.",
      talk: {
        rose: "Mind the needles. They tickle!",
        ivy: "Snow slides off the branches. Watch where it lands.",
        glimmer: "Real pine trees! It smells like Christmas in here.",
        mood: "love"
      },
      build(a) {
        a.rect(32, 46, 48, 54, SNOW2);
        a.rect(80, 46, 96, 54, SNOW2);
        a.rect(56, 8, 72, 18, SNOW2);
        tree(a, 40, 54, 28, WALL2);
        tree(a, 88, 54, 28, WALL2);
        tree(a, 64, 18, 24, WALL2);
        a.start(64, 92);
        a.star(64, 66);
        a.star(20, 60);
        a.star(108, 60);
        a.star(40, 30);
        a.star(64, 110);
        a.exitAt(180, 56);
      }
    },
    {
      name: "Buried Treasure",
      par: 50,
      hint: "Five stars are buried deep in the drift. Dig with shakes, and do not sit still in the snow too long: Glimmer can freeze!",
      talk: {
        rose: "X marks the spot. Somewhere under all that.",
        ivy: "Shake often. If the frost ring fills, Glimmer freezes.",
        glimmer: "Buried treasure? I was born for this. Well, made for this.",
        mood: "wow"
      },
      build(a) {
        a.polar(0, 59, 15, 165, SNOW2);
        a.rect(14, 52, 34, 55, WALL2);
        a.rect(94, 52, 114, 55, WALL2);
        a.start(64, 30);
        a.starAt(90, 20);
        a.starAt(50, 40);
        a.starAt(130, 40);
        a.starAt(70, 52);
        a.starAt(110, 52);
        a.exitAt(-90, 54);
      }
    },
    {
      name: "Snow Tunnels",
      par: 45,
      hint: "The tunnels zigzag down the globe. Clear the snow out of each one on the way.",
      talk: {
        rose: "Left, right, left. It is a snowy switchback!",
        ivy: "Each tunnel opens at the opposite end.",
        glimmer: "Tunnels! Echo! Echo... echo...",
        mood: "happy"
      },
      build(a) {
        a.rect(30, 26, 70, 38, SNOW2);
        a.rect(60, 50, 96, 62, SNOW2);
        a.rect(30, 74, 70, 86, SNOW2);
        a.rect(0, 38, 100, 42, WALL2);
        a.rect(28, 62, 128, 66, WALL2);
        a.rect(0, 86, 100, 90, WALL2);
        a.start(40, 20);
        a.star(110, 30);
        a.star(14, 52);
        a.star(80, 54);
        a.star(110, 76);
        a.star(40, 102);
        a.exitAt(90, 54);
      }
    },
    {
      name: "Hourglass",
      par: 70,
      hint: "Turn the globe over and the snow pours through the neck like sand in an hourglass.",
      talk: {
        rose: "Tick tock! Time to flip it.",
        ivy: "The stars up top are under the snow. Pour it out first.",
        glimmer: "I'm in an hourglass! Does that make me the sand?",
        mood: "wow"
      },
      build(a) {
        a.polar(14, 60, 225, 315, SNOW2);
        a.polar(9, 63, 150, 210, WALL2);
        a.polar(9, 63, -30, 30, WALL2);
        a.start(64, 100);
        a.starAt(-90, 48);
        a.starAt(-120, 40);
        a.starAt(-60, 40);
        a.starAt(65, 44);
        a.starAt(115, 44);
        a.exitAt(90, 56);
      }
    },
    {
      name: "Frozen Pond",
      par: 45,
      hint: "The pond is pure ice: Glimmer slides and will not stop easily. Snow banks give some grip.",
      talk: {
        rose: "Skating! Can I have a go after you?",
        ivy: "Ice keeps you sliding. Brake in the snow banks.",
        glimmer: "Wheee, I can skate! Sort of. Mostly sliding.",
        mood: "happy"
      },
      build(a) {
        a.polar(48, 63, 20, 160, ICE2);
        a.rect(26, 55, 46, 60, SNOW2);
        a.rect(82, 55, 102, 60, SNOW2);
        a.rect(24, 60, 48, 64, ICE2);
        a.rect(80, 60, 104, 64, ICE2);
        a.rect(52, 38, 76, 42, ICE2);
        a.start(64, 20);
        a.star(36, 50);
        a.star(92, 50);
        a.star(64, 32);
        a.starAt(90, 40);
        a.starAt(45, 44);
        a.starAt(135, 44);
        a.exitAt(-90, 56);
      }
    },
    {
      name: "Owl's Nest",
      par: 70,
      hint: "Two stars sit in the round nest in the middle. Get in through the side gaps, and back out again.",
      talk: {
        rose: "Shh, the owl is asleep. Who? Who is asleep?",
        ivy: "The nest opens on the left and right only.",
        glimmer: "An owl nest! Hoo hoo! Was that a good owl?",
        mood: "happy"
      },
      build(a) {
        a.rect(14, 32, 40, 40, SNOW2);
        a.rect(88, 80, 114, 88, SNOW2);
        ring(a, 14, 18, WALL2, [-25, 25], [155, 205]);
        a.rect(0, 40, 44, 44, WALL2);
        a.rect(84, 88, 128, 92, WALL2);
        a.start(64, 26);
        a.star(58, 64);
        a.star(70, 64);
        a.star(36, 34);
        a.star(100, 30);
        a.star(88, 100);
        a.star(30, 96);
        a.exitAt(0, 56);
      }
    },
    {
      name: "Sleigh Run",
      par: 40,
      hint: "Three long slopes, back and forth. Ride each one to its end, and catch the star waiting there.",
      talk: {
        rose: "Dashing through the snow! In a one-bauble sleigh!",
        ivy: "Each slope only opens at one end.",
        glimmer: "A sleigh run! Hold on to your cap, {name}!",
        mood: "wow"
      },
      build(a) {
        a.rect(40, 26, 70, 34, SNOW2);
        a.rect(70, 50, 100, 58, SNOW2);
        line(a, 8, 28, 92, 42, 4, WALL2);
        line(a, 122, 55, 36, 70, 4, WALL2);
        line(a, 8, 86, 92, 96, 4, WALL2);
        a.start(30, 22);
        a.star(64, 20);
        a.star(100, 48);
        a.star(28, 76);
        a.star(100, 102);
        a.star(40, 110);
        a.exitAt(90, 56);
      }
    },
    {
      name: "Whiteout",
      par: 60,
      hint: "A blizzard fills the globe. Shake, shake and shake again, and keep Glimmer moving so it does not freeze.",
      talk: {
        rose: "I can not see a thing out there!",
        ivy: "Keep Glimmer moving. Snow packs tight in a whiteout.",
        glimmer: "Where did the world go? Oh, under the snow. All of it.",
        mood: "scared"
      },
      build(a) {
        a.polar(0, 50, 0, 360, SNOW2);
        ring(a, 24, 27, WALL2, [80, 100], [260, 280]);
        a.start(64, 8);
        a.star(64, 64);
        a.starAt(30, 40);
        a.starAt(150, 40);
        a.starAt(-90, 40);
        a.starAt(90, 40);
        a.exitAt(180, 56);
      }
    },
    {
      name: "Twin Firs",
      par: 60,
      hint: "Holly ornaments hang on the twin firs. Bring snow down over them, or roll round them carefully.",
      talk: {
        rose: "Pretty ornaments. Prickly ornaments.",
        ivy: "The valley between the firs holds a star.",
        glimmer: "Two trees, holly baubles... Wait, those are not baubles like me!",
        mood: "scared"
      },
      build(a) {
        a.rect(20, 14, 60, 24, SNOW2);
        a.rect(68, 14, 108, 24, SNOW2);
        tree(a, 40, 30, 40, WALL2);
        tree(a, 88, 30, 40, WALL2);
        disc(a, 40, 28, 2.5, HOLLY2);
        disc(a, 88, 28, 2.5, HOLLY2);
        disc(a, 22, 58, 2.5, HOLLY2);
        disc(a, 106, 58, 2.5, HOLLY2);
        a.start(40, 96);
        a.star(64, 58);
        a.star(64, 92);
        a.star(20, 90);
        a.star(108, 90);
        a.star(64, 14);
        a.exitAt(90, 56);
      }
    },
    {
      name: "Snow Fort",
      par: 50,
      hint: "The end of the woods! Two stars are inside the fort: in through the gate at the top or the window on the right.",
      talk: {
        rose: "A snow fort! Do we storm it?",
        ivy: "In by the gate or the window, then dig.",
        glimmer: "A fort! I'll be the brave knight. Brave bauble. Knight bauble.",
        mood: "happy"
      },
      build(a) {
        a.polar(46, 62, 110, 160, SNOW2);
        a.rect(44, 70, 84, 90, SNOW2);
        a.rect(38, 48, 90, 52, WALL2);
        a.rect(38, 90, 90, 94, WALL2);
        a.rect(38, 48, 42, 94, WALL2);
        a.rect(86, 48, 90, 94, WALL2);
        a.rect(58, 48, 70, 52, EMPTY2);
        a.rect(86, 64, 90, 76, EMPTY2);
        a.rect(34, 40, 46, 48, WALL2);
        a.rect(82, 40, 94, 48, WALL2);
        a.start(64, 24);
        a.star(52, 80);
        a.star(76, 80);
        a.star(20, 64);
        a.star(108, 40);
        a.star(64, 110);
        a.exitAt(-90, 56);
      }
    }
  ];

  // src/levels.ts
  var { EMPTY: EMPTY3, SNOW: SNOW3, WALL: WALL3, ICE: ICE3, CANDY: CANDY3, HOLLY: HOLLY3, GINGER: GINGER3 } = Cell;
  var LEVEL_DEFS = [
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
        a.polar(38, 60, 50, 130, SNOW3);
        a.rect(22, 58, 46, 62, WALL3);
        a.rect(26, 55, 42, 58, HOLLY3);
        a.rect(82, 58, 106, 62, WALL3);
        a.rect(86, 55, 102, 58, HOLLY3);
        a.polar(44, 63, 197, 203, WALL3);
        a.polar(44, 63, 337, 343, WALL3);
        a.rect(52, 34, 76, 38, WALL3);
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
        a.polar(58, 63, 40, 60, CANDY3);
        a.polar(58, 63, 120, 140, CANDY3);
        a.polar(58, 63, 220, 240, CANDY3);
        a.polar(58, 63, 300, 320, CANDY3);
        a.rect(30, 44, 56, 48, ICE3);
        a.rect(72, 44, 98, 48, ICE3);
        a.rect(40, 84, 88, 88, ICE3);
        a.rect(60, 60, 68, 68, CANDY3);
        a.polar(44, 56, 80, 100, SNOW3);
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
        a.polar(48, 63, 70, 110, GINGER3);
        a.polar(52, 63, 78, 102, EMPTY3);
        a.polar(50, 63, 160, 200, GINGER3);
        a.polar(54, 63, 166, 194, EMPTY3);
        a.polar(50, 63, 340, 20, GINGER3);
        a.polar(54, 63, 346, 14, EMPTY3);
        a.rect(44, 40, 84, 44, WALL3);
        a.rect(56, 70, 72, 74, GINGER3);
        a.start(64, 34);
        a.starAt(180, 58);
        a.starAt(0, 58);
        a.starAt(-60, 57);
        a.starAt(-120, 57);
        a.star(64, 66);
        a.polar(30, 46, 120, 150, SNOW3);
        a.exitAt(90, 58);
      }
    },
    {
      name: "Ring of Bells",
      par: 60,
      hint: "You start in the middle. Drop outward through the gaps, but grab the inner stars first: there is no way back in.",
      build(a) {
        a.polar(42, 46, 0, 360, WALL3);
        a.polar(42, 46, -10, 10, EMPTY3);
        a.polar(22, 26, 0, 360, WALL3);
        a.polar(22, 26, 164, 196, EMPTY3);
        a.polar(28, 41, 250, 290, SNOW3);
        a.polar(48, 62, 60, 120, SNOW3);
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
      hint: "Everything you have learned so far, all at once. The whole village is watching, Glimmer.",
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
  function timeLimit(par) {
    return Math.max(150, Math.ceil(par * 3 / 30) * 30);
  }
  var LEVELS = [...LEVEL_DEFS, ...VILLAGE, ...WOODS, ...CANDY_WORKSHOP, ...GINGER_TOWN, ...SUMMIT].map((l) => ({ ...l, limit: l.limit ?? timeLimit(l.par) }));
  var CHAPTERS = [
    { name: "Village Green", first: 0, count: 10 },
    { name: "Frosted Woods", first: 10, count: 10 },
    { name: "Candy Workshop", first: 20, count: 10 },
    { name: "Gingerbread Town", first: 30, count: 10 },
    { name: "Starlit Summit", first: 40, count: 10 }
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
      // A speaking blip; v is the voice's base pitch in Hz. Each blip wobbles a little so speech sounds alive.
      case "chirp": {
        const f = v * (0.85 + Math.random() * 0.35);
        const o = tone(g, f, t, 0.07, "triangle", 0.045);
        o.frequency.exponentialRampToValueAtTime(f * (Math.random() < 0.5 ? 1.25 : 0.8), t + 0.06);
        break;
      }
      case "send":
        tone(g, 660, t, 0.08, "sine", 0.07);
        tone(g, 990, t + 0.06, 0.1, "sine", 0.06);
        break;
      // The run is lost: a slow, falling bell line.
      case "lose":
        [79, 76, 72, 67, 64].forEach((m, k) => bell(g, mtof(m), t + k * 0.22, 0.15, g.sfx, 1.6));
        break;
      // The last seconds of the time limit.
      case "tick":
        tone(g, 1500, t, 0.05, "square", 0.025);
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

  // src/game/lines.ts
  var L = (mood, ...texts) => texts.map((text) => ({ text, mood }));
  var MEET = { text: "Hi! I'm Glimmer, the bauble in this globe. What's your name?", mood: "happy" };
  var LEVEL_OPENERS = [
    { text: 'First snow! Turn the globe and I roll wherever "down" is.', mood: "happy" },
    { text: "So much snow. I hope there is a star under there somewhere.", mood: "wow" },
    { text: "Holly ahead. I'm a bauble, not a pincushion!", mood: "scared" },
    { text: "Candy canes! Bouncy and stripy. My favourite.", mood: "happy" },
    { text: "A gingerbread gate. I can smash it if we go fast enough!", mood: "wow" },
    { text: "Bells! Let's make this globe ring, {name}.", mood: "happy" },
    { text: "That's a lot of snow up there. Gulp.", mood: "scared" },
    { text: "The whole village is watching, {name}. Let's make it shine.", mood: "love" }
  ];
  var AMBIENT = {
    start: L("happy", "Ready when you are, {name}!", "Ooh, a new globe. It smells like pine!", "I'll roll, you turn. Deal?", "My glass is polished and I am ready!"),
    retry: L("happy", "Again! I like this part.", "Round two. I've got a good feeling.", "Fresh start, same brave bauble!"),
    star: L("happy", "Got one!", "Shiny!", "Ooh, warm and twinkly!", "Star caught! {left} to go.", "Into my pocket. Wait, I don't have pockets.", "{left} more, {name}!"),
    open: L("love", "The wreath is glowing! Take me there!", "All the stars! Now to the wreath, {name}!", "Look, it's lit! Let's go!"),
    pop: L("ouch", "Ow ow ow! Prickly!", "Pop! I'm okay, I'm okay.", "Holly bites! Back to the start I go.", "Note to self: holly is NOT a pillow."),
    respawn: L("happy", "Ta-da! Good as new.", "I'm back! Did you miss me?", "Fresh glass, same me!"),
    bump: L("dizzy", "Oof!", "Bonk!", "My cap!", "I saw stars. Not the useful kind."),
    boing: L("happy", "Boing!", "Wheee, candy!", "Bouncy bouncy!"),
    break: L("happy", "Crunch! Smashed it!", "Sorry, gingerbread!", "Crumbs everywhere!"),
    shake: L("wow", "Whoa, snowstorm!", "Brrr, everything's swirly!", "Shake shake shake!", "Wheee, flurries!"),
    fast: L("scared", "Too fast! I might crack!", "Slow down! I'm made of glass!", "Eek! Gently, gently!", "If I hit the glass like this... crunch!"),
    smash: L("ouch", "Crack! Too hard, too hard!", "Ow! Glass and walls do NOT mix.", "I'm made of glass, remember? Gently!", "Crunch. That was me. Gentler next time?"),
    frozen: L("sleepy", "Brrr... I froze solid in there.", "Too long in the snow. My nose is an icicle!", "Frozen bauble! Shake me out sooner next time."),
    freezing: L("scared", "I'm freezing in here! Shake the globe!", "So cold... can't... move... Shake me out!", "Brrr! Dig me out, {name}!"),
    lastLife: L("scared", "Last heart, {name}. Careful now!", "That's my last heart! Slow and steady.", "One heart left. No pressure. Lots of pressure."),
    hurry: L("wow", "The snow is settling! Hurry, {name}!", "Thirty seconds! Let's roll!", "Quick, quick! Time is nearly up!"),
    stuck: L("scared", "Mmmf! It's dark in here!", "Snow in my eyes! Shake me out?", "Is it night already? Oh. I'm buried."),
    idle: L("sleepy", "Hello? Anyone turning?", "I could nap in this snow...", "Just admiring the view. It's nice in here.", "Hum de hum..."),
    danger: L("scared", "Eek! Holly!", "Careful, careful!", "Pointy leaves! Pointy leaves!"),
    close: L("happy", "Almost there!", "I can feel the warm glow!", "So close, {name}!"),
    slow: L("smile", "No rush. The snow isn't going anywhere.", "We will get there. I believe in us!"),
    win: L("love", "We did it, {name}!", "Yay! Home in the wreath!", "Best team in any globe!")
  };
  var JOKES = [
    "What do snowmen eat for breakfast? Frosted flakes!",
    "Why did the bauble go to school? To get a little brighter!",
    "What's a snowglobe's favourite dance? The shake, of course!",
    "Why are Christmas trees bad at knitting? They keep dropping their needles!",
    "What do you call a snowman in July? A puddle!",
    "Why did the gingerbread go to the doctor? It was feeling crumby!",
    `What did the wreath say to the bauble? "Come on in, you're lit!"`,
    "How do stars stay in touch? They keep twinkling at each other!"
  ];
  var REPLIES = {
    greet: L("happy", "Hi, {name}! Lovely to see you.", "Hello hello! *wiggles*", "Hey there! Ready to roll?"),
    howareyou: L("happy", "Shiny and round, thanks!", "A bit cold, but I'm made of glass, so that's normal.", "Happy! Snow is my favourite weather."),
    praise: L("love", "Aww, you're making me blush. Look, I'm extra red!", "Thanks! You're turning like a pro.", "Teamwork! You turn, I roll."),
    cheer: L("happy", "Here I go!", "Yes! Let's do this!", "Hold on to your snowflakes!", "Rolling, rolling, rolling!"),
    sorry: L("smile", "It's okay! I bounce back.", "No harm done. Well, a little harm. Mostly none!", "Forgiven! Maybe tilt a bit gentler?"),
    thanks: L("happy", "Any time, {name}!", "Thank YOU for turning the globe.", "You're welcome!"),
    help: L("smile", "Hmm, let me look around..."),
    count: L("smile", "{left} more stars to find!"),
    joke: L("happy", "{joke}"),
    christmas: L("love", "Merry Christmas, {name}! You're the best present a bauble could get.", "Merry Christmas! Can you hear the bells?", "Happy holidays! Let's light every globe."),
    love: L("love", "Aww! I like you too, {name}!", "You're my favourite globe-turner.", "*happy jingle*"),
    name: L("happy", "{name}! What a sparkly name. Nice to meet you!", "Got it, {name}. I'll remember that!"),
    askname: L("happy", "You're {name}! I'd never forget."),
    who: L("happy", "I'm Glimmer! A bauble who lives in this snowglobe. You're the one who turns it."),
    rose: L("smile", "Rose is the brave one. She loves a big bounce!"),
    ivy: L("smile", "Ivy is the clever one. Ask her for tips!"),
    scared: L("scared", "I'm a little scared too. But we've got this!", "Hold my... well, I don't have hands. But I'm right here!"),
    bye: L("smile", "Bye for now! I'll keep the snow warm.", "See you soon, {name}!"),
    mean: L("ouch", "Hey! I'm doing my best. I'm a round thing in a snowstorm.", "Ouch. That stung more than holly."),
    laugh: L("happy", "Hee hee!", "Haha! You're funny, {name}.", "*giggles in glass*"),
    food: L("happy", "I'd share the gingerbread, but I keep smashing it.", "Is there cocoa in this globe? No? Pity."),
    quiet: L("smile", `Okay, I'll keep it down. Say "chat" when you want me again.`),
    chatty: L("happy", "Yay! Chatter time!"),
    yes: L("happy", "Great!", "Wonderful!"),
    no: L("smile", "Hmm, okay!", "Fair enough!"),
    question: L("smile", "Ooh, good question. I'm just a bauble, though!", "Hmm, the snow might know. I do not!", "I'd answer, but my head is full of glitter."),
    unknown: L("smile", "Mm-hm! I'm listening.", "The snow is loud in here, but I heard you!", "Ooh, interesting!", "If you say so, {name}!"),
    typename: L("happy", "Type your name and I'll remember it!"),
    friend: L("happy", "Friend it is! That's my favourite word anyway."),
    highfive: L("love", "*clink* Glass five!", "Up high! Well, as high as a bauble goes."),
    brave: L("love", "Only because you were turning!", "I'm brave when you're here, {name}.")
  };
  var CONTEXT_REPLIES = {
    pop: {
      howareyou: L("dizzy", "A little dizzy, but bauble-strong!", "I'm fine! Glass is tougher than it looks."),
      cheer: L("happy", "Again! This time I'll dodge.", "Back on my feet. Well, my roundness!")
    },
    bump: { howareyou: L("dizzy", "Seeing double. Two globes! Twice the fun.") },
    stuck: {
      cheer: L("happy", "Dig dig dig! A shake would help!"),
      howareyou: L("scared", "Mmf! I can hear you! Shake the globe!")
    },
    star: { praise: L("love", "I have a nose for stars. Well, no nose. But still!") },
    close: { cheer: L("wow", "Go go go!") },
    idle: { greet: L("happy", "Oh! There you are. I thought you went for cocoa.") }
  };
  var CHIPS = {
    meet: [{ say: "Type my name", intent: "typename" }, { say: "Call me friend", intent: "friend" }, { say: "Hi Glimmer!", intent: "greet" }],
    start: [{ say: "Hi Glimmer!", intent: "greet" }, { say: "Let's go!", intent: "cheer" }, { say: "Any tips?", intent: "help" }],
    default: [{ say: "You're doing great", intent: "praise" }, { say: "Tell me a joke", intent: "joke" }, { say: "Where to?", intent: "help" }],
    star: [{ say: "Nice catch!", intent: "praise" }, { say: "How many left?", intent: "count" }, { say: "Shiny!", intent: "laugh" }],
    open: [{ say: "Roll for it!", intent: "cheer" }, { say: "Where's the wreath?", intent: "help" }, { say: "Great team!", intent: "love" }],
    pop: [{ say: "Are you okay?", intent: "howareyou" }, { say: "Sorry, Glimmer!", intent: "sorry" }, { say: "Try again!", intent: "cheer" }],
    bump: [{ say: "Oops, sorry!", intent: "sorry" }, { say: "You okay?", intent: "howareyou" }, { say: "Ha, bonk!", intent: "laugh" }],
    stuck: [{ say: "Hang on, I'll dig!", intent: "cheer" }, { say: "Can you hear me?", intent: "howareyou" }, { say: "Which way?", intent: "help" }],
    idle: [{ say: "Still here!", intent: "greet" }, { say: "Tell me a joke", intent: "joke" }, { say: "Where to?", intent: "help" }],
    danger: [{ say: "Careful!", intent: "scared" }, { say: "Trust me!", intent: "cheer" }, { say: "Sorry!", intent: "sorry" }],
    close: [{ say: "Almost!", intent: "cheer" }, { say: "So proud of you", intent: "praise" }, { say: "Merry Christmas!", intent: "christmas" }],
    slow: [{ say: "We'll get it", intent: "cheer" }, { say: "Any tips?", intent: "help" }, { say: "Tell me a joke", intent: "joke" }]
  };
  var GUIDES = {
    pop: ["rose", ["Ooh! That looked prickly.", "Up you get, Glimmer!", "Holly 1, Glimmer 0. Rematch!"]],
    smash: ["rose", ["Ouch! I heard that from out here.", "Gentle turns! Glimmer is only glass."]],
    frozen: ["ivy", ["Shake sooner next time. Snow packs tight.", "Poor Glimmer. A shake would have dug it out."]],
    lastLife: ["ivy", ["One heart left. Take your time.", "Steady now. Small turns."]],
    hurry: ["rose", ["Quick! The snow is nearly settled!", "Go go go!"]],
    open: ["ivy", ["All the stars! The wreath is open.", "Lovely work, you two."]],
    stuck: ["ivy", ["A shake will dig Glimmer out!", "Shake the globe. The snow will fly."]],
    joke: ["rose", ["Ha! Glimmer, that was awful. Tell another!", "I groaned. That means it was good."]],
    praise: ["rose", ["Don't let it go to your cap, Glimmer!", "Aww, look at Glimmer glow."]],
    slow: ["ivy", ["No hurry. A calm turn beats a fast one."]],
    christmas: ["rose", ["Merry Christmas from me too!"]],
    love: ["ivy", ["You two are adorable."]]
  };
  var GUIDE_REPLIES = {
    rose: ["Rose here! Keep that bauble rolling!", "Did someone say my name? Hi, {name}!", "I'm cheering from out here!"],
    ivy: ["Ivy here. Tip: a blanket of snow makes holly safe.", "Hello, {name}! I'm keeping an eye on the stars for you.", "Ivy here. Gentle turns, big results."]
  };
  var DONE_CHIPS = [{ say: "High five!", intent: "highfive" }, { say: "You were brave", intent: "brave" }];
  var LOST_LINES = {
    holly: ["Holly 3, Glimmer 0. Rematch?", "Those leaves are sharp! Snow first, then we roll. Again?", "Ow. Let's cover that holly in snow this time, {name}."],
    smash: ["I'm a bauble, not a bowling ball! Gentle turns this time?", "Crack, crack, crack. Let me polish up and try again.", "Too many bumps! Let's land in the soft snow next time."],
    frozen: ["I turned into a snowball! Shake me out sooner, okay?", "Brrr. Warm me up with another go, {name}?"],
    time: ["The snow settled before we got there. One more try?", "Out of time! I know a quicker way. Probably. Let's see!"]
  };
  var LOST_CHIPS = [{ say: "Sorry, Glimmer!", intent: "sorry" }, { say: "We've got this!", intent: "cheer" }];
  var INTENT_PATTERNS = [
    ["askname", /what('?s| is) my name|who am i\b|do you remember me/],
    ["quiet", /\b(shh+|hush|be quiet|quiet|focus|stop talking|silence)\b/],
    ["chatty", /\b(talk to me|chat|chatter|keep talking|talk more)\b/],
    ["rose", /\brose\b/],
    ["ivy", /\bivy\b/],
    ["christmas", /christmas|xmas|holiday|santa|merry|festive/],
    ["joke", /\bjoke|make me laugh|\bpun\b|funny/],
    ["count", /how many|stars? left|left to go/],
    ["help", /\bhelp|\bhint|\btips?\b|where|how do|stuck|lost|which way|what now|what do i do/],
    ["howareyou", /how are (you|u)|how('?re| are) you doing|(are )?(you|u) (ok|okay|alright|fine)|you good/],
    ["who", /who are you|what are you|what('?s| is) your name/],
    ["mean", /\b(stupid|dumb|hate you|idiot|bad bauble|ugly|useless|boring|shut up)\b/],
    ["sorry", /sorry|oops|my bad|apolog/],
    ["thanks", /thank|\bthx\b|\bty\b|cheers/],
    ["love", /love (you|u)|like you|cute|adorable|best friend|<3|♥/],
    ["highfive", /high ?five/],
    ["greet", /^(hi+|hello|hey+|yo|hiya|howdy|greetings|good (morning|evening|afternoon))\b/],
    ["praise", /good job|great|nice|well done|awesome|amazing|clever|smart|you rock|\bcool\b|good bauble|brave|proud|perfect/],
    ["scared", /scared|afraid|nervous|scary|careful|watch out/],
    ["food", /hungry|\beat\b|cookie|cocoa|candy|food|snack|gingerbread/],
    ["bye", /\b(bye|goodbye|good ?night|see (you|ya)|later)\b/],
    ["laugh", /\b(ha(ha)+|lol|hehe+|lmao)\b|😂|🤣/],
    ["cheer", /\b(go+|let'?s|you can|come on|yay|woo+|faster|roll|do it)\b/],
    ["yes", /^(yes|yeah|yep|yup|sure|ok|okay)\b/],
    ["no", /^(no|nope|nah)\b/]
  ];
  var NAME_PATTERN = /\b(?:my name is|my name'?s|call me|i am called|i'm called|name'?s)\s+([\p{L}][\p{L}'\- ]*)/iu;
  function cleanName(raw) {
    const s = raw.replace(/[^\p{L}' -]/gu, "").replace(/\s+/g, " ").trim().slice(0, 16).trim();
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : "";
  }
  function understand(text, awaitingName) {
    const t = text.trim().toLowerCase();
    const named = text.match(NAME_PATTERN);
    if (named?.[1]) {
      const name = cleanName(named[1]);
      if (name) return { intent: "name", name };
    }
    if (awaitingName && !t.includes("?")) {
      const bare = text.replace(/^\s*(hi+|hello|hey+|hiya)[\s,!.]*/i, "").replace(/^\s*(i'?m|i am|it'?s|im|this is)\s+/i, "");
      const b = bare.trim().toLowerCase();
      if (b && b.split(/\s+/).length <= 2 && !INTENT_PATTERNS.some(([, re]) => re.test(b))) {
        const name = cleanName(bare);
        if (name) return { intent: "name", name };
      }
    }
    for (const [intent, re] of INTENT_PATTERNS) if (re.test(t)) return { intent };
    return { intent: t.endsWith("?") ? "question" : "unknown" };
  }
  var WARMTH = {
    greet: 1,
    howareyou: 1,
    praise: 2,
    cheer: 1,
    sorry: 1,
    thanks: 1,
    christmas: 2,
    love: 2,
    name: 1,
    friend: 1,
    highfive: 1,
    brave: 2,
    laugh: 1,
    mean: -2
  };
  function friendship(warmth) {
    if (warmth >= 60) return { hearts: 4, title: "best friends" };
    if (warmth >= 25) return { hearts: 3, title: "good friends" };
    if (warmth >= 8) return { hearts: 2, title: "friends" };
    return { hearts: 1, title: "new friends" };
  }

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
  var CHAT_KEY = "glimmer.chat";
  function loadChatMemory() {
    const m = read(CHAT_KEY);
    return {
      name: typeof m?.name === "string" ? m.name.slice(0, 16) : "",
      warmth: typeof m?.warmth === "number" && m.warmth > 0 ? Math.floor(m.warmth) : 0,
      chats: typeof m?.chats === "number" && m.chats > 0 ? Math.floor(m.chats) : 0,
      met: !!m?.met,
      quiet: !!m?.quiet
    };
  }
  function saveChatMemory(m) {
    write(CHAT_KEY, m);
  }
  function loadAudioPrefs() {
    const m = read(AUDIO_KEY);
    return { muted: !!m?.muted, music: m?.music !== false };
  }
  function saveAudioPrefs(p) {
    write(AUDIO_KEY, p);
  }

  // src/game/chat.ts
  var GLIMMER_ICON = '<svg class="gl" viewBox="0 0 40 46" aria-hidden="true"><rect x="15" y="2" width="10" height="7" rx="2" fill="#e0b445"/><circle cx="20" cy="27" r="17" fill="#d62f3c"/><path d="M5.6 36h28.8" stroke="#f2c14e" stroke-width="2.4"/><ellipse cx="12.5" cy="18.5" rx="5" ry="3" fill="#fff" opacity=".5" transform="rotate(-30 12.5 18.5)"/><circle cx="15.5" cy="25" r="2.3" fill="#2a0a10"/><circle cx="24.5" cy="25" r="2.3" fill="#2a0a10"/><path d="M16 29.5q4 3.5 8 0" stroke="#2a0a10" stroke-width="1.7" fill="none" stroke-linecap="round"/></svg>';
  var VOICE = { glimmer: 1150, rose: 820, ivy: 620 };
  var NAMES = { glimmer: "Glimmer", rose: "Rose", ivy: "Ivy" };
  var TYPE_SPEED = 40;
  var MOODS = ["smile", "happy", "love", "wow", "ouch", "dizzy", "sleepy", "scared"];
  var asMood = (m) => MOODS.includes(m ?? "") ? m : "happy";
  var Chat = class {
    constructor(host) {
      __publicField(this, "host", host);
      /** Glimmer's face and mouth, read by the renderer. */
      __publicField(this, "mood", "smile");
      __publicField(this, "talk", 0);
      /** The player is typing; the globe holds still and waits. */
      __publicField(this, "typing", false);
      __publicField(this, "mem", loadChatMemory());
      __publicField(this, "say", $("say"));
      __publicField(this, "sayText", $("sayText"));
      /** The rest of the line, laid out but invisible, so the bubble keeps its size while it types. */
      __publicField(this, "sayRest", $("sayRest"));
      __publicField(this, "you", $("you"));
      __publicField(this, "chatBar", $("chat"));
      __publicField(this, "chips", $("chips"));
      __publicField(this, "form", $("talkForm"));
      __publicField(this, "input", $("talkIn"));
      __publicField(this, "live", $("sr"));
      __publicField(this, "ctx", "default");
      __publicField(this, "ctxT", 0);
      __publicField(this, "shownCtx", null);
      __publicField(this, "line", "");
      __publicField(this, "shown", 0);
      __publicField(this, "hold", 0);
      __publicField(this, "moodT", 0);
      __publicField(this, "clock", 0);
      __publicField(this, "youT", 0);
      __publicField(this, "guideT", 0);
      __publicField(this, "guideChirps", 0);
      __publicField(this, "guideVoice", 0);
      __publicField(this, "guideEl", null);
      __publicField(this, "ambientCd", 0);
      __publicField(this, "cds", {});
      __publicField(this, "pending", []);
      __publicField(this, "last", {});
      __publicField(this, "lastInput", 0);
      __publicField(this, "buriedT", 0);
      __publicField(this, "scanT", 0);
      __publicField(this, "startAge", 0);
      __publicField(this, "flags", { close: false, slow: false, hurry: false });
      __publicField(this, "awaitingName", false);
      __publicField(this, "visible", false);
      __publicField(this, "seenLevels", /* @__PURE__ */ new Set());
      __publicField(this, "guideChirpPitch", VOICE.rose);
      this.chips.addEventListener("click", (e) => {
        const b = e.target.closest("button");
        if (!b) return;
        initAudio();
        if (b.dataset["talk"] != null) this.openTalk();
        else this.pickChip(Number(b.dataset["k"]));
        if (e.detail > 0) b.blur();
      });
      this.form.addEventListener("submit", (e) => {
        e.preventDefault();
        const text = this.input.value.trim();
        this.closeTalk();
        if (text) this.hear(text);
      });
      this.input.addEventListener("keydown", (e) => {
        e.stopPropagation();
        if (e.key === "Escape") {
          e.preventDefault();
          this.closeTalk();
        }
      });
      this.input.addEventListener("blur", () => {
        setTimeout(() => {
          if (this.typing && document.activeElement !== this.input) this.closeTalk();
        }, 150);
      });
    }
    get name() {
      return this.mem.name || "friend";
    }
    // ---------- level flow ----------
    startLevel(i, guideLines, retry, own) {
      this.pending = [];
      this.cds = {};
      this.ambientCd = 0;
      this.flags = { close: false, slow: false, hurry: false };
      this.lastInput = 0;
      this.buriedT = 0;
      this.startAge = 0;
      this.hideBubble();
      this.mood = "smile";
      this.awaitingName = false;
      this.setContext("start");
      this.closeTalk();
      if (!this.mem.met) {
        this.after(1, () => {
          this.mem.met = true;
          this.remember();
          this.awaitingName = true;
          this.speak(MEET);
          this.setContext("meet", 30);
        });
      } else if (!this.mem.quiet) {
        const opener = retry ? this.pick(AMBIENT["retry"], "retry") : !this.seenLevels.has(i) ? LEVEL_OPENERS[i] ?? (own ? { text: own.text, mood: asMood(own.mood) } : this.pick(AMBIENT["start"], "start")) : this.pick(AMBIENT["start"], "start");
        this.after(1.1, () => this.speak(opener));
      }
      this.seenLevels.add(i);
      if (guideLines && !this.guidesOnShow() && !this.mem.quiet && !retry) {
        this.after(7.8, () => this.guide("rose", guideLines[0] ?? ""));
        this.after(11.6, () => this.guide("ivy", guideLines[1] ?? ""));
      }
    }
    setVisible(v) {
      this.visible = v;
      this.chatBar.hidden = !v;
      if (!v) {
        this.hideBubble();
        this.you.classList.remove("on");
        this.closeTalk();
      } else this.renderChips(true);
    }
    /** The player turned or shook the globe. */
    noteInput() {
      this.lastInput = 0;
    }
    toggleQuiet() {
      this.reply(this.mem.quiet ? "chatty" : "quiet");
    }
    // ---------- reacting to the game ----------
    event(e) {
      switch (e.type) {
        case "star":
          if (e.left > 0) {
            this.setContext("star");
            this.ambient("star", 0.75, 0);
          }
          break;
        case "open":
          this.setContext("open");
          this.ambient("open", 1, 0, true);
          this.guideMaybe("open", 0.5);
          break;
        case "die": {
          if (e.lives <= 0) break;
          const key = e.cause === "holly" ? "pop" : e.cause;
          this.setContext("pop");
          this.ambient(key, 1, 0, true);
          if (e.lives === 1) {
            this.after(2.6, () => this.ambient("lastLife", 1, 0, true));
            this.guideMaybe("lastLife", 0.7, 4.2);
          } else this.guideMaybe(key, 0.45);
          break;
        }
        case "lost":
          this.pending = [];
          this.hideBubble();
          this.closeTalk();
          break;
        case "respawn":
          this.ambient("respawn", 0.5, 0);
          break;
        case "bump":
          if (e.impact > 50 && this.ambient("bump", 0.55, 8)) this.setContext("bump");
          break;
        case "boing":
          this.ambient("boing", 0.5, 7);
          break;
        case "break":
          this.ambient("break", 0.8, 4);
          break;
        case "shake":
          this.ambient("shake", 0.5, 12);
          break;
        case "win":
          this.hideBubble();
          this.ambient("win", 1, 0, true);
          this.closeTalk();
          break;
      }
    }
    update(dt) {
      this.clock += dt;
      this.startAge += dt;
      this.lastInput += dt;
      this.ambientCd = Math.max(0, this.ambientCd - dt);
      for (const k in this.cds) this.cds[k] = Math.max(0, this.cds[k] - dt);
      if (this.pending.length) {
        for (const p of this.pending) p.t -= dt;
        const due = this.pending.filter((p) => p.t <= 0);
        this.pending = this.pending.filter((p) => p.t > 0);
        for (const p of due) p.run();
      }
      if (this.ctxT > 0) {
        this.ctxT -= dt;
        if (this.ctxT <= 0) {
          if (this.ctx === "meet") this.awaitingName = false;
          this.setContext("default");
        }
      }
      if (this.line) {
        const before = Math.floor(this.shown);
        if (this.shown < this.line.length) {
          this.shown = Math.min(this.line.length, this.shown + dt * TYPE_SPEED);
          const now = Math.floor(this.shown);
          if (now !== before) {
            this.sayText.textContent = this.line.slice(0, now);
            this.sayRest.textContent = this.line.slice(now);
            if (/[a-z]/i.test(this.line[now - 1] ?? "") && now % 3 === 0) sfx("chirp", VOICE.glimmer);
          }
          this.talk = 0.35 + 0.65 * Math.abs(Math.sin(this.clock * 17));
        } else {
          this.talk = 0;
          this.hold -= dt;
          if (this.hold <= 0) this.hideBubble();
        }
        this.placeBubble();
      } else {
        this.talk = 0;
        if (this.moodT > 0) {
          this.moodT -= dt;
          if (this.moodT <= 0) this.mood = "smile";
        }
      }
      if (this.youT > 0) {
        this.youT -= dt;
        if (this.youT <= 0) this.you.classList.remove("on");
      }
      if (this.guideT > 0) {
        this.guideT -= dt;
        if (this.guideT <= 0) this.guideEl?.classList.remove("talking");
      }
      if (this.guideChirps > 0) {
        this.guideVoice -= dt;
        if (this.guideVoice <= 0) {
          sfx("chirp", this.guideChirpPitch);
          this.guideChirps--;
          this.guideVoice = 0.075;
        }
      }
      if (!this.typing) {
        this.scanT -= dt;
        if (this.scanT <= 0) {
          this.scanT = 0.25;
          this.scan();
        }
      }
    }
    // ---------- the end of a globe ----------
    done(info) {
      const say = $("doneSay"), chips = $("doneChips");
      let text;
      if (info.last) text = "Every globe is glowing! Merry Christmas, {name}. Best. Team. Ever.";
      else if (info.pops >= 3) text = "{pops} pops... but who's counting? Me. I'm counting. We still made it!";
      else if (info.best && !info.first) text = "A new best time! I'm spinning with joy!";
      else if (info.rating === 3) text = "Three snowflakes! {name}, you're a natural!";
      else if (info.rating === 2) text = "Two snowflakes! Shall we go for three next time?";
      else text = "We made it! That's what matters, {name}.";
      say.textContent = this.fill(text).replace("{pops}", String(info.pops));
      chips.innerHTML = "";
      for (const c of DONE_CHIPS) {
        const b = document.createElement("button");
        b.className = "chip";
        b.type = "button";
        b.textContent = c.say;
        b.addEventListener("click", () => {
          sfx("send");
          this.warm(c.intent);
          say.textContent = this.fill(this.pick(REPLIES[c.intent], "done-" + c.intent).text);
          b.remove();
        });
        chips.appendChild(b);
      }
    }
    /** Glimmer's word on the card after a run is lost, with a couple of replies. */
    lost(cause) {
      const say = $("lostSay"), chips = $("lostChips");
      say.textContent = this.fill(this.pick(LOST_LINES[cause], "lost-" + cause));
      chips.innerHTML = "";
      for (const c of LOST_CHIPS) {
        const b = document.createElement("button");
        b.className = "chip";
        b.type = "button";
        b.textContent = c.say;
        b.addEventListener("click", () => {
          sfx("send");
          this.warm(c.intent);
          say.textContent = this.fill(this.pick(REPLIES[c.intent], "lost-" + c.intent).text);
          b.remove();
        });
        chips.appendChild(b);
      }
    }
    /** The welcome line under the title, and how close Glimmer and the player are. */
    menuHello() {
      const f = friendship(this.mem.warmth);
      const hearts = "\u2665".repeat(f.hearts) + "\u2661".repeat(4 - f.hearts);
      if (!this.mem.met) return { text: "Glimmer is waiting inside the globe to meet you.", hearts: "", title: "" };
      const n = this.mem.name ? `, ${this.mem.name}` : "";
      const lines = [`Welcome back${n}! Ready to roll?`, `Oh, it's you${n}! I polished my glass.`, `Hi again${n}! The snow missed you.`];
      return { text: `\u201C${lines[Math.floor(Math.random() * lines.length)]}\u201D`, hearts, title: f.title };
    }
    // ---------- talking back ----------
    pickChip(k) {
      const chip = this.currentChips()[k];
      if (!chip) return;
      if (chip.intent === "typename") {
        this.openTalk(true);
        return;
      }
      this.playerSays(chip.say);
      this.reply(chip.intent);
    }
    openTalk(forName = this.awaitingName) {
      if (!this.visible) return;
      this.typing = true;
      this.awaitingName = this.awaitingName || forName;
      this.chips.hidden = true;
      this.form.hidden = false;
      this.input.value = "";
      this.input.placeholder = forName ? "Your name" : "Say anything to Glimmer\u2026";
      this.input.focus({ preventScroll: true });
      if (!this.line) this.speak({ text: forName ? "I'm all ears! Well, all glass." : "I'm listening!", mood: "happy" });
    }
    closeTalk() {
      if (!this.typing && this.form.hidden) return;
      this.typing = false;
      this.form.hidden = true;
      this.chips.hidden = false;
      if (document.activeElement === this.input) this.input.blur();
    }
    /** A typed message. */
    hear(text) {
      this.playerSays(text.slice(0, 80));
      const { intent, name } = understand(text, this.awaitingName);
      if (name) this.mem.name = name;
      this.reply(intent);
    }
    playerSays(text) {
      sfx("send");
      this.you.textContent = text;
      this.you.classList.add("on");
      this.youT = 2.6;
      this.mem.chats++;
      this.lastInput = 0;
    }
    reply(intent) {
      this.warm(intent);
      if (intent === "name" || intent === "friend") {
        this.awaitingName = false;
        this.setContext("start");
      }
      if (intent === "quiet") this.mem.quiet = true;
      if (intent === "chatty") this.mem.quiet = false;
      this.remember();
      this.ambientCd = 3;
      this.after(0.45, () => {
        if (intent === "rose" || intent === "ivy") {
          this.guide(intent, this.pick(GUIDE_REPLIES[intent], "g-" + intent).replace("{name}", this.name));
          return;
        }
        let line2;
        if (intent === "help") line2 = this.helpLine();
        else if (intent === "count") line2 = this.countLine();
        else if (intent === "askname" && !this.mem.name) line2 = { text: `You haven't told me yet! Type "call me" and your name.`, mood: "smile" };
        else line2 = this.pick(CONTEXT_REPLIES[this.ctx]?.[intent] ?? REPLIES[intent], "r-" + intent);
        this.speak(line2);
        if (intent === "help" && Math.random() < 0.6) this.after(2.2, () => this.guide("ivy", this.host.hint()));
        else if (intent === "joke") this.guideMaybe("joke", 0.5, 3);
        else if (intent === "praise" || intent === "christmas" || intent === "love") this.guideMaybe(intent, 0.3, 2.4);
        if (intent === "quiet" || intent === "chatty") this.renderChips(true);
      });
    }
    helpLine() {
      const S = this.host.sim.S, b = S.ball;
      let target = null, isStar = true, best = Infinity;
      for (const st of S.stars) {
        if (st.taken) continue;
        const d = Math.hypot(st.x - b.x, st.y - b.y);
        if (d < best) {
          best = d;
          target = st;
        }
      }
      if (!target && S.exitOpen && S.exit) {
        target = S.exit;
        isStar = false;
      }
      if (!target) return { text: "Hmm, I think we're done here!", mood: "happy" };
      const r = this.host.renderer, from = r.toScreen(b.x, b.y), to = r.toScreen(target.x, target.y);
      const dx = (to.x - from.x) / to.cell, dy = (to.y - from.y) / to.cell;
      const v = dy < -7 ? "above" : dy > 7 ? "below" : "", h = dx < -7 ? "left" : dx > 7 ? "right" : "";
      const thing = isStar ? "The nearest star" : "The wreath";
      if (!v && !h) return { text: `${thing} is right next to me! Wiggle the globe a little.`, mood: "wow" };
      const where = v && h ? `${v} me, off to the ${h}` : v ? `${v} me` : `to my ${h}`;
      const turn = this.host.coarsePointer ? `the ${h} turn button` : h === "left" ? "\u2190 (or A)" : "\u2192 (or D)";
      const how = h ? `Try ${turn} to roll me that way.` : v === "below" ? "Just let me drop!" : "Spin the globe until it ends up below me.";
      return { text: `${thing} is ${where}. ${how}`, mood: "smile" };
    }
    countLine() {
      const S = this.host.sim.S, left = S.stars.filter((s) => !s.taken).length;
      if (left === 0) return { text: "That's all of them! To the wreath!", mood: "love" };
      return { text: left === 1 ? "Just one more star!" : `${left} more stars to find!`, mood: "smile" };
    }
    // ---------- speaking ----------
    speak(line2) {
      if (!line2 || !this.visible) return;
      this.line = this.fill(line2.text);
      this.shown = 0;
      this.hold = Math.min(6, 1.8 + this.line.length * 0.045);
      this.mood = line2.mood ?? "smile";
      this.moodT = 0.8;
      this.sayText.textContent = "";
      this.sayRest.textContent = this.line;
      this.say.classList.add("on");
      this.live.textContent = `Glimmer: ${this.line}`;
      this.placeBubble();
    }
    hideBubble() {
      this.line = "";
      this.talk = 0;
      this.say.classList.remove("on");
    }
    /** Keep the bubble just above Glimmer (or below it near the top of the screen). */
    placeBubble() {
      const S = this.host.sim.S, at = S.ball.alive || S.status === "won" ? S.ball : S.start;
      const p = this.host.renderer.toScreen(at.x, at.y);
      const w = this.say.offsetWidth, h = this.say.offsetHeight, gap = (BR + 1.5) * p.cell + 8;
      const x = Math.max(8, Math.min(innerWidth - w - 8, p.x - w / 2));
      let y = p.y - gap - h;
      const below = y < 62;
      if (below) y = p.y + gap;
      this.say.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
      this.say.style.setProperty("--tail", `${Math.round(Math.max(14, Math.min(w - 14, p.x - x)))}px`);
      this.say.classList.toggle("below", below);
    }
    /** Rose or Ivy says something: in their side panel when it is on screen, otherwise in the top banner. */
    guide(who, text) {
      if (!text || !this.visible) return;
      if (this.host.hintShowing()) {
        this.after(2, () => this.guide(who, text));
        return;
      }
      const lineEl = $(who === "rose" ? "roseLine" : "ivyLine");
      if (this.guidesOnShow()) {
        lineEl.textContent = text;
        this.guideEl?.classList.remove("talking");
        this.guideEl = lineEl.closest(".guide");
        this.guideEl?.classList.add("talking");
        this.guideT = 3.5;
      } else {
        lineEl.textContent = text;
        const box = document.createElement("span");
        box.className = "chime";
        const img = document.createElement("img");
        img.src = `assets/${who}.svg`;
        img.alt = "";
        img.width = 34;
        img.height = 34;
        const name = document.createElement("b");
        name.textContent = NAMES[who];
        const said = document.createElement("span");
        said.textContent = text;
        box.append(img, name, said);
        this.host.toast(box, 1800 + text.length * 50);
      }
      this.guideChirpPitch = VOICE[who];
      this.guideChirps = Math.min(6, 2 + Math.floor(text.length / 14));
      this.guideVoice = 0;
    }
    guideMaybe(key, chance, delay = 1.6) {
      const g = GUIDES[key];
      if (!g || this.mem.quiet || (this.cds["guide"] ?? 0) > 0 || Math.random() > chance) return;
      this.cds["guide"] = 12;
      const [who, lines] = g;
      this.after(delay, () => this.guide(who === "ivy" ? "ivy" : "rose", this.fill(this.pick(lines.map((text) => ({ text })), "g" + key).text)));
    }
    /** Glimmer speaks up on its own, unless it was asked to be quiet or spoke a moment ago. */
    ambient(key, chance, cd, urgent = false) {
      if (this.mem.quiet || this.typing) return false;
      if (!urgent && (this.ambientCd > 0 || (this.cds[key] ?? 0) > 0)) return false;
      const pool = AMBIENT[key];
      if (!pool || Math.random() > chance) return false;
      this.speak(this.pick(pool, key));
      this.ambientCd = 4;
      if (cd) this.cds[key] = cd;
      return true;
    }
    /** Look around Glimmer for things worth remarking on. */
    scan() {
      const { sim: sim2 } = this.host, S = sim2.S, b = S.ball;
      if (!b.alive || S.status !== "play") return;
      const cx = Math.round(b.x), cy = Math.round(b.y);
      let snow = 0, ring2 = 0, holly = false;
      for (let dy = -7; dy <= 7; dy++) {
        for (let dx = -7; dx <= 7; dx++) {
          const d2 = dx * dx + dy * dy, x = cx + dx, y = cy + dy;
          if (d2 > 49 || x < 0 || y < 0 || x >= W || y >= H) continue;
          const c = sim2.cells[y * W + x];
          if (c === Cell.HOLLY) holly = true;
          if (d2 >= 16 && d2 <= 30) {
            ring2++;
            if (c === Cell.SNOW) snow++;
          }
        }
      }
      const speed = Math.hypot(b.vx, b.vy);
      this.buriedT = ring2 && snow / ring2 > 0.72 && speed < 20 ? this.buriedT + 0.25 : 0;
      if (this.buriedT >= 1.5) {
        this.buriedT = 0;
        if ((this.cds["stuck"] ?? 0) <= 0) {
          this.setContext("stuck");
          this.guideMaybe("stuck", 0.6);
        }
        this.ambient("stuck", 1, 15, true);
        this.cds["stuck"] = 15;
      }
      if (holly && speed > 20 && this.ambient("danger", 0.6, 14)) this.setContext("danger");
      if (speed > SMASH_WARN) this.ambient("fast", 0.6, 12);
      if (S.buried > 3 && (this.cds["freezing"] ?? 0) <= 0) {
        this.cds["freezing"] = 10;
        this.setContext("stuck");
        this.ambient("freezing", 1, 0, true);
      }
      if (!this.flags.hurry && S.limit && S.limit - S.time < 30) {
        this.flags.hurry = true;
        this.setContext("slow");
        this.ambient("hurry", 1, 0, true);
        this.guideMaybe("hurry", 0.6, 2);
      }
      if (this.lastInput > 10 && speed < 4 && (this.cds["idle"] ?? 0) <= 0) {
        this.ambient("idle", 1, 30);
        this.cds["idle"] = 30;
        this.setContext("idle");
      }
      if (!this.flags.close && S.exitOpen && S.exit && Math.hypot(S.exit.x - b.x, S.exit.y - b.y) < 16) {
        this.flags.close = true;
        this.setContext("close");
        this.ambient("close", 1, 0, true);
      }
      if (!this.flags.slow && S.time > this.host.par()) {
        this.flags.slow = true;
        this.setContext("slow");
        this.ambient("slow", 1, 0);
        this.guideMaybe("slow", 0.5, 3);
      }
    }
    // ---------- replies on offer ----------
    setContext(c, hold = 7) {
      if (this.awaitingName && c !== "meet" && this.ctx === "meet") return;
      this.ctx = c;
      this.ctxT = c === "default" ? 0 : hold;
      this.renderChips();
    }
    currentChips() {
      const chips = CHIPS[this.ctx];
      if (!this.mem.quiet || this.ctx === "meet") return chips;
      return [...chips.slice(0, 2), { say: "Chat with me", intent: "chatty" }];
    }
    renderChips(force = false) {
      if (!force && this.shownCtx === this.ctx) return;
      this.shownCtx = this.ctx;
      const keys = !this.host.coarsePointer;
      this.chips.replaceChildren(...this.currentChips().map((c, k) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "chip";
        b.dataset["k"] = String(k);
        if (keys) {
          const kbd = document.createElement("kbd");
          kbd.textContent = String(k + 1);
          b.append(kbd);
        }
        b.append(c.say);
        return b;
      }));
      const talk = document.createElement("button");
      talk.type = "button";
      talk.className = "chip talk";
      talk.dataset["talk"] = "";
      talk.setAttribute("aria-label", "Type a message to Glimmer");
      talk.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>';
      if (keys) {
        const kbd = document.createElement("kbd");
        kbd.textContent = "T";
        talk.append(kbd);
      }
      this.chips.prepend(talk);
    }
    // ---------- helpers ----------
    guidesOnShow() {
      const g = document.getElementById("guides");
      return !!g && getComputedStyle(g).display !== "none" && g.getClientRects().length > 0 && !g.closest(".overlay");
    }
    after(t, run) {
      this.pending.push({ t, run });
    }
    /** A random line from a pool, never the same one twice in a row. */
    pick(pool, key) {
      let k = Math.floor(Math.random() * pool.length);
      if (pool.length > 1 && k === this.last[key]) k = (k + 1) % pool.length;
      this.last[key] = k;
      return pool[k];
    }
    fill(text) {
      const left = this.host.sim.S.stars.filter((s) => !s.taken).length;
      const name = this.name, cap = name.charAt(0).toUpperCase() + name.slice(1);
      return text.replace(/(^|[.!?]\s+)\{name\}/g, (_, before) => before + cap).replace(/\{name\}/g, name).replace(/\{left\}/g, String(left)).replace("{joke}", () => this.pick(JOKES, "joke"));
    }
    warm(intent) {
      const d = WARMTH[intent];
      if (d) {
        this.mem.warmth = Math.max(0, this.mem.warmth + d);
        this.remember();
      }
    }
    remember() {
      saveChatMemory(this.mem);
    }
  };

  // src/game/gift.ts
  var GIFT_URL = "https://lucky4u.vercel.app/support/";
  function giftSeason(d = /* @__PURE__ */ new Date()) {
    const m = d.getMonth(), day = d.getDate();
    return m === 11 || m === 0 && day <= 6;
  }
  function initGift(onOpen) {
    if (!giftSeason()) return;
    const box = $("gift"), link = $("giftLink");
    link.href = GIFT_URL;
    link.addEventListener("click", onOpen);
    box.hidden = false;
    document.body.classList.add("gifting");
  }
  function setGiftWide(wide) {
    $("gift").classList.toggle("wide", wide);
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
  function heartPath(g, x, y, r) {
    g.beginPath();
    g.moveTo(x, y + r * 0.9);
    g.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.7, y - r * 1.25, x, y - r * 0.45);
    g.bezierCurveTo(x + r * 0.7, y - r * 1.25, x + r * 1.5, y - r * 0.1, x, y + r * 0.9);
    g.closePath();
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
    /** A globe-space point in CSS pixels on screen, and one cell's size in pixels. */
    toScreen(x, y) {
      const th = this.sim.S.theta, c = Math.cos(th), s = Math.sin(th), dx = x - CX, dy = y - CY;
      return { x: this.gcx + (dx * c - dy * s) * this.sc, y: this.gcy + (dx * s + dy * c) * this.sc, cell: this.sc };
    }
    layout() {
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.Wd = innerWidth;
      this.Hd = innerHeight;
      this.canvas.width = Math.round(this.Wd * this.dpr);
      this.canvas.height = Math.round(this.Hd * this.dpr);
      const avail = this.Hd - 130;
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
      const floor = gcy + R * 1.5;
      gr = g.createLinearGradient(0, 0, 0, floor);
      gr.addColorStop(0, "#101433");
      gr.addColorStop(0.45, "#344c80");
      gr.addColorStop(0.71, "#e59a98");
      gr.addColorStop(1, "#768ecc");
      g.fillStyle = gr;
      g.fillRect(0, 0, Wd, floor);
      const mx = Wd * 0.81, my = floor * 0.24, moon = Math.min(Wd, floor) * 0.055;
      const glow = g.createRadialGradient(mx, my, moon, mx, my, moon * 5);
      glow.addColorStop(0, "#ffdf9b88");
      glow.addColorStop(1, "#ffc99100");
      g.fillStyle = glow;
      g.fillRect(0, 0, Wd, floor);
      g.fillStyle = "#fff2ce";
      g.beginPath();
      g.arc(mx, my, moon, 0, 7);
      g.fill();
      for (let i = 0; i < 240; i++) {
        const x = i * 137.51 % Wd, y = (1 + Math.sin(i * 33)) * floor * 0.32;
        g.fillRect(x, y, 1 + i % 2, 1 + i % 2);
        if (!(i % 13)) {
          g.fillRect(x - 4, y, 9, 1);
          g.fillRect(x, y - 4, 1, 9);
        }
      }
      for (let layer = 0; layer < 3; layer++) {
        g.fillStyle = ["#756fa1", "#435680", "#213856"][layer];
        g.beginPath();
        g.moveTo(0, floor);
        for (let x = 0; x < Wd + 50; x += 40)
          g.lineTo(x, floor * (0.56 + layer * 0.106 + 0.079 * Math.sin(x * 0.02 + layer * 3) + 0.035 * Math.cos(x * 0.05)));
        g.lineTo(Wd, floor);
        g.fill();
      }
      for (let x = 0; x < Wd + 80; x += 78) {
        const y = floor * (0.84 + 0.038 * Math.sin(x));
        g.fillStyle = "#502c48";
        g.fillRect(x - 29, y, 58, 64);
        g.beginPath();
        g.moveTo(x - 35, y);
        g.lineTo(x, y - 32);
        g.lineTo(x + 35, y);
        g.fill();
        g.strokeStyle = "#dfedff";
        g.lineWidth = 7;
        g.stroke();
        g.fillStyle = "#ffcc78";
        g.shadowColor = "#ff9d38";
        g.shadowBlur = 12;
        for (const dx of [-18, 8]) g.fillRect(x + dx, y + 12, 10, 16);
        g.shadowBlur = 0;
      }
      g.fillStyle = "#aec8ed";
      g.fillRect(0, floor * 0.92, Wd, floor * 0.08);
      for (let x = 0; x < Wd + 50; x += 47) {
        if (Math.cos(x) > 0.15) continue;
        const h = floor * (0.16 + 0.19 * Math.abs(Math.sin(x)));
        for (let j = 0; j < 4; j++) {
          const y = floor - h + j * h * 0.19, w = h * (0.11 + j * 0.04);
          g.beginPath();
          g.moveTo(x - w, y + h * 0.37);
          g.lineTo(x, y);
          g.lineTo(x + w, y + h * 0.37);
          g.fillStyle = "#102e42";
          g.fill();
          g.strokeStyle = "#93c6e4";
          g.lineWidth = 3;
          g.stroke();
        }
      }
      const fw = Math.max(46, Wd / 14);
      for (let x = -fw; x < Wd + fw; x += fw) {
        const f = g.createLinearGradient(x, 0, x + fw, 0);
        f.addColorStop(0, "rgba(0,0,0,0.16)");
        f.addColorStop(0.45, "rgba(255,120,130,0.05)");
        f.addColorStop(1, "rgba(0,0,0,0.16)");
        if (x < Wd * 0.045 || x > Wd * 0.9) {
          g.fillStyle = f;
          g.fillRect(x, 0, fw, Hd);
        }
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
      atmosphere(g, this.Wd, this.Hd, t, v.mode === "menu");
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
        ballTrail.draw(g, t, BR * 1.45);
        if (S.ball.alive && S.status === "play") this.drawPeril(S.ball, t);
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
      const tw = n * ss * 2.6, timeW = R * 0.2, hw = LIVES * ss * 2.3, start = gcx - (tw + timeW + hw) / 2 + ss;
      S.stars.forEach((st, k) => {
        starPath(g, start + k * ss * 2.6, lineY, ss, 0);
        g.fillStyle = st.taken ? "#8a1020" : "rgba(74,26,10,0.25)";
        g.fill();
      });
      const left = S.limit ? S.limit - S.time : Infinity, hurry = left <= 30 && S.status === "play";
      g.fillStyle = hurry ? Math.floor(left * 2) % 2 ? "#c8102e" : "#8a1020" : "#4a1a0a";
      g.font = `800 ${Math.max(12, R * 0.055)}px Nunito, sans-serif`;
      g.textAlign = "left";
      g.fillText(hurry ? fmt(Math.max(0, Math.ceil(left))) : fmt(S.time), start + tw - ss * 0.5, lineY + 1);
      const hx = start + tw - ss * 0.5 + timeW + ss * 0.6;
      for (let k = 0; k < LIVES; k++) {
        heartPath(g, hx + k * ss * 2.3, lineY, ss * 0.95);
        g.fillStyle = k < S.lives ? "#c8102e" : "rgba(74,26,10,0.22)";
        g.fill();
        if (k < S.lives) {
          g.strokeStyle = "#ffd7a0";
          g.lineWidth = 1;
          g.stroke();
        }
      }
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
    /** Warnings around Glimmer: a red glow when it is fast enough to crack, a frost ring while it is freezing in snow. */
    drawPeril(b, t) {
      const g = this.ctx, S = this.sim.S, speed = Math.hypot(b.vx, b.vy);
      if (speed > SMASH_WARN) {
        const k = Math.min(1, (speed - SMASH_WARN) / (SMASH - SMASH_WARN));
        const rg = g.createRadialGradient(b.x, b.y, BR * 0.8, b.x, b.y, BR * 2.6);
        rg.addColorStop(0, `rgba(255,70,60,${0.25 + k * 0.45})`);
        rg.addColorStop(1, "rgba(255,70,60,0)");
        g.fillStyle = rg;
        g.beginPath();
        g.arc(b.x, b.y, BR * 2.6, 0, 7);
        g.fill();
      }
      if (S.buried > 0.6) {
        const k = Math.min(1, S.buried / FREEZE_TIME);
        g.lineWidth = 0.9;
        g.lineCap = "round";
        g.strokeStyle = "rgba(200,235,255,0.35)";
        g.beginPath();
        g.arc(b.x, b.y, BR + 1.6, 0, 7);
        g.stroke();
        g.strokeStyle = k > 0.6 && Math.sin(t * 14) > 0 ? "#ffffff" : "#7fd4ff";
        g.beginPath();
        g.arc(b.x, b.y, BR + 1.6, -Math.PI / 2 - S.theta, -Math.PI / 2 - S.theta + k * Math.PI * 2);
        g.stroke();
      }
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
      this.drawFace(v, s, lx, ly);
      g.fillStyle = "rgba(255,255,255,0.7)";
      g.beginPath();
      g.ellipse(-r * 0.42, -r * 0.5, r * 0.26, r * 0.16, -0.6, 0, 7);
      g.fill();
      g.restore();
    }
    /** Eyes and mouth for Glimmer's current mood; (lx, ly) is where it is looking. */
    drawFace(v, s, lx, ly) {
      const g = this.ctx, ink = "#2a0a10", mood = v.mood;
      g.lineCap = "round";
      g.lineJoin = "round";
      g.strokeStyle = ink;
      g.lineWidth = 0.38 * s;
      if (mood === "love") {
        g.fillStyle = "rgba(255,150,170,0.75)";
        for (const ex of [-1.75, 1.75]) {
          g.beginPath();
          g.ellipse(ex * s, 0.45 * s, 0.55 * s, 0.32 * s, 0, 0, 7);
          g.fill();
        }
      }
      for (const ex of [-1.05, 1.05]) {
        const x = ex * s, y = -0.45 * s;
        if (mood === "happy" || mood === "love") {
          g.beginPath();
          g.arc(x, y + 0.25 * s, 0.55 * s, 1.15 * Math.PI, 1.85 * Math.PI);
          g.stroke();
        } else if (mood === "ouch" || mood === "dizzy") {
          const d = ex < 0 ? 1 : -1;
          g.beginPath();
          g.moveTo(x - 0.45 * s * d, y - 0.45 * s);
          g.lineTo(x + 0.4 * s * d, y);
          g.lineTo(x - 0.45 * s * d, y + 0.45 * s);
          g.stroke();
        } else if (mood === "sleepy") {
          g.beginPath();
          g.moveTo(x - 0.5 * s, y + 0.1 * s);
          g.lineTo(x + 0.5 * s, y + 0.1 * s);
          g.stroke();
        } else {
          const big = mood === "wow" || mood === "scared" ? 1.2 : 1, ey = v.blink > 0 && mood === "smile" ? 0.15 : 1;
          g.fillStyle = "#fff";
          g.beginPath();
          g.ellipse(x + lx * 0.5, y + ly * 0.5, 0.75 * s * big, 0.95 * s * big * ey, 0, 0, 7);
          g.fill();
          if (ey > 0.5) {
            g.fillStyle = ink;
            g.beginPath();
            g.arc(x + lx, y + 0.05 * s + ly, (mood === "scared" ? 0.28 : 0.42) * s, 0, 7);
            g.fill();
          }
        }
      }
      const my = 0.75 * s, open = v.talk;
      g.fillStyle = "#5a0f1c";
      if (open > 0.05) {
        g.beginPath();
        g.ellipse(0, my + 0.1 * s, 0.55 * s, (0.15 + open * 0.45) * s, 0, 0, 7);
        g.fill();
      } else if (mood === "happy" || mood === "love") {
        g.beginPath();
        g.arc(0, my - 0.1 * s, 0.75 * s, 0, Math.PI);
        g.closePath();
        g.fill();
      } else if (mood === "wow" || mood === "scared") {
        g.beginPath();
        g.ellipse(0, my + 0.15 * s, 0.38 * s, 0.5 * s, 0, 0, 7);
        g.fill();
      } else if (mood === "ouch" || mood === "dizzy") {
        g.beginPath();
        for (let k = 0; k <= 4; k++) g.lineTo((k / 4 - 0.5) * 1.5 * s, my + 0.1 * s + (k & 1 ? -0.22 : 0.22) * s);
        g.stroke();
      } else if (mood === "sleepy") {
        g.beginPath();
        g.moveTo(-0.3 * s, my + 0.15 * s);
        g.lineTo(0.3 * s, my + 0.15 * s);
        g.stroke();
      } else {
        g.strokeStyle = "rgba(42,10,16,0.75)";
        g.lineWidth = 0.35 * s;
        g.beginPath();
        g.arc(0, 0.6 * s, 0.7 * s, 0.15 * Math.PI, 0.85 * Math.PI);
        g.stroke();
      }
    }
  };

  // src/game/main.ts
  var STEP = 1 / 60;
  var MAXW = 2.4;
  var OVERLAYS = ["oMenu", "oPause", "oDone", "oLost"];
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
    /** Hazards already explained this session. */
    explained: /* @__PURE__ */ new Set(),
    /** Clock for the pause between losing a run and its card, 0 when idle. */
    lostAnim: 0,
    /** Last whole second of the countdown that ticked. */
    tickSec: 0,
    parts: []
  };
  var input = { keyDir: 0, padDir: 0, omega: 0, targetTheta: 0, dragging: false, lastAng: 0 };
  function hintFor(i) {
    const L2 = LEVELS[i];
    if (!L2) return "";
    return coarsePointer && L2.touchHint || L2.hint;
  }
  var toastIsHint = false;
  function toast(msg, ms = 4e3, hint = false) {
    const t = $("toast");
    if (typeof msg === "string") t.textContent = msg;
    else t.replaceChildren(msg);
    t.classList.add("on");
    game.toastT = ms / 1e3;
    toastIsHint = hint;
  }
  var chat = new Chat({
    sim,
    renderer,
    coarsePointer,
    hint: () => hintFor(game.levelIndex),
    par: () => LEVELS[game.levelIndex]?.par ?? 60,
    toast: (content, ms) => toast(content, ms),
    hintShowing: () => toastIsHint && game.toastT > 1
  });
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
        if (e.lives > 0 && !game.explained.has(e.cause)) {
          game.explained.add(e.cause);
          toast(POP_HELP[e.cause] + ` ${e.lives} ${e.lives === 1 ? "heart" : "hearts"} left.`, 5e3);
        }
        break;
      case "lost":
        sfx("lose");
        game.lostAnim = 1e-3;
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
    chat.event(e);
  }
  var POP_HELP = {
    holly: "Pop! Holly is prickly and costs a heart. Glimmer is back at the start, and your stars are safe.",
    smash: "Crack! Glimmer is glass: hitting something hard at top speed costs a heart. Watch for the red glow and turn gently, or land in snow.",
    frozen: "Glimmer froze solid in the snow and lost a heart. When the frost ring fills, shake the globe!",
    time: ""
  };
  var LOST_TEXT = {
    holly: ["Out of hearts!", "The holly got Glimmer three times. Bury it in snow first, then roll across."],
    smash: ["Cracked!", "Glimmer hit something hard once too often. Turn gently near walls and glass, or land in soft snow."],
    frozen: ["Frozen solid!", "Glimmer was packed in snow too long. Shake the globe as soon as the frost ring starts to fill."],
    time: ["Time's up!", "The snow settled before Glimmer reached the wreath. Look for a quicker route."]
  };
  var conversations = [
    ["The wreath is dark. Did we forget to light it?", "Roll over every star. That will wake it up!"],
    ["I swear there was a star under that drift.", "Give the globe a shake. Watch for a flash of gold."],
    ["Those holly leaves look sharp.", "Flip the globe! A blanket of snow makes a safe bridge."],
    ["That last bounce sent me flying!", "Aim before you hit the candy cane. Ice gives you very little grip."],
    ["Can we eat our way through that gate?", "Save me a crumb! Get a running start and smash through."],
    ["I can see a way out of the inner ring.", "Wait! Collect the stars in here first. We can't roll back in."],
    ["That's enough snow to bury the whole village.", "Shake it loose, but leave some snow on the holly."],
    ["The whole village is watching, Ivy. Ready?", "Together, Rose. Let's light up the valley!"]
  ];
  function startLevel(i) {
    const level = LEVELS[i];
    if (!level) return;
    const lines = conversations[i] ?? (level.talk ? [level.talk.rose, level.talk.ivy] : void 0);
    const retry = i === game.levelIndex && game.mode !== "menu";
    $("roseLine").textContent = lines?.[0] ?? level.name;
    $("ivyLine").textContent = lines?.[1] ?? hintFor(i);
    game.levelIndex = i;
    game.mode = "play";
    game.paused = false;
    game.winAnim = 0;
    game.lostAnim = 0;
    game.tickSec = 0;
    game.popIn = 1e-3;
    ballTrail.points.length = 0;
    game.parts = [];
    sim.load(level, i + 1);
    input.targetTheta = 0;
    input.omega = 0;
    chat.startLevel(i, lines, retry, level.talk && { text: level.talk.glimmer, mood: level.talk.mood });
    showOverlay(null);
    toast(hintFor(i), 7e3, true);
    snapshot();
  }
  function toMenu() {
    menuChapter = chapterOf(game.mode === "menu" ? Math.min(progress.unlocked, LEVELS.length) - 1 : game.levelIndex);
    game.mode = "menu";
    game.paused = false;
    sim.load(DEMO, 99);
    renderLevels();
    const hello = chat.menuHello(), helloEl = $("hello");
    helloEl.innerHTML = GLIMMER_ICON;
    helloEl.append(hello.text);
    if (hello.title) {
      const f = document.createElement("small");
      f.textContent = `${hello.hearts}  ${hello.title}`;
      f.setAttribute("aria-label", `You and Glimmer are ${hello.title}`);
      helloEl.append(f);
    }
    showOverlay("oMenu");
    snapshot();
  }
  function showOverlay(id) {
    for (const o of OVERLAYS) $(o).classList.toggle("on", o === id);
    if (id) {
      $("toast").classList.remove("on");
      game.toastT = 0;
    }
    $(id === "oPause" ? "pauseChat" : "app").appendChild($("guides"));
    $("target").hidden = !!id;
    chat.setVisible(!id && game.mode === "play");
    if (id === "oDone" || id === "oPause" || id === "oLost") {
      $(id === "oDone" ? "doneArt" : id === "oLost" ? "lostArt" : "pauseArt").setAttribute("src", "assets/globe-" + (game.levelIndex + 1) + ".svg");
    }
    $("pads").style.display = id ? "none" : "flex";
    $("bPause").style.display = id ? "none" : "grid";
    setGiftWide(!!id);
    if (id) $(id).querySelector(".btn")?.focus({ preventScroll: true });
  }
  var FLAKE = '<svg viewBox="0 0 24 24"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 2 3-2M9 20l3-2 3 2"/></svg>';
  function flakesHtml(n, cls = "flakes") {
    let s = "";
    for (let k = 0; k < 3; k++) s += FLAKE.replace("<svg", `<svg class="${k < n ? "" : "off"}"`);
    return `<span class="${cls}">${s}</span>`;
  }
  function chapterOf(i) {
    return Math.max(0, CHAPTERS.findIndex((c) => i >= c.first && i < c.first + c.count));
  }
  var menuChapter = 0;
  function renderLevels() {
    const lit = LEVELS.filter((_, i) => progress.best[i] != null).length;
    $("collection").textContent = `${lit} of ${LEVELS.length} globes lit`;
    const current = Math.min(progress.unlocked - 1, LEVELS.length - 1);
    const ch = CHAPTERS[menuChapter], ids = Array.from({ length: ch.count }, (_, k) => ch.first + k);
    const litHere = ids.filter((i) => progress.best[i] != null).length;
    $("chName").innerHTML = `<small>Chapter ${menuChapter + 1} of ${CHAPTERS.length}</small><b>${ch.name}</b><small>${litHere} / ${ch.count} lit</small>`;
    $("chPrev").disabled = menuChapter === 0;
    $("chNext").disabled = menuChapter === CHAPTERS.length - 1;
    $("levels").innerHTML = ids.map((i) => {
      const L2 = LEVELS[i], best = progress.best[i], locked = i >= progress.unlocked;
      return `<button class="lv${i === current ? " cur" : ""}" data-i="${i}"${locked ? " disabled" : ""} aria-label="Globe ${i + 1}: ${L2.name}"><img src="assets/globe-${i + 1}.svg" alt="" width="52" height="52"><b>${i + 1}</b><small>${L2.name}</small>${best != null ? flakesHtml(rating(i, best)) : ""}</button>`;
    }).join("");
    $("bPlay").textContent = progress.unlocked > 1 ? `Continue: globe ${Math.min(progress.unlocked, LEVELS.length)}` : "Play first globe";
  }
  function finishLevel() {
    const t = sim.S.time, i = game.levelIndex, level = LEVELS[i];
    const prev = progress.best[i];
    if (prev == null || t < prev) progress.best[i] = t;
    progress.unlocked = Math.max(progress.unlocked, Math.min(LEVELS.length, i + 2));
    saveProgress(progress);
    const last2 = i === LEVELS.length - 1, ch = CHAPTERS[chapterOf(i)], chapterDone = !last2 && i === ch.first + ch.count - 1;
    $("doneTitle").textContent = last2 ? "Every globe is glowing. Merry Christmas!" : chapterDone ? `${ch.name} complete!` : `Globe ${i + 1} lit!`;
    $("bNext").textContent = chapterDone ? `On to ${CHAPTERS[chapterOf(i + 1)].name}` : "Next globe";
    $("achievement").textContent = level.name + "  \xB7  " + (prev == null ? "First clear" : t < prev ? "New personal best!" : rating(i, t) + " / 3 flakes");
    $("doneFlakes").setAttribute("aria-label", rating(i, t) + " of 3 flakes");
    $("doneFlakes").innerHTML = flakesHtml(rating(i, t), "big");
    $("doneTime").textContent = fmt(t);
    $("doneBest").textContent = fmt(progress.best[i]);
    $("donePar").textContent = fmt(level.par);
    $("bNext").style.display = last2 ? "none" : "";
    chat.done({ rating: rating(i, t), pops: sim.S.pops, first: prev == null, best: prev != null && t < prev, last: last2 });
    game.mode = "done";
    showOverlay("oDone");
    snapshot();
  }
  function showLost() {
    const S = sim.S, cause = S.lostCause ?? "holly", [title, text] = LOST_TEXT[cause];
    $("lostTitle").textContent = title;
    $("lostText").textContent = text;
    $("lostStats").textContent = `Globe ${game.levelIndex + 1}  \xB7  ${S.stars.filter((st) => st.taken).length}/${S.stars.length} stars  \xB7  ${fmt(S.time)}`;
    chat.lost(cause);
    game.mode = "lost";
    game.lostAnim = 0;
    showOverlay("oLost");
    snapshot();
  }
  function setPause(p) {
    if (game.mode !== "play") return;
    game.paused = p;
    if (p) {
      $("pauseHint").textContent = `Globe ${game.levelIndex + 1}: ${LEVELS[game.levelIndex].name}. ${hintFor(game.levelIndex)}`;
      const { stars, time, lives, limit } = sim.S;
      $("pauseStats").textContent = stars.filter((star) => star.taken).length + "/" + stars.length + " stars  \xB7  " + "\u2665".repeat(lives) + "  \xB7  " + fmt(time) + (limit ? " of " + fmt(limit) : " elapsed") + "  \xB7  " + fmt(LEVELS[game.levelIndex].par) + " target";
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
    if (e.target instanceof HTMLInputElement) return;
    initAudio();
    const k = e.key;
    if (playing()) {
      if (LEFT_KEYS.has(k)) {
        input.keyDir = -1;
        chat.noteInput();
        e.preventDefault();
      } else if (RIGHT_KEYS.has(k)) {
        input.keyDir = 1;
        chat.noteInput();
        e.preventDefault();
      } else if (SHAKE_KEYS.has(k)) {
        if (!e.repeat) sim.shake();
        chat.noteInput();
        e.preventDefault();
      } else if (k === "1" || k === "2" || k === "3") {
        if (!e.repeat) chat.pickChip(Number(k) - 1);
      } else if (k === "t" || k === "T" || k === "Enter" && document.activeElement === document.body) {
        e.preventDefault();
        chat.openTalk();
      } else if (k === "c" || k === "C") chat.toggleQuiet();
      else if (k === "r" || k === "R") startLevel(game.levelIndex);
      else if (k === "h" || k === "H") toast(hintFor(game.levelIndex), 6e3);
    }
    if (game.mode === "lost" && (k === "r" || k === "R")) startLevel(game.levelIndex);
    if (k === "Escape" || k === "p" || k === "P") setPause(!game.paused);
    if (k === "m" || k === "M") {
      setMusicOn(!isMusicOn());
      applySoundUi();
    }
    if (k === "Enter" && game.mode === "menu" && document.activeElement === document.body) $("bPlay").click();
    if (game.mode === "menu" && (k === "[" || k === "]" || k === "PageUp" || k === "PageDown")) turnChapter(k === "[" || k === "PageUp" ? -1 : 1);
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
    chat.noteInput();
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
      chat.noteInput();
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
    chat.noteInput();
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
  function turnChapter(d) {
    const next = Math.max(0, Math.min(CHAPTERS.length - 1, menuChapter + d));
    if (next === menuChapter) return;
    menuChapter = next;
    sfx("click");
    renderLevels();
  }
  $("chPrev").addEventListener("click", () => {
    initAudio();
    turnChapter(-1);
  });
  $("chNext").addEventListener("click", () => {
    initAudio();
    turnChapter(1);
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
  $("bRetry").addEventListener("click", () => {
    initAudio();
    startLevel(game.levelIndex);
  });
  $("bLostLevels").addEventListener("click", toMenu);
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
    if (game.mode === "play" && game.paused) return;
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
      chat.update(dt);
      if (chat.typing) {
        input.keyDir = 0;
        input.padDir = 0;
        return;
      }
      turnGlobe(dt);
      sim.step(dt);
      if (S.ball.alive) ballTrail.add(S.ball.x, S.ball.y, game.animT);
      else ballTrail.points.length = 0;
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
      } else if (S.status === "lost") {
        game.lostAnim += dt;
        if (game.lostAnim > 1.4) showLost();
      } else if (S.limit) {
        const sec = Math.ceil(S.limit - S.time);
        if (sec <= 10 && sec !== game.tickSec) {
          game.tickSec = sec;
          sfx("tick");
        }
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
      const i = game.levelIndex, t = sim.S.time, par = LEVELS[i].par, limit = sim.S.limit;
      const n2 = rating(i, t), urgent = !!limit && limit - t <= 30;
      const label = urgent || n2 === 1 && limit ? "\u231B  " + fmt(Math.max(0, Math.ceil(limit - t))) + " until the snow settles" : n2 === 1 ? "\u2744  Finish the globe" : "\u2744".repeat(n2) + "  \xB7  " + fmt(Math.ceil((n2 === 3 ? par : par * 1.8) - t)) + " left";
      if (target.textContent !== label) target.textContent = label;
      target.classList.toggle("urgent", urgent);
    }
    renderer.render({ ...game, mood: chat.mood, talk: chat.talk });
    requestAnimationFrame(frame);
  }
  function boot(data) {
    renderer.layout();
    configureAudio(loadAudioPrefs());
    applySoundUi();
    initGift(() => {
      if (playing()) setPause(true);
    });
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
