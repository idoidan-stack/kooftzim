// A pretend giant: without a camera, in the tests and for the robot.
import { arms, bodyOf } from '../duet/dance.js';
import { MirrorActor } from '../mirrors/player.js';

const clampStep = (v, m) => Math.max(-m, Math.min(m, v));
export class CityActor extends MirrorActor {
  step(dt, R) {
    this.t += dt; const t = this.t, s = Math.sin, T = this.T, want = [[0.2, -0.95], [0.2, -0.95]], c = [this.shoulder(0), this.shoulder(1)], mid = (c[0].x + c[1].x) / 2; let v = 2.4;
    const at = (h, q, dy = 0) => { let o = (q.x - c[h].x) / T * (h ? 1 : -1), u = (q.y + dy - c[h].y) / T; const l = Math.hypot(o, u); if (l > 1.02) { o /= l / 1.02; u /= l / 1.02; } want[h] = [o, u]; }, side = (q) => (q.x > mid ? 1 : 0), mine = (q) => !R || R.n < 2 || Math.abs(q.x - mid) < Math.abs(q.x - (0.5 - (this.i ? 0.3 : 0.7)) * 16 / 9);
    if (R && !this.lazy && R.stage === 'do') {
      if (R.job === 'planes') want[this.i ? 0 : 1] = [0.95, 0.12 + 0.02 * s(t)];
      else if (R.job === 'fire' && R.cloud) { const k = R.cloud, f = R.things[0]; if (k.on ? k.on.i === this.i : mine(k)) { const h = k.on ? k.on.s : side(k); if (!k.on) at(h, k); else if (f) at(h, { x: R.house(f.i).x, y: c[h].y + T * 0.15 }); else want[h] = [0.7, 0.2]; } }
      else if (R.job === 'balls') { const q = R.things.filter((b) => !b.away && mine(b) && b.y < c[0].y + T * 1.25).sort((a, b) => a.y - b.y)[0]; if (q) { at(side(q), q); v = 5; } }
      else if (R.job === 'train' && R.train && !R.train.leaving) {
        const q = R.train, near = Math.abs(q.x - mid) < T * 1.7; if (q.on?.i === this.i) at(q.on.s, { x: q.b + q.dir * 0.03, y: q.y0 }, -T * 0.1); // carries it on
        if (!q.on) { if (mine(q) && Math.abs(q.x - (q.moved ? q.x : q.a)) < 0.12) at(side(q), q); } else if (near) for (const h of [0, 1]) if (!(q.on.i === this.i && q.on.s === h) && (q.on.i === this.i ? (h ? 1 : -1) === q.dir && (q.x - mid) * q.dir > -T * 0.5 : (mid - q.x) * q.dir > 0 && (h ? 1 : -1) === -q.dir)) at(h, { x: q.x + q.dir * T * 0.3, y: q.y }, -T * 0.05); // a second hand comes to meet it
      }
      else if (R.job === 'moon' && R.moon) { const m = R.moon; if (R.n < 2) { for (const h of [0, 1]) at(h, { x: m.x + (h ? 1 : -1) * m.r * 0.8, y: m.y + (m.two ? 0.07 : 0) }); } else at(side(m), { x: m.x - (side(m) ? 1 : -1) * m.r * 0.3, y: m.y + (m.two ? 0.07 : 0) }); }
      else if (R.job === 'show') { const up = s(t * 2.6 + this.i) > 0; want[0] = up ? [0.3, 0.9] : [0.4, -0.7]; want[1] = up ? [0.4, -0.7] : [0.3, 0.9]; v = 5; }
    }
    const together = R?.n > 1 && !this.lazy && (R.job === 'train' || R.job === 'moon'), F = !this.lazy && R?.job === 'fire' && R.cloud?.on?.i === this.i && R.things[0] ? 0.5 - R.house(R.things[0].i).x * 9 / 16 : null, home = together ? (this.i ? 0.6 : 0.4) : F != null ? this.home + clampStep(F - this.home, 0.08) : this.home; this.x += clampStep(home - this.x, dt * 0.2); // a step towards the fire; two players come closer
    this.hands.forEach((h, k) => { const dx = want[k][0] - h[0], dy = want[k][1] - h[1], d = Math.hypot(dx, dy), m = Math.min(1, v * dt / Math.max(d, 1e-3)); h[0] += dx * m; h[1] += dy * m; });
    return bodyOf(arms(this.hands[0], this.hands[1]), { x: this.x + 0.003 * s(t * 0.9), hipY: this.hip, scale: this.scale });
  }
}
