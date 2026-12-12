// Wings: what the arms do (Flap), how that flies (WingsRules). No drawing or sound, so both
// can be tested alone. Distances of the body are in torso lengths, of the flight in meters.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Reads one player's arms from the camera pictures.
export class Flap {
  constructor() { this.reset(); }
  reset() { this.h = null; this.t = 0; this.push = 0; this.turn = 0; this.open = 0; this.dive = false; this.tall = null; this.beats = 0; this.run = 0; }
  // lm = 33 landmarks, or null when nobody is seen (then the wings just glide).
  feed(lm, aspect, t) {
    const v = (i) => lm[i * 4 + 3], x = (i) => lm[i * 4], y = (i) => lm[i * 4 + 1];
    if (!lm || [11, 12, 23, 24].some((i) => v(i) < 0.5)) { this.h = null; this.turn *= 0.8; this.open *= 0.8; this.dive = false; return; }
    const sh = (y(11) + y(12)) / 2, torso = Math.max(0.03, (y(23) + y(24)) / 2 - sh), dt = clamp((t - this.t) / 1000, 0.001, 0.3); this.t = t;
    const hand = (w, e) => (v(w) > 0.4 ? w : v(e) > 0.4 ? e : null), L = hand(15, 13), R = hand(16, 14);
    if (L == null || R == null) { this.h = null; return; }
    const up = (i, s) => ((y(s) - y(i)) / torso) * (i < 15 ? 1.9 : 1), hl = up(L, 11), hr = up(R, 12), h = (hl + hr) / 2; // + = above the shoulder
    if (this.h != null) { // pushing both arms down lifts; noise and slow lowering don't
      const down = this.h - h, rate = down / dt;
      if (rate > 0.9 && down < 1.6) { this.push += down; this.run += down; if (this.run > 0.35 && !this.beat) { this.beat = true; this.beats++; } }
      else if (down < 0) { this.run = 0; this.beat = false; }
    }
    this.h = h;
    const a = 1 - Math.exp(-dt * 9), lean = (y(12) - y(11)) / torso; // the body leaning also turns a little
    const tilt = (hl - hr) * 0.75 + lean * 1.2, want = Math.abs(tilt) < 0.14 ? 0 : clamp((tilt - Math.sign(tilt) * 0.14) / 0.75, -1, 1);
    this.turn += (want - this.turn) * a;
    const out = (Math.abs(x(L) - x(11)) + Math.abs(x(R) - x(12))) / 2 * aspect / torso * (L < 15 ? 1.9 : 1);
    this.open += (clamp((out - 0.25) / 0.45, 0, 1) - this.open) * a;
    // crouching: the shoulders drop below where they usually are
    this.tall ??= sh; const drop = (sh - this.tall) / torso; this.dive = drop > 0.32;
    this.tall += (sh - this.tall) * Math.min(1, dt / (drop < 0 ? 0.6 : 7));
  }
  // What happened since the last frame.
  take() { const push = this.push; this.push = 0; return { push, turn: this.turn, open: this.open, dive: this.dive }; }
}

export class WingsRules {
  constructor(C, d, players, random = Math.random) {
    this.C = C; this.d = d; this.random = random; this.n = players;
    this.homes = players > 1 ? [1.75, -1.75] : [0];
    this.flyers = this.homes.map((x) => ({ x, y: 3, vx: 0, vy: 0, turn: 0, open: 1, bounce: 0 }));
    this.dist = 0; this.length = C.speed * C.seconds; this.stars = 0; this.rings = []; this.dots = []; this.boost = 0; this.done = false; this.hit = 0;
    this._course();
  }
  // The way: a chain of rings for each player, with stars leading from one to the next.
  _course() {
    const { C, d } = this, step = C.speed * d.ringGap;
    this.homes.forEach((home, who) => {
      let px = home, py = 3, pd = 4, k = 0;
      for (let at = 24 + who * step * 0.5; at < this.length - 8; at += step, k++) {
        const wide = (this.n > 1 ? 1.9 : 3.4) * d.wander * Math.min(1, 0.45 + k * 0.12), up = 1.9 * d.wander * Math.min(1, 0.4 + k * 0.12);
        let x = home + (this.random() * 2 - 1) * wide, y = 3.3 + (this.random() * 2 - 1) * up;
        const most = step * 0.34; x = px + clamp(x - px, -most * 0.8, most * 0.8); y = py + clamp(y - py, -most * 0.6, most * 0.45); // never further than one can fly
        this.rings.push({ x, y, at, who, r: d.ringSize, got: null });
        const n = 4; for (let i = 1; i <= n; i++) { const u = i / (n + 1), e = u * u * (3 - 2 * u); this.dots.push({ x: px + (x - px) * e, y: py + (y - py) * e, at: pd + (at - pd) * u, who, got: null }); }
        px = x; py = y; pd = at;
      }
    });
    this.rings.sort((a, b) => a.at - b.at); this.dots.sort((a, b) => a.at - b.at);
  }
  // inputs = per player { push, turn, open, dive } or null (nobody there: the wind carries them along)
  update(dt, inputs) {
    const { C, d } = this, ev = [];
    if (this.done) return ev;
    this.boost = Math.max(0, this.boost - dt * 0.7);
    const was = this.dist; this.dist += C.speed * (1 + this.boost * 0.5) * dt;
    this.flyers.forEach((f, i) => {
      const q = inputs[i], next = this.rings.find((r) => r.who === i && r.at > this.dist - 0.5), assist = q ? d.assist : 1.6;
      const { push = 0, turn = 0, open = 1, dive = false } = q ?? {};
      f.turn += (turn - f.turn) * (1 - Math.exp(-dt * 8)); f.open = open; f.dive = dive;
      f.vy += push * C.flapLift - (dive ? C.dive : C.sinkClosed + (C.sink - C.sinkClosed) * open) * dt; f.vy *= 1 - C.drag * dt;
      let wantX = f.turn * C.side;
      if (next) {
        const left = Math.max(0.5, (next.at - this.dist) / C.speed), pull = assist * (1 - Math.abs(f.turn) * 0.6);
        wantX += clamp((next.x - f.x) / left, -2.2, 2.2) * Math.min(1, pull); if (!dive) f.vy += clamp((next.y - f.y) / left - f.vy, -2.5, 2.5) * Math.min(3, pull * 1.5) * dt;
      }
      f.vx += (wantX - f.vx) * (1 - Math.exp(-dt * 4)); f.vy = clamp(f.vy, -4.5, 4);
      f.x = clamp(f.x + f.vx * dt, -C.wide, C.wide); f.y += f.vy * dt; f.bounce = Math.max(0, f.bounce - dt * 2);
      if (f.y < C.low) { f.y = C.low; if (f.vy < -0.6) { f.bounce = 1; ev.push({ type: 'bounce', who: i }); } f.vy = Math.max(1.5, -f.vy * 0.6); } // the clouds are soft
      if (f.y > C.high) { f.y = C.high; f.vy = Math.min(0, f.vy); }
    });
    const passed = (o) => o.at > was && o.at <= this.dist && !o.got, near = (o, r) => this.flyers.some((f) => Math.hypot(f.x - o.x, f.y - o.y) < r);
    for (const r of this.rings) if (passed(r)) { if (near(r, r.r + 0.15)) { r.got = this.dist; this.stars += 3; this.hit++; this.boost = 1; ev.push({ type: 'ring', item: r }); } else r.got = undefined; }
    for (const s of this.dots) if (passed(s) && near(s, 0.75)) { s.got = this.dist; this.stars++; ev.push({ type: 'star', item: s }); }
    if (this.dist >= this.length) { this.done = true; ev.push({ type: 'done' }); }
    return ev;
  }
}
