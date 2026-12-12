// node tests/climb.mjs — the rules of climbing to the clouds, with simple pretend climbers.
import assert from 'node:assert/strict';
import { CLIMB, CLIMB_AGES, byAges } from '../src/config.js';
import { ClimbRules } from '../src/climb/rules.js';
function play(ages, { lazy = false, alone = false, rates = [1.5, 1.1], blind = false } = {}) {
  const d = byAges(CLIMB_AGES, ages), r = new ClimbRules(CLIMB, d, ages.length), count = {}, dt = 1 / 30, me = ages.map((_, i) => ({ k: 0, rate: rates[i], x: 0, y: 0 })); let t = 0, apart = 0;
  for (; t < 300 && !r.done; t += dt) {
    const q = me.map((m, i) => {
      if (alone && i) return null; if (lazy) return { pulls: 0, x: 0, duck: false };
      const c = r.climbers[i], l = r.leaves.find((o) => o.who === i && !o.passed && !o.gone), want = !blind && l && l.at - c.y < 2.4 ? -l.side * 0.45 : 0; m.x += Math.max(-dt, Math.min(dt, want - m.x));
      m.k += dt * m.rate; let pulls = 0; if (m.k > 1) { m.k--; pulls = 1; } return { pulls, x: m.x, duck: !blind && r.bird != null && Math.abs(r.bird.left) < 0.5 };
    });
    for (const e of r.update(dt, q)) count[e.type] = (count[e.type] ?? 0) + 1;
    if (ages.length > 1) apart = Math.max(apart, Math.abs(r.climbers[0].y - r.climbers[1].y));
  }
  return { r, t, count, apart };
}
for (const ages of [[4], [8], [13], [6, 13], [4, 4]]) {
  const a = play(ages), b = play(ages, { lazy: true }), c = play(ages, { blind: true });
  console.log(ages.join('+'), `${a.t.toFixed(0)} s apart ${a.apart.toFixed(1)}`, JSON.stringify(a.count), 'stars', a.r.stars, `| lazy ${b.t.toFixed(0)} s ${b.r.stars} | never dodges ${c.t.toFixed(0)} s ${c.r.stars}`);
  assert.ok(a.r.done && a.t > 40 && a.t < 110, `${a.t}`); assert.equal(a.count.slide ?? 0, 0); assert.equal(a.count.blocked ?? 0, 0); assert.ok(a.apart < 7);
  assert.ok(b.r.done && b.t < 170, `lazy ${b.t}`); assert.ok(c.r.done && c.t < 150); assert.ok(b.r.stars < a.r.stars && c.r.stars < a.r.stars);
}
assert.ok(play([6, 13], { alone: true }).r.done, 'one of two left'); assert.ok(play([6, 13], { rates: [2.5, 0.6] }).apart < 8);
console.log('ok');
