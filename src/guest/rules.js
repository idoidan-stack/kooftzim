// A guest in the living room: the rules of Poof's visit. Pure: it gets the players' bodies as they
// are in the picture on the screen, and says where Poof is and what he feels. Nothing is ever lost:
// whatever takes long happens by itself after a while (help).
// Picture units: y 0 (bottom) .. 1 (top), x from the middle, + = right of the screen (a mirror).
const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, mid = (p, q, k = 0.5) => ({ x: mix(p.x, q.x, k), y: mix(p.y, q.y, k) });
export const dist = (p, q) => hyp(p.x - q.x, p.y - q.y);

// 33 landmarks → the places Poof cares about. Index 0 = the hand on the left of the screen.
export function places(lm, aspect) {
  if (!lm) return null; const v = (i) => lm[i * 4 + 3], p = (i) => ({ x: (0.5 - lm[i * 4]) * aspect, y: 1 - lm[i * 4 + 1] });
  if (v(11) < 0.4 || v(12) < 0.4) return null;
  const sh = [p(11), p(12)], hip = [p(23), p(24)], neck = mid(sh[0], sh[1]), low = mid(hip[0], hip[1]), T = Math.max(dist(neck, low), dist(sh[0], sh[1]) * 0.9); if (T < 0.04) return null;
  const nose = v(0) > 0.3 ? p(0) : { x: neck.x, y: neck.y + T * 0.45 }, ears = v(7) > 0.3 && v(8) > 0.3 ? Math.abs(p(7).x - p(8).x) / 2 : 0;
  const palm = (w, f) => { const a = p(w), b = p(f); return v(f) > 0.4 && dist(a, b) < T * 0.6 ? { x: a.x + (b.x - a.x) * 0.7, y: a.y + (b.y - a.y) * 0.7 } : a; };
  return { T, sh, hip, neck, low, nose, top: { x: nose.x, y: nose.y + T * 0.32 }, headR: clamp(ears * 1.15, T * 0.17, T * 0.3), elbow: [p(13), p(14)], hand: [palm(15, 19), palm(16, 20)], seen: [v(15) > 0.4, v(16) > 0.4] };
}

export const SIZE = 0.8; // Poof's height, in torso lengths
export const SPOTS = ['shoulder0', 'hip1', 'head', 'shoulder1', 'hip0']; // hiding places
// Where Poof's middle is for each seat.
export function anchor(seat, b) {
  const T = b.T, up = (p, k = 0.36) => ({ x: p.x, y: p.y + T * k }), i = seat.side ?? 0;
  if (seat.on === 'hand') return up(b.hand[i], 0.38);
  if (seat.on === 'arm') { const k = seat.k; return up(k < 0.35 ? mid(b.hand[i], b.elbow[i], k / 0.35) : k < 0.75 ? mid(b.elbow[i], b.sh[i], (k - 0.35) / 0.4) : mid(b.sh[i], b.top, (k - 0.75) / 0.25), mix(0.38, 0.32, k)); }
  if (seat.on === 'shoulder') { const p = up(b.sh[i], 0.36); p.x += (i ? 1 : -1) * T * 0.14; return p; }
  if (seat.on === 'cradle') return up(mid(b.hand[0], b.hand[1]), 0.3);
  if (seat.on === 'hide') { // behind the body; k: 0 = out of sight, 1 = peeking out
    if (seat.spot === 'head') return { x: b.nose.x, y: mix(b.nose.y - T * 0.1, b.top.y + T * 0.12, seat.k) };
    const j = +seat.spot.slice(-1), d = j ? 1 : -1, high = seat.spot.startsWith('s'), p = high ? b.sh[j] : b.hip[j]; return { x: p.x + d * T * mix(high ? -0.3 : -0.12, high ? 0.12 : 0.24, seat.k), y: p.y + T * (high ? -0.12 : 0.1) };
  }
  return up(b.top, 0.3); // the head
}

const FRUITS = ['berry', 'pear', 'melon', 'cherry', 'plum'];
export class GuestRules {
  // C = GUEST, d = byAges(GUEST_AGES, ...), n = 1 or 2 players
  constructor(C, d, n, { random = Math.random } = {}) {
    this.C = C; this.d = d; this.n = n; this.random = random; const two = n > 1 ? ['pass'] : [];
    this.plan = ['arrive', 'egg', 'walk', 'food', ...two, 'pet', 'hide', ...two, 'trick', 'sleep', 'gift'];
    this.step = -1; this.host = 0; this.stars = 0; this.done = false; this.events = []; this.gap = 0; this.age = 0;
    this.bodies = Array(n).fill(null); this.speed = [[0, 0], [0, 0]]; this.last = [null, null]; this.view = { x0: -0.85, x1: 0.85, y0: 0, y1: 1 };
    this.pos = { x: 0, y: 1.3 }; this.off = { x: 0, y: 0 }; this.seat = { on: 'free', x: 0, y: 1.3 }; this.T = 0.2; this.fruit = null; this.frights = 0; this.asleep = false; this._next();
  }
  get phase() { return this.plan[this.step] ?? 'done'; }
  get body() { return this.bodies[this.host]; }
  get progress() { return clamp((Math.max(0, this.step) + clamp(this.part, 0, 1)) / this.plan.length, 0, 1); }
  get late() { return this.t > this.C.helpSec; } // it takes long: things begin to happen by themselves
  say(type, more = {}) { this.events.push({ type, ...more }); }
  _next() {
    this.step++; this.t = 0; this.part = 0; this.count = 0; this.beat = 0; this.side ??= 0; this.gap = this.step > 1 ? this.C.gapSec : 0; const p = this.phase;
    if (p === 'done') { this.done = true; this.say('done'); return; }
    if (p === 'food' || p === 'trick') this.sit({ on: 'head' }); if (p === 'pet') this.sit({ on: 'shoulder', side: this.side });
    this.armed = false; this.helped = false; this.say('phase', { name: p });
  }
  // A new seat: he flies there from where he is, and is then held to it.
  sit(seat, fly = 0.7) { this.seat = seat; this.fly = this.flyT = fly; this.from = { ...this.pos }; }
  _place(dt) {
    const b = this.body, s = this.seat, to = s.on === 'free' ? s : b ? anchor(s, b) : null; this.fly = Math.max(0, this.fly - dt);
    if (!to) return; const k = this.flyT ? 1 - this.fly / this.flyT : 1, e = k * k * (3 - 2 * k), T = this.T;
    this.pos = { x: mix(this.from?.x ?? to.x, to.x, e), y: mix(this.from?.y ?? to.y, to.y, e) + (k < 1 ? Math.sin(k * Math.PI) * T * 0.35 : 0) };
    if (s.on !== 'free' && s.on !== 'hide') this.pos.y = Math.min(this.pos.y, this.view.y1 - T * SIZE * 0.52); // a tall player near the camera: he still stays in the picture
  }
  near(q, who = null) { // the nearest hand of anyone to a point → { who, side, d in torso lengths, speed }
    let best = null; this.bodies.forEach((b, i) => { if (!b || (who != null && who !== i)) return; [0, 1].forEach((h) => { if (!b.seen[h]) return; const d = dist(b.hand[h], q) / b.T; if (!best || d < best.d) best = { who: i, side: h, d, speed: this.speed[i][h] }; }); }); return best;
  }
  offered(i, high = -0.6) { const b = this.bodies[i]; if (!b) return null; const ok = [0, 1].filter((h) => b.seen[h] && b.hand[h].y > b.neck.y + high * b.T); return ok.length ? (ok.includes(this.side) ? this.side : ok[0]) : null; }

  // bodies[i] = places(...) or null; view = the part of the picture that is seen → events
  update(dt, bodies, view) {
    this.events = []; if (this.done) return this.events; this.age += dt; if (view) this.view = view; this.bodies = bodies;
    bodies.forEach((b, i) => {
      const l = this.last[i]; if (b && l && dt > 0) [0, 1].forEach((h) => { const mv = hyp((b.hand[h].x - b.neck.x) - (l.hand[h].x - l.neck.x), (b.hand[h].y - b.neck.y) - (l.hand[h].y - l.neck.y)) / b.T / dt; this.speed[i][h] += (Math.min(mv, 14) - this.speed[i][h]) * Math.min(1, dt / 0.1); }); this.last[i] = b;
    });
    if (!this.body && bodies.some(Boolean) && this.gone > 1.2) { this.host = bodies.findIndex(Boolean); this.sit({ ...this.seat }); } // his host left: he goes to who is here
    this.gone = this.body ? 0 : (this.gone ?? 0) + dt; const b = this.body; if (b) this.T += (b.T - this.T) * Math.min(1, dt * 4);
    if (this.gap > 0) { this.gap -= dt; this._place(dt); return this.events; }
    if (b || this.phase === 'arrive' || this.phase === 'gift') { this.t += dt; this[`_${this.phase}`](dt, b); if (this.late && !this.helped && !this.done) { this.helped = true; this.say('help', { name: this.phase }); } }
    this._place(dt); return this.events;
  }
  star(n = 1) { this.stars += n; }
  _arrive(dt, b) { // the egg floats in
    const k = Math.min(1, this.t / this.C.arriveSec), e = 1 - (1 - k) ** 2; this.part = k; const y = b ? Math.min(this.view.y1 - this.T * 0.6, b.top.y + b.T * 0.6) : 0.72;
    this.seat = { on: 'free', x: (b?.neck.x ?? 0) * e + Math.sin(this.t * 1.6) * 0.03, y: mix(this.view.y1 + 0.3, y, e) }; this.fly = 0; if (k >= 1) this._next();
  }
  _egg(dt, b) { // on a hand; the other hand close to it warms it faster
    const h = this.offered(this.host);
    if (this.seat.on !== 'hand') { if (h != null || this.late) { this.side = h ?? 0; this.sit({ on: 'hand', side: this.side }, 0.8); this.say('land'); } return; }
    const warm = dist(b.hand[1 - this.side], this.pos) / b.T < 0.95; this.warm = warm; if (this.fly > 0) return;
    if (h == null && !this.late) return; const was = this.part; this.part += dt / (warm ? this.d.warmSec : this.d.warmSec * 2.2); if (Math.floor(was * 4) < Math.floor(this.part * 4) && this.part < 1) this.say('crack');
    if (this.part >= 1) { this.star(3); this.say('hatch'); this._next(); this.gap = 2; }
  }
  _walk(dt, b) { // along the arm to the head; a steep arm is a slide
    const h = this.side, s = this.seat, drop = (b.sh[h].y - b.hand[h].y) / b.T, steep = drop > this.d.tilt && !this.late && (s.k ?? 0) < 0.75; if (s.on !== 'arm') this.sit({ on: 'arm', side: h, k: 0 }, 0.1);
    this.sliding = steep; if (steep && !this.wasSteep && this.t - (this.slipAt ?? -9) > 4) { this.slipAt = this.t; this.say('slip'); } this.wasSteep = steep;
    const k = clamp((this.seat.k ?? 0) + (steep ? -dt * 0.12 : dt / this.C.walkSec), 0, 1); this.seat.k = k; this.part = k; if (k >= 1) { this.sliding = false; this.star(2); this.say('top'); this._next(); this.gap = 2.2; }
  }
  _newFruit(b) {
    const n = this.count, d = n % 2 ? 1 : -1, sh = b.sh[d > 0 ? 1 : 0], a = 0.15 + this.random() * 0.9, r = b.T * (0.8 + this.random() * 0.25), V = this.view, m = b.T * 0.3; let x = sh.x + d * Math.cos(a) * r, y = sh.y + Math.sin(a) * r;
    x = clamp(x, V.x0 + m, V.x1 - m); y = clamp(y, V.y0 + m, V.y1 - m * 1.5); this.fruit = { kind: FRUITS[n % FRUITS.length], x: d * (V.x1 + 0.2), y: y + 0.1, to: { x, y }, held: null, t: 0, shy: this.random() < this.d.escape };
  }
  _food(dt, b) { // catch a fruit, bring it to him
    const f = this.fruit, N = Math.round(this.d.fruits); if (!f) { this.beat -= dt; if (this.beat <= 0) { this._newFruit(b); this.say('fruit'); } return; }
    f.t += dt;
    if (!f.held) {
      const slow = f.t > this.C.helpSec, near = this.near(f), to = slow && near ? this.bodies[near.who].hand[near.side] : f.to; f.x += (to.x - f.x) * Math.min(1, dt * 2.6); f.y += (to.y - f.y) * Math.min(1, dt * 2.6);
      if (f.t > 0.7 && near && near.d < 0.5) {
        if (f.shy) { f.shy = false; f.to = { x: clamp(2 * b.neck.x - f.to.x, this.view.x0 + b.T * 0.3, this.view.x1 - b.T * 0.3), y: f.to.y }; f.t = 0; this.say('dodge'); }
        else { f.held = { who: near.who, side: near.side }; f.t = 0; this.say('catch'); }
      } return;
    }
    const q = this.bodies[f.held.who]; if (q) { const h = q.hand[f.held.side]; f.x = h.x; f.y = h.y + q.T * 0.1; } this.hungry = dist(f, this.pos) / b.T < 1.2;
    if (dist(f, this.pos) / b.T < 0.75 || f.t > this.C.helpSec) { this.fruit = null; this.hungry = false; this.count++; this.part = this.count / N; this.star(2); this.say('eat', { n: this.count }); this.beat = 1.3; if (this.count >= N) this._next(); else this.sit(this.count % 2 ? { on: 'shoulder', side: this.count % 4 === 1 ? 0 : 1 } : { on: 'head' }); }
  }
  _pet(dt, b) { // slowly is lovely, suddenly is scary
    if (this.away > 0) { this.away -= dt; if (this.away <= 0) { this.sit({ on: 'shoulder', side: this.side }, 1); this.say('back'); } return; } if (this.fly > 0) return;
    const h = this.near(this.pos), close = h && h.d < 0.72; this.petting = !!close && h.speed < this.d.startle;
    if (h && h.d < 1 && h.speed > this.d.startle && this.frights < 4 && this.t > 1) { this.frights++; this.petting = false; this.away = 2.6; const d = this.pos.x > b.neck.x ? 1 : -1; this.sit({ on: 'free', x: d > 0 ? this.view.x1 - this.T * 0.15 : this.view.x0 + this.T * 0.15, y: mix(this.view.y0, this.view.y1, 0.52) }, 0.45); this.say('fright'); return; }
    this.part += dt / this.d.petSec * (this.petting ? (h.speed > 0.15 ? 1 : 0.35) : this.late ? 0.5 : 0); if (this.part >= 1) { this.petting = false; this.star(4); this.say('love'); this._next(); }
  }
  _hide(dt, b) { // he peeks from behind the player; a hand near him finds him
    const N = Math.round(this.d.hides), s = this.seat;
    if (this.beat > 0) { this.beat -= dt; return; }
    if (s.on !== 'hide') { this.spot = (this.spot ?? Math.floor(this.random() * SPOTS.length)) + 1 + Math.floor(this.random() * 3); this.sit({ on: 'hide', spot: SPOTS[this.spot % SPOTS.length], k: 0 }, 0.5); this.hideT = 0; this.say('hide'); return; }
    this.hideT += dt; const T = this.hideT, wave = Math.max(0, Math.sin((T - 0.8) * 2.1)); s.k = T > this.C.helpSec * 0.6 ? 1 : wave * 0.9; const near = this.near(this.pos, this.host);
    if ((T > 1.2 && near && near.d < this.d.find) || T > this.C.helpSec) { this.count++; this.part = this.count / N; this.star(2); this.say('found'); this.sit({ on: 'head' }, 0.5); this.beat = 2; if (this.count >= N) this._next(); }
  }
  _trick(dt, b) { // both hands up: he flies a loop around the player
    const N = Math.round(this.d.tricks);
    if (this.loop > 0) { this.loop -= dt; const k = 1 - Math.max(0, this.loop) / this.C.loopSec, a = Math.PI / 2 + k * Math.PI * 2 * (this.count % 2 ? 1 : -1), r = Math.sin(k * Math.PI) * 0.35 + 1; this.seat = { on: 'free', x: b.neck.x + Math.cos(a) * b.T * 1.15 * r, y: b.neck.y + Math.sin(a) * b.T * r }; this.fly = Math.min(this.fly, 0.15); if (this.loop <= 0) { this.count++; this.part = this.count / N; this.star(2); this.say('landed', { n: this.count }); this.sit({ on: 'head' }, 0.4); this.wait = 0; if (this.count >= N) this._next(); } return; }
    this.wait = (this.wait ?? 0) + dt; const up = b.seen[0] && b.seen[1] && Math.min(b.hand[0].y, b.hand[1].y) > b.nose.y; if (!up) this.armed = true;
    if (((up && this.armed) || this.wait > this.C.helpSec) && this.fly <= 0) { this.armed = false; this.sit(this.seat, 0.3); this.loop = this.C.loopSec; this.say('loop'); }
  }
  _pass(dt) { // two players: from hand to hand
    const other = 1 - this.host, h = this.offered(other, -0.3); if (!this.bodies[other]) { if (this.t > 4) this._next(); return; }
    if (this.count) { this.beat -= dt; if (this.beat <= 0) { this.star(3); this._next(); } return; }
    if ((h != null && this.t > 0.6) || this.late) { this.host = other; this.side = h ?? 0; this.sit({ on: 'hand', side: this.side }, 1); this.count = 1; this.part = 0.6; this.beat = 1.8; this.say('passed'); }
  }
  _sleep(dt, b) { // held in both hands and rocked gently
    const both = b.seen[0] && b.seen[1] && dist(b.hand[0], b.hand[1]) / b.T < 1.05 && Math.min(b.hand[0].y, b.hand[1].y) > b.low.y - b.T * 0.15 && Math.max(b.hand[0].y, b.hand[1].y) < b.nose.y, want = both ? 'cradle' : this.seat.on === 'cradle' && (this.loose = (this.loose ?? 0) + dt) < 0.6 ? 'cradle' : 'shoulder';
    if (both) this.loose = 0; if (this.seat.on !== want) this.sit({ on: want, side: this.side }, 0.6); const v = (this.speed[this.host][0] + this.speed[this.host][1]) / 2; this.rocking = both && v < this.d.startle * 0.7;
    if (both && v > this.d.startle && this.t - (this.wokeAt ?? -9) > 3) { this.wokeAt = this.t; this.part = Math.max(0, this.part - 0.15); this.say('woke'); }
    this.part += dt / this.d.rockSec * (this.rocking ? (v > 0.12 ? 1 : 0.5) : this.late ? 0.6 : 0); if (this.part >= 1) { this.rocking = false; this.asleep = true; this.star(5); this.say('asleep'); this._next(); }
  }
  _gift(dt) { this.part = Math.min(1, this.t / this.C.giftSec); if (this.t >= this.C.giftSec) this._next(); }
  // After the end he sits on his host's shoulder (the title is above the head).
  rest(dt, bodies) { this.bodies = bodies; if (!this.body && bodies.some(Boolean)) this.host = bodies.findIndex(Boolean); const b = this.body; if (b) this.T += (b.T - this.T) * Math.min(1, dt * 4); this.asleep = false; if (this.seat.on !== 'shoulder') this.sit({ on: 'shoulder', side: 1 }, 1); this._place(dt); }
}
