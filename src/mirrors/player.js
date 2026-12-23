// A pretend player for the crazy mirrors: without a camera, in the tests and for the robot.
import { arms, bodyOf } from '../duet/dance.js';
import { Actor } from '../guest/actor.js';

export class MirrorActor extends Actor {
  constructor(i, n) { super(i, n); this.home = this.x; this.hip = 0.62; this.scale = n > 1 ? 1.2 : 1.35; }
  shoulder(h) { return { x: (0.5 - this.x) * 16 / 9 + (h ? 1 : -1) * 0.17 * 0.3 * this.scale, y: 1 - (this.hip - 0.48 * 0.3 * this.scale) }; }
  step(dt, R) {
    this.t += dt; const t = this.t, s = Math.sin, want = [[0.2, -0.95], [0.2, -0.95]], T = this.T; let x = this.home, hip = 0.62, v = 3.2;
    if (R && !this.lazy && R.stage === 'do') {
      const mid = (0.5 - this.x) * 16 / 9, V = R.view, it = R.things[0];
      if (R.room === 'arms') { const mine = R.things.filter((q) => q.t > 0.6 && (R.n < 2 || (q.id % 2) === this.i || R.things.length === 1)); for (const q of mine) { const h = q.x > mid ? 1 : 0, c = this.shoulder(h), d = Math.hypot(q.x - c.x, q.y - c.y) || 1; want[h] = [(q.x - c.x) / d * (h ? 1 : -1) * 0.97, (q.y - c.y) / d * 0.97]; } }
      else if (R.room === 'head' && R.things.length) { const q = R.things.reduce((a, c) => (Math.abs(c.x - (0.5 - this.home) * 16 / 9) + c.y < Math.abs(a.x - (0.5 - this.home) * 16 / 9) + a.y ? c : a)); x = 0.5 - q.x * 9 / 16; x = this.home + Math.max(-0.13, Math.min(0.13, x - this.home)); }
      else if (R.room === 'tall' && it) { if (it.kind === 'apple' && it.t > 0.6) { want[0] = want[1] = [0.2, 0.96]; v = 5; } if (it.kind === 'duck' && Math.abs(it.x - mid) < (V.x1 - V.x0) * 0.35) hip = 0.62 + T * 0.62; }
      else if (R.room === 'jelly') { x = this.home + 0.012 * s(t * 14); want[0] = [0.6, -0.1 + 0.3 * s(t * 11)]; want[1] = [0.6, -0.1 - 0.3 * s(t * 11)]; v = 9; }
      else if (R.room === 'time') { if (R.dance === 'snake') x = this.home + 0.09 * s(t * 3.2); else if (R.dance === 'octopus') { want[0] = [0.8, 0.5 * s(t * 5)]; want[1] = [0.8, -0.5 * s(t * 5)]; v = 7; } else { const c = Math.cos(t * 4); want[0] = want[1] = [c * 0.95, 0.05]; x = this.home + 0.02 * s(t * 4); v = 9; } }
    }
    this.x += Math.max(-dt * 0.75, Math.min(dt * 0.75, x - this.x)); this.hip += Math.max(-dt, Math.min(dt, hip - this.hip)) * 0.6;
    this.hands.forEach((h, k) => { const dx = want[k][0] - h[0], dy = want[k][1] - h[1], d = Math.hypot(dx, dy), m = Math.min(1, v * dt / Math.max(d, 1e-3)); h[0] += dx * m; h[1] += dy * m; });
    return bodyOf(arms(this.hands[0], this.hands[1]), { x: this.x + 0.003 * s(t * 0.9), hipY: this.hip, scale: this.scale });
  }
}
