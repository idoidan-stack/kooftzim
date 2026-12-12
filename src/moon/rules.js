// The rules of Moon Guards, without any drawing or sound (so they can be tested alone).
//
// Three stages: dream bubbles (touch), meteors (be where they arrive), storm clouds (a wide,
// quick swipe). Nothing is lost: a meteor that gets through only wakes the moon for a moment.
// Everything happens on a flat plane in front of the players, in meters: x = right, y = up.
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// Distance from a point to a line segment.
export function segDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy, k = l ? clamp01(((px - x1) * dx + (py - y1) * dy) / l) : 0;
  return Math.hypot(px - x1 - dx * k, py - y1 - dy * k);
}

export class MoonRules {
  // homes = [{ x, sh: shoulder height, arm: arm length, hip: hip height }], one per player
  constructor(C, d, homes, random = Math.random) {
    this.C = C; this.d = d; this.homes = homes; this.random = random;
    this.items = []; this.stars = 0; this.woke = 0; this.id = 0; this.turn = 0; this.time = 0;
    this.total = C.stageSec.reduce((a, b) => a + b, 0) + C.introSec * C.stageSec.length;
    this.stage = -1; this.intro = 0; this.t = 0; this.next = 0; this.done = false;
  }
  get name() { return ['bubbles', 'meteors', 'storm'][this.stage] ?? 'end'; }
  _r(a, b) { return a + (b - a) * this.random(); }
  _home(active) { const on = this.homes.filter((h, i) => active[i]); this.turn++; return (on.length ? on : this.homes)[this.turn % (on.length || this.homes.length)]; }
  _add(item, ev) { item.id = ++this.id; item.age = 0; this.items.push(item); ev.push({ type: 'new', item }); return item; }
  _free(x, y, d) { return this.items.every((o) => o.over || Math.hypot(o.x - x, o.y - y) > d); }

  // A place this player can reach: a circle around the shoulders, sometimes low beside the legs.
  _spot(h, far = 0.95) {
    for (let k = 0; k < 14; k++) {
      const low = this.random() < 0.22, side = this.random() < 0.5 ? -1 : 1;
      const a = this._r(0.25, 1.75) * side, r = h.arm * this._r(0.8, far) + 0.16;
      const x = h.x + (low ? side * this._r(h.arm + 0.12, h.arm + 0.3) : Math.sin(a) * r), y = low ? h.hip * this._r(0.8, 1.05) : h.sh + Math.cos(a) * r;
      if (this._free(x, y, 0.4)) return { x, y };
    }
    return null;
  }

  _spawn(ev, active) {
    const { d, C } = this, left = C.stageSec[this.stage] - this.t;
    if (this.stage === 0) {
      if (left < 2.5 || this.items.filter((o) => o.kind === 'bubble' && !o.over).length >= Math.round(d.bubbleMax) * (active.filter(Boolean).length > 1 ? 1.5 : 1)) { this.next = 0.3; return; }
      const h = this._home(active), p = this._spot(h), grumpy = this.random() < d.grumpy && !this.items.some((o) => o.kind === 'grumpy' && !o.over);
      if (p) this._add({ kind: grumpy ? 'grumpy' : 'bubble', ...p, r: grumpy ? 0.2 : 0.17, life: grumpy ? 4.5 : d.bubbleLife, look: Math.floor(this.random() * 4) }, ev);
      this.next = d.bubbleEvery / (active.filter(Boolean).length > 1 ? 1.5 : 1);
    } else if (this.stage === 1) {
      if (left < d.meteorFlight + 1) { this.next = 9; return; }
      const big = C.bigAt[this.bigs] != null && this.t >= C.bigAt[this.bigs] * C.stageSec[1], two = active.filter(Boolean).length > 1;
      const h = this._home(active); let p = this._spot(h, 1.05);
      if (big) { this.bigs++; p = two ? { x: (this.homes[0].x + this.homes[1].x) / 2, y: Math.min(this.homes[0].sh, this.homes[1].sh) + 0.12 } : { x: h.x, y: h.sh + h.arm * 0.75 }; }
      if (p) this._add({ kind: 'meteor', ...p, big, team: big && two, r: big ? 0.42 : 0.2, flight: d.meteorFlight * (big ? 1.35 : 1), life: 99, from: this.random() < 0.5 ? -1 : 1 }, ev);
      this.next = d.meteorEvery * (big ? 1.5 : 1) / (two ? 1.4 : 1);
    } else {
      if (left < 3) { this.next = 9; return; }
      const h = this._home(active), dir = this.random() < 0.5 ? -1 : 1, y = h.sh + this._r(-0.25, 0.5) * h.arm;
      this._add({ kind: 'storm', x: h.x - dir * 1.5, y, vx: dir * C.swipeSpeed, r: 0.27, life: 7.5, look: Math.floor(this.random() * 3) }, ev);
      this.next = d.stormEvery / (active.filter(Boolean).length > 1 ? 1.5 : 1);
    }
  }

  // bodies = per player { hands: [{ x, y, px, py, v }], parts: [[x1, y1, x2, y2, radius]] } or null
  update(dt, bodies, { hit = false } = {}) {
    const ev = [], { C, d } = this;
    if (this.done) return ev;
    this.time += dt;
    const active = bodies.map(Boolean);
    if (this.stage < 0 || (this.t >= C.stageSec[this.stage] && !this.items.some((o) => !o.over))) {
      if (this.stage >= C.stageSec.length - 1) { this.done = true; ev.push({ type: 'done' }); return ev; }
      this.stage++; this.intro = C.introSec; this.t = 0; this.next = 0; this.bigs = 0; ev.push({ type: 'stage', stage: this.stage });
    }
    if (this.intro > 0) { this.intro -= dt; return ev; }
    this.t += dt; this.next -= dt;
    if (this.next <= 0 && this.t < C.stageSec[this.stage]) this._spawn(ev, active);

    const win = (o, hand = null) => { o.over = 'hit'; o.end = 0; this.stars += o.big ? C.bigStars : 1; ev.push({ type: 'hit', item: o, hand }); };
    for (const o of this.items) {
      o.age += dt;
      if (o.over) { o.end += dt; continue; }
      if (o.vx) o.x += o.vx * dt;
      if (hit && o.kind !== 'grumpy' && (o.kind !== 'meteor' || o.age > o.flight - 0.1)) { win(o); if (o.kind !== 'meteor') hit = false; continue; }
      if (o.kind === 'meteor') { this._meteor(o, bodies, win, ev); continue; }
      for (const b of bodies) for (const h of b?.hands ?? []) {
        if (o.over || o.age < 0.35) continue; // it needs a moment to appear
        const dist = segDist(o.x, o.y, h.px, h.py, h.x, h.y);
        if (o.kind === 'storm') {
          if (dist < o.r + d.reach + 0.06) { if (h.v >= d.swipe) { o.cut = Math.atan2(h.y - h.py, h.x - h.px); win(o, h); } else o.wobble = 0.4; }
        } else if (dist < o.r + d.reach) {
          if (o.kind === 'bubble') win(o, h);
          else { o.over = 'woke'; o.end = 0; this.woke++; ev.push({ type: 'grumpy', item: o }); }
        }
      }
      if (o.wobble > 0) o.wobble -= dt;
      if (!o.over && o.age > o.life) { o.over = 'gone'; o.end = 0; }
    }
    this.items = this.items.filter((o) => !o.over || o.end < 1.4);
    return ev;
  }

  _meteor(o, bodies, win, ev) {
    const w = this.C.blockWindow * (o.big ? 1.8 : 1);
    if (o.age < o.flight - w) return;
    const near = o.r + this.d.reach;
    if (o.big) { // two hands: both hands of one player, or one hand of each
      const hands = bodies.map((b) => (b?.hands ?? []).filter((h) => segDist(o.x, o.y, h.px, h.py, h.x, h.y) < near + 0.12).length);
      o.touch = o.team ? hands.filter((n) => n > 0).length : Math.max(...hands);
      if (o.touch >= 2) { win(o); return; }
    } else if (bodies.some((b) => b && (b.hands.some((h) => segDist(o.x, o.y, h.px, h.py, h.x, h.y) < near) || b.parts.some(([x1, y1, x2, y2, r]) => segDist(o.x, o.y, x1, y1, x2, y2) < near * 0.8 + r)))) { win(o); return; }
    if (o.age > o.flight + w) { o.over = 'through'; o.end = 0; this.woke++; ev.push({ type: 'through', item: o }); }
  }
}
