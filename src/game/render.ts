import { atmosphere, ballTrail } from './effects';
import { BR, CX, CY, DX, DY, H, N, W } from '../core/constants';
import { FREEZE_TIME, LIVES, SMASH, SMASH_WARN } from '../core/sim';
import type { Ball, Sim, Vec } from '../core/types';
import { LEVELS } from '../levels';
import { fmt } from './dom';

export type Mode = 'menu' | 'play' | 'done' | 'lost';
/** Glimmer's facial expression. */
export type Mood = 'smile' | 'happy' | 'love' | 'wow' | 'ouch' | 'dizzy' | 'sleepy' | 'scared';

export interface Particle extends Vec {
  vx: number;
  vy: number;
  life: number;
  max: number;
  c: string;
  size: number;
}

/** What the renderer needs from the game each frame. */
export interface View {
  mode: Mode;
  levelIndex: number;
  animT: number;
  /** Pop-in animation clock for Glimmer, 0 when idle. */
  popIn: number;
  /** Win animation clock, 0 when idle. */
  winAnim: number;
  globeShake: number;
  blink: number;
  parts: readonly Particle[];
  mood: Mood;
  /** How far Glimmer's mouth is open while it speaks, 0..1. */
  talk: number;
}

interface Light extends Vec { c: string; p: number }

type Rgb = readonly [number, number, number];
const px = (r: number, g: number, b: number): number => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
const lerp = (a: number, b: number, t: number): number => Math.round(a + (b - a) * t);
function palette(c0: Rgb, c1: Rgb): Uint32Array {
  const p = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    p[i] = px(lerp(c0[0], c1[0], t), lerp(c0[1], c1[1], t), lerp(c0[2], c1[2], t));
  }
  return p;
}
const P = {
  snow: palette([206, 220, 246], [236, 243, 255]), snowTop: palette([246, 250, 255], [255, 255, 255]),
  wall: palette([46, 62, 98], [66, 88, 126]), frost: palette([168, 190, 222], [196, 214, 238]),
  ice: palette([132, 198, 232], [172, 226, 246]),
  holly: palette([20, 92, 50], [38, 134, 70]),
  ginger: palette([140, 78, 36], [176, 104, 52]),
};
const C_RED = px(214, 36, 52), C_WHITE = px(252, 242, 236), C_BERRY = px(230, 36, 48), C_ICING = px(255, 249, 238),
  C_SPARK = px(246, 255, 255), C_DOTR = px(232, 60, 70), C_DOTG = px(60, 200, 120);

function context2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const g = c.getContext('2d');
  if (!g) throw new Error('Canvas 2D is not available');
  return g;
}

function heartPath(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath();
  g.moveTo(x, y + r * 0.9);
  g.bezierCurveTo(x - r * 1.5, y - r * 0.1, x - r * 0.7, y - r * 1.25, x, y - r * 0.45);
  g.bezierCurveTo(x + r * 0.7, y - r * 1.25, x + r * 1.5, y - r * 0.1, x, y + r * 0.9);
  g.closePath();
}

function starPath(g: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number): void {
  g.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = rot + (k * Math.PI) / 5 - Math.PI / 2, rr = k & 1 ? r * 0.45 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
}

/** The night sky, moon and village silhouette behind the snow; it turns with the globe. */
function makeBackdrop(): HTMLCanvasElement {
  const back = document.createElement('canvas');
  back.width = back.height = 512;
  const g = context2d(back);
  const rg = g.createRadialGradient(256, 200, 20, 256, 256, 256);
  rg.addColorStop(0, '#2a3f7a'); rg.addColorStop(1, '#0e1638');
  g.fillStyle = rg; g.fillRect(0, 0, 512, 512);
  let seed = 3;
  const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(255,255,240,${0.2 + rnd() * 0.5})`;
    const s = rnd() < 0.15 ? 3 : 2;
    g.fillRect(rnd() * 512, rnd() * 512, s, s);
  }
  g.fillStyle = 'rgba(255,246,214,0.85)'; g.beginPath(); g.arc(360, 130, 26, 0, 7); g.fill();
  g.fillStyle = '#25386e'; g.beginPath(); g.arc(372, 122, 22, 0, 7); g.fill();
  const silhouette = 'rgba(20,32,70,0.9)';
  g.fillStyle = silhouette;
  for (let x = 40; x < 480; x += 46) {
    const h = 40 + rnd() * 50, base = 420 + rnd() * 20;
    if (rnd() < 0.5) {
      g.beginPath(); g.moveTo(x, base); g.lineTo(x + 18, base - h); g.lineTo(x + 36, base); g.fill();
    } else {
      g.fillRect(x, base - h * 0.6, 34, h * 0.6);
      g.beginPath(); g.moveTo(x - 4, base - h * 0.6); g.lineTo(x + 17, base - h); g.lineTo(x + 38, base - h * 0.6); g.fill();
      g.fillStyle = 'rgba(255,200,110,0.35)'; g.fillRect(x + 12, base - h * 0.4, 8, 8); g.fillStyle = silhouette;
    }
  }
  return back;
}

export class Renderer {
  /** Globe centre and outer radius in CSS pixels (input uses these too). */
  gcx = 0;
  gcy = 0;
  R = 100;

  private readonly ctx: CanvasRenderingContext2D;
  private readonly grid = document.createElement('canvas');
  private readonly gctx: CanvasRenderingContext2D;
  private readonly img: ImageData;
  private readonly buf: Uint32Array;
  private readonly backdrop = makeBackdrop();
  private bg: HTMLCanvasElement | null = null;
  private lights: Light[] = [];
  private Wd = 0;
  private Hd = 0;
  private dpr = 1;
  private Ri = 95;
  private sc = 1;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly sim: Sim) {
    this.ctx = context2d(canvas);
    this.grid.width = W; this.grid.height = H;
    this.gctx = context2d(this.grid);
    this.img = this.gctx.createImageData(W, H);
    this.buf = new Uint32Array(this.img.data.buffer);
  }

  /** A globe-space point in CSS pixels on screen, and one cell's size in pixels. */
  toScreen(x: number, y: number): { x: number; y: number; cell: number } {
    const th = this.sim.S.theta, c = Math.cos(th), s = Math.sin(th), dx = x - CX, dy = y - CY;
    return { x: this.gcx + (dx * c - dy * s) * this.sc, y: this.gcy + (dx * s + dy * c) * this.sc, cell: this.sc };
  }

  layout(): void {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.Wd = innerWidth; this.Hd = innerHeight;
    this.canvas.width = Math.round(this.Wd * this.dpr);
    this.canvas.height = Math.round(this.Hd * this.dpr);
    // Keep the bottom clear for the turn pads and, above them, the reply chips.
    const avail = this.Hd - 130;
    this.R = Math.max(60, Math.min(this.Wd * (this.Wd < 600 ? 0.465 : 0.44), (avail - 30) / 2.5));
    this.gcx = this.Wd / 2;
    this.gcy = Math.max(this.R + 64, (avail - 2.5 * this.R) / 2 + this.R + 30);
    this.Ri = this.R * 0.95;
    this.sc = this.Ri / 64;
    this.bg = this.makeBackground();
  }

  /** Redraw the static background (after web fonts load, for example). */
  refreshBackground(): void { this.bg = this.makeBackground(); }

  private makeBackground(): HTMLCanvasElement {
    const { Wd, Hd, dpr, R, gcy } = this;
    const c = document.createElement('canvas');
    c.width = this.canvas.width; c.height = this.canvas.height;
    const g = context2d(c);
    g.scale(dpr, dpr);
    let gr = g.createLinearGradient(0, 0, 0, Hd);
    gr.addColorStop(0, '#7c1527'); gr.addColorStop(1, '#3f0912');
    g.fillStyle = gr; g.fillRect(0, 0, Wd, Hd);
    // Painted winter valley, cached at display resolution.
    const floor = gcy + R * 1.5;
    gr = g.createLinearGradient(0, 0, 0, floor);
    gr.addColorStop(0, '#101433'); gr.addColorStop(.45, '#344c80');
    gr.addColorStop(.71, '#e59a98'); gr.addColorStop(1, '#768ecc');
    g.fillStyle = gr; g.fillRect(0, 0, Wd, floor);
    const mx = Wd * .81, my = floor * .24, moon = Math.min(Wd, floor) * .055;
    const glow = g.createRadialGradient(mx,my,moon,mx,my,moon*5);
    glow.addColorStop(0,'#ffdf9b88'); glow.addColorStop(1,'#ffc99100');
    g.fillStyle = glow; g.fillRect(0,0,Wd,floor);
    g.fillStyle = '#fff2ce'; g.beginPath(); g.arc(mx,my,moon,0,7); g.fill();
    for (let i=0; i<240; i++) {
      const x = i*137.51 % Wd, y = (1+Math.sin(i*33))*floor*.32;
      g.fillRect(x,y,1+i%2,1+i%2);
      if (!(i%13)) { g.fillRect(x-4,y,9,1); g.fillRect(x,y-4,1,9); }
    }
    for (let layer=0; layer<3; layer++) {
      g.fillStyle = ['#756fa1','#435680','#213856'][layer]!;
      g.beginPath(); g.moveTo(0,floor);
      for(let x=0;x<Wd+50;x+=40)
        g.lineTo(x,floor*(.56+layer*.106+.079*Math.sin(x*.02+layer*3)+.035*Math.cos(x*.05)));
      g.lineTo(Wd,floor); g.fill();
    }
    for(let x=0;x<Wd+80;x+=78) {
      const y=floor*(.84+.038*Math.sin(x));
      g.fillStyle='#502c48'; g.fillRect(x-29,y,58,64);
      g.beginPath(); g.moveTo(x-35,y); g.lineTo(x,y-32); g.lineTo(x+35,y); g.fill();
      g.strokeStyle='#dfedff'; g.lineWidth=7; g.stroke();
      g.fillStyle='#ffcc78'; g.shadowColor='#ff9d38'; g.shadowBlur=12;
      for(const dx of [-18,8]) g.fillRect(x+dx,y+12,10,16);
      g.shadowBlur=0;
    }
    g.fillStyle='#aec8ed'; g.fillRect(0,floor*.92,Wd,floor*.08);
    for(let x=0;x<Wd+50;x+=47) {
      if(Math.cos(x)>.15) continue;
      const h=floor*(.16+.19*Math.abs(Math.sin(x)));
      for(let j=0;j<4;j++){
        const y=floor-h+j*h*.19, w=h*(.11+j*.04);
        g.beginPath(); g.moveTo(x-w,y+h*.37); g.lineTo(x,y); g.lineTo(x+w,y+h*.37);
        g.fillStyle='#102e42'; g.fill();
        g.strokeStyle='#93c6e4'; g.lineWidth=3; g.stroke();
      }
    }
    // Velvet curtain folds.
    const fw = Math.max(46, Wd / 14);
    for (let x = -fw; x < Wd + fw; x += fw) {
      const f = g.createLinearGradient(x, 0, x + fw, 0);
      f.addColorStop(0, 'rgba(0,0,0,0.16)'); f.addColorStop(0.45, 'rgba(255,120,130,0.05)'); f.addColorStop(1, 'rgba(0,0,0,0.16)');
      if (x < Wd*.045 || x > Wd*.9) { g.fillStyle = f; g.fillRect(x, 0, fw, Hd); }
    }
    // Out-of-focus fairy lights.
    let seed = 7;
    const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const cols = ['255,210,120', '255,240,210', '120,220,160', '255,110,110'];
    for (let i = 0; i < 34; i++) {
      const x = rnd() * Wd, y = rnd() * Hd * 0.75, r = (8 + rnd() * 30) * Math.max(0.7, R / 260), c0 = cols[i % 4];
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, `rgba(${c0},${0.1 + rnd() * 0.16})`); rg.addColorStop(1, `rgba(${c0},0)`);
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    // Wooden shelf.
    const shelfY = gcy + R * 1.5;
    gr = g.createLinearGradient(0, shelfY, 0, Hd);
    gr.addColorStop(0, '#6e3d1f'); gr.addColorStop(0.08, '#552c14'); gr.addColorStop(1, '#2a140a');
    g.fillStyle = gr; g.fillRect(0, shelfY, Wd, Hd - shelfY);
    g.fillStyle = 'rgba(255,220,170,0.25)'; g.fillRect(0, shelfY, Wd, 2);
    // Garland swags; their bulbs twinkle in render().
    this.lights = [];
    const sw = Wd / 2;
    for (let k = 0; k < 2; k++) {
      const x0 = k * sw, x1 = x0 + sw, sag = Math.min(70, Hd * 0.08);
      g.strokeStyle = '#173f30'; g.lineWidth = 12; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x0, -4); g.quadraticCurveTo((x0 + x1) / 2, sag * 2, x1, -4); g.stroke();
      g.strokeStyle = '#24604a'; g.lineWidth = 5; g.stroke();
      for (let t = 0.08; t < 0.95; t += 0.12) {
        const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * (x0 + x1) / 2 + t * t * x1;
        const y = (1 - t) * (1 - t) * -4 + 2 * (1 - t) * t * sag * 2 + t * t * -4;
        const n = this.lights.length;
        this.lights.push({ x, y: y + 6, c: ['#ffd27a', '#ff5a5a', '#fff2d0', '#7fe0a8'][n % 4]!, p: n * 1.7 });
      }
    }
    return c;
  }

  /** Paint the cell grid into the 128x128 image, lighting surfaces that face "up" on screen. */
  private paintGrid(): void {
    const { cells, shade } = this.sim, buf = this.buf;
    const o = this.sim.gravityOctant(), uk = (Math.round(o.f) + 4) & 7, up = DY[uk]! * W + DX[uk]!;
    for (let i = 0; i < N; i++) {
      const t = cells[i]!;
      if (t === 0 || t >= 7) { buf[i] = 0; continue; }
      const s = shade[i]!, j = i + up, above = j >= 0 && j < N ? cells[j]! : 7;
      const open = above === 0 || above === 7 || above === 8;
      switch (t) {
        case 1: buf[i] = open ? P.snowTop[s]! : P.snow[s]!; break;
        case 2: buf[i] = open ? P.frost[s]! : above === 1 ? P.frost[s >> 1]! : P.wall[s]!; break;
        case 3: buf[i] = s > 238 || open ? C_SPARK : P.ice[s]!; break;
        case 4: { const x = i % W, y = (i / W) | 0; buf[i] = ((x + y) >> 1) & 1 ? C_RED : C_WHITE; break; }
        case 5: buf[i] = s > 232 ? C_BERRY : P.holly[s]!; break;
        case 6: buf[i] = open ? C_ICING : s > 246 ? (s & 1 ? C_DOTR : C_DOTG) : P.ginger[s]!; break;
      }
    }
    this.gctx.putImageData(this.img, 0, 0);
  }

  render(v: View): void {
    const g = this.ctx, S = this.sim.S, t = v.animT, { R, Ri, gcx, gcy } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (this.bg) g.drawImage(this.bg, 0, 0);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    for (const l of this.lights) {
      const a = 0.55 + Math.sin(t * 2 + l.p) * 0.4;
      g.globalAlpha = a; g.fillStyle = l.c; g.beginPath(); g.arc(l.x, l.y, 4, 0, 7); g.fill();
      g.globalAlpha = a * 0.25; g.beginPath(); g.arc(l.x, l.y, 10, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
    atmosphere(g, this.Wd, this.Hd, t, v.mode === 'menu');
    this.drawBase();
    const shakeX = v.globeShake > 0 ? (Math.random() - 0.5) * v.globeShake * R * 0.08 : 0;
    const shakeY = v.globeShake > 0 ? (Math.random() - 0.5) * v.globeShake * R * 0.05 : 0;

    // Inside the glass, in globe space (one unit = one cell).
    g.save(); g.translate(gcx + shakeX, gcy + shakeY);
    g.save(); g.beginPath(); g.arc(0, 0, Ri, 0, 7); g.clip();
    g.rotate(S.theta);
    g.drawImage(this.backdrop, -Ri, -Ri, Ri * 2, Ri * 2);
    this.paintGrid();
    g.imageSmoothingEnabled = false;
    g.scale(this.sc, this.sc); g.translate(-CX, -CY);
    g.drawImage(this.grid, 0, 0, W, H);
    g.imageSmoothingEnabled = true;
    g.fillStyle = 'rgba(255,255,255,0.92)';
    for (const f of S.flakes) g.fillRect(f.x - 0.5, f.y - 0.5, 1, 1);
    if (v.mode !== 'menu') {
      if (S.exit) this.drawWreath(S.exit, S.exitOpen, t);
      for (const st of S.stars) {
        if (st.taken) continue;
        const bob = Math.sin(t * 2.5 + st.x) * 0.4;
        g.save(); g.translate(st.x, st.y); g.rotate(-S.theta);
        const rg = g.createRadialGradient(0, bob, 0.5, 0, bob, 6);
        rg.addColorStop(0, 'rgba(255,224,120,0.75)'); rg.addColorStop(1, 'rgba(255,224,120,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(0, bob, 6, 0, 7); g.fill();
        starPath(g, 0, bob, 2.9, Math.sin(t * 1.5 + st.y) * 0.2); g.fillStyle = '#ffd34d'; g.fill();
        g.strokeStyle = '#fff2b0'; g.lineWidth = 0.4; g.stroke();
        g.restore();
      }
      ballTrail.draw(g, t, BR * 1.45);
      if (S.ball.alive && S.status === 'play') this.drawPeril(S.ball, t);
      if (S.ball.alive || S.status === 'won') this.drawBall(S.ball, v);
      else if (S.respawnT > 0) {
        g.globalAlpha = 0.5 + Math.sin(t * 12) * 0.3; g.strokeStyle = '#ffe08a'; g.lineWidth = 0.5;
        g.beginPath(); g.arc(S.start.x, S.start.y, BR * (1 + S.respawnT), 0, 7); g.stroke(); g.globalAlpha = 1;
      }
    }
    for (const p of v.parts) {
      g.globalAlpha = Math.max(0, Math.min(1, (p.life / p.max) * 1.5));
      g.fillStyle = p.c; g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    g.globalAlpha = 1;
    g.restore();

    // Glass reflections, in screen space.
    const rg = g.createRadialGradient(0, 0, Ri * 0.75, 0, 0, R);
    rg.addColorStop(0, 'rgba(190,220,255,0)'); rg.addColorStop(0.75, 'rgba(190,220,255,0.12)'); rg.addColorStop(1, 'rgba(220,236,255,0.38)');
    g.fillStyle = rg; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = Math.max(1.5, R * 0.012);
    g.beginPath(); g.arc(0, 0, R - 1, 0, 7); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = R * 0.035; g.lineCap = 'round';
    g.beginPath(); g.arc(0, 0, R * 0.9, Math.PI * 1.1, Math.PI * 1.34); g.stroke();
    g.lineWidth = R * 0.016; g.beginPath(); g.arc(0, 0, R * 0.9, Math.PI * 1.4, Math.PI * 1.47); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = R * 0.03;
    g.beginPath(); g.arc(0, 0, R * 0.88, Math.PI * 0.1, Math.PI * 0.32); g.stroke();
    g.restore();

    // Brass collar in front of the glass.
    const top = gcy + R * 0.9;
    const cg = g.createLinearGradient(0, top - R * 0.02, 0, top + R * 0.16);
    cg.addColorStop(0, '#f6d77c'); cg.addColorStop(0.35, '#c9952f'); cg.addColorStop(1, '#6e4a10');
    g.fillStyle = cg;
    g.beginPath(); g.moveTo(gcx - R * 0.5, gcy + R * 0.975); g.quadraticCurveTo(gcx, gcy + R * 1.03, gcx + R * 0.5, gcy + R * 0.975);
    g.lineTo(gcx + R * 0.6, gcy + R * 1.06); g.quadraticCurveTo(gcx, gcy + R * 1.12, gcx - R * 0.6, gcy + R * 1.06); g.closePath(); g.fill();
    this.drawPlaque(v);
  }

  private drawBase(): void {
    const g = this.ctx, { R, gcx, gcy } = this;
    const top = gcy + R * 0.9, bot = gcy + R * 1.5, wTop = R * 0.98, wBot = R * 1.22;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(gcx, bot + 2, wBot * 1.05, R * 0.07, 0, 0, 7); g.fill();
    let gr = g.createLinearGradient(gcx - wBot, 0, gcx + wBot, 0);
    gr.addColorStop(0, '#3b1d0c'); gr.addColorStop(0.3, '#7a4422'); gr.addColorStop(0.55, '#8d5229'); gr.addColorStop(1, '#2e160a');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(gcx - wTop, top); g.lineTo(gcx + wTop, top); g.lineTo(gcx + wBot, bot); g.lineTo(gcx - wBot, bot); g.closePath(); g.fill();
    g.fillStyle = '#c9952f'; g.fillRect(gcx - wBot, bot - R * 0.05, wBot * 2, R * 0.05);
    g.fillStyle = 'rgba(255,230,160,0.5)'; g.fillRect(gcx - wBot, bot - R * 0.05, wBot * 2, 1.5);
    gr = g.createLinearGradient(0, top - R * 0.06, 0, top + R * 0.08);
    gr.addColorStop(0, '#f6d77c'); gr.addColorStop(0.5, '#c9952f'); gr.addColorStop(1, '#7c5413');
    g.fillStyle = gr; g.beginPath(); g.ellipse(gcx, top + R * 0.02, wTop * 1.02, R * 0.08, 0, 0, 7); g.fill();
  }

  private drawPlaque(v: View): void {
    const g = this.ctx, S = this.sim.S, { R, gcx, gcy } = this;
    const y0 = gcy + R * 1.08, w = R * 1.04, h = R * 0.3;
    const gr = g.createLinearGradient(0, y0, 0, y0 + h);
    gr.addColorStop(0, '#ffebac'); gr.addColorStop(1, '#d69b42');
    g.fillStyle = gr; g.beginPath(); g.roundRect(gcx - w / 2, y0, w, h, h * 0.22); g.fill();
    g.strokeStyle = '#7a5313'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#4a1a0a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const title = v.mode === 'menu' ? 'Glimmer' : `Globe ${v.levelIndex + 1} · ${LEVELS[v.levelIndex]?.name ?? ''}`;
    let fs = Math.max(13, R * 0.085);
    g.font = `700 ${fs}px "Mountains of Christmas", cursive`;
    while (g.measureText(title).width > w * 0.9 && fs > 11) { fs -= 1; g.font = `700 ${fs}px "Mountains of Christmas", cursive`; }
    g.fillText(title, gcx, y0 + h * 0.32);
    if (v.mode === 'menu') {
      g.font = `800 ${Math.max(12, R * 0.05)}px Nunito, sans-serif`;
      g.fillText('a snowglobe adventure', gcx, y0 + h * 0.72);
      return;
    }
    const n = S.stars.length, ss = Math.max(5, R * 0.032), lineY = y0 + h * 0.72;
    const tw = n * ss * 2.6, timeW = R * 0.2, hw = LIVES * ss * 2.3, start = gcx - (tw + timeW + hw) / 2 + ss;
    S.stars.forEach((st, k) => {
      starPath(g, start + k * ss * 2.6, lineY, ss, 0);
      g.fillStyle = st.taken ? '#8a1020' : 'rgba(74,26,10,0.25)'; g.fill();
    });
    // In the last half minute the clock counts down to the time limit, in red.
    const left = S.limit ? S.limit - S.time : Infinity, hurry = left <= 30 && S.status === 'play';
    g.fillStyle = hurry ? (Math.floor(left * 2) % 2 ? '#c8102e' : '#8a1020') : '#4a1a0a';
    g.font = `800 ${Math.max(12, R * 0.055)}px Nunito, sans-serif`; g.textAlign = 'left';
    g.fillText(hurry ? fmt(Math.max(0, Math.ceil(left))) : fmt(S.time), start + tw - ss * 0.5, lineY + 1);
    // Lives as hearts; the one just lost fades out.
    const hx = start + tw - ss * 0.5 + timeW + ss * 0.6;
    for (let k = 0; k < LIVES; k++) {
      heartPath(g, hx + k * ss * 2.3, lineY, ss * 0.95);
      g.fillStyle = k < S.lives ? '#c8102e' : 'rgba(74,26,10,0.22)'; g.fill();
      if (k < S.lives) { g.strokeStyle = '#ffd7a0'; g.lineWidth = 1; g.stroke(); }
    }
    // Shake charges as two snowflakes.
    for (let k = 0; k < 2; k++) {
      const x = gcx + (k ? 1 : -1) * R * 0.74, y = gcy + R * 1.26, full = S.charge >= k + 1, part = Math.min(1, Math.max(0, S.charge - k));
      g.save(); g.translate(x, y);
      g.strokeStyle = full ? '#fff6e8' : `rgba(255,246,232,${0.15 + part * 0.35})`;
      g.lineWidth = Math.max(1.5, R * 0.012); g.lineCap = 'round';
      for (let a = 0; a < 3; a++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, -R * 0.05); g.lineTo(0, R * 0.05); g.stroke(); }
      g.restore();
    }
  }

  private drawWreath(e: Vec, open: boolean, t: number): void {
    const g = this.ctx, r = 5.4;
    g.save(); g.translate(e.x, e.y); g.rotate(-this.sim.S.theta);
    if (open) {
      const pulse = 0.6 + Math.sin(t * 4) * 0.25;
      const rg = g.createRadialGradient(0, 0, 1, 0, 0, r * 2.4);
      rg.addColorStop(0, `rgba(255,230,140,${pulse})`); rg.addColorStop(1, 'rgba(255,230,140,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(0, 0, r * 2.4, 0, 7); g.fill();
    }
    g.globalAlpha = open ? 1 : 0.55;
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      g.fillStyle = k & 1 ? '#1f7a4c' : '#2f9a5e';
      g.beginPath(); g.ellipse(Math.cos(a) * r, Math.sin(a) * r, 1.9, 1.2, a + 0.8, 0, 7); g.fill();
    }
    g.fillStyle = '#e23a44';
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + 0.3; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 0.7, 0, 7); g.fill(); }
    g.fillStyle = '#d42633';
    g.beginPath(); g.moveTo(0, r); g.lineTo(-2.6, r - 1.6); g.lineTo(-2.6, r + 1.6); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(0, r); g.lineTo(2.6, r - 1.6); g.lineTo(2.6, r + 1.6); g.closePath(); g.fill();
    g.fillRect(-1.2, r, 0.9, 3); g.fillRect(0.3, r, 0.9, 3);
    if (open) {
      g.fillStyle = '#fff6cf';
      for (let k = 0; k < 6; k++) { const a = t * 1.5 + k * 1.047; g.fillRect(Math.cos(a) * (r - 2.4) - 0.4, Math.sin(a) * (r - 2.4) - 0.4, 0.8, 0.8); }
    }
    g.restore();
  }

  /** Warnings around Glimmer: a red glow when it is fast enough to crack, a frost ring while it is freezing in snow. */
  private drawPeril(b: Ball, t: number): void {
    const g = this.ctx, S = this.sim.S, speed = Math.hypot(b.vx, b.vy);
    if (speed > SMASH_WARN) {
      const k = Math.min(1, (speed - SMASH_WARN) / (SMASH - SMASH_WARN));
      const rg = g.createRadialGradient(b.x, b.y, BR * 0.8, b.x, b.y, BR * 2.6);
      rg.addColorStop(0, `rgba(255,70,60,${0.25 + k * 0.45})`); rg.addColorStop(1, 'rgba(255,70,60,0)');
      g.fillStyle = rg; g.beginPath(); g.arc(b.x, b.y, BR * 2.6, 0, 7); g.fill();
    }
    if (S.buried > 0.6) {
      const k = Math.min(1, S.buried / FREEZE_TIME);
      g.lineWidth = 0.9; g.lineCap = 'round';
      g.strokeStyle = 'rgba(200,235,255,0.35)';
      g.beginPath(); g.arc(b.x, b.y, BR + 1.6, 0, 7); g.stroke();
      g.strokeStyle = k > 0.6 && Math.sin(t * 14) > 0 ? '#ffffff' : '#7fd4ff';
      g.beginPath(); g.arc(b.x, b.y, BR + 1.6, -Math.PI / 2 - S.theta, -Math.PI / 2 - S.theta + k * Math.PI * 2); g.stroke();
    }
  }

  /** Glimmer: a red bauble whose cap and band roll, with an upright face that looks where it is going. */
  private drawBall(b: Ball, v: View): void {
    let s = 1;
    if (v.popIn > 0) s = Math.min(1, v.popIn / 0.3) * (1 + Math.sin(Math.min(1, v.popIn / 0.4) * Math.PI) * 0.15);
    if (v.winAnim > 0) s = Math.max(0, 1 - v.winAnim / 0.9);
    if (s <= 0) return;
    const g = this.ctx, r = BR * s, th = this.sim.S.theta;
    g.save(); g.translate(b.x, b.y); g.rotate(-th);
    g.save(); g.rotate(b.spin + th);
    g.fillStyle = '#d9a93a'; g.fillRect(-1.1 * s, -r - 1.1 * s, 2.2 * s, 1.6 * s);
    g.strokeStyle = '#d9a93a'; g.lineWidth = 0.4 * s; g.beginPath(); g.arc(0, -r - 1.6 * s, 0.7 * s, 0, 7); g.stroke();
    g.restore();
    const rg = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    rg.addColorStop(0, '#ff8a8a'); rg.addColorStop(0.45, '#e0313b'); rg.addColorStop(1, '#7c0d19');
    g.fillStyle = rg; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(0, 0, r, 0, 7); g.clip();
    g.rotate(b.spin + th);
    g.strokeStyle = 'rgba(242,193,78,0.9)'; g.lineWidth = 0.7 * s;
    g.beginPath(); g.moveTo(-r, r * 0.45); g.lineTo(r, r * 0.45); g.stroke();
    g.fillStyle = 'rgba(255,240,190,0.9)';
    for (let k = -2; k <= 2; k++) { g.beginPath(); g.arc(k * r * 0.4, r * 0.45, 0.35 * s, 0, 7); g.fill(); }
    g.restore();
    const svx = b.vx * Math.cos(th) - b.vy * Math.sin(th), svy = b.vx * Math.sin(th) + b.vy * Math.cos(th);
    const sp = Math.hypot(svx, svy) || 1, look = Math.min(1, sp / 40) * 0.45 * s, lx = (svx / sp) * look, ly = (svy / sp) * look;
    this.drawFace(v, s, lx, ly);
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(-r * 0.42, -r * 0.5, r * 0.26, r * 0.16, -0.6, 0, 7); g.fill();
    g.restore();
  }

  /** Eyes and mouth for Glimmer's current mood; (lx, ly) is where it is looking. */
  private drawFace(v: View, s: number, lx: number, ly: number): void {
    const g = this.ctx, ink = '#2a0a10', mood = v.mood;
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = ink; g.lineWidth = 0.38 * s;
    if (mood === 'love') {
      g.fillStyle = 'rgba(255,150,170,0.75)';
      for (const ex of [-1.75, 1.75]) { g.beginPath(); g.ellipse(ex * s, 0.45 * s, 0.55 * s, 0.32 * s, 0, 0, 7); g.fill(); }
    }
    for (const ex of [-1.05, 1.05]) {
      const x = ex * s, y = -0.45 * s;
      if (mood === 'happy' || mood === 'love') {
        // Closed, smiling eyes.
        g.beginPath(); g.arc(x, y + 0.25 * s, 0.55 * s, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke();
      } else if (mood === 'ouch' || mood === 'dizzy') {
        // Squeezed > < eyes.
        const d = ex < 0 ? 1 : -1;
        g.beginPath(); g.moveTo(x - 0.45 * s * d, y - 0.45 * s); g.lineTo(x + 0.4 * s * d, y); g.lineTo(x - 0.45 * s * d, y + 0.45 * s); g.stroke();
      } else if (mood === 'sleepy') {
        g.beginPath(); g.moveTo(x - 0.5 * s, y + 0.1 * s); g.lineTo(x + 0.5 * s, y + 0.1 * s); g.stroke();
      } else {
        const big = mood === 'wow' || mood === 'scared' ? 1.2 : 1, ey = v.blink > 0 && mood === 'smile' ? 0.15 : 1;
        g.fillStyle = '#fff';
        g.beginPath(); g.ellipse(x + lx * 0.5, y + ly * 0.5, 0.75 * s * big, 0.95 * s * big * ey, 0, 0, 7); g.fill();
        if (ey > 0.5) {
          g.fillStyle = ink;
          g.beginPath(); g.arc(x + lx, y + 0.05 * s + ly, (mood === 'scared' ? 0.28 : 0.42) * s, 0, 7); g.fill();
        }
      }
    }
    const my = 0.75 * s, open = v.talk;
    g.fillStyle = '#5a0f1c';
    if (open > 0.05) {
      // Speaking: the mouth opens and closes with the words.
      g.beginPath(); g.ellipse(0, my + 0.1 * s, 0.55 * s, (0.15 + open * 0.45) * s, 0, 0, 7); g.fill();
    } else if (mood === 'happy' || mood === 'love') {
      g.beginPath(); g.arc(0, my - 0.1 * s, 0.75 * s, 0, Math.PI); g.closePath(); g.fill();
    } else if (mood === 'wow' || mood === 'scared') {
      g.beginPath(); g.ellipse(0, my + 0.15 * s, 0.38 * s, 0.5 * s, 0, 0, 7); g.fill();
    } else if (mood === 'ouch' || mood === 'dizzy') {
      g.beginPath();
      for (let k = 0; k <= 4; k++) g.lineTo((k / 4 - 0.5) * 1.5 * s, my + 0.1 * s + (k & 1 ? -0.22 : 0.22) * s);
      g.stroke();
    } else if (mood === 'sleepy') {
      g.beginPath(); g.moveTo(-0.3 * s, my + 0.15 * s); g.lineTo(0.3 * s, my + 0.15 * s); g.stroke();
    } else {
      g.strokeStyle = 'rgba(42,10,16,0.75)'; g.lineWidth = 0.35 * s;
      g.beginPath(); g.arc(0, 0.6 * s, 0.7 * s, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    }
  }
}
