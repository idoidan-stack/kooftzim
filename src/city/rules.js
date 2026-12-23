// The good giant: the rules. A tiny city stands at the players' feet, in their own living room, and
// needs its giants: planes land on a hand, a rain cloud puts out fires, giant balls are pushed away,
// a train is carried over the river, and the moon is lifted into the sky. Pure: it gets the bodies
// in the picture (guest/rules.js places). Nobody loses; what takes long happens by itself.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, hyp = Math.hypot, ease = (dt, v) => 1 - Math.exp(-dt * v);
export const dist = (p, q) => hyp(p.x - q.x, p.y - q.y);
export const JOBS = ['planes', 'fire', 'balls', 'train', 'moon', 'show'], LOW = 0.27; // LOW: how high the roofs are (part of the picture)
// The houses: middle (0..1 over the width), width, height (parts of the picture)
export const HOUSES = [[0.045, 0.07, 0.2], [0.125, 0.06, 0.27], [0.2, 0.065, 0.17], [0.28, 0.055, 0.23], [0.355, 0.06, 0.14], [0.43, 0.05, 0.19], [0.505, 0.06, 0.12], [0.58, 0.05, 0.2], [0.655, 0.06, 0.15], [0.73, 0.055, 0.24], [0.805, 0.065, 0.18], [0.88, 0.06, 0.26], [0.955, 0.07, 0.19]];

export class CityRules {
  constructor(C, d, n, { random = Math.random } = {}) {
    this.C = C; this.d = d; this.n = n; this.random = random; this.more = n > 1 ? 1.4 : 1; this.step = -1; this.stars = 0; this.done = false; this.events = []; this.view = { x0: -0.88, x1: 0.88, y0: 0, y1: 1 }; this.night = 0;
    this.bodies = Array(n).fill(null); this.last = this.bodies.map(() => null); this.speed = this.bodies.map(() => [0, 0]); this._next();
  }
  get job() { return JOBS[this.step] ?? 'done'; }
  get goal() { return Math.round({ planes: this.d.planes * this.more, fire: this.d.fires * this.more, balls: this.d.balls * this.more, train: this.d.trains, moon: 1, show: 1 }[this.job] ?? 1); }
  get late() { return this.idle > this.C.helpSec; }
  get progress() { return clamp((Math.max(0, this.step) + (this.stage === 'cheer' ? 1 : this.stage === 'do' ? clamp((this.count + clamp(this.part, 0, 0.99)) / this.goal, 0, 1) : 0)) / JOBS.length, 0, 1); }
  get w() { return this.view.x1 - this.view.x0; } get h() { return this.view.y1 - this.view.y0; }
  house(i) { const [u, w, h] = HOUSES[i]; return { x: this.view.x0 + u * this.w, w: w * this.w, y: this.view.y0 + h * this.h }; }
  say(type, more = {}) { this.events.push({ type, ...more }); }
  _next() { this.step++; this.t = this.count = this.part = this.idle = this.made = this.wait = 0; this.helped = false; this.things = []; this.cloud = this.train = this.moon = null; this.stage = 'open'; if (this.step >= JOBS.length) { this.done = true; this.say('done'); } else this.say('job', { name: this.job }); }
  _win(at, stars = 1) { this.count++; this.stars += stars; this.part = 0; this.idle = 0; this.helped = false; this.say('good', { job: this.job, n: this.count, at: at && { x: at.x, y: at.y } }); }
  get hands() { return this.bodies.flatMap((b, i) => (b ? [0, 1].filter((s) => b.seen[s]).map((s) => ({ i, s, x: b.hand[s].x, y: b.hand[s].y, T: b.T, v: this.speed[i][s], b })) : [])); }
  hand(q) { const b = q && this.bodies[q.i]; return b?.seen[q.s] ? { ...q, x: b.hand[q.s].x, y: b.hand[q.s].y, T: b.T, v: this.speed[q.i][q.s], b } : null; }
  near(p, k, but = null) { let best = null; for (const h of this.hands) { if (but && h.i === but.i && h.s === but.s) continue; // `but`: the hand that already holds it
    const d = dist(h, p) / h.T; if (d < k && (!best || d < best.d)) best = { ...h, d }; } return best; }
  get someone() { const on = this.bodies.filter(Boolean); return on[this.made % Math.max(1, on.length)] ?? null; }

  update(dt, bodies, view) {
    if (this.begun) this.events = []; this.begun = true; if (this.done) return this.events; this.t += dt; this._see(dt, bodies, view);
    if (this.stage === 'open') { if (this.t > this.C.openSec) { this.stage = 'do'; this.t = 0; } }
    else if (this.stage === 'cheer') { if (this.t > this.C.cheerSec) this._next(); }
    else if (bodies.some(Boolean)) { this.idle += dt; this[`_${this.job}`](dt); if (this.late && !this.helped) { this.helped = true; this.say('help', { name: this.job }); } if (this.count >= this.goal) { this.stage = 'cheer'; this.t = 0; this.stars += 2; this.say('cheer', { name: this.job }); } }
    return this.events;
  }
  _see(dt, bodies, view) { if (view) this.view = view; this.bodies = bodies; bodies.forEach((b, i) => { const l = this.last[i]; if (b && l && dt > 0) [0, 1].forEach((s) => { this.speed[i][s] += (Math.min(9, dist(b.hand[s], l[s]) / b.T / dt) - this.speed[i][s]) * ease(dt, 9); }); this.last[i] = b && b.hand.map((p) => ({ ...p })); }); }

  // ---- 1. planes: a hand held out and still is a runway
  _planes(dt) {
    const V = this.view; this.wait -= dt; if (this.things.length < this.n && this.things.length < this.goal - this.count && this.wait <= 0) { const d = this.made++ % 2 ? -1 : 1; this.things.push({ id: this.made, dir: d, x: d > 0 ? V.x0 - 0.2 : V.x1 + 0.2, y: V.y1 - this.h * 0.16, t: 0, on: null, stay: 0, shy: 0, tilt: 0 }); this.wait = 1.2; this.say('plane'); }
    const used = this.things.filter((q) => q.on).map((q) => q.on);
    for (const q of this.things) {
      q.t += dt; q.shy = Math.max(0, q.shy - dt); if (q.leaving) { q.x += q.dir * dt * 0.75; q.y += dt * (0.12 + q.leaving * 0.4); q.leaving += dt; q.tilt = 0.3; if (q.x < V.x0 - 0.3 || q.x > V.x1 + 0.3 || q.y > V.y1 + 0.2) q.over = true; continue; }
      const flat = (h) => h.y > h.b.low.y + h.T * 0.35 && Math.abs(h.x - h.b.neck.x) > h.T * 0.55;
      if (!q.on && q.t > 1.2 && q.shy <= 0) { const free = this.hands.filter((h) => flat(h) && h.v < this.d.steady && !used.some((u) => u.i === h.i && u.s === h.s)).sort((a, b) => dist(a, q) - dist(b, q))[0]; if (free) { q.on = { i: free.i, s: free.s }; used.push(q.on); q.lost = 0; } }
      const h = this.hand(q.on); let to;
      if (h) {
        to = { x: h.x, y: h.y + h.T * 0.2 }; const d = dist(q, to) / h.T; if (!flat(h) || h.v > this.d.steady * 2) q.lost += dt; else q.lost = Math.max(0, q.lost - dt * 2);
        if (q.lost > 0.35 && !this.late) { q.on = null; q.landed = false; q.stay = 0; q.shy = 1; this.say('miss'); } else if (d < 0.3 || q.landed) { if (!q.landed) { q.landed = true; this.say('land'); } q.x = to.x; q.y = to.y; q.tilt = 0; q.stay += dt; this.part = q.stay / this.d.staySec; if (q.stay > this.d.staySec) { q.leaving = 0.01; q.dir = q.x > h.b.neck.x ? 1 : -1; q.on = null; this._win(q); } continue; }
      } else { if (q.on) { q.on = null; q.landed = false; q.shy = 0.5; } const b = this.late ? this.hands.sort((a, c) => a.y - c.y).at(-1) : null; if (b) { q.on = { i: b.i, s: b.s }; } to = { x: Math.sin(q.t * 0.7 + q.id * 2) * this.w * 0.36, y: V.y1 - this.h * (0.14 + 0.05 * Math.sin(q.t * 1.3)) }; }
      const vx = to.x - q.x, vy = to.y - q.y, L = hyp(vx, vy) || 1, v = Math.min(L * 3, 0.5) * dt; q.x += vx / L * v; q.y += vy / L * v; if (Math.abs(vx) > 0.02) q.dir = Math.sign(vx); q.tilt += (clamp(vy * 1.5, -0.4, 0.4) - q.tilt) * ease(dt, 4);
    }
    this.things = this.things.filter((q) => !q.over);
  }
  // ---- 2. fire: take the rain cloud, and hold it over the smoke (two players: each in turn)
  _fire(dt) {
    const V = this.view, b = this.someone; if (!b) return; const c = (this.cloud ??= { x: V.x1 + 0.2, y: Math.min(V.y1 - this.h * 0.15, b.neck.y + b.T * 0.35), on: null, rain: 0, home: null });
    c.home ??= clamp(b.neck.x + b.T * 1.0, V.x0 + 0.12, V.x1 - 0.12); let f = this.things[0]; if (!f) { this.wait -= dt; if (this.wait <= 0) { const q = this.someone; this.made++; if (this.n > 1) c.home = clamp(q.neck.x + q.T * (q.neck.x > 0 ? 0.95 : -0.95), V.x0 + 0.12, V.x1 - 0.12); const near = HOUSES.map((_, i) => i).filter((i) => { const o = Math.abs(this.house(i).x - q.neck.x) / q.T; return o > 0.6 && o < 1.12 && i !== this.lastFire; }), far = (i) => Math.abs(Math.abs(this.house(i).x - q.neck.x) / q.T - 0.85), i = near.length ? near[Math.floor(this.random() * near.length)] : HOUSES.map((_, i) => i).sort((a, b) => far(a) - far(b))[0]; this.lastFire = i; f = { i, level: 1, t: 0 }; this.things.push(f); this.say('fire'); } } else f.t += dt;
    if (this.late) c.on = null; let h = this.hand(c.on); if (c.on && !h) { c.lost = (c.lost ?? 0) + dt; if (c.lost > 1) c.on = null; } else c.lost = 0; if (!c.on) { h = this.late || !f || (this.n > 1 && Math.abs(c.x - c.home) > 0.12) ? null : this.near(c, 0.62); if (h) { c.on = { i: h.i, s: h.s }; this.idle = 0; this.say('grab'); } } else if (this.n > 1 && h) { const o = this.near(c, 0.6, c.on); if (o && o.i !== h.i && o.d < dist(h, c) / h.T * 1.1) c.on = { i: o.i, s: o.s }; } // handed over
    const F = f && this.house(f.i), to = h ? { x: h.x, y: h.y + h.T * 0.32 } : this.late && f ? { x: F.x, y: c.y } : { x: c.home, y: c.y }, k = ease(dt, h ? 14 : 1.6); c.x += (to.x - c.x) * k; c.y += (to.y - c.y) * k;
    const over = f && Math.abs(c.x - F.x) < Math.max(0.055, F.w * 0.7) * this.d.wide && c.y > F.y; c.rain = clamp(c.rain + (over ? dt * 4 : -dt * 4), 0, 1); if (over) { if (!f.wet) { f.wet = true; this.say('rain'); } f.level -= dt / this.d.rainSec; this.part = 1 - f.level; if (f.level <= 0) { this.things = []; this.wait = 1.4; if (this.n > 1) c.on = null; this._win({ x: F.x, y: F.y }); } } else if (f) f.wet = false;
  }
  // ---- 3. giant balls: push them away with the hands or the head
  _balls(dt) {
    const V = this.view, floor = V.y0 + this.h * (LOW + 0.02); this.wait -= dt; if (this.things.filter((q) => !q.away).length < this.n + (this.d.many ? 1 : 0) && this.wait <= 0 && this.count + this.things.filter((q) => !q.away).length < this.goal) { const b = this.someone; if (!b) return; this.made++; const r = this.h * 0.055, side = this.random() < 0.5 ? -1 : 1; this.things.push({ id: this.made, r, x: clamp(b.neck.x + side * b.T * (0.3 + this.random() * 0.95), V.x0 + r, V.x1 - r), y: V.y1 + r, vx: 0, vy: -this.d.fall * this.h, t: 0 }); this.wait = this.d.every; this.say('ball'); }
    for (const q of this.things) {
      q.t += dt; if (q.away) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy -= dt * 0.25; if (q.y > V.y1 + q.r * 2 || q.x < V.x0 - q.r * 2 || q.x > V.x1 + q.r * 2 || q.t > 6) q.over = true; continue; }
      q.vy += (-this.d.fall * this.h - q.vy) * ease(dt, 0.9); q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - ease(dt, 1); let hit = this.hands.map((h) => ({ x: h.x, y: h.y, r: h.T * 0.24 })); for (const b of this.bodies) if (b) hit.push({ x: b.nose.x, y: b.nose.y, r: b.T * 0.32 }); const p = q.t > 0.4 && hit.find((o) => dist(o, q) < o.r + q.r);
      if (p || q.t > this.C.helpSec * 1.6) { const dx = p ? q.x - p.x : 0.1; q.away = true; q.t = 0; q.vx = clamp(dx * 5, -0.7, 0.7) + (dx < 0 ? -0.15 : 0.15); q.vy = this.h * 1.05; this._win(q); } else if (q.y - q.r < floor) { q.y = floor + q.r; q.vy = this.h * this.d.bounce; this.say('bounce', { at: { x: q.x, y: floor } }); } // the tiny people hold a net
    }
    this.things = this.things.filter((q) => !q.over);
  }
  // ---- 4. the train: from one end of the bridge to the other, gently
  _train(dt) {
    const V = this.view, on = this.bodies.filter(Boolean); let q = this.train;
    if (!q) { this.wait -= dt; if (this.wait > 0) return; const xs = on.map((b) => b.neck.x), T = Math.max(...on.map((b) => b.T)), low = on.reduce((a, b) => a + b.low.y, 0) / on.length, d = this.count % 2 ? -1 : 1, y = clamp(low + T * 0.45, V.y0 + this.h * (LOW + 0.03), V.y0 + this.h * 0.6), L = clamp(Math.min(...xs) - T * 1.05, V.x0 + 0.13, V.x1), R = clamp(Math.max(...xs) + T * 1.05, V.x0, V.x1 - 0.13); this.made++; q = this.train = { dir: d, y0: y, a: d > 0 ? L : R, b: d > 0 ? R : L, L, R, x: d > 0 ? V.x0 - 0.3 : V.x1 + 0.3, y, on: null, t: 0, wild: 0, tilt: 0 }; this.say('train'); }
    q.t += dt; if (q.leaving) { q.leaving += dt; q.x += q.dir * dt * 0.4; q.y += (q.y0 - q.y) * ease(dt, 8); q.tilt *= 1 - ease(dt, 6); if (q.leaving > 1.5) { this.train = null; this.wait = 0.6; } return; }
    if (this.late) q.on = null; const best = Math.max(q.best ?? 0, this.part); if (best > (q.best ?? 0) + 0.03) { q.best = best; if (q.on) this.idle = 0; }
    let h = this.hand(q.on); if (q.on && !h) { q.lost = (q.lost ?? 0) + dt; if (q.lost > 1.2) q.on = null; } else q.lost = 0;
    if (!q.on) { const back = q.moved ? q.x : q.a; q.x += clamp(back - q.x, -dt * 0.45, dt * 0.45); if (q.moved) q.y += (q.y0 - q.y) * ease(dt, 2); if (Math.abs(q.x - back) < 0.04 && !this.late) { h = this.near(q, 0.5); if (h) { q.on = { i: h.i, s: h.s }; q.moved = true; this.idle = 0; this.say('lift'); } } if (this.late) { q.moved = true; q.x += Math.sign(q.b - q.x) * dt * 0.62; } }
    else if (h) { const o = this.near(q, 0.5, q.on); if (o && (o.x - h.x) * q.dir > h.T * 0.08) { q.on = { i: o.i, s: o.s }; this.say('pass'); h = this.hand(q.on); } // hand to hand
      const k = ease(dt, this.d.train), x = q.x; q.x += (h.x - q.x) * k; q.y += (h.y + h.T * 0.12 - q.y) * k; const v = Math.abs(q.x - x) / Math.max(dt, 1e-3) / h.T; q.tilt += (clamp((q.x - x) / Math.max(dt, 1e-3) * -0.35, -0.35, 0.35) - q.tilt) * ease(dt, 6); q.wild = Math.max(0, q.wild - dt); if (v > this.d.gentle && !q.wild) { q.wild = 2.5; this.say('wild'); } }
    this.part = clamp((q.x - q.a) / (q.b - q.a), 0, 1); if (q.moved && (q.b - q.x) * q.dir < (h?.T ?? 0.15) * 0.3 && (!h || Math.abs(q.y - q.y0) < h.T * 0.75 || this.late)) { q.leaving = 0.01; q.on = null; this._win(q, 2); }
  }
  // ---- 5. the moon: two hands lift it over the city, and night comes
  _moon(dt) {
    const V = this.view, on = this.bodies.filter(Boolean), b = on[0]; if (!b) return; const T = b.T, x = on.reduce((a, q) => a + q.neck.x, 0) / on.length, m = (this.moon ??= { x, y: V.y0 + this.h * 0.12, start: null, r: Math.min(this.h * 0.1, T * 0.42), held: 0 }), from = Math.max(V.y0 + this.h * (LOW + 0.03), b.low.y + T * 0.1), top = Math.min(V.y1 - m.r - this.h * 0.03, b.nose.y + T * 0.75); m.from = from; m.top = top;
    const hs = this.hands.filter((h) => dist(h, m) < m.r + h.T * 0.5).sort((p, q) => dist(p, m) - dist(q, m)).slice(0, 2), two = hs.length > 1; m.two = two; m.held = clamp(m.held + (two ? dt * 4 : -dt * 3), 0, 1);
    const was = m.y; if (two && !this.late) { const y = (hs[0].y + hs[1].y) / 2, xx = (hs[0].x + hs[1].x) / 2; if (!m.told) { m.told = true; this.say('hold'); } m.x += (xx - m.x) * ease(dt, 8); m.y += clamp(y - m.y, -dt * 0.35, dt * this.d.lift * this.h); if (m.y > (m.best ?? was) + 0.01) { m.best = m.y; this.idle = 0; } } else { m.x += (x - m.x) * ease(dt, 1.5); m.y += this.late ? dt * 0.09 : clamp(from - m.y, -dt * 0.05, dt * 0.4); }
    this.part = clamp((m.y - from) / Math.max(0.05, top - from), 0, 1); this.night = Math.max(this.night, this.part); if (m.y >= top - this.h * 0.015) { this.night = 1; m.up = true; this._win(m, 3); }
  }
  // ---- 6. fireworks from the giants' hands
  _show(dt) {
    this.night = 1; this.idle = 0; this.wait -= dt; this.part = this.t / this.C.showSec; this.shot ??= {}; for (const h of this.hands) { const k = `${h.i}${h.s}`, high = h.y > h.b.neck.y + h.T * 0.35; if (high && !this.shot[k]) { this.shot[k] = true; this.stars++; this.say('rocket', { at: { x: h.x, y: h.y } }); } else if (!high && h.y < h.b.neck.y + h.T * 0.1) this.shot[k] = false; }
    if (this.wait <= 0) { this.wait = 0.9; const V = this.view; this.say('rocket', { own: true, at: { x: V.x0 + this.w * (0.1 + 0.8 * this.random()), y: V.y0 + this.h * LOW } }); } if (this.t > this.C.showSec) { this.count = 1; this.idle = 0; }
  }
  rest(dt, bodies, view) { this._see(dt, bodies, view); this.stage = 'rest'; this.t += dt; this.night = 1; }
}
