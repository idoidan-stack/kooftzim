// node tests/kitchen.mjs — the rules of the Crazy Kitchen, with simple pretend cooks.
import assert from 'node:assert/strict';
import { KITCHEN, KITCHEN_AGES, byAges } from '../src/config.js';
import { KitchenRules } from '../src/kitchen/rules.js';
function play(ages, { lazy = false, alone = false } = {}) {
  const d = byAges(KITCHEN_AGES, ages), r = new KitchenRules(KITCHEN, d, ages.length), count = {}, dt = 1 / 30, me = r.homes.map((x) => ({ x, jumped: -9 })); let t = 0;
  for (; t < 300 && !r.done; t += dt) {
    const q = me.map((m, i) => {
      if (alone && i) return null; if (lazy) return { x: r.homes[i], turns: 0, shakes: 0, jumps: 0 };
      const o = r.items.filter((k) => !k.over && k.who === i).sort((a, b) => b.age - a.age)[0]; if (o) m.x += Math.max(-1.1 * dt, Math.min(1.1 * dt, o.x - m.x)); // walks 1.1 m/s
      let jumps = 0; if (r.name === 'flip' && !r.cakes[i] && r.left * d.flipEvery < 0.12 && t - m.jumped > 1) { m.jumped = t; jumps = 1; }
      return { x: m.x, turns: dt * 0.7, shakes: dt * 4, jumps };
    });
    for (const e of r.update(dt, q)) count[e.type] = (count[e.type] ?? 0) + 1;
  }
  return { r, t, count };
}
for (const ages of [[4], [8], [13], [6, 13], [4, 4]]) {
  const a = play(ages), b = play(ages, { lazy: true }); console.log(ages.join('+'), `${a.t.toFixed(0)} s`, JSON.stringify(a.count), 'stars', a.r.stars, a.r.reaction, `| lazy ${b.t.toFixed(0)} s`, b.r.stars);
  assert.ok(a.r.done && a.t > 55 && a.t < 125, `${a.t}`); assert.ok(a.count.caught / a.count.fall > 0.75); assert.equal(a.r.flips, 5 * ages.length); assert.ok(b.r.done && b.t < 130 && b.r.stars < a.r.stars / 2);
}
assert.ok(play([6, 13], { alone: true }).r.done);
console.log('ok');
