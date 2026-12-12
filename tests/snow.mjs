// node tests/snow.mjs — the rules of the snowball fight, with simple pretend players.
import assert from 'node:assert/strict';
import { SNOW, SNOW_AGES, byAges } from '../src/config.js';
import { SnowRules } from '../src/snow/rules.js';
function play(ages, { every = [1.2, 1], dodge = true, alone = false } = {}) {
  const d = byAges(SNOW_AGES, ages), r = new SnowRules(SNOW, d, ages.length), n = {}, dt = 1 / 30, me = ages.map(() => ({ k: 0, x: 0, low: 0 })); let t = 0, winner;
  for (; t < 300 && !r.done; t += dt) {
    const q = me.map((m, i) => {
      if (alone && i) return null; const home = ages.length > 1 ? (i ? -1.1 : 1.1) : 0, p = r.players[i], b = r.coming.find((o) => o.who === i && !o.over); m.k += dt; m.low = Math.max(0, m.low - dt);
      const want = dodge && b ? (b.x > home ? home - 0.5 : home + 0.5) : home; m.x += Math.max(-dt * 1.2, Math.min(dt * 1.2, want - m.x)); if (!t) m.x = home; let throws = 0; if (m.k > every[i]) { m.k = 0; if (p.balls) throws = 1; else m.low = 0.5; } return { x: m.x, home, throws, duck: m.low > 0 };
    });
    for (const e of r.update(dt, q)) { n[e.type] = (n[e.type] ?? 0) + 1; if (e.type === 'duel') winner = e.winner; }
  }
  return { r, t, n, winner };
}
for (const ages of [[4], [8], [13], [6, 13], [4, 4]]) {
  const a = play(ages), lazy = play(ages, { every: [999, 999], dodge: false });
  console.log(ages.join('+'), `${a.t.toFixed(0)} s stars ${a.r.stars}`, JSON.stringify(a.n), 'winner', a.winner, `| lazy ${lazy.t.toFixed(0)} s stars ${lazy.r.stars}`);
  assert.ok(a.r.done && a.t > 70 && a.t < 135, `${a.t}`); assert.ok(a.n.hit > 30); assert.ok((a.n.plain ?? 0) < a.n.hit * 0.3); assert.ok((a.n.splat ?? 0) <= (a.n.dodge ?? 0)); assert.ok(lazy.r.done && lazy.t < 150 && lazy.r.stars < a.r.stars * 0.6);
}
assert.equal(play([6, 13], { every: [1, 2.4] }).winner, 0, 'the one who hits more wins the friendly duel'); assert.ok(play([6, 13], { alone: true }).r.done);
console.log('ok');
