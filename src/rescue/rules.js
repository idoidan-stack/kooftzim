// The rescue team: four missions, each with another move of the body, and two players who need each other.
// No drawing or sound here, so it can be tested alone.
//   tree: pull the rope, and the basket climbs up to the kitten
//   fire: pump water and point the hose (two players: one pumps, one points, and they swap halfway)
//   path: march through the forest and duck under the branches, up to the lost cub
//   home: carry the cub to its mother, walking with a level basket
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const MISSIONS = ['tree', 'fire', 'path', 'home'];

export class RescueRules {
  constructor(C, d, players, random = Math.random) {
    this.C = C; this.d = d; this.n = players; this.random = random; this.team = players > 1 ? 1.7 : 1; this.time = 0; this.stage = -1; this.name = ''; this.phase = ''; this.t = 0; this.part = 0; this.stars = 0; this.saved = 0; this.done = false;
    this.flames = []; this.branches = []; this.aimer = 0; this.pumper = 0; this.aim = 0; this.wobble = 0; this.tilt = 0; this.block = null;
  }
  get progress() { return clamp((Math.max(0, this.stage) + (this.phase === 'happy' ? 1 : this.part)) / MISSIONS.length, 0, 1); }
  _start(ev) {
    this.stage++; this.name = MISSIONS[this.stage]; this.phase = 'intro'; this.t = 0; this.part = 0; this.block = null; this.wobble = this.tilt = this.held = this.lost = 0; this.odd = 0;
    if (this.name === 'fire') { const n = this.C.flames, w = this.n > 1 ? 1.1 : 1.5; this.flames = Array.from({ length: n }, (_, i) => ({ id: i, x: (i / (n - 1) * 2 - 1) * w, left: 1 })); this.aimer = 0; this.pumper = this.n - 1; }
    if (this.name === 'path') this.branches = this.C.branches.map((at) => ({ at, under: Array(this.n).fill(false), over: false, t: 0 }));
    ev.push({ type: 'mission', name: this.name });
  }
  // inputs: for each player { pulls, pumps, steps, x (where the hose points), duck, hands: [up, up] }, or null when away
  update(dt, inputs) {
    const ev = []; if (this.done) return ev; this.time += dt; if (this.stage < 0) this._start(ev); this.t += dt; const C = this.C, d = this.d;
    if (this.phase === 'intro') { if (this.t > C.stageIntro) { this.phase = 'go'; this.t = 0; ev.push({ type: 'go', name: this.name }); } return ev; }
    if (this.phase === 'happy') { if (this.t > C.happySec) { if (this.stage === MISSIONS.length - 1) { this.done = true; ev.push({ type: 'done' }); } else this._start(ev); } return ev; }
    const max = C.maxSec[this.stage], help = this.t > max * 0.6 ? dt / (max * 0.4) : 0; // whoever takes long gets a hand from the team
    this[`_${this.name}`](dt, inputs, ev, help);
    if (this.part >= 0.999) { this.part = 1; this.phase = 'happy'; this.t = 0; this.stars += 5; if (this.name !== 'path') this.saved++; ev.push({ type: 'saved', name: this.name }); }
    return ev;
  }
  _tree(dt, inputs, ev, help) {
    inputs.forEach((q, who) => { for (let i = 0; i < (q?.pulls ?? 0); i++) { this.part += 1 / (this.d.pulls * this.team); this.stars += 0.34; ev.push({ type: 'pull', who }); } }); this.part = Math.min(1, this.part + help);
  }
  _fire(dt, inputs, ev, help) {
    const d = this.d, A = inputs[this.aimer], P = inputs[this.pumper], live = this.flames.filter((f) => f.left > 0); if (A) this.aim = A.x; this.held += dt; const near = live.sort((a, b) => Math.abs(a.x - this.aim) - Math.abs(b.x - this.aim))[0];
    this.target = near && Math.abs(near.x - this.aim) < d.aim + Math.max(0, this.held - 4) * 0.25 ? near : null; // nobody stays stuck on the same flame
    for (let i = 0; i < (P?.pumps ?? 0); i++) { const f = this.target?.left > 0 ? this.target : null; ev.push({ type: 'pump', who: this.pumper, hit: f }); if (f) { f.left = Math.max(0, f.left - 1 / d.pumps); if (f.left < 0.05) this._out(f, ev); } }
    if (help && near && near.left > 0) { near.left = Math.max(0, near.left - help * this.flames.length); if (!near.left) this._out(near, ev, true); }
    this.part = this.flames.reduce((a, f) => a + 1 - f.left, 0) / this.flames.length;
  }
  _out(f, ev, help) { f.left = 0; this.held = 0; if (!help) this.stars += 2; ev.push({ type: 'out', item: f }); if (this.n > 1 && this.flames.filter((q) => q.left <= 0).length === Math.ceil(this.flames.length / 2)) { [this.aimer, this.pumper] = [this.pumper, this.aimer]; ev.push({ type: 'swap' }); } }
  _path(dt, inputs, ev, help) {
    const b = this.branches.find((q) => !q.over);
    if (b && this.part >= b.at - 1e-6) { // a low branch: everybody who is here goes under it, or it lifts by itself after a while
      if (!this.block) { this.block = b; ev.push({ type: 'branch', item: b }); } b.t += dt; inputs.forEach((q, i) => { if (q?.duck && !b.under[i]) { b.under[i] = true; this.stars += 1; ev.push({ type: 'under', who: i }); } });
      if (inputs.every((q, i) => !q || b.under[i]) && inputs.some(Boolean) || b.t > this.C.waitSec) { b.over = true; this.block = null; ev.push({ type: 'through', self: !b.under.some(Boolean) }); } return;
    }
    this._walk(inputs, ev, help); if (b) this.part = Math.min(this.part, b.at);
  }
  _walk(inputs, ev, help) { inputs.forEach((q, who) => { if (q?.steps) { this.part += q.steps / (this.d.steps * this.team); this.stars += q.steps * 0.12; ev.push({ type: 'step', who }); } }); this.part = Math.min(1, this.part + help); }
  _home(dt, inputs, ev, help) {
    const on = inputs.filter((q) => q?.hands), mean = (q) => (q.hands[0] + q.hands[1]) / 2, lim = this.d.level * (this.n > 1 ? 1.3 : 1); // two players hold one big basket between them
    const raw = !on.length ? 0 : this.n > 1 ? (on.length > 1 ? mean(inputs[0]) - mean(inputs[1]) : 0) : on[0].hands[0] - on[0].hands[1]; this.tilt += (clamp(raw, -1.4, 1.4) - this.tilt) * (1 - Math.exp(-dt * 6));
    const bad = Math.abs(this.tilt) > lim; this.odd = bad ? this.odd + dt : 0; this.wobble = clamp(this.wobble + (bad ? dt * 2.5 : -dt * 2), 0, 1); if (bad && this.odd > 0.35 && !this.told) { this.told = true; ev.push({ type: 'wobble' }); } if (!this.wobble) this.told = false;
    if (!bad || this.odd > this.C.waitSec) this._walk(inputs, ev, help); else if (help) this.part = Math.min(1, this.part + help);
  }
}
