// The Crazy Kitchen: what falls, what was caught, how much was stirred, when the pancakes flip.
// No drawing or sound, so it can be tested alone. x and y in meters.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const FOOD = [ // what goes in a soup, and the color it gives
  ['🥕', '#ff9a3c'], ['🍅', '#f2553d'], ['🥔', '#e2bd7a'], ['🥦', '#62b55a'], ['🌽', '#ffd447'], ['🍄', '#c98d6a'], ['🍆', '#8a5bb8'], ['🧀', '#ffcf4d'],
];
// Strange things fall too. They are never a mistake: they decide how the dragon reacts.
export const ODD = { fire: ['🌶️', '#e8342a'], tears: ['🧅', '#d9b3e0'], hiccup: ['🧦', '#5f8fd0'], cold: ['🍦', '#bfe6ff'] };

export class KitchenRules {
  constructor(C, d, players, random = Math.random) {
    this.C = C; this.d = d; this.n = players; this.random = random;
    this.need = Math.round(d.need); const both = (name) => Array(players).fill(name);
    this.stages = players > 1 ? [['catch', 'stir'], ['stir', 'catch'], both('season'), both('flip')] : [['catch'], ['stir'], ['season'], ['flip']];
    if (players > 1) this.need = Math.ceil(this.need * 0.6); // each cook catches a part
    const odd = Object.keys(ODD); this.theme = odd[(random() * odd.length) | 0]; // tonight's surprise
    this.homes = players > 1 ? [0.75, -0.75] : [0];
    this.stage = 0; this.stars = 0; this.pot = []; this.odd = {}; this.flips = 0; this.done = false; this.id = 0; this._start();
  }
  get roles() { return this.stages[Math.min(this.stage, this.stages.length - 1)]; }
  get name() { const r = this.roles; return r.includes('catch') ? (this.n > 1 ? 'cook' : 'catch') : r[0]; }
  get progress() { return clamp((this.stage + (this.intro > 0 ? 0 : this.part)) / this.stages.length, 0, 1); }
  _start() { this.intro = this.C.introSec; this.t = 0; this.items = []; this.next = 0.2; this.caught = 0; this.turned = 0; this.shaken = 0; this.part = 0; this.cakes = this.homes.map(() => null); this.cake = 0; this.lastX = 0; this.acting = this.roles; }
  // inputs per player: { x, turns, shakes, jumps } (what was added since the last frame), or null
  // when nobody is there. rim = the height of each pot. → what happened
  update(dt, inputs, rim = [0.9, 0.9]) {
    const ev = []; if (this.done) return ev;
    if (this.intro > 0) { if (this.intro === this.C.introSec) ev.push({ type: 'stage', stage: this.stage, name: this.name }); this.intro -= dt; return ev; }
    this.t += dt; const { C, d } = this, here = inputs.map((q, i) => (q ? i : -1)).filter((i) => i >= 0);
    let roles = this.roles; if (here.length === 1 && this.n > 1 && roles.includes('catch')) roles = roles.map((_, i) => (i === here[0] ? 'catch' : 'stir')); // one of two left: the other catches
    this.acting = roles; let over = false;
    if (roles.includes('catch')) over = this._catch(dt, roles.indexOf('catch'), inputs, rim, ev);
    roles.forEach((r, i) => { const q = inputs[i]; if (!q) return; if (r === 'stir') this._stir(q.turns, ev, i); else if (r === 'season') this._season(q.shakes, ev, i); });
    if (roles[0] === 'stir' && !roles.includes('catch')) { this.part = Math.min(1, this.turned / d.turns); over = this.turned >= d.turns || this.t > C.stirMax; }
    if (roles[0] === 'season') { const want = d.shakes * Math.max(1, here.length * 0.75); this.part = Math.min(1, this.shaken / want); over = this.shaken >= want || this.t > C.seasonMax; }
    if (roles[0] === 'flip') over = this._flip(inputs, ev);
    if (over) { ev.push({ type: 'ready', name: this.name }); this.stage++; if (this.stage >= this.stages.length) { this.done = true; ev.push({ type: 'done' }); } else this._start(); }
    return ev;
  }
  _catch(dt, who, inputs, rim, ev) {
    const { C, d } = this, home = this.homes[who], top = 3.1;
    if ((this.next -= dt) <= 0 && this.caught + this.items.filter((o) => !o.over).length < this.need + 1) {
      this.next = d.every * (0.85 + this.random() * 0.3); const r = this.random(), odd = Object.keys(ODD), kind = r < 0.24 ? this.theme : r < 0.34 ? odd[(this.random() * 4) | 0] : null;
      const [icon, color] = kind ? ODD[kind] : FOOD[(this.random() * FOOD.length) | 0], w = this.n > 1 ? d.wander * 0.55 : d.wander;
      let x = home + (this.random() * 2 - 1) * w; if (Math.abs(x - this.lastX) < w * 0.4) x = home + Math.sign(home - this.lastX || 1) * w * (0.4 + this.random() * 0.6); this.lastX = x; // keeps the cook moving
      const o = { id: ++this.id, icon, color, kind, x, y: top, from: top, age: 0, over: null, end: 0, who, spin: this.random() * 2 - 1 }; this.items.push(o); ev.push({ type: 'fall', item: o });
    }
    for (const o of this.items) {
      if (o.over) { o.end += dt; continue; }
      o.age += dt; const k = o.age / d.fallSec; o.y = o.from + (rim[who] - o.from) * (0.55 * k + 0.45 * k * k);
      if (k >= 1 || (k > 0.93 && inputs[who] && Math.abs(inputs[who].x - o.x) < d.catchR)) {
        if (inputs[who] && Math.abs(inputs[who].x - o.x) < d.catchR) { o.over = 'caught'; this.caught++; this.stars++; this.pot.push(o); if (o.kind) this.odd[o.kind] = (this.odd[o.kind] ?? 0) + 1; ev.push({ type: 'caught', item: o }); }
        else if (k >= 1.12) { o.over = 'missed'; ev.push({ type: 'missed', item: o }); }
      }
    }
    this.items = this.items.filter((o) => o.end < 1.2); this.part = Math.min(1, Math.max(this.caught / this.need, this.t / C.catchMax));
    return this.caught >= this.need || this.t > C.catchMax;
  }
  _stir(turns, ev, who) { if (!turns) return; const was = Math.floor(this.turned); this.turned += turns; const n = Math.min(14, Math.floor(this.turned)) - Math.min(14, was); if (n > 0) { this.stars += n; ev.push({ type: 'stirred', who }); } }
  _season(shakes, ev, who) { if (!shakes) return; const was = Math.floor(this.shaken / 5); this.shaken += shakes; const n = Math.floor(this.shaken / 5) - was; if (n > 0) { this.stars += n; ev.push({ type: 'shaken', who }); } }
  // Every cook has a pancake; a ring closes around it, and a jump at the right time flips it.
  _flip(inputs, ev) {
    const { C, d } = this, at = 0.7 + (this.cake + 1) * d.flipEvery, left = at - this.t;
    this.left = left / d.flipEvery; this.part = Math.min(1, this.t / (0.7 + C.flips * d.flipEvery));
    inputs.forEach((q, i) => {
      if (this.cakes[i] || !q) return;
      if (q.jumps > 0 && left < d.window && left > -d.window - C.late) { this.cakes[i] = 'flip'; this.flips++; this.stars += 2; ev.push({ type: 'flip', who: i }); }
      else if (q.jumps > 0 && left < d.flipEvery * 0.75) ev.push({ type: 'early', who: i });
    });
    const waiting = inputs.some((q, i) => q && !this.cakes[i]);
    if (left < -d.window - C.late || (!waiting && left < -0.1)) {
      inputs.forEach((q, i) => { if (q && !this.cakes[i]) ev.push({ type: 'flop', who: i }); });
      if (inputs.filter(Boolean).length > 1 && inputs.every((q, i) => !q || this.cakes[i])) { this.stars++; ev.push({ type: 'together' }); }
      this.cakes = this.homes.map(() => null); this.cake++; if (this.cake < C.flips) ev.push({ type: 'cake' });
      this.t = Math.max(this.t, 0.7 + this.cake * d.flipEvery);
    }
    return this.cake >= C.flips;
  }
  // How the dragon reacts: to the strangest thing it finds in the soup.
  get reaction() { const best = Object.entries(this.odd).sort((a, b) => b[1] - a[1])[0]; return best ? best[0] : 'yum'; }
}
