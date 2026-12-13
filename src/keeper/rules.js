// The goalkeeper game: who kicks, where the ball goes, and whether somebody's hand (or foot, or
// nose) was there. Also finds a real kick in the camera pictures. No drawing or sound, so it can
// be tested alone. A ball in the net is fun too: nothing is ever taken away. Meters and seconds.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const SIZE = { ball: 0.15, giant: 0.34, curve: 0.15, melon: 0.19, gold: 0.15 }; // ball radius
const TRICKS = ['giant', 'curve', 'melon', 'gold', 'curve', 'giant', 'melon'], DUEL = ['ball', 'melon', 'ball', 'giant', 'gold'], STORM = ['ball', 'ball', 'melon', 'ball', 'giant', 'ball', 'gold'];
export const PAIR_HOME = 0.85; // where two keepers stand in the goal

// A kick: one foot clearly higher than the other. Tells to which side the leg went (−1 … 1, as
// the player sees the screen) and how high (0 … 1). Distances are in torso lengths.
export class KickSense {
  constructor(need) { this.need = need; this.reset(); }
  reset() { this.base = null; this.up = null; this.wait = false; this.now = 0; this.t = 0; }
  // lm = 33 landmarks or null, aspect = picture width / height, t = ms → null or { side, high }
  push(lm, aspect, t) {
    const v = (i) => lm[i * 4 + 3], X = (i) => lm[i * 4], Y = (i) => lm[i * 4 + 1], dt = (t - this.t) / 1000; this.t = t;
    if (!lm || [11, 12, 23, 24].some((i) => v(i) < 0.5)) { this.up = null; return null; }
    const torso = Math.max(0.03, (Y(23) + Y(24) - Y(11) - Y(12)) / 2), feet = v(27) > 0.35 && v(28) > 0.35, [a, b] = feet ? [27, 28] : [25, 26]; if (!feet && (v(25) < 0.4 || v(26) < 0.4)) { this.up = null; return null; }
    const raw = (Y(b) - Y(a)) / torso * (feet ? 1 : 1.7); if (this.base == null || this.feet !== feet || dt > 0.8) { this.base = this.feet === feet && this.base != null ? this.base : clamp(raw, -0.15, 0.15); this.feet = feet; this.up = null; } // + = the left leg is up
    const d = raw - this.base, k = d > 0 ? 0 : 1, h = Math.abs(d); this.now = h; if (h < this.need * 0.6) this.base += (raw - this.base) * Math.min(1, Math.max(0, dt) / 1.5);
    if (this.wait) { if (h < this.need * 0.55) this.wait = false; return null; }
    if (h > this.need && (!this.up || this.up.k === k)) {
      const side = -((X(k ? b : a) - X(k ? 24 : 23)) * aspect) / torso; this.up ??= { k, top: 0, side: 0, at: t }; if (h > this.up.top) { this.up.top = h; this.up.side = side; } if (t - this.up.at < 190 && h > this.up.top - 0.08) return null;
    } else if (!this.up) return null;
    const u = this.up; this.up = null; this.wait = true; return { side: clamp(u.side / 0.42, -1, 1), high: clamp((u.top - this.need) / 0.6, 0, 1) };
  }
}

export class KeeperRules {
  // levels: the age settings of each player
  constructor(C, levels, random = Math.random) {
    this.C = C; this.levels = levels; this.n = levels.length; this.random = random; this.time = 0; this.stars = 0; this.saves = 0; this.done = false; this.id = 0;
    this.stages = this.n > 1 ? ['duel', 'duel', 'storm'] : ['warm', 'tricks', 'storm']; this.stage = -1; this.name = ''; this.t = 0; this.intro = 0; this.balls = []; this.keepers = [0]; this.kicker = null;
    this.players = levels.map(() => ({ saves: 0, goals: 0, row: 0 })); this.phase = 'ready'; this.p = 0; this.shot = 0; this.next = null; this.spent = 0; this.last = 0;
  }
  get shots() { return this.name === 'duel' ? this.C.duelShots : this.C.shots; }
  get progress() { const part = this.name === 'storm' ? this.t / this.C.stormSec : this.shot / this.shots; return clamp((this.stage + clamp(part, 0, 1)) / this.stages.length, 0, 1); }
  _stage(ev) {
    this.stage++; if (this.stage >= this.stages.length) { this.done = true; ev.push({ type: 'done' }); return; }
    this.name = this.stages[this.stage]; this.t = 0; this.intro = this.C.stageIntro; this.shot = 0; this.phase = 'ready'; this.p = 0; this.next = null; this.every = 0.4;
    const duel = this.name === 'duel'; this.kicker = duel ? (this.stage ? 0 : 1) : null; this.keepers = duel ? [this.stage ? 1 : 0] : this.players.map((_, i) => i); // first the second player kicks, then they change places
    ev.push({ type: 'stage', name: this.name, stage: this.stage, keeper: this.keepers[0], kicker: this.kicker });
  }
  home(i) { return this.name === 'storm' && this.n > 1 ? (i ? -PAIR_HOME : PAIR_HOME) : 0; }
  // inputs per player: { h (body height, m), parts [[x, y] …] (hands first: left, right), kick } or null
  update(dt, inputs) {
    const ev = [], C = this.C; if (this.done) return ev; this.time += dt; if (this.stage < 0) this._stage(ev);
    this._fly(dt, inputs, ev); if (this.intro > 0) { this.intro -= dt; return ev; } this.t += dt;
    if (this.name === 'storm') {
      this.every -= dt; const on = this.keepers.filter((i) => inputs[i]); if (this.every <= 0 && this.t < C.stormSec && on.length) { const who = on[this.last++ % on.length]; this._octopus(who, STORM[this.shot++ % STORM.length], inputs, ev); this.every = Math.min(...this.levels.map((l) => l.stormEvery)) / (on.length > 1 ? 1.5 : 1) * (0.85 + this.random() * 0.3); }
      if (this.t > C.stormSec && !this.balls.length) this._stage(ev); return ev;
    }
    this.p += dt; const go = (phase) => { this.phase = phase; this.p = 0; };
    if (this.phase === 'ready') { if (!this.next) { const kinds = this.name === 'duel' ? DUEL : this.name === 'tricks' ? TRICKS : ['ball']; this.next = kinds[this.shot % kinds.length]; ev.push({ type: 'next', kind: this.next, shot: this.shot }); } if (this.p > C.readySec) { go('wait'); this.told = false; ev.push({ type: 'whistle', kicker: this.kicker }); } }
    else if (this.phase === 'wait') {
      const keeper = this.keepers[0];
      if (this.kicker == null) { if (this.p > C.windSec && inputs[keeper]) { this._octopus(keeper, this.next, inputs, ev); go('fly'); } }
      else {
        const k = inputs[this.kicker]?.kick; if (!this.told && this.p > C.remindSec) { this.told = true; ev.push({ type: 'remind' }); }
        if ((k || this.p > C.waitSec) && inputs[keeper]) { const s = k ?? { side: this.random() * 2 - 1, high: this.random() }, L = this.levels[keeper], side = Math.abs(s.side) < 0.12 ? (this.random() - 0.5) * 0.6 : s.side; this._launch(keeper, this.next, side * L.wide, 0.2 + s.high * 0.85, inputs, ev, this.kicker, !k); go('fly'); }
      }
    }
    else if (this.phase === 'fly') { if (this.balls.every((b) => b.over)) go('after'); }
    else if (this.p > C.afterSec) { this.shot++; this.next = null; go('ready'); if (this.shot >= this.shots) { if (this.name === 'duel' && this.stage === 1) { const [a, b] = this.players.map((q) => q.saves + q.goals); ev.push({ type: 'duel', winner: a === b ? null : a > b ? 0 : 1 }); } this._stage(ev); } }
    return ev;
  }
  _octopus(who, kind, inputs, ev) { // never twice in a row to the same place
    const L = this.levels[who]; let s = 0; for (let i = 0; i < 5; i++) { s = this.random() * 2 - 1; s = Math.sign(s) * (0.3 + 0.7 * Math.abs(s)); if (Math.abs(s - (this.was ?? 9)) > 0.5) break; } this.was = s; const wide = this.n > 1 ? Math.min(L.wide, 0.8) : L.wide;
    this._launch(who, kind, this.home(who) + s * wide, 0.22 + this.random() * 0.85, inputs, ev, null, false);
  }
  _launch(who, kind, x, high, inputs, ev, by, auto) { // high: 0 = the grass, 1 = the top of the head
    const L = this.levels[who], h = inputs[who].h, r = SIZE[kind], big = kind === 'giant', b = { id: ++this.id, who, by, kind, r, x: big ? x * 0.7 : x, y: Math.max(r + 0.03, (big ? 0.55 : high) * h), bend: kind === 'curve' ? (x > 0 ? -1 : 1) * (1.3 + this.random() * 0.5) : 0, t: 0, dur: L.flight * (big ? 1.3 : 1) * (by != null ? 0.92 : 1), ring: L.ring, over: null, end: 0, near: 9, leg: (this.random() * 4) | 0 };
    this.balls.push(b); ev.push({ type: 'kick', item: b, auto });
  }
  _fly(dt, inputs, ev) {
    const C = this.C;
    for (const b of this.balls) {
      b.t += dt; if (b.over) { b.end += dt; continue; } const left = b.dur - b.t; if (left > C.early) continue;
      // anybody in the goal may stop it, with anything; the hands reach a little further
      for (const i of this.keepers) { const q = inputs[i]; if (!q) continue; const L = this.levels[i]; q.parts.forEach(([x, y], k) => { const gap = Math.hypot(x - b.x, y - b.y) - b.r - (k < 2 ? L.reach : L.reach * 0.35); if (gap < b.near) { b.near = gap; b.by2 = i; b.hand = k; } }); }
      if (left > 0) continue; // the answer comes when the ball is here
      if (b.near <= 0) {
        const p = this.players[b.by2], q = inputs[b.by2]?.parts, both = q && [0, 1].every((k) => Math.hypot(q[k][0] - b.x, q[k][1] - b.y) < b.r + this.levels[b.by2].reach + 0.12); b.over = both && b.kind !== 'melon' ? 'catch' : 'save'; p.saves++; p.row++; this.saves++; const stars = (both ? 3 : 2) + (b.kind === 'gold' ? 3 : 0); this.stars += stars; ev.push({ type: 'save', who: b.by2, item: b, both, stars, row: p.row });
      } else if (left < -C.late) { b.over = 'goal'; this.keepers.forEach((i) => { this.players[i].row = 0; }); if (b.by != null) { this.players[b.by].goals++; this.stars += 2; } ev.push({ type: 'goal', who: b.by, keeper: b.who, item: b }); }
    }
    this.balls = this.balls.filter((b) => !b.over || b.end < 1.3);
  }
}
