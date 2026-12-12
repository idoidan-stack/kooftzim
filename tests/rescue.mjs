// node tests/rescue.mjs — the rules of the rescue team, with simple pretend players.
import assert from 'node:assert/strict';
import { RESCUE, RESCUE_AGES, byAges } from '../src/config.js';
import { RescueRules } from '../src/rescue/rules.js';

function play(ages, { active = true, crooked = 0, away = null } = {}) {
  const d = byAges(RESCUE_AGES, ages), r = new RescueRules(RESCUE, d, ages.length), n = {}, when = {}, dt = 1 / 30, P = ages.map((a, i) => ({ x: 0, k: i * 0.4 })); let t = 0;
  for (; t < 400 && !r.done; t += dt) {
    const inputs = P.map((p, i) => {
      if (away === i) return null; if (!active) return { pulls: 0, pumps: 0, steps: 0, x: 0, duck: false, hands: [-0.5, -0.5] };
      p.k += dt * 1.2; const beat = p.k > 1 ? ((p.k -= 1), 1) : 0, f = r.flames?.find((q) => q.left > 0); if (f) p.x += Math.max(-1.5 * dt, Math.min(1.5 * dt, f.x - p.x));
      return { pulls: beat, pumps: beat, steps: beat * 2, x: p.x, duck: !!r.block && r.block.t > 0.8 + i * 0.4, hands: [-0.5 + crooked * (i ? 1 : 0.5), -0.5 - crooked * (i ? -1 : 0.5)] };
    });
    for (const e of r.update(dt, inputs)) { n[e.type] = (n[e.type] ?? 0) + 1; if (e.type === 'saved') when[e.name] = +t.toFixed(0); }
  }
  return { r, t, n, when };
}
for (const ages of [[4], [8], [13], [6, 13], [4, 4]]) {
  const a = play(ages), lazy = play(ages, { active: false }), bent = play(ages, { crooked: 0.9 }); console.log(ages.join('+'), `${a.t.toFixed(0)} s stars ${Math.round(a.r.stars)}`, JSON.stringify(a.when), JSON.stringify(a.n), `| lazy ${lazy.t.toFixed(0)} s stars ${Math.round(lazy.r.stars)} | crooked ${bent.t.toFixed(0)} s`);
  assert.ok(a.r.done && a.t > 70 && a.t < 150, `${a.t}`); assert.equal(a.n.saved, 4); assert.equal(a.n.out, RESCUE.flames); assert.equal(a.n.swap ?? 0, ages.length > 1 ? 1 : 0); assert.equal(a.n.through, 3);
  assert.ok(lazy.r.done && lazy.t < 210, `lazy ${lazy.t}`); assert.ok(bent.r.done && bent.n.wobble >= 1 && bent.t < a.t + 25); assert.ok(a.r.stars > lazy.r.stars + 10);
}
const alone = play([6, 8], { away: 1 }); assert.ok(alone.r.done && alone.t < 210, 'one of two went away'); console.log('ok');
