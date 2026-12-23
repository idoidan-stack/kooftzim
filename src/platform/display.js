// Full screen, keeping the screen on, and landscape — the same for every game.
import { t } from '../i18n.js';
const root = document.documentElement;
let wakeLock = null, auto = true; // auto: go full screen on the first touch, until the user leaves it

export const isFullscreen = () => !!document.fullscreenElement;
// Full screen that the browser itself started (F11, or the installed app): a page can't leave it.
const browserFull = () => !isFullscreen() && matchMedia('(display-mode: fullscreen)').matches;

export async function enterFullscreen() {
  if (isFullscreen()) return true;
  if (!root.requestFullscreen) return false;
  try {
    await root.requestFullscreen({ navigationUI: 'hide' });
    screen.orientation?.lock?.('landscape').catch(() => {});
    return true;
  } catch { return false; } // browsers only allow this after a real touch, click or key press
}

// Returns a message to show when it isn't possible, or null when it worked.
export async function toggleFullscreen() {
  auto = false;
  if (isFullscreen()) { await document.exitFullscreen().catch(() => {}); return null; }
  if (browserFull()) return t('ליציאה ממסך מלא: מקש F11 במקלדת');
  if (await enterFullscreen()) return null;
  return root.requestFullscreen ? t('למסך מלא: נגיעה אחת במסך, או מקש F במקלדת')
    : t('באייפון: שיתוף ← "הוספה למסך הבית", ולפתוח משם במסך מלא');
}

export async function keepAwake() {
  try {
    if ('wakeLock' in navigator && !wakeLock && !document.hidden) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch { /* not allowed */ }
}

// First touch on a phone or click on a computer → full screen. Once someone leaves full
// screen on purpose, it stays that way.
export function onFirstTouch() {
  if (auto && !isFullscreen() && !browserFull()) { auto = false; enterFullscreen(); }
  keepAwake();
}

export function initDisplay(onChange) {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) keepAwake(); });
  document.addEventListener('fullscreenchange', () => { auto = false; onChange(isFullscreen()); });
  onChange(isFullscreen());
}
