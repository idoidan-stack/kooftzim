// Reads whole-body moves from the camera pictures, for the games that ask for many different
// ones: stirring, shaking, jumping, ducking, climbing pulls, clapping, marching, hands up,
// rolling hands, swaying. No drawing or sound, so it can be tested alone.
// Distances are in torso lengths; every counter only grows (a game looks at what was added).
import { Steps } from '../giant/senses.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;

// Counts every time a value turns around by more than `need`.
export class Zig {
  constructor() { this.reset(); }
  reset() { this.dir = 0; this.top = this.lo = this.hi = null; this.at = -1e9; }
  push(v, t, need, minMs = 120) { // → 0, or the direction it has just turned to (+1 / −1)
    if (this.top == null) { this.top = this.lo = this.hi = v; return 0; }
    if (!this.dir) { this.lo = Math.min(this.lo, v); this.hi = Math.max(this.hi, v); this.top = v - this.lo >= need ? this.lo : this.hi; } // before the first turn both ends count
    if (this.dir > 0 && v > this.top) this.top = v; else if (this.dir < 0 && v < this.top) this.top = v;
    const back = v - this.top, d = Math.sign(back);
    if (Math.abs(back) < need || d === this.dir || t - this.at < minMs) return 0;
    const first = this.dir === 0; this.dir = d; this.top = v; this.at = t; return first ? 0 : d;
  }
}

export const NEED = { pull: 0.4, clap: 0.28, sway: 0.2, jump: 0.15, step: 0.0575, duck: 0.28, throw: 0.45, pump: 0.38 };

export class Moves {
  constructor(need = {}) { this.need = { ...NEED, ...need }; this.reset(); }
  reset() {
    this.seen = false; this.t = 0; this.hands = null; this.x = 0.5; this.up = [0, 0]; this.gap = 1; this.speed = 0; this.lift = 0; this.drop = 0;
    this.turns = this.shakes = this.jumps = this.pulls = this.claps = this.steps = this.sways = this.rolls = this.raised = this.throws = this.pumps = 0; this.load = [null, null]; this.threw = 0; this.duck = false; this.high = false;
    this.mid = [null, null]; this.angle = [null, null]; this.round = [0, 0]; this.tall = this.hip = null; this.air = this.open = false; this.near = 1;
    this.zigs = { pull: new Zig(), sway: new Zig(), pump: new Zig() }; this.feet = new Steps();
  }
  // lm = 33 landmarks or null, aspect = picture width / height, t = ms
  feed(lm, aspect, t) {
    const v = (i) => lm[i * 4 + 3], X = (i) => lm[i * 4], Y = (i) => lm[i * 4 + 1];
    if (!lm || [11, 12, 23, 24].some((i) => v(i) < 0.5)) { this.seen = false; this.hands = null; this.speed = 0; this.duck = false; this.high = false; return; }
    const dt = clamp((t - this.t) / 1000, 0.001, 0.4), fresh = !this.seen || t - this.t > 600; this.t = t; this.seen = true;
    const sh = (Y(11) + Y(12)) / 2, hip = (Y(23) + Y(24)) / 2, torso = Math.max(0.03, hip - sh), mx = (X(11) + X(12)) / 2; this.x = (X(23) + X(24)) / 2;
    // the hands, from the middle of the shoulders: + = up / to the right of the picture
    const was = this.hands, hand = (w, k) => (v(w) > 0.35 ? [(X(w) - mx) * aspect / torso, (sh - Y(w)) / torso] : was?.[k] ?? [k ? -0.35 : 0.35, -0.9]), H = [hand(15, 0), hand(16, 1)];
    this.hands = H; this.up = [H[0][1], H[1][1]]; this.gap = Math.hypot(H[0][0] - H[1][0], H[0][1] - H[1][1]);
    const path = was && !fresh ? H.map((h, k) => Math.hypot(h[0] - was[k][0], h[1] - was[k][1])) : [0, 0], rate = path.map((p) => p / dt);
    this.speed += (clamp(Math.max(...rate), 0, 8) - this.speed) * Math.min(1, dt * 6);
    // stirring: how far around its own middle the busier hand went
    H.forEach((h, k) => {
      const m = (this.mid[k] ??= [...h]), e = 1 - Math.exp(-dt / 0.9); if (fresh) { m[0] = h[0]; m[1] = h[1]; this.angle[k] = null; }
      m[0] += (h[0] - m[0]) * e; m[1] += (h[1] - m[1]) * e;
      const r = Math.hypot(h[0] - m[0], h[1] - m[1]), a = Math.atan2(h[1] - m[1], h[0] - m[0]);
      if (r > 0.11) { if (this.angle[k] != null) { let d = Math.abs(a - this.angle[k]); if (d > Math.PI) d = TAU - d; this.round[k] = Math.min(d, 2.4) / TAU; } this.angle[k] = a; } else { this.angle[k] = null; this.round[k] = 0; }
    });
    this.turns += Math.max(...this.round); this.round = [0, 0];
    // shaking: every half a torso length of quick hand movement
    for (let k = 0; k < 2; k++) if (rate[k] > 1.4) this.shakes += Math.min(path[k], 1.2) / 0.5;
    // rolling: both hands in front of the body, close together and busy
    if (this.gap < 0.95 && H.every((h) => h[1] < 0.3 && h[1] > -1.15) && Math.min(...rate) > 0.7) this.rolls += Math.min(path[0] + path[1], 1.6) / 1.2;
    const high = H.every((h) => h[1] > 0.4); if (high && !this.high) this.raised++; this.high = high;
    const z = this.zigs;
    if (z.pull.push(H[0][1] - H[1][1], t, this.need.pull, 160) && Math.max(...this.up) > -0.05) this.pulls++;
    // a throw: a hand that was up at the shoulder or higher comes down quickly
    H.forEach((h, k) => {
      let q = this.load[k]; if (fresh) q = this.load[k] = null; if (h[1] > -0.12 && (!q || h[1] >= q.top - 0.06)) { this.load[k] = { top: Math.max(h[1], q?.top ?? -9), t }; return; }
      if (!q) return; if (q.top - h[1] > this.need.throw) { this.throws++; this.threw = k; this.load[k] = null; } else if (t - q.t > 480) this.load[k] = null;
    });
    if (z.pump.push((H[0][1] + H[1][1]) / 2, t, this.need.pump, 180) === -1) this.pumps++; // both hands down on the handle
    this.near = Math.min(this.near, this.gap); // a clap: the hands were apart, and now they meet
    if (this.gap > Math.max(0.56, this.near + this.need.clap)) this.open = true; else if (this.open && this.gap < 0.5) { this.open = false; this.near = this.gap; this.claps++; }
    if (this.open) this.near = Math.min(this.gap, 0.6);
    if (z.sway.push((mx * 0.6 + this.x * 0.4 - 0.5) * aspect / torso, t, this.need.sway, 200)) this.sways++;
    this.steps += this.feet.push(lm, t, this.need.step) ? 1 : 0;
    // jumping and ducking, against where the hips and shoulders usually are
    this.hip ??= hip; this.tall ??= sh; if (fresh) { this.hip = hip; this.tall = sh; }
    this.lift = (this.hip - hip) / torso; this.drop = (sh - this.tall) / torso; this.duck = this.drop > this.need.duck;
    if (!this.air && this.lift > this.need.jump) { this.air = true; this.jumps++; } else if (this.air && this.lift < this.need.jump * 0.4) this.air = false;
    this.hip += (hip - this.hip) * Math.min(1, dt / (this.lift > 0.05 ? 2.5 : this.lift < -0.12 ? 3 : 0.8));
    this.tall += (sh - this.tall) * Math.min(1, dt / (this.drop < 0 ? 0.6 : 7));
  }
}
// What was added to the counters since the last call with the same `mark` object.
const COUNTS = ['turns', 'shakes', 'jumps', 'pulls', 'claps', 'steps', 'sways', 'rolls', 'raised', 'throws', 'pumps'];
export function since(moves, mark) { const d = {}; for (const k of COUNTS) { d[k] = moves[k] - (mark[k] ?? moves[k]); mark[k] = moves[k]; } return d; }

// One player's reader inside a game: feeds every new camera picture once.
export class Reader {
  constructor(motion, need) { this.motion = motion; this.moves = new Moves(need); this.seenT = -1; this.mark = {}; since(this.moves, this.mark); }
  read() { const m = this.motion; if (m.lastT !== this.seenT) { this.seenT = m.lastT; this.moves.feed(m.body ? m.lm : null, m.aspect, m.lastT); } return since(this.moves, this.mark); }
}
