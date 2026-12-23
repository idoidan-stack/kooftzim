// The calm poses of the Magic Garden, and how still the player is.
//
// Every pose is easy to do standing in front of the TV and easy for the camera to see.
// `leg` (tree only): 'A' = the player's left foot is lifted, 'B' = the right one.
import { t as tr } from '../i18n.js';
const VIS = 0.35;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// Drawing joints as in ../poses.js: the player sees it like a mirror (x > 0 = their right).
const BODY = {
  head: [0, 0.9], sh: [[-0.12, 0.79], [0.12, 0.79]], hip: [[-0.08, 0.48], [0.08, 0.48]],
  kn: [[-0.09, 0.25], [0.09, 0.25]], ft: [[-0.1, 0.02], [0.1, 0.02]],
};
const PEAK = { el: [[-0.2, 0.97], [0.2, 0.97]], ha: [[-0.035, 1.16], [0.035, 1.16]] };
export const CALM_POSES = {
  mountain: {
    name: tr('הר'), plant: 'sun', say: tr('נעמוד גבוה, כמו הר. הידיים למעלה, ונישאר ככה'),
    tip: tr('שתי הידיים גבוה למעלה'), draw: { ...BODY, ...PEAK },
  },
  tree: {
    name: tr('עץ'), plant: 'tree', say: tr('ועכשיו, עץ. רגל אחת באוויר, והידיים הן הענפים'),
    sayOther: tr('ועכשיו, הרגל השנייה'), tip: tr('רגל אחת קצת מעל הרצפה'), tipOther: tr('עכשיו הרגל השנייה'),
    draw: { ...BODY, ...PEAK, kn: [[-0.07, 0.25], [0.24, 0.33]], ft: [[-0.06, 0.02], [0.0, 0.25]] },
  },
  butterfly: {
    name: tr('פרפר'), plant: 'patch', say: tr('ועכשיו, פרפר. נפתח כנפיים לצדדים, ונישאר ככה'),
    tip: tr('הידיים פתוחות לצדדים'), draw: { ...BODY, el: [[-0.3, 0.81], [0.3, 0.81]], ha: [[-0.48, 0.84], [0.48, 0.84]] },
  },
  // the animals
  starfish: {
    name: tr('כוכב ים'), plant: 'patch', icon: '⭐', say: tr('נהיה כוכב ים. ידיים ורגליים פתוחות רחב, ונישאר ככה'),
    tip: tr('לפתוח רחב את הידיים והרגליים'), draw: { ...BODY, el: [[-0.27, 0.9], [0.27, 0.9]], ha: [[-0.42, 1.02], [0.42, 1.02]], kn: [[-0.18, 0.25], [0.18, 0.25]], ft: [[-0.29, 0.02], [0.29, 0.02]] },
  },
  flamingo: {
    name: tr('פלמינגו'), plant: 'tree', icon: '🦩', say: tr('ועכשיו, פלמינגו. רגל אחת באוויר, והכנפיים לצדדים'),
    sayOther: tr('ועכשיו, הרגל השנייה'), tip: tr('רגל אחת קצת מעל הרצפה'), tipOther: tr('עכשיו הרגל השנייה'),
    draw: { ...BODY, el: [[-0.29, 0.83], [0.29, 0.83]], ha: [[-0.46, 0.88], [0.46, 0.88]], kn: [[-0.07, 0.25], [0.2, 0.3]], ft: [[-0.06, 0.02], [0.03, 0.22]] },
  },
  cat: {
    name: tr('חתול'), plant: 'sun', icon: '🐱', say: tr('ועכשיו, חתול. הכפות למעלה, ליד הכתפיים, ונישאר ככה'),
    tip: tr('המרפקים כפופים, והכפות ליד הכתפיים'), draw: { ...BODY, el: [[-0.25, 0.64], [0.25, 0.64]], ha: [[-0.2, 0.83], [0.2, 0.83]] },
  },
};
export const flip = (p) => { // the same drawing for the other leg
  const m = (two) => [two[1], two[0]].map(([x, y]) => [-x, y]);
  return { head: p.head, sh: m(p.sh), el: m(p.el), ha: m(p.ha), hip: m(p.hip), kn: m(p.kn), ft: m(p.ft) };
};
// Arms at 0 (down) … 1 (up), for the breathing guide.
export function breathDrawing(k) {
  const arm = (d) => {
    const a = 0.2 + k * 2.75, x = d * 0.12, l = 0.17;
    const el = [x + d * Math.sin(a) * l, 0.79 - Math.cos(a) * l], b = a + 0.12;
    return [el, [el[0] + d * Math.sin(b) * l, el[1] - Math.cos(b) * l]];
  };
  const L = arm(-1), R = arm(1);
  return { ...BODY, el: [L[0], R[0]], ha: [L[1], R[1]] };
}

// Which foot is off the floor, and how high (in torso lengths). null when the legs aren't visible.
export function liftedLeg(lm) {
  if (!lm) return null;
  const v = (i) => lm[i * 4 + 3], y = (i) => lm[i * 4 + 1];
  const torso = Math.max(0.03, (y(23) + y(24) - y(11) - y(12)) / 2);
  const diff = (a, b, scale) => (v(a) >= VIS && v(b) >= VIS ? ((y(b) - y(a)) / torso) * scale : null);
  const d = diff(27, 28, 1) ?? diff(25, 26, 1.6); // ankles, or knees when the feet are out of the picture
  return d == null ? null : { leg: d > 0 ? 'A' : 'B', height: Math.abs(d) };
}

// Is the player in the pose? tol > 1 = more forgiving. notLeg: the tree needs the other leg now.
// → { ok, score 0..1, arms (tree: are the branches up), leg }
export function checkCalm(id, f, lm, tol = 1, notLeg = null) {
  const no = { ok: false, score: 0, arms: false, leg: null };
  if (!f || f.shoulderA == null || f.shoulderB == null) return no;
  const low = Math.min(f.shoulderA, f.shoulderB), high = Math.max(f.shoulderA, f.shoulderB);
  if (id === 'mountain') {
    const need = 180 - 42 * tol;
    return { ...no, ok: low >= need, score: clamp01(1 - (need - low) / 110) };
  }
  if (id === 'butterfly') {
    const lo = 92 - 30 * tol, hi = 92 + 34 * tol, bend = 180 - 55 * tol;
    const straight = (f.elbowA ?? 180) >= bend && (f.elbowB ?? 180) >= bend;
    return { ...no, ok: low >= lo && high <= hi && straight, score: clamp01(1 - Math.max(0, lo - low, high - hi) / 70) * (straight ? 1 : 0.7) };
  }
  if (id === 'starfish') { // arms out and up, feet wide apart (when the feet are in the picture)
    const lo = 100 - 28 * tol, hi = 152 + 12 * tol, wide = f.legSpread == null || f.legSpread >= 1.5 / tol;
    return { ...no, ok: low >= lo && high <= hi && wide, score: clamp01(1 - Math.max(0, lo - low, high - hi) / 70) * (wide ? 1 : 0.6) };
  }
  if (id === 'cat') { // both paws up beside the shoulders, elbows bent
    const v = (i) => lm[i * 4 + 3], y = (i) => lm[i * 4 + 1];
    if ([13, 14, 15, 16].some((i) => v(i) < VIS)) return no;
    const torso = Math.max(0.03, (y(23) + y(24) - y(11) - y(12)) / 2), off = [[15, 11], [16, 12]].map(([w, s]) => Math.abs(y(w) - y(s)) / torso);
    const bent = Math.max(f.elbowA ?? 180, f.elbowB ?? 180) <= 80 + 25 * tol, up = y(15) < y(13) && y(16) < y(14), near = Math.max(...off) <= 0.45 * tol;
    return { ...no, ok: bent && up && near && high <= 100, score: (bent + up + near) / 3 };
  }
  const up = liftedLeg(lm), need = 0.2 / tol, arms = id === 'flamingo' ? low >= 50 && high <= 135 : low >= 110;
  if (!up) return no;
  const right = !notLeg || up.leg !== notLeg;
  return { ok: up.height >= need && right, score: right ? clamp01(up.height / need) : 0, arms, leg: up.height >= need ? up.leg : null };
}

// 0 = arms down … 1 = arms up.
export function armsUp(f) {
  if (!f) return null;
  const a = f.shoulderA ?? f.shoulderB, b = f.shoulderB ?? f.shoulderA;
  return a == null ? null : clamp01(((a + b) / 2 - 20) / 135);
}

// How much the body moves: 0 = like a statue. Detection jitter is smoothed out first.
const POINTS = [[11, 12], [23, 24], [15, 15], [16, 16]];
export class Stillness {
  constructor() { this.reset(); }
  reset() { this.p = null; this.t = 0; this.level = 0; this.lm = null; }
  push(lm, aspect, t) {
    if (!lm || lm === this.lm) return this.level;
    this.lm = lm;
    const torso = Math.max(0.03, (lm[23 * 4 + 1] + lm[24 * 4 + 1] - lm[11 * 4 + 1] - lm[12 * 4 + 1]) / 2);
    const now = POINTS.map(([a, b]) => [((lm[a * 4] + lm[b * 4]) / 2) * aspect / torso, (lm[a * 4 + 1] + lm[b * 4 + 1]) / 2 / torso, Math.min(lm[a * 4 + 3], lm[b * 4 + 3])]);
    const dt = (t - this.t) / 1000; this.t = t;
    if (!this.p || dt > 0.6 || dt <= 0) { this.p = now; return this.level; }
    let sum = 0, n = 0;
    now.forEach((q, i) => {
      const o = this.p[i], dx = (q[0] - o[0]) * 0.4, dy = (q[1] - o[1]) * 0.4;
      o[0] += dx; o[1] += dy;
      if (q[2] >= VIS) { sum += Math.hypot(dx, dy) / dt; n++; }
    });
    if (n) this.level += (sum / n - this.level) * 0.3;
    return this.level;
  }
  calm(low, high) { return 1 - clamp01((this.level - low) / (high - low)); }
}
