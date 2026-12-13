// When does an eye close? Fed with one number per camera picture (0 = wide open, 1 = closed).
// Everybody's open eyes look different, so the open value is learned all the time.
export const BLINK = { close: 0.32, open: 0.18, learn: 0.6, drift: 4, longest: 1.2, lost: 0.5 }; // close / open: how far above the usual value; learn, drift: seconds to follow it down / up; longest: a longer closing is looking down, not a blink

export class BlinkSense {
  constructor(C = BLINK) { this.C = C; this.reset(); }
  reset() { this.base = null; this.shut = false; this.since = 0; this.peak = 0; this.last = null; }
  // t in seconds, v = the number, or null without a face. Returns 'close', 'open' or null.
  update(t, v) {
    if (v == null) { if (this.last != null && t - this.last > this.C.lost) this.reset(); return null; }
    const C = this.C, dt = Math.min(0.2, this.last == null ? 0 : t - this.last); this.last = t;
    this.base ??= Math.min(v, 0.45); const up = v - this.base;
    if (this.shut) {
      this.peak = Math.max(this.peak, v);
      if (up < C.open || v < this.base + (this.peak - this.base) * 0.4) { this.shut = false; this.took = t - this.since; return 'open'; }
      if (t - this.since > C.longest) { this.base = v; this.shut = false; this.took = null; return 'open'; }
      return null;
    }
    if (up > C.close) { this.shut = true; this.since = t; this.peak = v; return 'close'; }
    this.base += up * Math.min(1, dt / (up < 0 ? C.learn : C.drift));
    return null;
  }
}
