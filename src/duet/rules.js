// "Me and me": record a dance → meet your own echo → dance with it → magic → the band.
// Pure: the screens feed what the camera sees, the stage shows what echoes() says.
// A recording is the body points only (no picture), kept in memory for this game only.
import { dance } from './dance.js';

// The eight limbs, as [from, to] points.
const LIMBS = [[11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28]];
// The directions of the limbs (24 numbers, 0 = not seen) from the world points. null = no body.
export function limbs(world, lm) {
  if (!world || !lm) return null;
  const v = (i) => lm[i * 4 + 3];
  if (v(11) < 0.5 || v(12) < 0.5 || v(23) < 0.4 || v(24) < 0.4) return null;
  const f = new Float32Array(24);
  LIMBS.forEach(([a, b], k) => {
    if (v(a) < 0.35 || v(b) < 0.35) return;
    const x = world[b * 3] - world[a * 3], y = world[b * 3 + 1] - world[a * 3 + 1], z = (world[b * 3 + 2] - world[a * 3 + 2]) * 0.6, n = Math.hypot(x, y, z); // depth is the noisiest
    if (n > 1e-4) f.set([x / n, y / n, z / n], k * 3);
  });
  return f;
}
// How alike a body (a) is to the echo (b), 0..1 (null = too little seen to say). The limbs that
// do something in the echo count most: two people standing still have alike legs anyway.
export function likeness(a, b) {
  if (!a || !b) return null; let sum = 0, n = 0, seen = 0;
  for (let k = 0; k < 8; k++) {
    const i = k * 3; if ((!a[i] && !a[i + 1] && !a[i + 2]) || (!b[i] && !b[i + 1] && !b[i + 2])) continue;
    const w = b[i + 1] > 0.9 ? 0.2 : 1; // hanging straight down (y is down) = resting
    sum += w * Math.max(0, a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2]); n += w; seen++;
  }
  return seen >= 4 ? sum / n : null;
}

// One recorded dance: what the camera saw, time by time. sample(t) gives a body between two frames.
export class Recording {
  constructor() { this.frames = []; this.demo = false; }
  add(t, lm, world) { this.frames.push({ t, lm: lm ? Float32Array.from(lm) : null, world: world ? Float32Array.from(world) : null, f: limbs(world, lm) }); }
  get length() { const F = this.frames; return F.length > 1 ? F[F.length - 1].t - F[0].t : 0; }
  get seen() { return this.frames.length ? this.frames.filter((q) => q.f).length / this.frames.length : 0; }
  // the frames before and after time t (from the start), skipping the ones without a body
  _near(t) {
    const F = this.frames, at = F[0].t + Math.max(0, Math.min(this.length, t)); let i = 0;
    while (i < F.length - 1 && F[i + 1].t <= at) i++;
    let a = i; while (a >= 0 && !F[a].f) a--;
    let b = i + 1; while (b < F.length && !F[b].f) b++;
    const A = a >= 0 ? F[a] : null, B = b < F.length ? F[b] : null;
    return [A ?? B, B ?? A, A && B ? Math.max(0, Math.min(1, (at - A.t) / Math.max(1e-3, B.t - A.t))) : 0];
  }
  sample(t) {
    if (!this.frames.length) return null; const [A, B, k] = this._near(t); if (!A) return null;
    const mix = (p, q) => { const out = new Float32Array(p.length); for (let i = 0; i < p.length; i++) out[i] = p[i] + (q[i] - p[i]) * k; return out; };
    return { lm: mix(A.lm, B.lm), world: mix(A.world, B.world) };
  }
  features(t) { if (!this.frames.length) return null; const [A, B, k] = this._near(t); return A ? (k < 0.5 ? A.f : B.f) : null; }
  // A recorded dance from the built-in one (no camera, or nobody seen).
  static demo(sec, style = 0, fps = 15) { const r = new Recording(); r.demo = true; for (let i = 0; i <= sec * fps; i++) { const b = dance(i / fps, style); r.add(i / fps, b.lm, b.world); } return r; }
}

export class DuetRules {
  // C = DUET, d = byAges(DUET_AGES, ...), n = 1 or 2 players
  constructor(C, d, n, { magic = ['slow', 'back', 'fast', 'giant'] } = {}) {
    this.C = C; this.d = d; this.n = n; this.recs = Array.from({ length: n }, () => null); this.again = new Array(n).fill(0);
    this.plan = [['intro']]; for (let k = 0; k < n; k++) this.plan.push(['ready', k], ['record', k], ['reveal', k]);
    this.plan.push(['duet'], ...magic.map((m) => ['magic', null, m]), ['band'], ['bow']);
    this.step = -1; this.t = 0; this.stars = 0; this.done = false; this.elapsed = 0;
    this.sync = new Array(n).fill(0); this.move = new Array(n).fill(0); this.last = new Array(n).fill(null); this.energy = new Array(n).fill(0);
    this.matched = 0; this.duetTime = 0; this.events = []; this._next();
  }
  get phase() { return this.plan[this.step]?.[0] ?? 'done'; }
  get who() { return this.plan[this.step]?.[1] ?? null; }
  get magic() { return this.plan[this.step]?.[2] ?? null; }
  get len() { return this.d.recSec; } // every dance is played as long as it was meant to be
  // how long a part lasts
  dur(p = this.plan[this.step]) {
    const C = this.C, L = this.len;
    return { intro: C.introSec, ready: C.readySec, record: L, reveal: L + 1.2, duet: L + 0.8, magic: p?.[2] === 'slow' ? Math.min(C.magicSec * 1.3, L * 2) : C.magicSec, band: L + 2 * C.canonSec + 1.2, bow: C.bowSec }[p?.[0]] ?? 0;
  }
  get total() { return this.plan.reduce((s, p) => s + this.dur(p), 0); }
  get progress() { return Math.min(1, this.elapsed / Math.max(1, this.total)); }
  _next() {
    this.step++; this.t = 0; const p = this.phase;
    if (p === 'done') { this.done = true; this.events.push({ type: 'done' }); return; }
    if (p === 'record') this.recs[this.who] = new Recording();
    this.events.push({ type: 'phase', name: p, who: this.who, magic: this.magic });
  }

  // Which echoes dance now: [{ rec, time, scale, slot }]. slot: 'center' | 'side0' | 'side1' | 'giant0' | 'giant1' | 'band0'.. 'band2'
  echoes() { return this._echoes().map((e) => ({ ...e, time: Math.max(0, Math.min(this.len, e.time)) })); }
  _echoes() {
    const p = this.phase, t = this.t, L = this.len, n = this.n, R = this.recs, ok = (k) => !!R[k]?.frames.length;
    if (p === 'reveal' && ok(this.who)) return [{ rec: this.who, time: Math.max(0, t - 0.6), scale: 1, slot: 'center' }];
    if (p === 'duet') return n > 1 ? [{ rec: 1, time: t, scale: 1, slot: 'side0' }, { rec: 0, time: t, scale: 1, slot: 'side1' }].filter((e) => ok(e.rec)) : ok(0) ? [{ rec: 0, time: t, scale: 1, slot: 'side0' }] : [];
    if (p === 'magic') {
      const m = this.magic, time = m === 'slow' ? t * 0.5 : m === 'back' ? L - (t % L) : m === 'fast' ? (t * 1.7) % L : t % L, scale = m === 'giant' ? (n > 1 ? 1.75 : 2.3) : 1;
      return R.map((_, k) => ({ rec: k, time, scale, slot: m === 'giant' ? `giant${k}` : `side${k}` })).filter((e) => ok(e.rec));
    }
    if (p === 'band' || p === 'bow') {
      const list = n > 1 ? [0, 1] : [0, 0, 0], c = this.C.canonSec;
      return list.map((k, j) => ({ rec: k, time: p === 'bow' ? 0 : Math.max(0, t - j * c) % (L + 0.001), scale: 1, slot: `band${j}`, wait: p === 'band' && t < j * c })).filter((e) => ok(e.rec));
    }
    return [];
  }
  // whose echo each player dances with in the duet
  partner(i) { return this.n > 1 ? 1 - i : 0; }

  // inputs[i] = { lm, world } of what the camera sees now, or null. → events
  update(dt, inputs) {
    this.events = []; if (this.done) return this.events;
    this.t += dt; this.elapsed += dt; const p = this.phase, C = this.C, d = this.d;
    const feats = inputs.map((q) => (q ? limbs(q.world, q.lm) : null));
    feats.forEach((f, i) => { // how much each one moves (for the stars of dancing)
      const a = this.last[i]; let e = 0; if (f && a) { for (let k = 0; k < 24; k++) e += Math.abs(f[k] - a[k]); e /= Math.max(dt, 1e-3); }
      this.energy[i] += (e - this.energy[i]) * Math.min(1, dt * 4); this.last[i] = f;
    });
    if (p === 'ready') { const left = Math.ceil(this.dur() - this.t); if (left !== this.count && left > 0 && left <= 3) this.events.push({ type: 'count', n: left, who: this.who }); this.count = left; }
    if (p === 'record') { const q = inputs[this.who]; this.recs[this.who].add(this.t, q?.lm ?? null, q?.world ?? null); }
    if (['record', 'magic', 'band'].includes(p)) { // dancing earns stars
      feats.forEach((f, i) => { if (p === 'record' && i !== this.who) return; this.move[i] += dt * Math.min(1, this.energy[i] / C.moveFull); if (this.move[i] >= C.moveStar) { this.move[i] = 0; this.stars++; this.events.push({ type: 'star', who: i }); } });
    }
    if (p === 'duet') { // dancing like the echo earns more
      this.duetTime += dt;
      feats.forEach((f, i) => {
        const rec = this.recs[this.partner(i)]; if (!rec || !f) return;
        let best = 0; for (const o of C.lags) { const s = likeness(f, rec.features(this.t + o)); if (s != null && s > best) best = s; }
        if (best >= d.matchAt) { this.sync[i] += dt; this.matched += dt / this.n; if (this.sync[i] >= C.syncSec) { this.sync[i] = 0; this.stars += 2; this.events.push({ type: 'sync', who: i }); } }
      });
    }
    if (this.t >= this.dur()) {
      if (p === 'record') { // nobody seen: once more, and then the built-in dance
        const k = this.who, r = this.recs[k];
        if (r.seen < C.minSeen) {
          if (this.again[k] < 1) { this.again[k]++; this.events.push({ type: 'empty', who: k }); this.plan.splice(this.step + 1, 0, ['ready', k], ['record', k]); }
          else { this.recs[k] = Recording.demo(this.len, k); this.events.push({ type: 'demo', who: k }); }
        }
      }
      this._next();
    }
    return this.events;
  }
  // how much of the duet was danced together, 0..1
  get together() { return this.duetTime ? Math.min(1, this.matched / this.duetTime) : 0; }
  forget() { this.recs = this.recs.map(() => null); } // the dances are not kept
}
