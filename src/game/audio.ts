// Everything is synthesised with Web Audio: an original music-box waltz and the sound effects.

export type SfxName = 'star' | 'open' | 'win' | 'die' | 'bump' | 'boing' | 'break' | 'shake' | 'click' | 'chirp' | 'send' | 'lose' | 'tick';

interface Graph {
  ac: AudioContext;
  master: GainNode;
  sfx: GainNode;
  music: GainNode;
  noise: AudioBuffer;
  hiss: GainNode;
}

let graph: Graph | null = null;
let muted = false;
let musicOn = true;
let musicNext = 0;
let musicStep = 0;

const MASTER = 0.8, MUSIC = 0.32;
const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

// Melody (MIDI, 0 = rest), three beats a bar, and one chord per bar.
const MEL = [76, 79, 84, 83, 81, 76, 77, 81, 84, 86, 0, 83, 84, 88, 86, 83, 79, 76, 81, 79, 77, 76, 0, 0,
  81, 84, 88, 89, 88, 84, 86, 84, 81, 83, 0, 79, 79, 84, 88, 86, 84, 81, 79, 83, 86, 84, 0, 0];
const CHORDS = [[48, 60, 64, 67], [45, 57, 60, 64], [41, 57, 60, 65], [43, 55, 59, 62], [48, 60, 64, 67], [40, 55, 59, 64], [41, 57, 60, 65], [48, 60, 64, 67],
  [45, 57, 60, 64], [41, 57, 60, 65], [38, 57, 62, 65], [43, 55, 59, 62], [48, 60, 64, 67], [41, 57, 60, 65], [43, 55, 59, 62], [48, 60, 64, 67]];

export function configureAudio(prefs: { muted: boolean; music: boolean }): void {
  muted = prefs.muted;
  musicOn = prefs.music;
  applyLevels();
}

/** Create or resume the audio graph. Call from a user gesture. */
export function initAudio(): void {
  if (graph) {
    if (graph.ac.state === 'suspended') graph.ac.resume().catch(() => {});
    return;
  }
  const Ctor = window.AudioContext ?? window.webkitAudioContext;
  if (!Ctor) return;
  let ac: AudioContext;
  try { ac = new Ctor(); } catch { return; }
  const master = ac.createGain(); master.gain.value = muted ? 0 : MASTER; master.connect(ac.destination);
  const sfx = ac.createGain(); sfx.gain.value = 0.9; sfx.connect(master);
  const music = ac.createGain(); music.gain.value = musicOn ? MUSIC : 0;
  // A soft echo gives the music box some room.
  const delay = ac.createDelay(); delay.delayTime.value = 0.33;
  const feedback = ac.createGain(); feedback.gain.value = 0.32;
  const wet = ac.createGain(); wet.gain.value = 0.35;
  music.connect(master); music.connect(delay); delay.connect(feedback); feedback.connect(delay); delay.connect(wet); wet.connect(master);
  const noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // Continuous filtered noise for the hiss of sliding snow; its level follows the simulation.
  const src = ac.createBufferSource(); src.buffer = noise; src.loop = true;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.7;
  const hiss = ac.createGain(); hiss.gain.value = 0;
  src.connect(bp); bp.connect(hiss); hiss.connect(sfx); src.start();
  graph = { ac, master, sfx, music, noise, hiss };
  musicNext = ac.currentTime + 0.2;
  setInterval(scheduleMusic, 90);
}

export function suspendAudio(): void { graph?.ac.suspend().catch(() => {}); }
export function resumeAudio(): void { graph?.ac.resume().catch(() => {}); }

export function isMuted(): boolean { return muted; }
export function isMusicOn(): boolean { return musicOn; }
export function setMuted(m: boolean): void { muted = m; applyLevels(); }
export function setMusicOn(on: boolean): void { musicOn = on; applyLevels(); }

/** Snow hiss level, 0..1. */
export function setHiss(level: number): void {
  if (graph) graph.hiss.gain.setTargetAtTime(level * 0.05, graph.ac.currentTime, level ? 0.08 : 0.1);
}

function applyLevels(): void {
  if (!graph) return;
  graph.master.gain.setTargetAtTime(muted ? 0 : MASTER, graph.ac.currentTime, 0.05);
  graph.music.gain.setTargetAtTime(musicOn ? MUSIC : 0, graph.ac.currentTime, 0.1);
}

function tone(g: Graph, f: number, t: number, dur: number, type: OscillatorType, vol: number, dest: AudioNode = g.sfx): OscillatorNode {
  const o = g.ac.createOscillator(), env = g.ac.createGain();
  o.type = type; o.frequency.value = f;
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(env); env.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  return o;
}

/** A small bell: a fundamental plus an inharmonic partial. */
function bell(g: Graph, f: number, t: number, vol: number, dest: AudioNode = g.sfx, dur = 1.1): void {
  tone(g, f, t, dur, 'sine', vol, dest);
  tone(g, f * 2.76, t, dur * 0.4, 'sine', vol * 0.25, dest);
  tone(g, f * 2, t, dur * 0.6, 'triangle', vol * 0.15, dest);
}

function noise(g: Graph, t: number, dur: number, f: number, q: number, vol: number, type: BiquadFilterType = 'bandpass'): void {
  const s = g.ac.createBufferSource(); s.buffer = g.noise;
  const fl = g.ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  const env = g.ac.createGain();
  env.gain.setValueAtTime(vol, t);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl); fl.connect(env); env.connect(g.sfx); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}

function scheduleMusic(): void {
  const g = graph;
  if (!g) return;
  const beat = 60 / 96;
  while (musicNext < g.ac.currentTime + 0.4) {
    const t = musicNext, i = musicStep % MEL.length, chord = CHORDS[Math.floor(i / 3)]!, b = i % 3, note = MEL[i]!;
    if (note) bell(g, mtof(note), t, 0.16, g.music, 1.4);
    if (b === 0) tone(g, mtof(chord[0]!), t, 1.6, 'triangle', 0.12, g.music);
    else tone(g, mtof(chord[b]!), t, 0.8, 'sine', 0.05, g.music);
    musicNext += beat;
    musicStep++;
  }
}

export function sfx(name: SfxName, v = 0): void {
  const g = graph;
  if (!g || muted) return;
  const t = g.ac.currentTime;
  switch (name) {
    case 'star': [0, 4, 7, 12].forEach((s, k) => bell(g, mtof(84 + s + v), t + k * 0.06, 0.18)); break;
    case 'open': [72, 76, 79, 84, 88].forEach((m, k) => bell(g, mtof(m), t + k * 0.09, 0.16, g.sfx, 1.6)); break;
    case 'win': [72, 76, 79, 84, 79, 84, 88, 91].forEach((m, k) => bell(g, mtof(m), t + k * 0.1, 0.17, g.sfx, 1.8)); break;
    case 'die':
      noise(g, t, 0.35, 5000, 1.2, 0.5, 'highpass');
      [96, 91, 87, 84].forEach((m, k) => tone(g, mtof(m), t + k * 0.05, 0.25, 'triangle', 0.08));
      break;
    case 'bump':
      noise(g, t, 0.12, 300, 1, Math.min(0.35, v / 300), 'lowpass');
      tone(g, 110, t, 0.12, 'sine', Math.min(0.25, v / 400));
      break;
    case 'boing': tone(g, 300, t, 0.3, 'sine', 0.2).frequency.exponentialRampToValueAtTime(820, t + 0.18); break;
    case 'break': noise(g, t, 0.3, 900, 0.8, 0.5); noise(g, t + 0.05, 0.25, 1800, 1, 0.25); break;
    case 'shake':
      noise(g, t, 0.5, 1800, 0.6, 0.25);
      for (let k = 0; k < 9; k++) bell(g, mtof(88 + [0, 3, 7, 10, 12][k % 5]!), t + Math.random() * 0.45, 0.05, g.sfx, 0.4);
      break;
    case 'click': tone(g, 1200, t, 0.06, 'sine', 0.08); break;
    // A speaking blip; v is the voice's base pitch in Hz. Each blip wobbles a little so speech sounds alive.
    case 'chirp': {
      const f = v * (0.85 + Math.random() * 0.35);
      const o = tone(g, f, t, 0.07, 'triangle', 0.045);
      o.frequency.exponentialRampToValueAtTime(f * (Math.random() < 0.5 ? 1.25 : 0.8), t + 0.06);
      break;
    }
    case 'send': tone(g, 660, t, 0.08, 'sine', 0.07); tone(g, 990, t + 0.06, 0.1, 'sine', 0.06); break;
    // The run is lost: a slow, falling bell line.
    case 'lose': [79, 76, 72, 67, 64].forEach((m, k) => bell(g, mtof(m), t + k * 0.22, 0.15, g.sfx, 1.6)); break;
    // The last seconds of the time limit.
    case 'tick': tone(g, 1500, t, 0.05, 'square', 0.025); break;
  }
}
