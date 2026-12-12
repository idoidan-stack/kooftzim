// Pretend players for trying the games in a browser without a camera (from the console):
//   const { start } = await import('/tests/robot.js'); start(2);
// They see the game's own state and move like people would; the pose is fed in as if it came
// from the camera, 12 times a second, with a little noise.
import { fakeBody } from './fake-body.js';

const reach = (dx, dy, u, f, out) => { // two-bone arm: directions of the upper and lower arm
  const d = Math.max(0.12, Math.min(Math.hypot(dx, dy), (u + f) * 0.985)), a = Math.atan2(dy, dx), A = Math.acos(Math.max(-1, Math.min(1, (u * u + d * d - f * f) / (2 * u * d))));
  const t = a - out * A, ex = Math.cos(t) * u, ey = Math.sin(t) * u, fx = Math.cos(a) * d - ex, fy = Math.sin(a) * d - ey;
  return { upper: [Math.cos(t), Math.sin(t), 0], fore: [fx / f, fy / f, 0] };
};
export const robot = { gone: [false, false], still: false, pose: null, timer: null }; // pose: hold this one (a fakeBody pose)

export function start(n = 1, { speed = 2.6, fps = 12 } = {}) {
  const K = window.kooftzim; clearInterval(robot.timer); K._test.setCameraOk(true);
  const me = [0, 1].map(() => ({ hands: [[-0.25, 0.6], [0.25, 0.6]], beat: 0 })), motions = [K.motion, K.motion2];
  robot.timer = setInterval(() => {
    const now = performance.now(), dt = 1 / fps, W = ['moon', 'wings'].includes(document.body.dataset.game) ? K.worldOf(document.body.dataset.game) : null;
    for (let i = 0; i < n; i++) {
      const M = me[i], mid = n > 1 ? (i ? 0.68 : 0.32) : 0.5; let pose = {}, o = { x: mid, scale: n > 1 ? 0.8 : 1 };
      if (robot.gone[i]) { motions[i].update(null, now, null); continue; }
      if (K.state === 'moon' && W && !robot.still) {
        const p = W.people[i], s = p.s, hx = p.root.position.x, sh = s.thigh + s.shin + s.foot + s.torso * 0.95;
        const list = W.items.filter((q) => !q.over && q.kind !== 'grumpy' && q.age > 0.3 && Math.abs(q.x - hx) < 1.2 && (q.kind !== 'meteor' || q.age > q.flight - 0.7)).sort((a, b) => b.age - a.age);
        const big = list.find((q) => q.big);
        [-1, 1].forEach((side, k) => {
          const q = big ?? list.find((c) => (c.x - hx) * side > -0.08), to = q ? (q.kind === 'storm' ? [q.x + Math.sin(now / 90) * 0.4, q.y] : [q.x + (big ? side * 0.12 : 0), q.y]) : [hx + side * 0.25, sh - 0.4], h = M.hands[k];
          const dx = to[0] - h[0], dy = to[1] - h[1], l = Math.hypot(dx, dy), v = Math.min(1, speed * dt * 2 / Math.max(l, 1e-3)); h[0] += dx * v; h[1] += dy * v;
          const a = reach(h[0] - (hx + side * s.sh), h[1] - sh, s.upper, s.fore, side), S = side > 0 ? 'R' : 'L', flip = (d) => [d[0] * side, d[1], d[2]];
          pose[`upper${S}`] = flip(a.upper); pose[`fore${S}`] = flip(a.fore);
        });
      } else if (K.state === 'wings' && W?.rules && !robot.still) {
        const R = W.rules, f = R.flyers[i], g = R.rings.find((r) => r.who === i && r.at > R.dist), dx = g ? g.x - f.x : 0, dy = g ? g.y - f.y : 0;
        M.beat = dy > -0.2 || M.beat % 1 > 0.1 ? M.beat + dt * 1.4 : 0; const up = Math.cos(M.beat * Math.PI * 2) * 0.8 - 0.1, tilt = Math.max(-0.7, Math.min(0.7, dx * 0.6));
        pose = M.beat ? { upperL: [1, up + tilt, 0.1], upperR: [1, up - tilt, 0.1] } : { upperL: [1, tilt, 0.1], upperR: [1, -tilt, 0.1] };
        if (dy < -1.2) o.hipY = 0.69;
      }
      if (robot.pose) pose = robot.pose;
      const b = fakeBody(pose, o); for (let j = 0; j < 33; j++) { b.lm[j * 4] += (Math.random() - 0.5) * 0.003; b.lm[j * 4 + 1] += (Math.random() - 0.5) * 0.003; }
      motions[i].update(b.lm, now, b.world);
    }
  }, 1000 / fps);
}
export function stop() { clearInterval(robot.timer); }
