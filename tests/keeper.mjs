// node tests/keeper.mjs — the goalkeeper's rules and the kick detector, with simple pretend players.
import assert from 'node:assert/strict';
import { KEEPER, KEEPER_AGES, byAges } from '../src/config.js';
import { KeeperRules, KickSense } from '../src/keeper/rules.js';
import { fakeBody } from './fake-body.js';
const body = (x, hx, hy, h) => [[x + hx - 0.12, hy], [x + hx + 0.12, hy], [x, h * 0.85], [x, h * 0.6], [x, h * 0.42], [x - 0.1, 0.25], [x + 0.1, 0.25]];
function play(ages, { lazy = false, alone = false, kicks = true, speed = 1.3 } = {}) {
  const r = new KeeperRules(KEEPER, ages.map((a) => byAges(KEEPER_AGES, [a]))), n = {}, dt = 1 / 30, me = ages.map((_, i) => ({ x: 0, hx: 0, hy: 0.6 })); let t = 0, kick = 0;
  for (; t < 400 && !r.done; t += dt) {
    const q = me.map((m, i) => {
      if (alone && i) return null; const h = 1 + 0.04 * Math.min(18, ages[i]), home = r.home(i), b = r.balls.filter((o) => !o.over && o.t > 0.45 && (r.keepers.length < 2 || o.who === i)).sort((a, c) => a.dur - a.t - c.dur + c.t)[0], to = !lazy && b ? b : { x: home, y: 0.6 };
      const go = (k, v, s) => { m[k] += Math.max(-dt * s, Math.min(dt * s, v - m[k])); }; go('x', Math.max(home - 0.9, Math.min(home + 0.9, to.x)), speed); go('hx', Math.max(-0.5, Math.min(0.5, to.x - m.x)), 2); go('hy', Math.max(0.2, Math.min(h * 1.15, to.y)), 2);
      let k = null; if (kicks && r.kicker === i && r.phase === 'wait') { kick += dt; if (kick > 1.5) { kick = 0; k = { side: Math.random() * 2 - 1, high: Math.random() }; } } return { h, parts: body(m.x, m.hx, m.hy, h), kick: k };
    });
    for (const e of r.update(dt, q)) n[e.type] = (n[e.type] ?? 0) + 1;
  }
  return { r, t, n };
}
for (const ages of [[4], [8], [13], [40], [6, 13], [4, 4]]) {
  const a = play(ages), z = play(ages, { lazy: true }); console.log(ages.join('+'), `${a.t.toFixed(0)} s stars ${a.r.stars}`, JSON.stringify(a.n), `| lazy ${z.t.toFixed(0)} s stars ${z.r.stars} saves ${z.r.saves}`);
  assert.ok(a.r.done && a.t > 75 && a.t < 150, `${a.t}`); assert.ok(a.n.save > (a.n.goal ?? 0) * 3); assert.ok(z.r.done && z.r.saves < a.r.saves * 0.75);
}
assert.ok(play([6, 13], { alone: true }).r.time > 100); assert.ok(play([6, 13], { kicks: false }).r.done, 'without a kick the ball goes by itself');
// --- a real kick: the leg swings forward and to a side
const A = 16 / 9, noise = () => (Math.random() - 0.5) * 0.004;
function film(poseAt, sec, need = 0.24, fps = 14) { const k = new KickSense(need), out = []; for (let t = 0; t < sec * 1000; t += 1000 / fps) { const b = fakeBody(poseAt(t / 1000), { scale: 0.8 }); for (let j = 0; j < 33; j++) { b.lm[j * 4] += noise(); b.lm[j * 4 + 1] += noise(); } const q = k.push(b.lm, A, t + 1); if (q) out.push(q); } return out; }
const swing = (leg, out, up = 0.8) => (t) => { const u = (t % 2) / 0.55, f = u < 1 ? Math.sin(u * Math.PI) : 0, d = [0.05 + out * f, -1, up * 1.2 * f]; return { [`thigh${leg}`]: d, [`shin${leg}`]: d }; };
for (const [leg, out, sign] of [['R', 0.5, 1], ['R', -0.5, -1], ['L', 0.5, -1], ['L', -0.5, 1]]) { const q = film(swing(leg, out), 20); console.log(leg, out, q.length, q.map((e) => e.side.toFixed(1)).join(' ')); assert.equal(q.length, 10); assert.ok(q.filter((e) => e.side * sign > 0.2).length >= 9, 'the ball goes where the leg went'); }
assert.equal(film(() => ({}), 30).length, 0, 'standing is not a kick'); const hi = film(swing('R', 0, 1.1), 20), lo = film(swing('R', 0, 0.65), 20), avg = (a) => a.reduce((s, e) => s + e.high, 0) / a.length; assert.ok(avg(hi) > avg(lo) + 0.15, `${avg(hi)} ${avg(lo)}`);
console.log('ok');
