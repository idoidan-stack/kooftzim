// The snowball fight: who peeks out, where a ball flies, what comes back at us.
// No drawing or sound, so it can be tested alone. Nobody loses anything: a snowball in the
// face is funny, and the snow friends like it just as much. Meters and seconds.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Places behind the snow walls: [x, distance]. Two players: the left half is the second one's in the duel.
export const SPOTS = [-3.3, -1.9, -0.55, 0.55, 1.9, 3.3].flatMap((x, i) => (i % 2 ? [[x, 5.4], [x * 1.25, 8.2]] : [[x, 5.4], [x * 1.12, 6.8]]));

export class SnowRules {
  constructor(C, d, players, random = Math.random) {
    this.C = C; this.d = d; this.n = players; this.random = random; this.time = 0; this.stars = 0; this.done = false; this.id = 0; this.hits = 0;
    this.stages = players > 1 ? ['field', 'duel', 'giant'] : ['field', 'field', 'giant']; this.stage = -1; this.name = ''; this.t = 0; this.intro = 0;
    this.players = Array.from({ length: players }, () => ({ x: 0, home: 0, balls: C.balls, fill: 0, snowy: 0, duck: false, aim: null, score: 0, hits: 0 }));
    this.targets = []; this.shots = []; this.coming = []; this.nextPop = 0; this.nextCool = 0; this.giant = null; this.total = C.fieldSec + C.duelSec + C.giantMax * 0.6 + 3 * C.stageIntro; this.spent = 0;
  }
  get progress() { return clamp((this.spent + (this.name === 'giant' ? (1 - this.giant.left / this.giant.need) * this.C.giantMax * 0.6 : Math.min(this.t, this.len))) / this.total, 0, 1); }
  get len() { return this.name === 'field' && this.stage === 0 ? this.C.fieldSec : this.C.duelSec; }
  _stage(ev) {
    if (this.stage >= 0) this.spent += (this.name === 'giant' ? 0 : this.len) + this.C.stageIntro;
    if (this.name === 'duel') { const [a, b] = this.players.map((p) => p.score); ev.push({ type: 'duel', winner: Math.abs(a - b) < 2 ? null : a > b ? 0 : 1 }); }
    this.stage++; this.name = this.stages[this.stage]; this.t = 0; this.intro = this.C.stageIntro; this.nextPop = 0; this.nextCool = this.d.coolEvery * 0.8; for (const q of this.targets) if (!q.over) { q.over = 'down'; q.end = 0; } this.coming = [];
    if (this.name === 'giant') { const need = Math.round(this.d.giant * (this.n > 1 ? 1.7 : 1)); this.giant = { need, left: need, x: 0, hurt: 0, part: 0 }; }
    ev.push({ type: 'stage', name: this.name, stage: this.stage });
  }
  // inputs per player: { x (m from the middle, + = right), home, throws (new ones), duck } or null
  update(dt, inputs) {
    const ev = [], { C, d } = this; if (this.done) return ev; this.time += dt; if (this.stage < 0) this._stage(ev);
    this.players.forEach((p, i) => {
      const q = inputs[i]; p.snowy = Math.max(0, p.snowy - dt); if (!q) { p.aim = null; return; } p.x = q.x; p.home = q.home ?? 0;
      const low = q.duck && !p.duck; p.duck = q.duck; if (low && p.balls < C.balls) { p.balls = C.balls; ev.push({ type: 'scoop', who: i }); }
      p.fill = p.balls < C.balls ? p.fill + dt : 0; if (p.fill > C.refill) { p.fill = 0; p.balls++; }
      p.aim = this._aim(i); for (let k = 0; k < (q.throws ?? 0); k++) this._throw(i, ev);
    });
    this._shots(dt, ev);
    if (this.intro > 0) { this.intro -= dt; this._age(dt); return ev; }
    this.t += dt; if (this.name === 'giant') this._giant(dt, inputs, ev); else this._field(dt, inputs, ev);
    this._age(dt); this._coming(dt, inputs, ev); return ev;
  }
  _age(dt) { for (const q of this.targets) { q.age += dt; if (q.over) q.end += dt; else if (q.age > q.life && !q.shot) { q.over = 'down'; q.end = 0; } } this.targets = this.targets.filter((q) => !q.over || q.end < 0.9); }
  // Everybody throws to where they stand: the snow friend most in front of them.
  _aim(i) {
    if (this.name === 'giant') return this.giant; const p = this.players[i], way = p.home + (p.x - p.home) * 2.6; let best = null, score = 1e9;
    for (const q of this.targets) { if (q.over || q.age < 0.25 || q.shot || (q.who != null && q.who !== i)) continue; const s = Math.abs(q.x - way) + q.z * 0.12; if (s < score) { score = s; best = q; } } return best;
  }
  _throw(i, ev) {
    const p = this.players[i], C = this.C; if (!p.balls) { ev.push({ type: 'empty', who: i }); return; } p.balls--; p.fill = 0; const to = this._aim(i);
    if (to && to !== this.giant) to.shot = true; this.shots.push({ who: i, to, x0: p.x, x: to ? to.x : p.home + (p.x - p.home) * 2.6, z: to ? to.z ?? 6.6 : 7, t: 0, dur: C.shotSec, id: ++this.id }); p.aim = this._aim(i); ev.push({ type: 'throw', who: i });
  }
  _shots(dt, ev) {
    for (const s of this.shots) {
      s.t += dt; if (s.t < s.dur) continue; s.landed = true; const p = this.players[s.who], q = s.to;
      if (q && q === this.giant) { if (this.name === 'giant' && q.left > 0 && this.intro <= 0) { q.left--; q.hurt = 1; this.hits++; p.hits++; this.stars++; const part = Math.floor((1 - q.left / q.need) * 4); ev.push({ type: 'hit', who: s.who, giant: true, x: s.x, part: part > q.part ? part : null }); q.part = part; } }
      else if (q && !q.over) { q.over = 'hit'; q.end = 0; this.hits++; p.hits++; p.score += this.name === 'duel' ? 1 : 0; this.stars++; ev.push({ type: 'hit', who: s.who, item: q }); }
      else ev.push({ type: 'plain', who: s.who, x: s.x, z: s.z });
    }
    this.shots = this.shots.filter((s) => !s.landed);
  }
  _field(dt, inputs, ev) {
    const { d } = this, duel = this.name === 'duel', up = this.targets.filter((q) => !q.over), max = d.popMax + (this.n > 1 ? 3 : 0); this.nextPop -= dt;
    if (this.nextPop <= 0 && up.length < max && this.t < this.len - 1.5) {
      const who = duel ? (up.filter((q) => q.who === 0).length <= up.filter((q) => q.who === 1).length ? 0 : 1) : null;
      const free = SPOTS.filter(([x, z]) => !this.targets.some((q) => Math.abs(q.x - x) < 0.5 && q.z === z) && (who == null || (who ? x < 0 : x > 0))); // everybody has an own half in the duel
      if (free.length) { const [x, z] = free[(this.random() * free.length) | 0]; const q = { id: ++this.id, x, z, age: 0, life: d.popLife * (duel ? 1.2 : 1), who, look: (this.random() * 4) | 0, over: null, end: 0 }; this.targets.push(q); ev.push({ type: 'pop', item: q }); }
      this.nextPop = d.popEvery / (this.n > 1 ? 2.4 : 1) * (0.8 + this.random() * 0.4);
    }
    if (!duel) this._cool(dt, inputs, ev, up.length ? up[(this.random() * up.length) | 0] : null);
    if (this.t > this.len && !this.shots.length) this._stage(ev);
  }
  _cool(dt, inputs, ev, from) { // a soft snowball comes back, at the place where somebody stands now
    this.nextCool -= dt; if (this.nextCool > 0 || !from) return; const on = inputs.map((q, i) => (q ? i : -1)).filter((i) => i >= 0); if (!on.length) return;
    const who = on[(this.random() * on.length) | 0], p = this.players[who], b = { id: ++this.id, who, x: p.x, from: from.x, z: from.z ?? 6.6, t: 0, dur: this.d.flight, over: null, big: from === this.giant }; this.coming.push(b); this.nextCool = this.d.coolEvery * (0.8 + this.random() * 0.4); ev.push({ type: 'coming', item: b });
  }
  _coming(dt, inputs, ev) {
    for (const b of this.coming) {
      b.t += dt; if (b.over || b.t < b.dur) continue; const p = this.players[b.who], q = inputs[b.who];
      const safe = !q || p.duck || Math.abs(p.x - b.x) > this.d.dodge; b.over = safe ? 'miss' : 'splat'; if (safe) { if (q) { this.stars += 2; ev.push({ type: 'dodge', who: b.who, item: b }); } } else { p.snowy = 2.2; ev.push({ type: 'splat', who: b.who, item: b }); }
    }
    this.coming = this.coming.filter((b) => b.t < b.dur + 0.5);
  }
  _giant(dt, inputs, ev) {
    const g = this.giant; g.hurt = Math.max(0, g.hurt - dt * 3); g.x = Math.sin(this.t * 0.5) * 0.9; this._cool(dt, inputs, ev, g);
    g.melt = (g.melt ?? 0) + (this.t > this.C.giantMax * 0.6 ? dt : 0); if (g.melt > 0.8) { g.melt = 0; g.left = Math.max(0, g.left - 1); } // later on the sun helps
    if (this.t > this.C.giantMax) g.left = 0; if (g.left <= 0) { this.done = true; this.stars += 5; ev.push({ type: 'done' }); }
  }
}
