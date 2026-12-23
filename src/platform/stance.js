// "Where do I stand?": looks at the detected body and says what to change, in one word and an
// icon, over the live picture: step back, step forward, a step to the side, or "a great spot".
// Pure: works on the 33 landmarks only (the picture itself is never looked at here).
import { t as tr } from '../i18n.js';
export const STANCE = {
  vis: 0.5,         // a point counts as seen above this
  far: 0.09,        // shoulders to hips shorter than this (of the picture height) = too far away
  side: [0.27, 0.73], // the middle of the picture (one player), as the player sees it in the mirror
  sidePair: [0.07, 0.93], // two players: only not at the very edge
  holdMs: 600,      // a new advice is shown only after it stays this long (no flicker)
  sayAfterMs: 1800, // ...and said aloud only after this long
  sayAgainMs: 15000,
};

// What to change for one body. lm = Float32Array(33 * 4) or null. Mirror x: as on the screen.
export function stanceOf(lm, pair = false, C = STANCE) {
  if (!lm) return 'none';
  const v = (i) => lm[i * 4 + 3] >= C.vis, x = (i) => 1 - lm[i * 4], y = (i) => lm[i * 4 + 1];
  if (!v(11) || !v(12)) return 'none';
  if (!v(23) || !v(24)) return 'close';
  if (!v(27) && !v(28)) return 'feet';
  if ((y(23) + y(24)) / 2 - (y(11) + y(12)) / 2 < C.far) return 'far';
  const mid = (x(23) + x(24)) / 2, [lo, hi] = pair ? C.sidePair : C.side;
  if (mid > hi) return 'left';
  if (mid < lo) return 'right';
  return 'good';
}

const ORDER = ['none', 'close', 'feet', 'far', 'left', 'right', 'good']; // the first is the most urgent
export const worst = (list) => list.reduce((a, b) => (ORDER.indexOf(b) < ORDER.indexOf(a) ? b : a), 'good');

// Windows 10 draws some emoji as English words (🔙 BACK, 🔜 SOON): a drawn arrow instead.
const arrow = (deg) => `<svg viewBox="0 0 24 24" style="transform:rotate(${deg}deg)" aria-hidden="true"><path d="M20 12H5m6-7-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const ADVICE = {
  none: { icon: '🙋', text: tr('לעמוד מול המצלמה'), say: tr('עומדים מול המצלמה, שאוכל לראות אתכם') },
  close: { icon: '👣', text: tr('צעד אחורה'), say: tr('צעד אחורה, שאראה את כל הגוף') },
  feet: { icon: '👣', text: tr('עוד צעד אחורה'), say: tr('עוד צעד קטן אחורה, שאראה גם את הרגליים') },
  far: { icon: '👣', text: tr('צעד קדימה'), say: tr('קצת קדימה, אתם רחוקים') },
  left: { icon: arrow(0), text: tr('צעד לכאן'), say: tr('צעד קטן לכיוון החץ, לאמצע') },
  right: { icon: arrow(180), text: tr('צעד לכאן'), say: tr('צעד קטן לכיוון החץ, לאמצע') },
  good: { icon: '👍', text: tr('מקום מצוין'), say: tr('מקום מצוין! מכאן הכי טוב') },
};

// Keeps the advice steady, and decides when to say it aloud.
export class StanceCoach {
  constructor(C = STANCE) { this.C = C; this.shown = null; this.next = null; this.nextAt = 0; this.saidAt = {}; this.said = null; }
  // key = the advice now; t = ms. Returns the advice to show.
  update(key, t) {
    if (key !== this.next) { this.next = key; this.nextAt = t; }
    if (this.shown == null || (key !== this.shown && t - this.nextAt >= this.C.holdMs)) { this.shown = key; this.shownAt = this.nextAt; }
    return this.shown;
  }
  // The sentence to say now, if any (talk = this screen may talk).
  speak(t, talk) {
    const k = this.shown;
    if (!talk || k == null || k === 'none' || t - this.shownAt < this.C.sayAfterMs) return null;
    if (k === 'good') { // praise only after an advice was said
      if (!this.said || this.said === 'good') return null;
    } else if (t - (this.saidAt[k] ?? -1e9) < this.C.sayAgainMs || this.said === k) return null;
    this.said = k; this.saidAt[k] = t;
    return ADVICE[k].say;
  }
}
