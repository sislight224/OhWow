/** State the claude.ai host keeps across a reload of the page. */
export interface HotData {
  levelIndex?: number;
  state?: 'menu' | 'play';
}

declare global {
  interface Window {
    claude?: {
      hot?: {
        ready?(start: (data: HotData) => void): void;
        snapshot?(get: () => HotData): void;
        data?: HotData;
      };
    };
    webkitAudioContext?: typeof AudioContext;
    /** Debug handle for automated browser checks. */
    __glimmer?: unknown;
  }
}

/** Get an element by id, failing loudly if the page markup changed. */
export function $<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
}

export function fmt(t: number): string {
  t = Math.max(0, t);
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}
