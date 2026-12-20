import { $ } from './dom';

/** Where the Christmas gift banner sends players. */
export const GIFT_URL = 'https://lucky4u.vercel.app/support/';

/**
 * The banner shows from 1 December to 6 January (Twelfth Night), by the
 * player's own clock. Months count from 0, so 11 is December.
 */
export function giftSeason(d: Date = new Date()): boolean {
  const m = d.getMonth(), day = d.getDate();
  return m === 11 || (m === 0 && day <= 6);
}

/**
 * Show the gift banner when it is the season. It stays on screen the whole
 * time: a full ribbon over the menus and cards, a small gift pill in play.
 * `onOpen` runs when the player follows the link, so the game can pause.
 */
export function initGift(onOpen: () => void): void {
  if (!giftSeason()) return;
  const box = $('gift'), link = $<HTMLAnchorElement>('giftLink');
  link.href = GIFT_URL;
  link.addEventListener('click', onOpen);
  box.hidden = false;
  document.body.classList.add('gifting');
}

/** Full ribbon while a card is up, small pill during play. */
export function setGiftWide(wide: boolean): void {
  $('gift').classList.toggle('wide', wide);
}
