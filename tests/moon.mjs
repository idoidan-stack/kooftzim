// node tests/moon.mjs — the rules of Moon Guards, with simple pretend players.
import assert from 'node:assert/strict';
import { MOON, MOON_AGES, byAges } from '../src/config.js';
import { MoonRules, segDist } from '../src/moon/rules.js';

assert.equal(segDist(0, 1, -1, 0, 1, 0), 1); assert.equal(segDist(3, 0, -1, 0, 1, 0), 2);
const home = (x, big) => (big ? { x, sh: 1.28, arm: 0.52, hip: 0.85 } : { x, sh: 0.93, arm: 0.38, hip: 0.62 });

// A player whose hands move toward the things to catch at a human speed.
function play(ages, { lazy = false, speed = 2.2, alone = false } = {}) {
  const homes = ages.length > 1 ? [home(0.75, ages[0] > 12), home(-0.75, ages[1] > 12)] : [home(0, ages[0] > 12)];
  const r = new MoonRules(MOON, byAges(MOON_AGES, ages), homes), count = {}, dt = 1 / 30;
  const bodies = homes.map((h) => ({ h, hands: [-1, 1].map((s) => ({ s, x: h.x + s * 0.2, y: h.hip, px: 0, py: 0, v: 0 })) }));
  let t = 0;
  for (; t < 300 && !r.done; t += dt) {
    for (const b of bodies) {
      for (const g of b.hands) {
        const aim = lazy ? null : r.items.filter((o) => !o.over && o.kind !== 'grumpy' && Math.hypot(o.x - b.h.x, o.y - b.h.sh) < b.h.arm + 0.75 && (o.big || (o.x - b.h.x) * g.s >= -0.1) && (o.kind !== 'meteor' || o.age > o.flight - 0.8)).sort((p, q) => p.age < q.age ? 1 : -1)[0];
        const to = aim ? [aim.x, aim.y] : [b.h.x + g.s * 0.2, b.h.hip], dx = to[0] - g.x, dy = to[1] - g.y, l = Math.hypot(dx, dy), step = Math.min(l, speed * dt);
        g.px = g.x; g.py = g.y; if (l > 1e-4) { g.x += dx / l * step; g.y += dy / l * step; }
        const rx = g.x - b.h.x, ry = g.y - b.h.sh, rr = Math.hypot(rx, ry), max = b.h.arm + 0.2; // arms have a length
        if (rr > max) { g.x = b.h.x + rx / rr * max; g.y = b.h.sh + ry / rr * max; }
        g.v = Math.hypot(g.x - g.px, g.y - g.py) / dt;
      }
      b.parts = [[b.h.x, b.h.hip, b.h.x, b.h.sh + 0.3, 0.12], [b.h.x, 0, b.h.x, b.h.hip, 0.12]];
    }
    for (const e of r.update(dt, bodies.map((b, i) => (alone && i ? null : b)))) count[e.type === 'new' ? `new ${e.item.kind}` : e.type] = (count[e.type === 'new' ? `new ${e.item.kind}` : e.type] ?? 0) + 1;
  }
  return { r, t, count };
}
for (const ages of [[4], [8], [13], [6, 13], [4, 4]]) {
  const a = play(ages), made = (a.count['new bubble'] ?? 0) + a.count['new meteor'] + a.count['new storm'];
  console.log(ages.join('+'), `${a.t.toFixed(0)} s`, JSON.stringify(a.count), 'stars', a.r.stars);
  assert.ok(a.r.done && a.t > 95 && a.t < 135); assert.ok(a.count.hit / made > 0.7, `most can be reached: ${a.count.hit} of ${made}`);
  const b = play(ages, { lazy: true }); assert.ok(b.r.done, 'also ends by itself'); assert.ok(b.count.hit ?? 0 <= made * 0.3);
}
assert.ok(play([6, 13], { alone: true }).r.stars > 15, 'one of two left: the other goes on alone');
console.log('ok');
