// The live picture, held back for a moment (about a tenth of a second or two) until it is known
// where the body was in it. So whatever sits on a hand really stays on the hand, however slow the
// computer finds the body. The last pictures are kept only in memory, and erased on leaving.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Where one body was, over time. at(t) → the 33 points at that moment, a little smoothed evenly to
// both sides (so the smoothing adds no lag), or null when nobody was there.
export class Trail {
  constructor() { this.list = []; }
  push(t, lm) { const L = this.list; if (L.length && t <= L[L.length - 1].t) return; L.push({ t, lm: lm ? Float32Array.from(lm) : null }); if (L.length > 20) L.shift(); }
  _raw(t) {
    const L = this.list; let i = L.length - 1; while (i >= 0 && L[i].t > t) i--;
    const a = L[i], b = L[i + 1]; if (!a) return b && b.t - t < 200 ? b.lm : null; if (!b) return t - a.t < 500 ? a.lm : null;
    if (!a.lm || !b.lm) { const near = t - a.t < b.t - t ? a : b; return near.lm; }
    const k = (t - a.t) / (b.t - a.t), out = new Float32Array(a.lm.length); for (let j = 0; j < out.length; j++) out[j] = a.lm[j] + (b.lm[j] - a.lm[j]) * k; return out;
  }
  at(t, w = 28) {
    const m = this._raw(t); if (!m) return null; const p = this._raw(t - w), end = this.list[this.list.length - 1].t, q = t + w <= end ? this._raw(t + w) : null; if (!p || !q) return m;
    const out = new Float32Array(m.length); for (let j = 0; j < out.length; j++) out[j] = j % 4 === 3 ? m[j] : m[j] * 0.5 + (p[j] + q[j]) * 0.25; return out;
  }
}

export class Mirror {
  // video: the camera; on(): called with the picture to show (a canvas) whenever it changes
  constructor(video) { this.video = video; this.ring = []; this.on = false; this.delay = 120; this.trails = [new Trail(), new Trail()]; this.lm = [undefined, undefined]; this.gap = 70; this.outside = false; this.keep = 14; } // outside: a test brings the pictures by itself
  start() {
    if (this.on) return; this.on = true; this.trails = [new Trail(), new Trail()]; this.lm = [undefined, undefined]; this.shown = null; this.run = (this.run ?? 0) + 1; const run = this.run;
    const tick = () => { if (!this.on || run !== this.run) return; this.video.requestVideoFrameCallback?.(tick); if (!this.outside) this.grab(performance.now(), this.video, this.video.videoWidth, this.video.videoHeight); };
    this.video.requestVideoFrameCallback?.(tick);
  }
  stop() { if (!this.on) return; this.on = false; for (const f of this.ring) f.c.width = f.c.height = 0; this.ring = []; this.shown = null; this.trails = [new Trail(), new Trail()]; }
  grab(t, from, w, h) {
    if (!w || !h) return; while (this.ring.length > this.keep) { const f = this.ring.shift(); f.c.width = f.c.height = 0; } let f = this.ring.length < this.keep ? { c: document.createElement('canvas') } : this.ring.shift(); if (f === this.shown) { this.ring.unshift(f); f = this.ring.splice(1, 1)[0]; }
    if (f.c.width !== w || f.c.height !== h) { f.c.width = w; f.c.height = h; } f.g ??= f.c.getContext('2d', { alpha: false }); f.g.drawImage(from, 0, 0, w, h); f.t = t; this.ring.push(f);
  }
  // new results of the body detection (motion.lastT = when that picture was taken)
  feed(motions, now) {
    motions.forEach((m, i) => {
      if (m.lastT === this.lm[i]) return; const first = this.lm[i] === undefined, before = this.lm[i]; this.lm[i] = m.lastT; if (first && now - m.lastT > 500) return;
      let t = m.lastT; for (const f of this.ring) if (f.t <= m.lastT + 8 && f.t > m.lastT - 80) t = f.t; // the very picture that was looked at
      this.trails[i].push(t, m.lm); if (i) return; if (!first) this.gap += (clamp(m.lastT - before, 20, 200) - this.gap) * 0.1;
      const want = clamp(now - t + this.gap + 25, 60, 420); this.delay += (want - this.delay) * (want > this.delay ? 0.15 : 0.03);
    });
  }
  // the picture to show now, and the bodies in that very picture → { image, fresh, lms }
  look(now) {
    const t = now - this.delay; let f = null; for (const q of this.ring) if (q.t <= t) f = q; f ??= this.ring[0] ?? null; const fresh = f && (f !== this.shown || f.t !== this.shownT); this.shown = f; this.shownT = f?.t;
    return { image: f?.c ?? null, fresh, lms: this.trails.map((q) => q.at(f ? f.t : t)) };
  }
}
