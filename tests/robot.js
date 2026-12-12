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
// Arms with the wrists at (out, up) in torso lengths from the shoulders.
const armTo = (out, up) => { const a = reach(out * 0.48, up * 0.48, 0.27, 0.25, 1); return { upper: a.upper, fore: [a.fore[0], a.fore[1], 0.001] }; };
export const arms = (L, R = L) => { const a = armTo(...L), b = armTo(...R); return { upperL: a.upper, foreL: a.fore, upperR: b.upper, foreR: b.fore }; };
const T2 = Math.PI * 2, sin = Math.sin, cos = Math.cos;
const MOVE = { // p = seconds → pose
  stir: (p) => arms([-0.2 + 0.28 * cos(p * 5), -0.55 + 0.25 * sin(p * 5)], [-0.2 - 0.28 * cos(p * 5), -0.55 + 0.25 * sin(p * 5)]),
  shake: (p) => arms([0.2, -0.3 + 0.16 * sin(p * 16)], [0.2, -0.3 - 0.16 * sin(p * 16)]), climb: (p) => arms([0.1, 0.45 + 0.45 * sin(p * 6.5)], [0.1, 0.45 - 0.45 * sin(p * 6.5)]),
};
export const robot = { gone: [false, false], still: false, pose: null, timer: null }; // pose: hold this one (a fakeBody pose)

export function start(n = 1, { speed = 2.6, fps = 12 } = {}) {
  const K = window.kooftzim; robot.timer?.stop(); K._test.setCameraOk(true);
  const me = [0, 1].map(() => ({ hands: [[-0.25, 0.6], [0.25, 0.6]], beat: 0 })), motions = [K.motion, K.motion2];
  robot.timer = every(1000 / fps, () => {
    const now = performance.now(), dt = 1 / fps, W = document.body.dataset.game && K.state !== 'home' && !['runner', 'garden'].includes(document.body.dataset.game) ? K.worldOf(document.body.dataset.game) : null;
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
      else if (K.state === 'kitchen' && W && !robot.still) {
        const p = now / 1000, job = W.roles[i], food = W.items.find((q) => !q.over && q.who === i), dx = food ? food.x - W.x[i] : 0; M.at = (M.at ?? mid) - Math.max(-0.02, Math.min(0.02, dx * 0.12)); M.at = Math.max(mid - 0.3, Math.min(mid + 0.3, M.at)); o.x = M.at;
        if (job === 'stir') pose = MOVE.stir(p); else if (job === 'season') pose = MOVE.shake(p); else if (job === 'catch') pose = arms([-0.2, -0.75]);
        else if (job === 'flip') { if (W.ringK[i] != null && W.ringK[i] < 0.06 && p - (M.jump ?? 0) > 1.2) M.jump = p; const u = (p - (M.jump ?? 0)) / 0.45; if (u < 1) o.hipY = 0.6 - 0.05 * sin(u * Math.PI); }
      }
      else if (K.state === 'climb' && W?.rules && !robot.still) {
        const c = W.rules.climbers[i], l = W.rules.leaves.find((q) => q.who === i && !q.passed && !q.gone), want = mid - (l && l.at - c.y < 2.6 ? -l.side * 0.16 : 0); M.at = (M.at ?? mid) + Math.max(-0.02, Math.min(0.02, want - (M.at ?? mid))); o.x = M.at;
        pose = MOVE.climb(now / 1000 + i); if (W.rules.bird && Math.abs(W.rules.bird.left) < 0.5) o.hipY = 0.67;
      }
      else if (K.state === 'band' && W?.rules && !robot.still) {
        const R = W.rules, q = R.phase, b = R.pos, go = q.type === 'finale' || (q.type === 'copy' && q.who.includes(i)), m = q.type === 'finale' ? 'roll' : q.move, w = 0.5 - 0.5 * cos(b / 2 * T2);
        if (go) {
          if (m === 'clap') pose = arms([0.4 - 0.7 * w, -0.3]); else if (m === 'up') pose = arms([0.2, -0.8 + 1.7 * w]); else if (m === 'shake') pose = MOVE.shake(now / 1000); else if (m === 'sway') o.x = mid + 0.045 * sin(b / 4 * T2);
          else if (m === 'roll') { const u = now / 1000 * T2 * 1.4; pose = arms([-0.2 + 0.14 * cos(u), -0.4 + 0.18 * sin(u)], [-0.2 - 0.14 * cos(u), -0.4 - 0.18 * sin(u)]); }
          else if (m === 'jump') { const u = (b / 2) % 1; if (u < 0.35) o.hipY = 0.6 - 0.05 * sin(u / 0.35 * Math.PI); }
          else if (m === 'knees') { const k = 0.3 * Math.max(0, sin((b % 1) * Math.PI)), S = Math.floor(b) % 2 ? 'L' : 'R'; pose = { [`thigh${S}`]: [0.05, -1 + k, k * 0.9], [`shin${S}`]: [0, -1, 0] }; }
        }
      }
      if (robot.pose) pose = robot.pose;
      const b = fakeBody(pose, o); for (let j = 0; j < 33; j++) { b.lm[j * 4] += (Math.random() - 0.5) * 0.003; b.lm[j * 4 + 1] += (Math.random() - 0.5) * 0.003; }
      motions[i].update(b.lm, now, b.world);
    }
  });
}
export function stop() { robot.timer?.stop(); }
// A hidden or covered window slows the page's timers and stops its animation. A worker's timer
// keeps going: the players use it, and keepRunning() lets the game itself run from it too.
function every(ms, fn) {
  const w = new Worker(URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`]))); w.onmessage = fn; return { stop: () => w.terminate() };
}
export function keepRunning(fps = 30) {
  const real = window.requestAnimationFrame; let list = [];
  window.requestAnimationFrame = (f) => { list.push(f); return list.length; };
  const t = every(1000 / fps, () => { const now = performance.now(), l = list; list = []; for (const f of l) f(now); });
  return () => { t.stop(); window.requestAnimationFrame = real; for (const f of list) real(f); };
}
export const wait = (ms) => new Promise((r) => { const t = every(ms, () => { t.stop(); r(); }); });
