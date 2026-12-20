import { ballTrail } from './effects';
import { createSim } from '../core/sim';
import type { DeathCause, SimEvent } from '../core/types';
import { CHAPTERS, DEMO, LEVELS, rating } from '../levels';
import * as audio from './audio';
import { Chat, GLIMMER_ICON } from './chat';
import { $, fmt, type HotData } from './dom';
import { initGift, setGiftWide } from './gift';
import { Renderer, type Mode, type Particle } from './render';
import { loadAudioPrefs, loadProgress, saveAudioPrefs, saveProgress } from './storage';

const STEP = 1 / 60;
/** Fastest the globe turns, radians per second. */
const MAXW = 2.4;
const OVERLAYS = ['oMenu', 'oPause', 'oDone', 'oLost'] as const;
type OverlayId = (typeof OVERLAYS)[number];

const canvas = $<HTMLCanvasElement>('c');
const sim = createSim(onSimEvent);
const renderer = new Renderer(canvas, sim);
const progress = loadProgress();
const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;

const game = {
  mode: 'menu' as Mode,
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
  explained: new Set<DeathCause>(),
  /** Clock for the pause between losing a run and its card, 0 when idle. */
  lostAnim: 0,
  /** Last whole second of the countdown that ticked. */
  tickSec: 0,
  parts: [] as Particle[],
};
const input = { keyDir: 0, padDir: 0, omega: 0, targetTheta: 0, dragging: false, lastAng: 0 };

// ---------- messages and effects ----------

function hintFor(i: number): string {
  const L = LEVELS[i];
  if (!L) return '';
  return (coarsePointer && L.touchHint) || L.hint;
}

let toastIsHint = false;
function toast(msg: string | Node, ms = 4000, hint = false): void {
  const t = $('toast');
  if (typeof msg === 'string') t.textContent = msg; else t.replaceChildren(msg);
  t.classList.add('on');
  game.toastT = ms / 1000;
  toastIsHint = hint;
}

const chat = new Chat({
  sim, renderer, coarsePointer,
  hint: () => hintFor(game.levelIndex),
  par: () => LEVELS[game.levelIndex]?.par ?? 60,
  toast: (content, ms) => toast(content, ms),
  hintShowing: () => toastIsHint && game.toastT > 1,
});

function burst(x: number, y: number, n: number, colors: readonly string[], speed: number, life: number, size: number): void {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, s = speed * (0.3 + Math.random());
    game.parts.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (0.6 + Math.random() * 0.6), max: life,
      c: colors[i % colors.length]!, size: size * (0.6 + Math.random() * 0.8),
    });
  }
}

function onSimEvent(e: SimEvent): void {
  if (game.mode !== 'play') return;
  switch (e.type) {
    case 'star':
      audio.sfx('star', (sim.S.stars.length - e.left) * 2);
      burst(e.x, e.y, 18, ['#ffe08a', '#fff6cf', '#f2c14e'], 30, 0.7, 1.4);
      if (e.left) toast(`${e.left} ${e.left === 1 ? 'star' : 'stars'} to go`, 1600);
      break;
    case 'open':
      setTimeout(() => audio.sfx('open'), 250);
      toast('The wreath is glowing. Roll into it!', 3500);
      if (e.exit) burst(e.exit.x, e.exit.y, 30, ['#ffe08a', '#7fe0a8', '#ff6b6b'], 26, 1.1, 1.3);
      break;
    case 'win':
      audio.sfx('win');
      game.winAnim = 0.001;
      break;
    case 'die':
      audio.sfx('die');
      burst(e.x, e.y, 26, ['#e0313b', '#ff8a8a', '#f2c14e', '#ffffff'], 45, 1.0, 1.6);
      if (e.lives > 0 && !game.explained.has(e.cause)) {
        game.explained.add(e.cause);
        toast(POP_HELP[e.cause] + ` ${e.lives} ${e.lives === 1 ? 'heart' : 'hearts'} left.`, 5000);
      }
      break;
    case 'lost':
      audio.sfx('lose');
      game.lostAnim = 0.001;
      break;
    case 'respawn': game.popIn = 0.001; audio.sfx('click'); break;
    case 'bump': audio.sfx('bump', e.impact); break;
    case 'boing': audio.sfx('boing'); break;
    case 'break':
      audio.sfx('break');
      burst(e.x, e.y, 20, ['#b0682f', '#8c4e24', '#fff6e8'], 30, 0.8, 1.5);
      break;
    case 'shake': audio.sfx('shake'); game.globeShake = 0.45; break;
  }
  chat.event(e);
}

/** Explained the first time each hazard costs a heart. */
const POP_HELP: Record<DeathCause, string> = {
  holly: 'Pop! Holly is prickly and costs a heart. Glimmer is back at the start, and your stars are safe.',
  smash: 'Crack! Glimmer is glass: hitting something hard at top speed costs a heart. Watch for the red glow and turn gently, or land in snow.',
  frozen: 'Glimmer froze solid in the snow and lost a heart. When the frost ring fills, shake the globe!',
  time: '',
};

const LOST_TEXT: Record<DeathCause, readonly [string, string]> = {
  holly: ['Out of hearts!', 'The holly got Glimmer three times. Bury it in snow first, then roll across.'],
  smash: ['Cracked!', 'Glimmer hit something hard once too often. Turn gently near walls and glass, or land in soft snow.'],
  frozen: ['Frozen solid!', 'Glimmer was packed in snow too long. Shake the globe as soon as the frost ring starts to fill.'],
  time: ["Time's up!", 'The snow settled before Glimmer reached the wreath. Look for a quicker route.'],
};

// ---------- flow ----------

const conversations = [
  ["The wreath is dark. Did we forget to light it?", "Roll over every star. That will wake it up!"],
  ["I swear there was a star under that drift.", "Give the globe a shake. Watch for a flash of gold."],
  ["Those holly leaves look sharp.", "Flip the globe! A blanket of snow makes a safe bridge."],
  ["That last bounce sent me flying!", "Aim before you hit the candy cane. Ice gives you very little grip."],
  ["Can we eat our way through that gate?", "Save me a crumb! Get a running start and smash through."],
  ["I can see a way out of the inner ring.", "Wait! Collect the stars in here first. We can't roll back in."],
  ["That's enough snow to bury the whole village.", "Shake it loose, but leave some snow on the holly."],
  ["The whole village is watching, Ivy. Ready?", "Together, Rose. Let's light up the valley!"]
];

function startLevel(i: number): void {
  const level = LEVELS[i];
  if (!level) return;
  const lines = conversations[i] ?? (level.talk ? [level.talk.rose, level.talk.ivy] : undefined);
  const retry = i === game.levelIndex && game.mode !== 'menu';
  $('roseLine').textContent = lines?.[0] ?? level.name;
  $('ivyLine').textContent = lines?.[1] ?? hintFor(i);
  game.levelIndex = i;
  game.mode = 'play';
  game.paused = false;
  game.winAnim = 0;
  game.lostAnim = 0;
  game.tickSec = 0;
  game.popIn = 0.001;
  ballTrail.points.length = 0;
  game.parts = [];
  sim.load(level, i + 1);
  input.targetTheta = 0; input.omega = 0;
  chat.startLevel(i, lines, retry, level.talk && { text: level.talk.glimmer, mood: level.talk.mood });
  showOverlay(null);
  toast(hintFor(i), 7000, true);
  snapshot();
}

function toMenu(): void {
  // Open on the chapter of the globe just played, or else of the newest unlocked globe.
  menuChapter = chapterOf(game.mode === 'menu' ? Math.min(progress.unlocked, LEVELS.length) - 1 : game.levelIndex);
  game.mode = 'menu'; game.paused = false;
  sim.load(DEMO, 99);
  renderLevels();
  const hello = chat.menuHello(), helloEl = $('hello');
  helloEl.innerHTML = GLIMMER_ICON;
  helloEl.append(hello.text);
  if (hello.title) {
    const f = document.createElement('small');
    f.textContent = `${hello.hearts}  ${hello.title}`;
    f.setAttribute('aria-label', `You and Glimmer are ${hello.title}`);
    helloEl.append(f);
  }
  showOverlay('oMenu');
  snapshot();
}

function showOverlay(id: OverlayId | null): void {
  for (const o of OVERLAYS) $(o).classList.toggle('on', o === id);
  if (id) { $('toast').classList.remove('on'); game.toastT = 0; }
  $(id === 'oPause' ? 'pauseChat' : 'app').appendChild($('guides'));
  $('target').hidden = !!id;
  chat.setVisible(!id && game.mode === 'play');
  if (id === 'oDone' || id === 'oPause' || id === 'oLost') {
    $(id === 'oDone' ? 'doneArt' : id === 'oLost' ? 'lostArt' : 'pauseArt').setAttribute('src', 'assets/globe-' + (game.levelIndex + 1) + '.svg');
  }
  $('pads').style.display = id ? 'none' : 'flex';
  $('bPause').style.display = id ? 'none' : 'grid';
  setGiftWide(!!id);
  if (id) $(id).querySelector<HTMLElement>('.btn')?.focus({ preventScroll: true });
}

const FLAKE = '<svg viewBox="0 0 24 24"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 2 3-2M9 20l3-2 3 2"/></svg>';
function flakesHtml(n: number, cls = 'flakes'): string {
  let s = '';
  for (let k = 0; k < 3; k++) s += FLAKE.replace('<svg', `<svg class="${k < n ? '' : 'off'}"`);
  return `<span class="${cls}">${s}</span>`;
}

/** The chapter a globe belongs to. */
function chapterOf(i: number): number {
  return Math.max(0, CHAPTERS.findIndex((c) => i >= c.first && i < c.first + c.count));
}
let menuChapter = 0;

function renderLevels(): void {
  const lit = LEVELS.filter((_, i) => progress.best[i] != null).length;
  $('collection').textContent = `${lit} of ${LEVELS.length} globes lit`;
  const current = Math.min(progress.unlocked - 1, LEVELS.length - 1);
  const ch = CHAPTERS[menuChapter]!, ids = Array.from({ length: ch.count }, (_, k) => ch.first + k);
  const litHere = ids.filter((i) => progress.best[i] != null).length;
  $('chName').innerHTML = `<small>Chapter ${menuChapter + 1} of ${CHAPTERS.length}</small><b>${ch.name}</b><small>${litHere} / ${ch.count} lit</small>`;
  $<HTMLButtonElement>('chPrev').disabled = menuChapter === 0;
  $<HTMLButtonElement>('chNext').disabled = menuChapter === CHAPTERS.length - 1;
  $('levels').innerHTML = ids.map((i) => {
    const L = LEVELS[i]!, best = progress.best[i], locked = i >= progress.unlocked;
    return `<button class="lv${i === current ? ' cur' : ''}" data-i="${i}"${locked ? ' disabled' : ''} aria-label="Globe ${i + 1}: ${L.name}">` +
      `<img src="assets/globe-${i + 1}.svg" alt="" width="52" height="52"><b>${i + 1}</b><small>${L.name}</small>${best != null ? flakesHtml(rating(i, best)) : ''}</button>`;
  }).join('');
  $('bPlay').textContent = progress.unlocked > 1 ? `Continue: globe ${Math.min(progress.unlocked, LEVELS.length)}` : 'Play first globe';
}

function finishLevel(): void {
  const t = sim.S.time, i = game.levelIndex, level = LEVELS[i]!;
  const prev = progress.best[i];
  if (prev == null || t < prev) progress.best[i] = t;
  progress.unlocked = Math.max(progress.unlocked, Math.min(LEVELS.length, i + 2));
  saveProgress(progress);
  const last = i === LEVELS.length - 1, ch = CHAPTERS[chapterOf(i)]!, chapterDone = !last && i === ch.first + ch.count - 1;
  $('doneTitle').textContent = last ? 'Every globe is glowing. Merry Christmas!' : chapterDone ? `${ch.name} complete!` : `Globe ${i + 1} lit!`;
  $('bNext').textContent = chapterDone ? `On to ${CHAPTERS[chapterOf(i + 1)]!.name}` : 'Next globe';
  $('achievement').textContent = level.name + '  ·  ' +
    (prev == null ? 'First clear' : t < prev ? 'New personal best!' : rating(i, t) + ' / 3 flakes');
  $('doneFlakes').setAttribute('aria-label', rating(i, t) + ' of 3 flakes');
  $('doneFlakes').innerHTML = flakesHtml(rating(i, t), 'big');
  $('doneTime').textContent = fmt(t);
  $('doneBest').textContent = fmt(progress.best[i]!);
  $('donePar').textContent = fmt(level.par);
  $('bNext').style.display = last ? 'none' : '';
  chat.done({ rating: rating(i, t), pops: sim.S.pops, first: prev == null, best: prev != null && t < prev, last });
  game.mode = 'done';
  showOverlay('oDone');
  snapshot();
}

function showLost(): void {
  const S = sim.S, cause = S.lostCause ?? 'holly', [title, text] = LOST_TEXT[cause];
  $('lostTitle').textContent = title;
  $('lostText').textContent = text;
  $('lostStats').textContent = `Globe ${game.levelIndex + 1}  ·  ${S.stars.filter((st) => st.taken).length}/${S.stars.length} stars  ·  ${fmt(S.time)}`;
  chat.lost(cause);
  game.mode = 'lost';
  game.lostAnim = 0;
  showOverlay('oLost');
  snapshot();
}

function setPause(p: boolean): void {
  if (game.mode !== 'play') return;
  game.paused = p;
  if (p) {
    $('pauseHint').textContent = `Globe ${game.levelIndex + 1}: ${LEVELS[game.levelIndex]!.name}. ${hintFor(game.levelIndex)}`;
    const { stars, time, lives, limit } = sim.S;
    $('pauseStats').textContent = stars.filter(star => star.taken).length + '/' + stars.length +
      ' stars  ·  ' + '♥'.repeat(lives) + '  ·  ' + fmt(time) + (limit ? ' of ' + fmt(limit) : ' elapsed') +
      '  ·  ' + fmt(LEVELS[game.levelIndex]!.par) + ' target';
    showOverlay('oPause');
  } else showOverlay(null);
}

function snapshot(): void {
  try {
    window.claude?.hot?.snapshot?.(() => ({ levelIndex: game.levelIndex, state: game.mode === 'menu' ? 'menu' : 'play' }));
  } catch { /* host without hot reload */ }
}

function applySoundUi(): void {
  $('bSound').setAttribute('aria-label', audio.isMuted() ? 'Enable sound' : 'Mute sound');
  $('sndIcon').innerHTML = audio.isMuted()
    ? '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>'
    : '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 8a5 5 0 0 1 0 8"/>';
  saveAudioPrefs({ muted: audio.isMuted(), music: audio.isMusicOn() });
}

// ---------- input ----------

const LEFT_KEYS = new Set(['ArrowLeft', 'a', 'A', 'q', 'Q']);
const RIGHT_KEYS = new Set(['ArrowRight', 'd', 'D', 'e', 'E']);
const SHAKE_KEYS = new Set([' ', 'ArrowUp', 'ArrowDown', 'w', 'W', 's', 'S']);
const playing = (): boolean => game.mode === 'play' && !game.paused;

addEventListener('keydown', (e) => {
  // Typing to Glimmer: the reply box handles its own keys.
  if (e.target instanceof HTMLInputElement) return;
  audio.initAudio();
  const k = e.key;
  if (playing()) {
    if (LEFT_KEYS.has(k)) { input.keyDir = -1; chat.noteInput(); e.preventDefault(); }
    else if (RIGHT_KEYS.has(k)) { input.keyDir = 1; chat.noteInput(); e.preventDefault(); }
    else if (SHAKE_KEYS.has(k)) { if (!e.repeat) sim.shake(); chat.noteInput(); e.preventDefault(); }
    else if (k === '1' || k === '2' || k === '3') { if (!e.repeat) chat.pickChip(Number(k) - 1); }
    else if (k === 't' || k === 'T' || (k === 'Enter' && document.activeElement === document.body)) { e.preventDefault(); chat.openTalk(); }
    else if (k === 'c' || k === 'C') chat.toggleQuiet();
    else if (k === 'r' || k === 'R') startLevel(game.levelIndex);
    else if (k === 'h' || k === 'H') toast(hintFor(game.levelIndex), 6000);
  }
  if (game.mode === 'lost' && (k === 'r' || k === 'R')) startLevel(game.levelIndex);
  if (k === 'Escape' || k === 'p' || k === 'P') setPause(!game.paused);
  if (k === 'm' || k === 'M') { audio.setMusicOn(!audio.isMusicOn()); applySoundUi(); }
  if (k === 'Enter' && game.mode === 'menu' && document.activeElement === document.body) $('bPlay').click();
  if (game.mode === 'menu' && (k === '[' || k === ']' || k === 'PageUp' || k === 'PageDown')) turnChapter(k === '[' || k === 'PageUp' ? -1 : 1);
});
addEventListener('keyup', (e) => {
  if (LEFT_KEYS.has(e.key) && input.keyDir < 0) input.keyDir = 0;
  if (RIGHT_KEYS.has(e.key) && input.keyDir > 0) input.keyDir = 0;
});

/** Pointer angle and distance around the globe centre. */
function pointerPolar(e: PointerEvent): { a: number; d: number } {
  const r = canvas.getBoundingClientRect();
  const dx = e.clientX - r.left - renderer.gcx, dy = e.clientY - r.top - renderer.gcy;
  return { a: Math.atan2(dy, dx), d: Math.hypot(dx, dy) };
}
canvas.addEventListener('pointerdown', (e) => {
  audio.initAudio();
  if (!playing()) return;
  input.dragging = true;
  chat.noteInput();
  input.lastAng = pointerPolar(e).a;
  input.targetTheta = sim.S.theta;
  try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
});
canvas.addEventListener('pointermove', (e) => {
  if (!input.dragging) return;
  const p = pointerPolar(e);
  if (p.d < renderer.R * 0.12) { input.lastAng = p.a; return; }
  let d = p.a - input.lastAng;
  if (d > Math.PI) d -= Math.PI * 2;
  else if (d < -Math.PI) d += Math.PI * 2;
  input.targetTheta += d;
  input.lastAng = p.a;
});
const endDrag = (): void => { input.dragging = false; };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('dblclick', () => { if (playing()) sim.shake(); });

function holdPad(el: HTMLElement, dir: -1 | 1): void {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.initAudio();
    input.padDir = dir;
    chat.noteInput();
    el.classList.add('down');
    try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  });
  const release = (): void => { if (input.padDir === dir) input.padDir = 0; el.classList.remove('down'); };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(ev, release);
}
holdPad($('pL'), -1);
holdPad($('pR'), 1);
$('pS').addEventListener('pointerdown', (e) => { e.preventDefault(); audio.initAudio(); chat.noteInput(); if (playing()) sim.shake(); });
$('bPause').addEventListener('click', () => { audio.initAudio(); setPause(true); });
$('bSound').addEventListener('click', () => { audio.initAudio(); audio.setMuted(!audio.isMuted()); applySoundUi(); });
$('bPlay').addEventListener('click', () => { audio.initAudio(); audio.sfx('click'); startLevel(Math.min(progress.unlocked, LEVELS.length) - 1); });
function turnChapter(d: number): void {
  const next = Math.max(0, Math.min(CHAPTERS.length - 1, menuChapter + d));
  if (next === menuChapter) return;
  menuChapter = next;
  audio.sfx('click');
  renderLevels();
}
$('chPrev').addEventListener('click', () => { audio.initAudio(); turnChapter(-1); });
$('chNext').addEventListener('click', () => { audio.initAudio(); turnChapter(1); });
$('levels').addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('.lv');
  if (!b || b.disabled) return;
  audio.initAudio(); audio.sfx('click');
  startLevel(Number(b.dataset['i']));
});
$('bResume').addEventListener('click', () => setPause(false));
$('bRestart').addEventListener('click', () => startLevel(game.levelIndex));
$('bLevels').addEventListener('click', toMenu);
$('bNext').addEventListener('click', () => { audio.initAudio(); startLevel(Math.min(LEVELS.length - 1, game.levelIndex + 1)); });
$('bAgain').addEventListener('click', () => startLevel(game.levelIndex));
$('bDoneLevels').addEventListener('click', toMenu);
$('bRetry').addEventListener('click', () => { audio.initAudio(); startLevel(game.levelIndex); });
$('bLostLevels').addEventListener('click', toMenu);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (playing()) setPause(true);
    audio.suspendAudio();
  } else audio.resumeAudio();
});
addEventListener('resize', () => renderer.layout());

// ---------- update ----------

function turnGlobe(dt: number): void {
  const S = sim.S, dir = input.keyDir || input.padDir;
  if (dir) {
    // Keys and pads: accelerate to full speed, reversing quickly.
    input.omega += dir * 9 * dt;
    input.omega = Math.max(-MAXW, Math.min(MAXW, input.omega));
    if (input.omega * dir < 0) input.omega += dir * 9 * dt;
    S.theta += input.omega * dt;
    input.targetTheta = S.theta;
  } else if (input.dragging || Math.abs(input.targetTheta - S.theta) > 0.0005) {
    // Dragging: follow the pointer, but no faster than a little over full speed.
    const diff = input.targetTheta - S.theta, m = MAXW * 1.25 * dt;
    S.theta += Math.max(-m, Math.min(m, diff));
    input.omega = 0;
  } else {
    input.omega *= Math.pow(0.0005, dt);
    S.theta += input.omega * dt;
    input.targetTheta = S.theta;
  }
}

function update(dt: number): void {
  if (game.mode === 'play' && game.paused) return;
  game.animT += dt;
  const S = sim.S;
  if (game.toastT > 0) {
    game.toastT -= dt;
    if (game.toastT <= 0) $('toast').classList.remove('on');
  }
  if (game.mode === 'menu') {
    S.theta = Math.sin(game.animT * 0.3) * 0.75;
    game.demoShakeT -= dt;
    if (game.demoShakeT <= 0) { sim.shake(); game.demoShakeT = 9; }
    sim.step(dt);
  } else if (game.mode === 'play') {
    if (game.paused) return;
    chat.update(dt);
    // While the player types to Glimmer, the globe waits (and so does the clock).
    if (chat.typing) { input.keyDir = 0; input.padDir = 0; return; }
    turnGlobe(dt);
    sim.step(dt);
    if (S.ball.alive) ballTrail.add(S.ball.x, S.ball.y, game.animT);
    else ballTrail.points.length = 0;
    if (game.popIn > 0) { game.popIn += dt; if (game.popIn > 0.4) game.popIn = 0; }
    if (S.status === 'won') {
      game.winAnim += dt;
      const b = S.ball, ex = S.exit;
      if (ex) {
        b.x += (ex.x - b.x) * Math.min(1, dt * 6);
        b.y += (ex.y - b.y) * Math.min(1, dt * 6);
        if (Math.random() < 0.6) burst(ex.x, ex.y, 2, ['#ffe08a', '#ffffff', '#7fe0a8'], 30, 0.8, 1.2);
      }
      if (game.winAnim > 1.2) finishLevel();
    } else if (S.status === 'lost') {
      game.lostAnim += dt;
      if (game.lostAnim > 1.4) showLost();
    } else if (S.limit) {
      // Tick through the last ten seconds.
      const sec = Math.ceil(S.limit - S.time);
      if (sec <= 10 && sec !== game.tickSec) { game.tickSec = sec; audio.sfx('tick'); }
    }
  } else {
    sim.step(dt);
  }
  audio.setHiss(game.mode === 'play' ? Math.min(1, S.snowMoved / 700) : 0);
  game.globeShake = Math.max(0, game.globeShake - dt);
  game.blinkT -= dt;
  if (game.blinkT <= 0) { game.blink = 0.14; game.blinkT = 2.5 + Math.random() * 3; }
  if (game.blink > 0) game.blink -= dt;
  // Particles fall with the globe's gravity.
  const gx = Math.sin(S.theta) * 40, gy = Math.cos(S.theta) * 40, parts = game.parts;
  for (let k = parts.length - 1; k >= 0; k--) {
    const p = parts[k]!;
    p.vx = (p.vx + gx * dt) * 0.97; p.vy = (p.vy + gy * dt) * 0.97;
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.life <= 0) { parts[k] = parts[parts.length - 1]!; parts.pop(); }
  }
}

// ---------- loop ----------

let acc = 0, last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  let n = 0;
  while (acc >= STEP && n < 6) { update(STEP); acc -= STEP; n++; }
  if (n === 6) acc = 0;
  if (playing()) {
    const target = $('target');
    const i = game.levelIndex, t = sim.S.time, par = LEVELS[i]!.par, limit = sim.S.limit;
    const n = rating(i, t), urgent = !!limit && limit - t <= 30;
    const label = urgent || (n === 1 && limit) ? '⌛  ' + fmt(Math.max(0, Math.ceil(limit - t))) + ' until the snow settles' :
      n === 1 ? '❄  Finish the globe' :
      '❄'.repeat(n) + '  ·  ' + fmt(Math.ceil((n === 3 ? par : par * 1.8) - t)) + ' left';
    if (target.textContent !== label) target.textContent = label;
    target.classList.toggle('urgent', urgent);
  }
  renderer.render({ ...game, mood: chat.mood, talk: chat.talk });
  requestAnimationFrame(frame);
}

function boot(data: HotData): void {
  renderer.layout();
  audio.configureAudio(loadAudioPrefs());
  applySoundUi();
  initGift(() => { if (playing()) setPause(true); });
  if (data.state === 'play' && typeof data.levelIndex === 'number' && data.levelIndex < progress.unlocked) startLevel(data.levelIndex);
  else toMenu();
  document.fonts?.ready.then(() => renderer.refreshBackground());
  requestAnimationFrame((t) => { last = t; frame(t); });
}

window.__glimmer = { sim, startLevel, get state() { return game.mode; }, LEVELS };
const hot = window.claude?.hot;
if (hot?.ready) hot.ready(boot);
else boot(hot?.data ?? {});
