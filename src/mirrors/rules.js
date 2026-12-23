// The crazy mirrors: the rules. Five mirrors, one after the other; each bends the players in its own
// way, and the bend is also the power that solves it. Pure: it gets the bodies in the picture (see
// guest/rules.js places) and says how each one is bent and where things are. Nobody loses, and
// whatever takes long becomes easier until it happens by itself.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, hyp = Math.hypot, ease = (dt, v) => 1 - Math.exp(-dt * v), D = Math.PI / 180;
export const dist = (p, q) => hyp(p.x - q.x, p.y - q.y);
export const ROOMS = ['arms', 'head', 'tall', 'jelly', 'time'], DANCES = ['snake', 'octopus', 'spiral'];

// A long arm: from the elbow along the real arm, and then curving to where it is aimed.
// at(u) = the point u (0 elbow .. 1 finger tips) of the bent arm
export function arm(b, h, a) {
  const E = b.elbow[h], H = b.hand[h], S = b.sh[h], T = b.T; let dx = H.x - E.x, dy = H.y - E.y, l = hyp(dx, dy); if (l < T * 0.22) { dx = H.x - S.x; dy = H.y - S.y; } const n = hyp(dx, dy) || 1; dx /= n; dy /= n; l = Math.max(l, T * 0.12);
  const L = l + a.ext, at = (d) => { const k = clamp(d / L, 0, 1.3); return { x: E.x + dx * d + a.bx * k * k, y: E.y + dy * d + a.by * k * k }; }; return { E, dx, dy, l, L, at, tip: at(L) };
}
// A balloon head: the chin stays, the rest grows (and stays in the picture).
export function balloon(b, k, view) {
  const chin = { x: b.nose.x, y: b.nose.y - b.headR * 1.25 }, from = { x: b.nose.x, y: b.nose.y + b.T * 0.05 }, rx = b.headR * 1.42, ry = b.headR * 1.85, c = { x: from.x, y: chin.y + (from.y - chin.y) * k }; c.y = Math.min(c.y, Math.max(from.y - b.T * 0.25, view.y1 - ry * k)); return { from, rx, ry, c, k };
}

export class MirrorRules {
  constructor(C, d, n, { random = Math.random } = {}) {
    this.C = C; this.d = d; this.n = n; this.random = random; this.more = n > 1 ? 1.4 : 1; this.step = -1; this.stars = 0; this.done = false; this.events = []; this.view = { x0: -0.88, x1: 0.88, y0: 0, y1: 1 };
    this.bodies = Array(n).fill(null); this.lanes = this.bodies.map(() => ({ arms: [0, 1].map(() => ({ ext: 0, bx: 0, by: 0, aim: null, rest: 0 })), head: 1, tall: 1, energy: 0, base: null, up: 0, low: 0, last: null })); this.things = []; this._next();
  }
  get room() { return ROOMS[this.step] ?? 'done'; }
  get goal() { return Math.round({ arms: this.d.stars * this.more, head: this.d.bubbles * this.more, tall: this.d.turns, jelly: this.d.coins, time: DANCES.length }[this.room] ?? 1); }
  get late() { return this.idle > this.C.helpSec; }
  get progress() { return clamp((Math.max(0, this.step) + (this.stage === 'cheer' ? 1 : this.stage === 'do' ? clamp((this.count + (this.part % 1)) / this.goal, 0, 1) : 0)) / ROOMS.length, 0, 1); }
  get swirl() { return this.stage === 'open' ? clamp(1 - this.t / 1.6, 0, 1) : this.stage === 'cheer' ? clamp((this.t - this.C.cheerSec + 0.9) / 0.9, 0, 1) : 0; } // the mirror goes mad between the rooms
  say(type, more = {}) { this.events.push({ type, ...more }); }
  _next() { this.step++; this.t = 0; this.count = 0; this.part = 0; this.idle = 0; this.helped = false; this.things = []; this.made = 0; this.wait = 0; this.stage = 'open'; if (this.step >= ROOMS.length) { this.done = true; this.say('done'); } else this.say('room', { name: this.room }); }
  _win(more = {}) { this.count++; this.stars++; this.idle = 0; this.helped = false; this.say('good', { room: this.room, n: this.count, ...more }); }

  update(dt, bodies, view) {
    this.events = []; if (this.done) return this.events; this.t += dt; if (view) this.view = view; this.bodies = bodies; bodies.forEach((b, i) => this._body(dt, b, this.lanes[i]));
    if (this.stage === 'open') { if (this.t > this.C.openSec) { this.stage = 'do'; this.t = 0; this.say('do', { name: this.room }); } }
    else if (this.stage === 'cheer') { if (this.t > this.C.cheerSec) this._next(); }
    else if (bodies.some(Boolean)) { this.idle += dt; this[`_${this.room}`](dt); if (this.late && !this.helped) { this.helped = true; this.say('help', { name: this.room }); } if (this.count >= this.goal) { this.stage = 'cheer'; this.t = 0; this.stars += 2; this.say('cheer', { name: this.room }); } }
    if (!this.done) this._bend(dt); return this.events;
  }
  _body(dt, b, q) { // how lively, standing height, hands up, small
    if (!b) { q.last = null; q.energy *= 1 - ease(dt, 2); return; } const p = [b.hand[0], b.hand[1], b.nose, b.low], l = q.last; if (l && dt > 0) { const v = p.reduce((a, c, i) => a + Math.min(9, dist(c, l[i]) / b.T / dt) * (i < 2 ? 0.35 : 1), 0) / 1.6; q.energy += (v - q.energy) * ease(dt, 4); } q.last = p.map((c) => ({ ...c }));
    const y = b.neck.y; q.base = q.base == null ? y : y > q.base ? mix(q.base, y, ease(dt, 3)) : mix(q.base, y, ease(dt, this.room === 'tall' ? 0.03 : 0.5));
    q.up = b.seen[0] && b.seen[1] && Math.min(b.hand[0].y, b.hand[1].y) > b.nose.y ? q.up + dt : 0; q.low = (q.base - y) / b.T > this.d.low ? q.low + dt : 0;
  }
  _bend(dt) { // how much everyone is bent now
    const on = this.stage === 'do' || (this.stage === 'open' && this.t > 0.8) || (this.stage === 'cheer' && this.t < this.C.cheerSec - 0.9), r = on ? this.room : '';
    this.lanes.forEach((q, i) => {
      const b = this.bodies[i], T = b?.T ?? 0.2, w = Math.sin(this.t * 3 + i); q.head += ((r === 'head' ? this.d.balloon + 0.09 * Math.min(8, this.count) + 0.06 * w : 1) - q.head) * ease(dt, 5);
      const want = r !== 'tall' ? 1 : q.low ? 0.52 : q.up ? 1.5 : 1; q.tall += (want - q.tall) * ease(dt, 7);
      q.arms.forEach((a, h) => {
        let ext = r === 'arms' && b?.seen[h] && b.hand[h].y > b.low.y + T * 0.15 ? T * (0.55 + 0.15 * w) : 0, bx = 0, by = 0; if (r !== 'arms') a.aim = null; const s = a.aim; if (s && b) { const m = arm(b, h, { ext: 0, bx: 0, by: 0 }), d = Math.max(m.l, (s.x - m.E.x) * m.dx + (s.y - m.E.y) * m.dy); ext = d - m.l; bx = s.x - m.E.x - m.dx * d; by = s.y - m.E.y - m.dy * d; }
        const k = ease(dt, s ? 6.5 : 4); a.ext += (ext - a.ext) * k; a.bx += (bx - a.bx) * k; a.by += (by - a.by) * k; a.rest = Math.max(0, a.rest - dt);
      });
    });
  }
  _spot(gap) { // a place in the picture away from the players, and from what is already there
    const V = this.view, w = V.x1 - V.x0, h = V.y1 - V.y0; let best = null, far = -1; for (let i = 0; i < 14; i++) { const p = { x: V.x0 + w * (0.08 + this.random() * 0.84), y: V.y0 + h * (0.45 + this.random() * 0.42) }; if (p.x < V.x0 + w * 0.18 && p.y > V.y1 - h * 0.34) continue; const near = Math.min(9, ...this.bodies.filter(Boolean).map((b) => dist(p, b.neck) / b.T / gap), ...this.things.map((s) => dist(p, s) / 0.3)); if (near >= 1) return p; if (near > far) { far = near; best = p; } } return best ?? { x: 0, y: V.y1 - h * 0.15 };
  }
  // ---- 1. long arms: point at a star, and the arm shoots out to it
  _arms(dt) {
    const max = Math.min(this.n + 1, this.goal - this.count); this.wait -= dt; if (this.things.length < max && this.wait <= 0) { this.things.push({ ...this._spot(2.2), t: 0, id: this.made++ }); this.wait = 0.5; this.say('new'); }
    for (const s of this.things) s.t += dt; const taken = new Set();
    this.lanes.forEach((q, i) => { const b = this.bodies[i]; if (!b) return; q.arms.forEach((a, h) => {
      if (a.aim && (a.aim.over || !b.seen[h])) a.aim = null; const m = arm(b, h, a), raised = b.hand[h].y > b.low.y + b.T * 0.15;
      if (!a.aim && raised && b.seen[h] && a.rest <= 0) { let best = null, off = 9; for (const s of this.things) { if (s.t < 0.4 || s.aimed) continue; const dx = s.x - m.E.x, dy = s.y - m.E.y, g = Math.acos(clamp((dx * m.dx + dy * m.dy) / (hyp(dx, dy) || 1), -1, 1)), tol = this.d.aim * D * (1 + Math.min(1.5, s.t / this.C.helpSec)); if (g < tol && g < off) { off = g; best = s; } } a.hold = best ? (a.hold ?? 0) + dt : 0; if (best && a.hold > 0.12) { a.aim = best; best.aimed = true; a.since = 0; this.say('shoot'); } }
      if (a.aim) { a.since += dt; const s = a.aim; if (dist(m.tip, s) < b.T * 0.3 || a.since > 0.9) s.held = (s.held ?? 0) + dt; if (s.held > 0.22) { s.over = true; a.aim = null; a.rest = 0.35; taken.add(s); this._win({ at: { x: s.x, y: s.y } }); } }
    }); });
    for (const s of this.things) if (!s.over && !s.aimed && s.t > this.C.helpSec) { const hs = this.bodies.filter(Boolean).flatMap((b) => b.hand.map((p) => ({ p, T: b.T }))), n = hs.reduce((a, c) => (!a || dist(c.p, s) < dist(a.p, s) ? c : a), null); if (!n) continue; const k = ease(dt, 0.9); s.x += (n.p.x - s.x) * k; s.y += (n.p.y - s.y) * k; if (dist(n.p, s) < n.T * 0.35) { s.over = true; this._win({ at: { x: s.x, y: s.y } }); } }
    this.things = this.things.filter((s) => !s.over);
  }
  // ---- 2. a balloon head: bubbles come down, the head pops them
  _head(dt) {
    const V = this.view, live = this.bodies.map((b, i) => ({ b, i })).filter((q) => q.b); this.wait -= dt;
    if (this.things.length < this.n + 1 && this.things.length < this.goal - this.count && this.wait <= 0) { const { b } = live[this.made % live.length], side = this.random() < 0.5 ? -1 : 1, r = 0.045 + this.random() * 0.03; this.things.push({ x: clamp(b.neck.x + side * b.T * (0.3 + this.random() * this.d.wide), V.x0 + 0.1, V.x1 - 0.1), y: V.y1 + r, r, t: 0, id: this.made++, hue: this.made % 4 }); this.wait = this.d.every; }
    for (const s of this.things) {
      s.t += dt; s.y -= this.d.fall * dt * (V.y1 - V.y0); let near = null; for (const { b, i } of live) { const m = balloon(b, this.lanes[i].head, V), d = hyp((s.x - m.c.x) / (m.rx * m.k + s.r), (s.y - m.c.y) / (m.ry * m.k + s.r)); if (!near || d < near.d) near = { d, m }; }
      if (s.t > this.C.helpSec * 0.6) s.x += (near.m.c.x - s.x) * ease(dt, 0.8); if (near.d < 1) { s.over = true; this._win({ at: { x: s.x, y: s.y } }); } else if (s.y < V.y0 + (V.y1 - V.y0) * 0.25) { s.y = V.y1 + s.r; } // up again: it comes back
    } this.things = this.things.filter((s) => !s.over);
  }
  // ---- 3. a giraffe and an ant: hands up to reach the apple, down small while the ducks fly over
  _tall(dt) {
    const it = this.things[0], live = this.bodies.map((b, i) => ({ b, q: this.lanes[i], i })).filter((q) => q.b), V = this.view; if (!it) { this.wait -= dt; if (this.wait <= 0) { this.kind = this.made % 2 ? 'duck' : 'apple'; this.things.push({ kind: this.kind, t: 0, id: this.made++, got: [], x: V.x0 - 0.2, bonk: [] }); this.say('turn', { kind: this.kind }); } return; } it.t += dt;
    if (it.kind === 'apple') { for (const { q, i } of live) if (!it.got.includes(i) && it.t > 0.5 && ((q.up > this.d.hold && q.tall > 1.36) || it.t > this.C.helpSec)) { it.got.push(i); this.stars++; this.say('bite', { who: i }); } if (live.every(({ i }) => it.got.includes(i))) { it.over = true; } }
    else { const k = (it.t - this.d.warn) / this.d.duckSec; it.x = mix(V.x0 - 0.25, V.x1 + 0.25, clamp(k, 0, 1)); this.idle = 0; for (const { b, q, i } of live) if (Math.abs(it.x - b.neck.x) < b.T * 0.45 && !it.got.includes(i) && !it.bonk.includes(i)) { if (q.low || q.tall < 0.8) { it.got.push(i); this.stars++; this.say('under', { who: i }); } else { it.bonk.push(i); this.say('bonk', { who: i }); } } if (k >= 1) it.over = true; }
    if (it.over) { this.things = []; this.wait = 1; const s = this.stars; this._win({ quiet: true, all: !it.bonk.length }); this.stars = s; }
  }
  // ---- 4. jelly: shake, and the coins stuck to the mirror fall off
  _jelly(dt) {
    if (!this.made) { const n = this.goal; this.made = n; for (let i = 0; i < n; i++) this.things.push({ ...this._spot(0.8), id: i, fall: 0, v: 0 }); }
    const e = Math.max(...this.lanes.map((q) => q.energy)), go = e > this.d.lively ? clamp(e / (this.d.lively * 2.2), 0.5, 1.4) : this.late ? 0.35 : 0; this.shaking = go; if (e > this.d.lively) this.idle = 0; const was = this.part; this.part += dt * go * this.goal / this.d.jellySec;
    for (let k = Math.floor(was); k < Math.min(this.goal, Math.floor(this.part)); k++) { const s = this.things.filter((q) => !q.fall)[0]; if (s) { s.fall = 1; this._win({ at: { x: s.x, y: s.y } }); } }
  }
  // ---- 5. liquid time: a dance, and the picture flows after it
  get dance() { return DANCES[Math.min(this.count, DANCES.length - 1)]; }
  _time(dt) { const e = Math.max(...this.lanes.map((q) => q.energy)); this.moving = e > this.d.lively * 0.6; if (this.moving) this.idle = 0; this.part += dt / this.d.danceSec * (this.moving ? 1 : this.late ? 0.6 : 0.12); if (this.part >= 1) { this.part = 0; this.stars += 2; this._win({ dance: this.dance }); if (this.count < this.goal) this.say('dance', { name: this.dance }); } }
}
// After the end everyone stays in the mirror with a balloon head.
MirrorRules.prototype.rest = function rest(dt, bodies, view) { this.bodies = bodies; if (view) this.view = view; this.stage = 'rest'; this.t += dt; this.lanes.forEach((q, i) => { q.head += (1.55 + 0.2 * Math.sin(this.t * 2 + i * 2) - q.head) * ease(dt, 4); q.tall += (1 - q.tall) * ease(dt, 6); for (const a of q.arms) { a.ext *= 1 - ease(dt, 6); a.aim = null; } }); };
