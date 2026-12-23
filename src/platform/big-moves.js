// Big moves for the menus: no aiming at all. An arm straight out to a side goes to the next thing
// on that side (and goes on, while it is held); both hands up say "yes". For small children, who
// find it hard to hold a cursor on a button. Pure: body points in, two callbacks out.
// Distances are in torso lengths, from the shoulder of each arm.
export const BIG = {
  out: 0.62,        // this far out to the side...
  level: 0.5,       // ...and not more than this above or below the shoulder = an arm to the side
  up: 0.38,         // both wrists this far above the shoulders = yes
  loose: 0.12,      // once in a move, it may slip this much
  sideMs: 320,      // an arm held this long moves one step
  againMs: 850,     // ...and one more every time this passes
  yesMs: 1100,      // both hands up this long = yes
  slipMs: 180,      // a move not seen this long still counts
  lostMs: 450,      // a body not seen for a moment keeps the move
};

export class BigMoves {
  // onStep(+1 | -1): one step to the right | left of the screen. onYes(): both hands were held up.
  constructor({ onStep, onYes, C = BIG } = {}) { this.C = C; this.onStep = onStep; this.onYes = onYes; this.pose = null; this.seenAt = -1e9; this.reset(0); }
  reset(until) { this.until = until; this.fill = 0; this.side = 0; this.sideFill = 0; this.nextAt = 0; this.ready = false; }
  // Nothing counts for a moment, and hands that are already up must come down first.
  hold(ms, now = performance.now()) { this.reset(now + ms); }

  // One detection. lm = 33 points (x, y, z, how sure) or null, t = ms. → 'yes' | 'right' | 'left' | null
  detect(lm, aspect, t) {
    const v = (i) => lm[i * 4 + 3], x = (i) => lm[i * 4], y = (i) => lm[i * 4 + 1], C = this.C;
    if (!lm || v(11) < 0.5 || v(12) < 0.5) return this.pose;
    const hips = v(23) > 0.4 && v(24) > 0.4, wide = Math.abs(x(11) - x(12)) * aspect;
    const T = Math.max(0.04, hips ? (y(23) + y(24)) / 2 - (y(11) + y(12)) / 2 : 0, wide * 1.15);
    const arm = (w, s, d) => (v(w) < 0.4 ? null : { out: -d * (x(w) - x(s)) * aspect / T, up: (y(s) - y(w)) / T }); // the picture is a mirror
    const R = arm(16, 12, 1), L = arm(15, 11, -1), was = this.pose, slack = (p) => (was === p ? C.loose : 0);
    const out = (a, b, p) => a && a.out > C.out - slack(p) && Math.abs(a.up) < C.level + slack(p) && !(b && (b.up > -0.25 || b.out > C.out)); // one arm only
    const yes = slack('yes'); this.seenAt = t;
    const next = R && L && R.up > C.up - yes && L.up > C.up - yes ? 'yes' : out(R, L, 'right') ? 'right' : out(L, R, 'left') ? 'left' : null;
    if (next) { this.pose = next; this.poseAt = t; } else if (t - (this.poseAt ?? -1e9) > C.slipMs) this.pose = null; // a wrist not seen for a moment
    return this.pose;
  }

  // Every frame. can = { step, yes }: what this screen listens to.
  frame(dt, now, can) {
    const C = this.C, pose = now - this.seenAt < C.lostMs ? this.pose : null;
    if (now < this.until) return;
    if (pose !== 'yes') this.ready = true;
    // sides
    const side = can.step ? ({ right: 1, left: -1 }[pose] ?? 0) : 0;
    if (side !== this.side) { this.side = side; this.sideFill = 0; this.nextAt = now + C.sideMs; this.span = C.sideMs; }
    if (side) { this.sideFill = Math.max(0, Math.min(1, 1 - (this.nextAt - now) / this.span)); if (now >= this.nextAt) { this.nextAt = now + C.againMs; this.span = C.againMs; this.sideFill = 0; this.onStep?.(side); } }
    // yes
    const on = can.yes && pose === 'yes' && this.ready;
    this.fill = Math.max(0, Math.min(1, this.fill + (on ? dt * 1000 / C.yesMs : -dt * 1000 / 450)));
    if (this.fill >= 1) { this.hold(900, now); this.onYes?.(); }
  }
}
