// node tests/mirrors.mjs — the five crazy mirrors with pretend players.
import assert from 'node:assert/strict';
import { MIRRORS, MIRROR_AGES, byAges } from '../src/config.js';
import { places } from '../src/guest/rules.js';
import { MirrorActor } from '../src/mirrors/player.js';
import { MirrorRules, ROOMS, arm, balloon, dist } from '../src/mirrors/rules.js';

const A = 16 / 9, V = { x0: -A / 2, x1: A / 2, y0: 0, y1: 1 }, dt = 1 / 30;
function play(ages, { lazy = false, gone = 1e9 } = {}) {
  const n = ages.length, r = new MirrorRules(MIRRORS, byAges(MIRROR_AGES, ages), n), who = ages.map((_, i) => new MirrorActor(i, n)), c = {}, time = {}; let t = 0, long = 0, big = 0, tall = 1, small = 1; for (const a of who) a.lazy = lazy;
  for (; t < 900 && !r.done; t += dt) {
    const bodies = who.map((a, i) => { const b = places(a.step(dt, r).lm, A); return i === 0 && t > gone ? null : b; }); time[r.room] = (time[r.room] ?? 0) + dt; for (const e of r.update(dt, bodies, V)) c[e.type] = (c[e.type] ?? 0) + 1;
    if (r.room !== 'arms') assert.ok(r.lanes.every((q) => q.arms.every((a) => !a.aim)), 'no arm stays long in the next mirror');
    assert.ok(r.progress >= 0 && r.progress <= 1); for (const [i, q] of r.lanes.entries()) { big = Math.max(big, q.head); tall = Math.max(tall, q.tall); small = Math.min(small, q.tall); if (bodies[i]) for (const h of [0, 1]) { const m = arm(bodies[i], h, q.arms[h]); assert.ok(Number.isFinite(m.tip.x + m.tip.y)); long = Math.max(long, q.arms[h].ext / bodies[i].T); } }
  }
  return { r, t, c, time, long, big, tall, small };
}
for (const ages of [[4], [8], [14], [6, 30]]) {
  const g = play(ages), z = play(ages, { lazy: true });
  console.log(ages.join('+'), `good ${g.t.toFixed(0)} s stars ${g.r.stars} help ${g.c.help ?? 0} bonk ${g.c.bonk ?? 0} | ${ROOMS.map((k) => `${k} ${g.time[k].toFixed(0)}`).join(' ')} | arm ${g.long.toFixed(1)}T head ×${g.big.toFixed(1)} tall ${g.small.toFixed(2)}..${g.tall.toFixed(2)} | lazy ${z.t.toFixed(0)} s help ${z.c.help}`);
  assert.ok(g.r.done && g.t > 70 && g.t < 220, `${g.t}`); assert.ok((g.c.help ?? 0) <= 1 && !g.c.bonk); assert.ok(g.long > 1.2 && g.big > 2 && g.tall > 1.4 && g.small < 0.6, 'really bent'); assert.ok(z.r.done && z.t > g.t && z.t < 460, `standing still also reaches the end (${z.t})`); assert.ok(z.r.stars < g.r.stars);
}
assert.ok(play([8, 8], { gone: 25 }).r.done, 'one of two leaves: the other goes on');
{ // a short arm is the real arm; a long one ends at the star; the balloon stays in the picture
  const b = places(new MirrorActor(0, 1).step(dt, null).lm, A), m = arm(b, 1, { ext: 0, bx: 0, by: 0 }); assert.ok(dist(m.tip, b.hand[1]) < b.T * 0.12); const h = balloon(b, 2.5, V); assert.ok(h.c.y + h.ry * h.k <= 1.0001 || h.c.y >= b.nose.y - b.T * 0.3);
}
console.log('ok');
