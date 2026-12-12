// node tests/paint.mjs — the rules of the light painters, with simple pretend hands.
import assert from 'node:assert/strict';
import { PAINT, PAINT_AGES, byAges } from '../src/config.js';
import { PaintRules, PICTURES } from '../src/paint/rules.js';
for (const [k, P] of Object.entries(PICTURES)) for (let u = 0; u <= 1; u += 0.01) { const [x, y] = P.way(u); assert.ok(Math.abs(x) <= 1.45 && Math.abs(y) <= 1.1, `${k} stays on the board: ${x.toFixed(2)}, ${y.toFixed(2)}`); }
function play(ages, { speed = 1.4, sloppy = 0.06 } = {}) { // the hands follow the first dark light
  const d = byAges(PAINT_AGES, ages), r = new PaintRules(PAINT, d, ages.length), n = {}, dt = 1 / 30, H = ages.flatMap((_, i) => [0, 1].map((k) => ({ x: 0, y: -0.5, who: i, k }))); let t = 0;
  for (; t < 400 && !r.done; t += dt) {
    for (const h of H) { const dark = r.dots.filter((q) => !q.on), q = dark.sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0] ?? { x: Math.sin(t + h.k), y: Math.cos(t * 1.3) * 0.8 }, dx = q.x - h.x, dy = q.y - h.y, l = Math.hypot(dx, dy) || 1, v = Math.min(l, speed * dt); if (speed) { h.x += dx / l * v + (Math.random() - 0.5) * sloppy; h.y += dy / l * v + (Math.random() - 0.5) * sloppy; } }
    for (const e of r.update(dt, H.map((h) => ({ x: h.x, y: h.y, who: h.who, down: true })))) n[e.type] = (n[e.type] ?? 0) + 1;
  }
  return { r, t, n };
}
for (const ages of [[4], [8], [13], [6, 13]]) {
  const a = play(ages), lazy = play(ages, { speed: 0 }); console.log(ages.join('+'), `${a.t.toFixed(0)} s`, JSON.stringify(a.n), `| lazy ${lazy.t.toFixed(0)} s`);
  assert.ok(a.r.done && a.t > 60 && a.t < 130, `${a.t}`); assert.equal(a.n.alive, PAINT.pictures + 1); assert.ok(lazy.r.done && lazy.t < 150); assert.ok(a.r.ink > 5);
}
console.log('ok');
