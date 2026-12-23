// The hand check (from the settings): how steady is the hand cursor in this room? Two rounds of
// holding a hand still on a circle: first the old way, then the steady way, side by side.
// Only numbers on the screen; nothing is kept or sent.
import { t } from '../i18n.js';
export const CHECK = { roundMs: 8000, breakMs: 2500, jump: 0.06 };

// Collects one round. x, y = the cursor, 0..1 of the screen; aspect = width / height.
export class HandMeter {
  constructor() { this.pts = []; this.jumps = 0; this.lost = 0; this.seen = 0; this.frames = 0; this.last = null; this.was = true; this.detections = 0; this.lastDet = null; }
  add({ visible, x, y, aspect, detT }) {
    this.frames++;
    if (detT !== this.lastDet) { this.lastDet = detT; this.detections++; }
    if (this.was && !visible) this.lost++;
    this.was = visible;
    if (!visible) { this.last = null; return; }
    this.seen++;
    const p = [x * aspect, y];
    if (this.last && Math.hypot(p[0] - this.last[0], p[1] - this.last[1]) > CHECK.jump) this.jumps++;
    this.last = p; this.pts.push(p);
  }
  // shake: how far the cursor wanders around its own middle (% of the screen height, lower = steadier)
  result(sec, switched) {
    const n = this.pts.length;
    const m = n ? this.pts.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]) : [0, 0];
    const shake = n ? Math.sqrt(this.pts.reduce((s, p) => s + (p[0] - m[0]) ** 2 + (p[1] - m[1]) ** 2, 0) / n) * 100 : null;
    return { shake, jumps: this.jumps, lost: this.lost, switched, seen: this.frames ? this.seen / this.frames : 0, rate: this.detections / sec };
  }
}

const f1 = (v) => (v == null ? '—' : v.toFixed(1));
export function resultTable(old, now) {
  const row = (label, a, b, better) => `<tr><th>${label}</th><td>${a}</td><td class="${better ? 'better' : ''}">${b}</td></tr>`;
  return t`<table class="hc-table"><tr><th></th><th>הדרך הקודמת</th><th>הדרך החדשה</th></tr>
    ${row(t('רעד (פחות = יציב יותר)'), f1(old.shake), f1(now.shake), now.shake != null && old.shake != null && now.shake < old.shake)}
    ${row(t('קפיצות'), old.jumps, now.jumps, now.jumps < old.jumps)}
    ${row(t('הסמן נעלם'), old.lost, now.lost, now.lost < old.lost)}
    ${row(t('החליף יד'), old.switched, now.switched, now.switched < old.switched)}
    ${row(t('היד נראתה'), `${Math.round(old.seen * 100)}%`, `${Math.round(now.seen * 100)}%`, now.seen > old.seen + 0.02)}
    ${row(t('זיהוי בשנייה'), f1(old.rate), f1(now.rate), false)}
  </table>`;
}
