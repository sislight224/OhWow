// Conversation with the characters: Glimmer talks from a speech bubble that follows it around the
// globe, Rose and Ivy chime in from outside, and the player answers with quick replies or by typing.

import { BR, Cell, H, W } from '../core/constants';
import { SMASH_WARN } from '../core/sim';
import type { DeathCause, Sim, SimEvent, Vec } from '../core/types';
import * as audio from './audio';
import { $ } from './dom';
import {
  AMBIENT, CHIPS, CONTEXT_REPLIES, DONE_CHIPS, friendship, GUIDE_REPLIES, GUIDES, JOKES, LEVEL_OPENERS, LOST_CHIPS, LOST_LINES, MEET, REPLIES,
  understand, WARMTH, type Chip, type Context, type Intent, type Line, type Speaker,
} from './lines';
import type { Mood, Renderer } from './render';
import { loadChatMemory, saveChatMemory } from './storage';

export interface ChatHost {
  sim: Sim;
  renderer: Renderer;
  /** The level's written hint, for when the player asks for help. */
  hint(): string;
  /** The level's three-snowflake time. */
  par(): number;
  /** Show a message in the top banner. */
  toast(content: string | Node, ms: number): void;
  /** True while the level's opening hint banner should not be covered. */
  hintShowing(): boolean;
  coarsePointer: boolean;
}

export interface DoneInfo {
  rating: number;
  pops: number;
  first: boolean;
  best: boolean;
  last: boolean;
}

/** Glimmer's little portrait, for cards outside the globe. */
export const GLIMMER_ICON = '<svg class="gl" viewBox="0 0 40 46" aria-hidden="true">' +
  '<rect x="15" y="2" width="10" height="7" rx="2" fill="#e0b445"/><circle cx="20" cy="27" r="17" fill="#d62f3c"/>' +
  '<path d="M5.6 36h28.8" stroke="#f2c14e" stroke-width="2.4"/>' +
  '<ellipse cx="12.5" cy="18.5" rx="5" ry="3" fill="#fff" opacity=".5" transform="rotate(-30 12.5 18.5)"/>' +
  '<circle cx="15.5" cy="25" r="2.3" fill="#2a0a10"/><circle cx="24.5" cy="25" r="2.3" fill="#2a0a10"/>' +
  '<path d="M16 29.5q4 3.5 8 0" stroke="#2a0a10" stroke-width="1.7" fill="none" stroke-linecap="round"/></svg>';

const VOICE: Record<Speaker, number> = { glimmer: 1150, rose: 820, ivy: 620 };
const NAMES: Record<Speaker, string> = { glimmer: 'Glimmer', rose: 'Rose', ivy: 'Ivy' };
/** Letters per second for Glimmer's typewriter bubble. */
const TYPE_SPEED = 40;

interface Pending { t: number; run: () => void }

const MOODS: readonly Mood[] = ['smile', 'happy', 'love', 'wow', 'ouch', 'dizzy', 'sleepy', 'scared'];
const asMood = (m: string | undefined): Mood => (MOODS as readonly string[]).includes(m ?? '') ? m as Mood : 'happy';

export class Chat {
  /** Glimmer's face and mouth, read by the renderer. */
  mood: Mood = 'smile';
  talk = 0;
  /** The player is typing; the globe holds still and waits. */
  typing = false;

  private readonly mem = loadChatMemory();
  private readonly say = $('say');
  private readonly sayText = $('sayText');
  /** The rest of the line, laid out but invisible, so the bubble keeps its size while it types. */
  private readonly sayRest = $('sayRest');
  private readonly you = $('you');
  private readonly chatBar = $('chat');
  private readonly chips = $('chips');
  private readonly form = $<HTMLFormElement>('talkForm');
  private readonly input = $<HTMLInputElement>('talkIn');
  private readonly live = $('sr');

  private ctx: Context = 'default';
  private ctxT = 0;
  private shownCtx: Context | null = null;
  private line = '';
  private shown = 0;
  private hold = 0;
  private moodT = 0;
  private clock = 0;
  private youT = 0;
  private guideT = 0;
  private guideChirps = 0;
  private guideVoice = 0;
  private guideEl: HTMLElement | null = null;
  private ambientCd = 0;
  private cds: Record<string, number> = {};
  private pending: Pending[] = [];
  private last: Record<string, number> = {};
  private lastInput = 0;
  private buriedT = 0;
  private scanT = 0;
  private startAge = 0;
  private flags = { close: false, slow: false, hurry: false };
  private awaitingName = false;
  private visible = false;
  private seenLevels = new Set<number>();

  constructor(private readonly host: ChatHost) {
    this.chips.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLButtonElement>('button');
      if (!b) return;
      audio.initAudio();
      if (b.dataset['talk'] != null) this.openTalk();
      else this.pickChip(Number(b.dataset['k']));
      if ((e as MouseEvent).detail > 0) b.blur();
    });
    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = this.input.value.trim();
      this.closeTalk();
      if (text) this.hear(text);
    });
    this.input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); this.closeTalk(); }
    });
    this.input.addEventListener('blur', () => {
      // Leaving the box without sending just closes it.
      setTimeout(() => { if (this.typing && document.activeElement !== this.input) this.closeTalk(); }, 150);
    });
  }

  get name(): string { return this.mem.name || 'friend'; }

  // ---------- level flow ----------

  startLevel(i: number, guideLines: readonly string[] | undefined, retry: boolean, own?: { text: string; mood?: string }): void {
    this.pending = [];
    this.cds = {};
    this.ambientCd = 0;
    this.flags = { close: false, slow: false, hurry: false };
    this.lastInput = 0;
    this.buriedT = 0;
    this.startAge = 0;
    this.hideBubble();
    this.mood = 'smile';
    this.awaitingName = false;
    this.setContext('start');
    this.closeTalk();
    if (!this.mem.met) {
      this.after(1.0, () => {
        this.mem.met = true; this.remember();
        this.awaitingName = true;
        this.speak(MEET);
        this.setContext('meet', 30);
      });
    } else if (!this.mem.quiet) {
      const opener = retry ? this.pick(AMBIENT['retry']!, 'retry')
        : !this.seenLevels.has(i) ? LEVEL_OPENERS[i] ?? (own ? { text: own.text, mood: asMood(own.mood) } : this.pick(AMBIENT['start']!, 'start'))
        : this.pick(AMBIENT['start']!, 'start');
      this.after(1.1, () => this.speak(opener));
    }
    this.seenLevels.add(i);
    // On small screens Rose and Ivy are not on show, so they say their piece once the opening hint has gone.
    if (guideLines && !this.guidesOnShow() && !this.mem.quiet && !retry) {
      this.after(7.8, () => this.guide('rose', guideLines[0] ?? ''));
      this.after(11.6, () => this.guide('ivy', guideLines[1] ?? ''));
    }
  }

  setVisible(v: boolean): void {
    this.visible = v;
    this.chatBar.hidden = !v;
    if (!v) { this.hideBubble(); this.you.classList.remove('on'); this.closeTalk(); }
    else this.renderChips(true);
  }

  /** The player turned or shook the globe. */
  noteInput(): void { this.lastInput = 0; }

  toggleQuiet(): void {
    this.reply(this.mem.quiet ? 'chatty' : 'quiet');
  }

  // ---------- reacting to the game ----------

  event(e: SimEvent): void {
    switch (e.type) {
      case 'star':
        if (e.left > 0) { this.setContext('star'); this.ambient('star', 0.75, 0); }
        break;
      case 'open':
        this.setContext('open');
        this.ambient('open', 1, 0, true);
        this.guideMaybe('open', 0.5);
        break;
      case 'die': {
        if (e.lives <= 0) break; // The run is over: Glimmer speaks on the card instead.
        const key = e.cause === 'holly' ? 'pop' : e.cause;
        this.setContext('pop');
        this.ambient(key, 1, 0, true);
        if (e.lives === 1) {
          this.after(2.6, () => this.ambient('lastLife', 1, 0, true));
          this.guideMaybe('lastLife', 0.7, 4.2);
        } else this.guideMaybe(key, 0.45);
        break;
      }
      case 'lost':
        this.pending = [];
        this.hideBubble();
        this.closeTalk();
        break;
      case 'respawn': this.ambient('respawn', 0.5, 0); break;
      case 'bump':
        if (e.impact > 50 && this.ambient('bump', 0.55, 8)) this.setContext('bump');
        break;
      case 'boing': this.ambient('boing', 0.5, 7); break;
      case 'break': this.ambient('break', 0.8, 4); break;
      case 'shake': this.ambient('shake', 0.5, 12); break;
      case 'win':
        this.hideBubble();
        this.ambient('win', 1, 0, true);
        this.closeTalk();
        break;
    }
  }

  update(dt: number): void {
    this.clock += dt;
    this.startAge += dt;
    this.lastInput += dt;
    this.ambientCd = Math.max(0, this.ambientCd - dt);
    for (const k in this.cds) this.cds[k] = Math.max(0, this.cds[k]! - dt);
    if (this.pending.length) {
      for (const p of this.pending) p.t -= dt;
      const due = this.pending.filter((p) => p.t <= 0);
      this.pending = this.pending.filter((p) => p.t > 0);
      for (const p of due) p.run();
    }
    if (this.ctxT > 0) {
      this.ctxT -= dt;
      if (this.ctxT <= 0) {
        // An unanswered "what's your name?" lapses; Glimmer can ask again through the reply box.
        if (this.ctx === 'meet') this.awaitingName = false;
        this.setContext('default');
      }
    }

    // Glimmer's bubble types itself out, with a chirp every couple of letters.
    if (this.line) {
      const before = Math.floor(this.shown);
      if (this.shown < this.line.length) {
        this.shown = Math.min(this.line.length, this.shown + dt * TYPE_SPEED);
        const now = Math.floor(this.shown);
        if (now !== before) {
          this.sayText.textContent = this.line.slice(0, now);
          this.sayRest.textContent = this.line.slice(now);
          if (/[a-z]/i.test(this.line[now - 1] ?? '') && now % 3 === 0) audio.sfx('chirp', VOICE.glimmer);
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
      if (this.moodT > 0) { this.moodT -= dt; if (this.moodT <= 0) this.mood = 'smile'; }
    }

    if (this.youT > 0) { this.youT -= dt; if (this.youT <= 0) this.you.classList.remove('on'); }
    if (this.guideT > 0) { this.guideT -= dt; if (this.guideT <= 0) this.guideEl?.classList.remove('talking'); }
    if (this.guideChirps > 0) {
      this.guideVoice -= dt;
      if (this.guideVoice <= 0) { audio.sfx('chirp', this.guideChirpPitch); this.guideChirps--; this.guideVoice = 0.075; }
    }

    if (!this.typing) {
      this.scanT -= dt;
      if (this.scanT <= 0) { this.scanT = 0.25; this.scan(); }
    }
  }

  // ---------- the end of a globe ----------

  done(info: DoneInfo): void {
    const say = $('doneSay'), chips = $('doneChips');
    let text: string;
    if (info.last) text = 'Every globe is glowing! Merry Christmas, {name}. Best. Team. Ever.';
    else if (info.pops >= 3) text = "{pops} pops... but who's counting? Me. I'm counting. We still made it!";
    else if (info.best && !info.first) text = "A new best time! I'm spinning with joy!";
    else if (info.rating === 3) text = "Three snowflakes! {name}, you're a natural!";
    else if (info.rating === 2) text = 'Two snowflakes! Shall we go for three next time?';
    else text = "We made it! That's what matters, {name}.";
    say.textContent = this.fill(text).replace('{pops}', String(info.pops));
    chips.innerHTML = '';
    for (const c of DONE_CHIPS) {
      const b = document.createElement('button');
      b.className = 'chip'; b.type = 'button'; b.textContent = c.say;
      b.addEventListener('click', () => {
        audio.sfx('send');
        this.warm(c.intent);
        say.textContent = this.fill(this.pick(REPLIES[c.intent], 'done-' + c.intent).text);
        b.remove();
      });
      chips.appendChild(b);
    }
  }

  /** Glimmer's word on the card after a run is lost, with a couple of replies. */
  lost(cause: DeathCause): void {
    const say = $('lostSay'), chips = $('lostChips');
    say.textContent = this.fill(this.pick(LOST_LINES[cause], 'lost-' + cause));
    chips.innerHTML = '';
    for (const c of LOST_CHIPS) {
      const b = document.createElement('button');
      b.className = 'chip'; b.type = 'button'; b.textContent = c.say;
      b.addEventListener('click', () => {
        audio.sfx('send');
        this.warm(c.intent);
        say.textContent = this.fill(this.pick(REPLIES[c.intent], 'lost-' + c.intent).text);
        b.remove();
      });
      chips.appendChild(b);
    }
  }

  /** The welcome line under the title, and how close Glimmer and the player are. */
  menuHello(): { text: string; hearts: string; title: string } {
    const f = friendship(this.mem.warmth);
    const hearts = '♥'.repeat(f.hearts) + '♡'.repeat(4 - f.hearts);
    if (!this.mem.met) return { text: 'Glimmer is waiting inside the globe to meet you.', hearts: '', title: '' };
    const n = this.mem.name ? `, ${this.mem.name}` : '';
    const lines = [`Welcome back${n}! Ready to roll?`, `Oh, it's you${n}! I polished my glass.`, `Hi again${n}! The snow missed you.`];
    return { text: `“${lines[Math.floor(Math.random() * lines.length)]}”`, hearts, title: f.title };
  }

  // ---------- talking back ----------

  pickChip(k: number): void {
    const chip = this.currentChips()[k];
    if (!chip) return;
    if (chip.intent === 'typename') { this.openTalk(true); return; }
    this.playerSays(chip.say);
    this.reply(chip.intent);
  }

  openTalk(forName = this.awaitingName): void {
    if (!this.visible) return;
    this.typing = true;
    this.awaitingName = this.awaitingName || forName;
    this.chips.hidden = true;
    this.form.hidden = false;
    this.input.value = '';
    this.input.placeholder = forName ? 'Your name' : 'Say anything to Glimmer…';
    this.input.focus({ preventScroll: true });
    if (!this.line) this.speak({ text: forName ? "I'm all ears! Well, all glass." : "I'm listening!", mood: 'happy' });
  }

  closeTalk(): void {
    if (!this.typing && this.form.hidden) return;
    this.typing = false;
    this.form.hidden = true;
    this.chips.hidden = false;
    if (document.activeElement === this.input) this.input.blur();
  }

  /** A typed message. */
  private hear(text: string): void {
    this.playerSays(text.slice(0, 80));
    const { intent, name } = understand(text, this.awaitingName);
    if (name) this.mem.name = name;
    this.reply(intent);
  }

  private playerSays(text: string): void {
    audio.sfx('send');
    this.you.textContent = text;
    this.you.classList.add('on');
    this.youT = 2.6;
    this.mem.chats++;
    this.lastInput = 0;
  }

  private reply(intent: Intent): void {
    this.warm(intent);
    if (intent === 'name' || intent === 'friend') { this.awaitingName = false; this.setContext('start'); }
    if (intent === 'quiet') this.mem.quiet = true;
    if (intent === 'chatty') this.mem.quiet = false;
    this.remember();
    this.ambientCd = 3;
    this.after(0.45, () => {
      if (intent === 'rose' || intent === 'ivy') {
        this.guide(intent, this.pick(GUIDE_REPLIES[intent], 'g-' + intent).replace('{name}', this.name));
        return;
      }
      let line: Line;
      if (intent === 'help') line = this.helpLine();
      else if (intent === 'count') line = this.countLine();
      else if (intent === 'askname' && !this.mem.name) line = { text: 'You haven\'t told me yet! Type "call me" and your name.', mood: 'smile' };
      else line = this.pick(CONTEXT_REPLIES[this.ctx]?.[intent] ?? REPLIES[intent], 'r-' + intent);
      this.speak(line);
      if (intent === 'help' && Math.random() < 0.6) this.after(2.2, () => this.guide('ivy', this.host.hint()));
      else if (intent === 'joke') this.guideMaybe('joke', 0.5, 3);
      else if (intent === 'praise' || intent === 'christmas' || intent === 'love') this.guideMaybe(intent, 0.3, 2.4);
      if (intent === 'quiet' || intent === 'chatty') this.renderChips(true);
    });
  }

  private helpLine(): Line {
    const S = this.host.sim.S, b = S.ball;
    let target: Vec | null = null, isStar = true, best = Infinity;
    for (const st of S.stars) {
      if (st.taken) continue;
      const d = Math.hypot(st.x - b.x, st.y - b.y);
      if (d < best) { best = d; target = st; }
    }
    if (!target && S.exitOpen && S.exit) { target = S.exit; isStar = false; }
    if (!target) return { text: "Hmm, I think we're done here!", mood: 'happy' };
    const r = this.host.renderer, from = r.toScreen(b.x, b.y), to = r.toScreen(target.x, target.y);
    const dx = (to.x - from.x) / to.cell, dy = (to.y - from.y) / to.cell;
    const v = dy < -7 ? 'above' : dy > 7 ? 'below' : '', h = dx < -7 ? 'left' : dx > 7 ? 'right' : '';
    const thing = isStar ? 'The nearest star' : 'The wreath';
    if (!v && !h) return { text: `${thing} is right next to me! Wiggle the globe a little.`, mood: 'wow' };
    const where = v && h ? `${v} me, off to the ${h}` : v ? `${v} me` : `to my ${h}`;
    const turn = this.host.coarsePointer ? `the ${h} turn button` : h === 'left' ? '← (or A)' : '→ (or D)';
    const how = h ? `Try ${turn} to roll me that way.` : v === 'below' ? 'Just let me drop!' : 'Spin the globe until it ends up below me.';
    return { text: `${thing} is ${where}. ${how}`, mood: 'smile' };
  }

  private countLine(): Line {
    const S = this.host.sim.S, left = S.stars.filter((s) => !s.taken).length;
    if (left === 0) return { text: "That's all of them! To the wreath!", mood: 'love' };
    return { text: left === 1 ? 'Just one more star!' : `${left} more stars to find!`, mood: 'smile' };
  }

  // ---------- speaking ----------

  private speak(line: Line | undefined): void {
    if (!line || !this.visible) return;
    this.line = this.fill(line.text);
    this.shown = 0;
    this.hold = Math.min(6, 1.8 + this.line.length * 0.045);
    this.mood = line.mood ?? 'smile';
    this.moodT = 0.8;
    this.sayText.textContent = '';
    this.sayRest.textContent = this.line;
    this.say.classList.add('on');
    this.live.textContent = `Glimmer: ${this.line}`;
    this.placeBubble();
  }

  private hideBubble(): void {
    this.line = '';
    this.talk = 0;
    this.say.classList.remove('on');
  }

  /** Keep the bubble just above Glimmer (or below it near the top of the screen). */
  private placeBubble(): void {
    const S = this.host.sim.S, at = S.ball.alive || S.status === 'won' ? S.ball : S.start;
    const p = this.host.renderer.toScreen(at.x, at.y);
    const w = this.say.offsetWidth, h = this.say.offsetHeight, gap = (BR + 1.5) * p.cell + 8;
    const x = Math.max(8, Math.min(innerWidth - w - 8, p.x - w / 2));
    let y = p.y - gap - h;
    const below = y < 62;
    if (below) y = p.y + gap;
    this.say.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
    this.say.style.setProperty('--tail', `${Math.round(Math.max(14, Math.min(w - 14, p.x - x)))}px`);
    this.say.classList.toggle('below', below);
  }

  private guideChirpPitch = VOICE.rose;

  /** Rose or Ivy says something: in their side panel when it is on screen, otherwise in the top banner. */
  private guide(who: 'rose' | 'ivy', text: string): void {
    if (!text || !this.visible) return;
    if (this.host.hintShowing()) { this.after(2, () => this.guide(who, text)); return; }
    const lineEl = $(who === 'rose' ? 'roseLine' : 'ivyLine');
    if (this.guidesOnShow()) {
      lineEl.textContent = text;
      this.guideEl?.classList.remove('talking');
      this.guideEl = lineEl.closest<HTMLElement>('.guide');
      this.guideEl?.classList.add('talking');
      this.guideT = 3.5;
    } else {
      lineEl.textContent = text;
      const box = document.createElement('span');
      box.className = 'chime';
      const img = document.createElement('img');
      img.src = `assets/${who}.svg`; img.alt = ''; img.width = 34; img.height = 34;
      const name = document.createElement('b'); name.textContent = NAMES[who];
      const said = document.createElement('span'); said.textContent = text;
      box.append(img, name, said);
      this.host.toast(box, 1800 + text.length * 50);
    }
    this.guideChirpPitch = VOICE[who];
    this.guideChirps = Math.min(6, 2 + Math.floor(text.length / 14));
    this.guideVoice = 0;
  }

  private guideMaybe(key: string, chance: number, delay = 1.6): void {
    const g = GUIDES[key];
    if (!g || this.mem.quiet || (this.cds['guide'] ?? 0) > 0 || Math.random() > chance) return;
    this.cds['guide'] = 12;
    const [who, lines] = g;
    this.after(delay, () => this.guide(who === 'ivy' ? 'ivy' : 'rose', this.fill(this.pick(lines.map((text) => ({ text })), 'g' + key).text)));
  }

  /** Glimmer speaks up on its own, unless it was asked to be quiet or spoke a moment ago. */
  private ambient(key: string, chance: number, cd: number, urgent = false): boolean {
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
  private scan(): void {
    const { sim } = this.host, S = sim.S, b = S.ball;
    if (!b.alive || S.status !== 'play') return;
    const cx = Math.round(b.x), cy = Math.round(b.y);
    let snow = 0, ring = 0, holly = false;
    for (let dy = -7; dy <= 7; dy++) {
      for (let dx = -7; dx <= 7; dx++) {
        const d2 = dx * dx + dy * dy, x = cx + dx, y = cy + dy;
        if (d2 > 49 || x < 0 || y < 0 || x >= W || y >= H) continue;
        const c = sim.cells[y * W + x];
        if (c === Cell.HOLLY) holly = true;
        if (d2 >= 16 && d2 <= 30) { ring++; if (c === Cell.SNOW) snow++; }
      }
    }
    const speed = Math.hypot(b.vx, b.vy);
    this.buriedT = ring && snow / ring > 0.72 && speed < 20 ? this.buriedT + 0.25 : 0;
    if (this.buriedT >= 1.5) {
      this.buriedT = 0;
      if ((this.cds['stuck'] ?? 0) <= 0) { this.setContext('stuck'); this.guideMaybe('stuck', 0.6); }
      this.ambient('stuck', 1, 15, true);
      this.cds['stuck'] = 15;
    }
    if (holly && speed > 20 && this.ambient('danger', 0.6, 14)) this.setContext('danger');
    if (speed > SMASH_WARN) this.ambient('fast', 0.6, 12);
    // Packed in snow for a while: Glimmer will freeze unless the player shakes it out.
    if (S.buried > 3 && (this.cds['freezing'] ?? 0) <= 0) {
      this.cds['freezing'] = 10;
      this.setContext('stuck');
      this.ambient('freezing', 1, 0, true);
    }
    if (!this.flags.hurry && S.limit && S.limit - S.time < 30) {
      this.flags.hurry = true;
      this.setContext('slow');
      this.ambient('hurry', 1, 0, true);
      this.guideMaybe('hurry', 0.6, 2);
    }
    if (this.lastInput > 10 && speed < 4 && (this.cds['idle'] ?? 0) <= 0) {
      this.ambient('idle', 1, 30);
      this.cds['idle'] = 30;
      this.setContext('idle');
    }
    if (!this.flags.close && S.exitOpen && S.exit && Math.hypot(S.exit.x - b.x, S.exit.y - b.y) < 16) {
      this.flags.close = true;
      this.setContext('close');
      this.ambient('close', 1, 0, true);
    }
    if (!this.flags.slow && S.time > this.host.par()) {
      this.flags.slow = true;
      this.setContext('slow');
      this.ambient('slow', 1, 0);
      this.guideMaybe('slow', 0.5, 3);
    }
  }

  // ---------- replies on offer ----------

  private setContext(c: Context, hold = 7): void {
    if (this.awaitingName && c !== 'meet' && this.ctx === 'meet') return;
    this.ctx = c;
    this.ctxT = c === 'default' ? 0 : hold;
    this.renderChips();
  }

  private currentChips(): readonly Chip[] {
    const chips = CHIPS[this.ctx];
    if (!this.mem.quiet || this.ctx === 'meet') return chips;
    return [...chips.slice(0, 2), { say: 'Chat with me', intent: 'chatty' }];
  }

  private renderChips(force = false): void {
    if (!force && this.shownCtx === this.ctx) return;
    this.shownCtx = this.ctx;
    const keys = !this.host.coarsePointer;
    this.chips.replaceChildren(...this.currentChips().map((c, k) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.dataset['k'] = String(k);
      if (keys) { const kbd = document.createElement('kbd'); kbd.textContent = String(k + 1); b.append(kbd); }
      b.append(c.say);
      return b;
    }));
    const talk = document.createElement('button');
    talk.type = 'button'; talk.className = 'chip talk'; talk.dataset['talk'] = '';
    talk.setAttribute('aria-label', 'Type a message to Glimmer');
    talk.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>';
    if (keys) { const kbd = document.createElement('kbd'); kbd.textContent = 'T'; talk.append(kbd); }
    // The typing button goes first so it is never scrolled out of sight on a narrow screen.
    this.chips.prepend(talk);
  }

  // ---------- helpers ----------

  private guidesOnShow(): boolean {
    const g = document.getElementById('guides');
    return !!g && getComputedStyle(g).display !== 'none' && g.getClientRects().length > 0 && !g.closest('.overlay');
  }

  private after(t: number, run: () => void): void { this.pending.push({ t, run }); }

  /** A random line from a pool, never the same one twice in a row. */
  private pick<T>(pool: readonly T[], key: string): T {
    let k = Math.floor(Math.random() * pool.length);
    if (pool.length > 1 && k === this.last[key]) k = (k + 1) % pool.length;
    this.last[key] = k;
    return pool[k]!;
  }

  private fill(text: string): string {
    const left = this.host.sim.S.stars.filter((s) => !s.taken).length;
    const name = this.name, cap = name.charAt(0).toUpperCase() + name.slice(1);
    return text
      // "Friend" when the name starts a sentence, "friend" inside one.
      .replace(/(^|[.!?]\s+)\{name\}/g, (_, before: string) => before + cap)
      .replace(/\{name\}/g, name)
      .replace(/\{left\}/g, String(left))
      .replace('{joke}', () => this.pick(JOKES, 'joke'));
  }

  private warm(intent: Intent): void {
    const d = WARMTH[intent];
    if (d) { this.mem.warmth = Math.max(0, this.mem.warmth + d); this.remember(); }
  }

  private remember(): void { saveChatMemory(this.mem); }
}
