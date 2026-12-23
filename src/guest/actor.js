// A pretend player who does what Poof needs: for playing without a camera, for the tests and for
// the robot. It gives body points just like the camera's body detection.
import { arms, bodyOf } from '../duet/dance.js';

export class Actor {
  constructor(i = 0, n = 1) { this.i = i; this.x = n > 1 ? (i ? 0.7 : 0.3) : 0.5; this.scale = n > 1 ? 1.35 : 1.6; this.hands = [[0.2, -0.95], [0.2, -0.95]]; this.t = i * 2; this.lazy = false; } // hands: [out, up] from the shoulders, in torso lengths
  // where the shoulders are in the picture, and the torso's length
  get T() { return 0.144 * this.scale; }
  shoulder(h) { return { x: (0.5 - this.x) * 16 / 9 + (h ? 1 : -1) * 0.17 * 0.3 * this.scale, y: 1 - (0.62 - 0.48 * 0.3 * this.scale) }; }
  step(dt, R) {
    this.t += dt; const t = this.t, s = Math.sin, p = R?.phase, host = R?.host === this.i, want = [[0.2, -0.95], [0.2, -0.95]], T = this.T; let v = 2.6;
    const at = (h, q, dx = 0, dy = 0) => { const c = this.shoulder(h); want[h] = [((q.x + dx - c.x) / T) * (h ? 1 : -1), (q.y + dy - c.y) / T]; }, side = (q) => (q.x > this.shoulder(0).x + 0.17 * 0.3 * this.scale ? 1 : 0);
    if (R && !this.lazy && !(R.gap > 0.3)) {
      if (p === 'egg' && host) { want[R.side] = [0.55, -0.1]; if (R.seat.on === 'hand') at(1 - R.side, R.pos, 0, T * 0.1); }
      else if (p === 'walk' && host) want[R.side] = [0.98, -0.1 + 0.04 * s(t * 2)];
      else if (p === 'food' && R.fruit) { const f = R.fruit; if (f.held ? f.held.who === this.i : host && f.t > 0.8) { const h = f.held ? f.held.side : side(f); at(h, f.held ? R.pos : f); } }
      else if (p === 'pet' && host && !(R.away > 0)) at(R.side, R.pos, s(t * 3) * T * 0.22, T * 0.1);
      else if (p === 'hide' && host && R.seat.on === 'hide' && R.hideT > 1) at(R.seat.spot === 'head' ? 1 : side(R.pos), R.pos);
      else if (p === 'trick' && host && !(R.loop > 0) && (R.wait ?? 0) > 0.8) { want[0] = want[1] = [0.25, 0.95]; v = 4; }
      else if (p === 'pass') want[side({ x: 0 })] = [0.9, 0.05];
      else if (p === 'sleep' && host) { const x = s(t * 2.4) * 0.16; want[0] = [-0.2 - x, -0.5]; want[1] = [-0.2 + x, -0.5]; }
    }
    this.hands.forEach((h, k) => { const dx = want[k][0] - h[0], dy = want[k][1] - h[1], d = Math.hypot(dx, dy), m = Math.min(1, v * dt / Math.max(d, 1e-3)); h[0] += dx * m; h[1] += dy * m; });
    return bodyOf(arms(this.hands[0], this.hands[1]), { x: this.x + 0.004 * s(t * 0.9), hipY: 0.62, scale: this.scale });
  }
}
