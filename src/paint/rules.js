// Light painters: pictures to trace with the hands, and a free painting that becomes a creature.
// No drawing or sound here, so it can be tested alone. The picture board goes from -1.6 to 1.6
// sideways and from -1 to 1 upward (+ = right, up).
import { t as tr } from '../i18n.js';
const TAU = Math.PI * 2, s = Math.sin, c = Math.cos, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const line = (...p) => (u) => { const n = p.length - 1, k = Math.min(n - 1, Math.floor(u * n)), f = u * n - k; return [p[k][0] + (p[k + 1][0] - p[k][0]) * f, p[k][1] + (p[k + 1][1] - p[k][1]) * f]; };

// way(u): the line to trace, u = 0…1. face: where the eyes go. go: how it moves when it wakes up.
export const PICTURES = {
  rainbow: { name: tr('קשת'), closed: false, way: (u) => [-1.15 * c(u * Math.PI), -0.55 + 1.3 * s(u * Math.PI)], face: [0, 0.35], color: '#ff5f7e', go: 'sway' },
  heart: { name: tr('לב'), closed: true, way: (u) => { const a = u * TAU; return [0.062 * 16 * s(a) ** 3, 0.06 * (13 * c(a) - 5 * c(2 * a) - 2 * c(3 * a) - c(4 * a)) + 0.08]; }, face: [0, 0.2], color: '#ff5f8f', go: 'beat' },
  star: { name: tr('כוכב'), closed: true, way: line(...Array.from({ length: 11 }, (_, i) => { const a = Math.PI / 2 - i * TAU / 10, r = i % 2 ? 0.46 : 0.98; return [r * c(a) * 1.08, r * s(a) - 0.06]; })), face: [0, 0], color: '#ffd23f', go: 'spin' },
  flower: { name: tr('פרח'), closed: true, way: (u) => { const a = u * TAU, r = 0.68 + 0.25 * c(a * 5); return [r * s(a) * 1.05, r * c(a)]; }, face: [0, 0.02], color: '#ff8ad0', go: 'spin' },
  fish: { name: tr('דג'), closed: true, way: (u) => { const a = u * TAU; return [1.05 * c(a) - 0.28 * s(a) ** 2 - 0.05, 0.92 * s(a) * c(a) * (c(a) < 0 ? 0.9 : 1.28)]; }, face: [0.5, 0.1], color: '#4fc8ff', go: 'swim' },
  butterfly: { name: tr('פרפר'), closed: true, way: (u) => { const a = u * TAU, r = 0.5 + 0.48 * Math.abs(s(a * 2)) * (c(a) > 0 ? 1.1 : 0.85); return [r * s(a) * 1.15, r * c(a)]; }, face: [0, 0.12], color: '#b78bff', go: 'flap' },
  sun: { name: tr('שמש'), closed: true, way: (u) => [0.78 * s(u * TAU) * 1.05, 0.78 * c(u * TAU)], face: [0, 0.04], color: '#ffb02e', go: 'spin' },
};

export class PaintRules {
  constructor(C, d, players, random = Math.random) {
    this.C = C; this.d = d; this.n = players; this.random = random; this.time = 0; this.t = 0; this.done = false; this.stage = -1; this.name = ''; this.made = 0;
    const mix = Object.keys(PICTURES).map((k) => [random(), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); this.list = mix.slice(0, C.pictures);
    this.total = C.pictures * (C.maxSec * 0.6 + C.aliveSec) + C.freeSec + C.aliveSec; this.dots = []; this.ink = 0; this.pens = Array(players * 2).fill(null);
  }
  get progress() { const C = this.C, one = C.maxSec * 0.6 + C.aliveSec; return clamp((this.name === 'free' || this.stage >= C.pictures ? C.pictures * one + (this.name === 'free' ? this.t : C.freeSec + this.t) : Math.max(0, this.stage) * one + (this.name === 'alive' ? C.maxSec * 0.6 + this.t : this.part * C.maxSec * 0.6)) / this.total, 0, 1); }
  get part() { return this.dots.length ? this.dots.filter((q) => q.on).length / this.dots.length : 0; }
  _start(ev) {
    this.stage++; this.t = 0; if (this.stage >= this.C.pictures) { this.name = 'free'; this.dots = []; ev.push({ type: 'free' }); return; }
    this.name = 'trace'; this.kind = this.list[this.stage]; const P = PICTURES[this.kind], n = Math.round(this.d.dots); this.dots = Array.from({ length: n }, (_, i) => { const [x, y] = P.way(P.closed ? i / n : i / (n - 1)); return { x, y, on: 0, who: null }; }); ev.push({ type: 'picture', kind: this.kind });
  }
  // pens: one for each hand, { x, y, down, who } on the board, or null
  update(dt, pens) {
    const ev = []; if (this.done) return ev; this.time += dt; if (this.stage < 0) this._start(ev); this.t += dt; const t = this.t, C = this.C;
    if (this.name === 'trace') {
      const near = this.d.near * 1.15;
      pens.forEach((p, k) => { const was = this.pens[k]; if (!p?.down) return; const a = was?.down ? was : p; for (const q of this.dots) { if (q.on) continue; const dx = p.x - a.x, dy = p.y - a.y, l = dx * dx + dy * dy, u = l ? clamp(((q.x - a.x) * dx + (q.y - a.y) * dy) / l, 0, 1) : 0; if (Math.hypot(a.x + dx * u - q.x, a.y + dy * u - q.y) < near) { q.on = this.time; q.who = p.who; ev.push({ type: 'dot', item: q, who: p.who, n: this.dots.filter((o) => o.on).length }); } } });
      const late = t > C.maxSec * 0.6; if (late && (this.help = (this.help ?? 0) + dt) > C.maxSec * 0.4 / this.dots.length) { this.help = 0; const q = this.dots.find((o) => !o.on); if (q) { q.on = this.time; ev.push({ type: 'dot', item: q, who: null, n: 0 }); } } // the lights help whoever takes long
      if (this.part >= this.d.enough || t > C.maxSec) { for (const q of this.dots) q.on ||= this.time; this.name = 'alive'; this.t = 0; this.made++; ev.push({ type: 'alive', kind: this.kind }); }
    } else if (this.name === 'alive') { if (t > C.aliveSec) { if (this.stage >= C.pictures) { this.done = true; ev.push({ type: 'done' }); } else this._start(ev); } }
    else if (this.name === 'free') {
      pens.forEach((p, k) => { const a = this.pens[k]; if (p?.down && a?.down) this.ink += Math.min(0.5, Math.hypot(p.x - a.x, p.y - a.y)); });
      if (t > C.freeSec) { this.name = 'alive'; this.kind = null; this.t = 0; this.made++; ev.push({ type: 'alive', kind: null }); }
    }
    this.pens = pens.map((p) => (p ? { ...p } : null)); return ev;
  }
}
