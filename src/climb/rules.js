// Climbing to the clouds: how pulls lift, what is in the way, when to wait for each other.
// No drawing or sound, so it can be tested alone. Meters and seconds; nobody ever falls,
// at most a small slide.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class ClimbRules {
  constructor(C, d, players, random = Math.random) {
    this.C = C; this.d = d; this.n = players; this.random = random; this.t = 0; this.stars = 0; this.done = false; this.birds = 0; this.bird = null;
    this.nextBird = d.birdEvery * 0.9; this.stations = C.stations.map((k) => ({ at: Math.round(k * C.height), done: false, since: null }));
    this.climbers = Array.from({ length: players }, () => ({ y: 0, want: 0, x: 0, pulls: 0, blocked: null, blockT: 0, duckAt: -9, wait: false, slide: 0, top: false }));
    this.leaves = []; this.fruit = []; this._grow();
  }
  // Big leaves on one side or the other, fruit on the free side, stars on the way.
  _grow() {
    const { C, d } = this;
    for (let who = 0; who < this.n; who++) {
      let side = this.random() < 0.5 ? -1 : 1;
      for (let y = 7; y < C.height - 4; y += d.leafEvery * (0.85 + this.random() * 0.3)) {
        if (this.stations.some((s) => Math.abs(s.at - y) < 2.2)) y += 3;
        this.leaves.push({ who, at: y, side, gone: 0, passed: false }); for (const k of [-0.5, 0.5]) this.fruit.push({ who, at: y + k, side: -side, look: (this.random() * 4) | 0, got: 0 });
        side = this.random() < 0.7 ? -side : side;
      }
      for (let y = 3; y < C.height - 2; y += 3.2) if (!this.leaves.some((l) => l.who === who && Math.abs(l.at - y) < 1.6)) this.fruit.push({ who, at: y, side: 0, look: -1, got: 0 });
    }
  }
  get progress() { return clamp(this.climbers.reduce((s, c) => s + c.y, 0) / this.n / this.C.height, 0, 1); }
  // inputs per player: { pulls (new ones), x (m, + = right), duck } or null when nobody is there
  update(dt, inputs) {
    const ev = [], { C, d } = this; if (this.done) return ev; this.t += dt; const t = this.t, all = this.climbers, low = Math.min(...all.map((c) => c.y));
    const late = clamp((t - C.maxSec * 0.65) / (C.maxSec * 0.35), 0, 1); // the stalk itself starts to grow, so everybody gets there
    all.forEach((c, i) => {
      const q = inputs[i]; c.slide = Math.max(0, c.slide - dt); if (q) { c.x += (clamp(q.x, -0.6, 0.6) - c.x) * Math.min(1, dt * 9); if (q.duck) c.duckAt = t; }
      const ahead = c.y - low, behind = Math.max(...all.map((o) => o.y)) - c.y, st = this.stations.find((s) => !s.done), hold = st && this.n > 1 ? st.at : Infinity;
      if (q?.pulls && !c.wait) { c.pulls += q.pulls; c.want += q.pulls * d.rise * (ahead > 3 ? 0.5 : 1) * (1 + Math.min(1.2, behind * 0.22)); ev.push({ type: 'pull', who: i }); }
      c.want += dt * (late * (C.height - c.y) / Math.max(4, C.maxSec - t) * 1.3 + (q ? 0 : behind > 0.5 ? 1.6 : 0.5)); // somebody who left is carried along
      c.want = Math.min(c.want, c.y + 2.2, hold, C.height);
      // a big leaf in the way: to the other side, or wait until it curls up by itself
      const leaf = this.leaves.find((l) => l.who === i && !l.passed && !l.gone); let cap = Infinity; c.blocked = null;
      if (leaf && c.y > leaf.at - 1.7) {
        if (c.x * leaf.side < -d.side || !q) { if (c.y > leaf.at) { leaf.passed = true; this.stars++; ev.push({ type: 'leaf', who: i, item: leaf }); } }
        else { cap = leaf.at - 0.95; if (c.y >= cap - 0.1) { c.blocked = leaf; if (!leaf.told) { leaf.told = true; ev.push({ type: 'blocked', who: i, item: leaf }); } leaf.held = (leaf.held ?? 0) + dt; if (leaf.held > C.leafWaitSec) { leaf.gone = t; ev.push({ type: 'curl', who: i, item: leaf }); } } else if (c.y > leaf.at - 0.6) cap = Infinity; }
      }
      const to = Math.min(c.want, Math.max(cap, c.y > cap ? c.y : -1)); if (c.blocked) c.want = Math.min(c.want, cap);
      const was = c.y; c.y += clamp((to - c.y) * 5, -2.5, C.speed * (1 + late)) * dt;
      for (const f of this.fruit) if (f.who === i && !f.got && f.at > was - 0.3 && f.at <= c.y + 0.5 && (f.side === 0 || c.x * f.side > d.side * 0.6)) { f.got = t; this.stars++; ev.push({ type: 'fruit', who: i, item: f }); }
      c.wait = this.n > 1 && c.y > hold - 0.12; if (!c.top && c.y > C.height - 0.15) { c.top = true; ev.push({ type: 'top', who: i }); }
    });
    for (const s of this.stations) {
      if (s.done) continue; const here = all.filter((c) => c.y > s.at - 0.15).length;
      if (here && this.n > 1) { s.since ??= t; if (here < this.n) { if (!s.told && t - s.since > 0.9) { s.told = true; ev.push({ type: 'wait', who: all.findIndex((c) => c.y > s.at - 0.15) }); } if (t - s.since > C.waitSec) for (const c of all) c.want = Math.max(c.want, Math.min(s.at, c.y + 1.5)); } }
      if (here === this.n) { s.done = true; this.stars += this.n > 1 ? 4 : 2; ev.push({ type: 'station', together: this.n > 1 }); } break;
    }
    this._bird(dt, inputs, ev);
    if (all.every((c) => c.top)) { this.done = true; ev.push({ type: 'done' }); }
    return ev;
  }
  _bird(dt, inputs, ev) {
    const { C, d, t } = this, all = this.climbers;
    if (!this.bird) {
      if (t < this.nextBird || this.progress > 0.93) return;
      if (all.some((c, i) => c.blocked || c.wait || this.leaves.some((l) => l.who === i && !l.passed && !l.gone && l.at > c.y && l.at - c.y < 2.5))) return; // one thing at a time
      this.bird = { left: d.warn, total: d.warn, from: this.random() < 0.5 ? -1 : 1, hit: null }; ev.push({ type: 'bird' }); return;
    }
    const b = this.bird; b.left -= dt;
    if (b.hit == null && b.left < -0.25) { // it passed just now: was everybody down around that time?
      b.hit = []; inputs.forEach((q, i) => { if (!q) return; const c = all[i]; if (t - c.duckAt < 0.85) { this.stars += 2; ev.push({ type: 'under', who: i }); } else { b.hit.push(i); c.want = Math.max(0, c.y - C.slide); c.slide = 0.8; ev.push({ type: 'slide', who: i }); } });
    }
    if (b.left < -1.6) { this.bird = null; this.birds++; this.nextBird = t + d.birdEvery * (0.85 + this.random() * 0.3); }
  }
}
