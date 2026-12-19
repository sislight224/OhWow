// Saved data lives in this browser only. Keys are kept stable so existing saves still load.

export interface Progress {
  /** Number of globes unlocked, at least 1. */
  unlocked: number;
  /** Best time in seconds, by level index. */
  best: Record<string, number>;
}

export interface AudioPrefs {
  muted: boolean;
  music: boolean;
}

const PROGRESS_KEY = 'glimmer.v1';
const AUDIO_KEY = 'glimmer.audio';

function read(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
}
function write(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
}

export function loadProgress(): Progress {
  const p = read(PROGRESS_KEY) as Partial<Progress> | null;
  if (p && typeof p.unlocked === 'number' && p.best && typeof p.best === 'object') return { unlocked: p.unlocked, best: p.best };
  return { unlocked: 1, best: {} };
}
export function saveProgress(p: Progress): void { write(PROGRESS_KEY, p); }

/** What Glimmer remembers about the player between visits. */
export interface ChatMemory {
  /** The name the player gave, or '' if they have not said. */
  name: string;
  /** Friendship points: kind words add to it. */
  warmth: number;
  /** Lines the player has said to Glimmer, ever. */
  chats: number;
  /** Glimmer has introduced itself. */
  met: boolean;
  /** The player asked Glimmer to keep its own chatter down. */
  quiet: boolean;
}

const CHAT_KEY = 'glimmer.chat';

export function loadChatMemory(): ChatMemory {
  const m = read(CHAT_KEY) as Partial<ChatMemory> | null;
  return {
    name: typeof m?.name === 'string' ? m.name.slice(0, 16) : '',
    warmth: typeof m?.warmth === 'number' && m.warmth > 0 ? Math.floor(m.warmth) : 0,
    chats: typeof m?.chats === 'number' && m.chats > 0 ? Math.floor(m.chats) : 0,
    met: !!m?.met,
    quiet: !!m?.quiet,
  };
}
export function saveChatMemory(m: ChatMemory): void { write(CHAT_KEY, m); }

export function loadAudioPrefs(): AudioPrefs {
  const m = read(AUDIO_KEY) as Partial<AudioPrefs> | null;
  return { muted: !!m?.muted, music: m?.music !== false };
}
export function saveAudioPrefs(p: AudioPrefs): void { write(AUDIO_KEY, p); }
