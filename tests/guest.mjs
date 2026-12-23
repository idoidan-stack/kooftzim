// node tests/guest.mjs — Poof's visit with pretend players, and the live picture that waits for the body.
import assert from 'node:assert/strict';
import { GUEST, GUEST_AGES, byAges } from '../src/config.js';
import { Actor } from '../src/guest/actor.js';
import { Trail } from '../src/guest/mirror.js';
import { GuestRules, anchor, dist, places } from '../src/guest/rules.js';

const A = 16 / 9, VIEW = { x0: -A / 2, x1: A / 2, y0: 0, y1: 1 };
function play(ages, kind = 'good') { // 'good', 'lazy' (stands still), 'wild' (waves fast near him while he wants quiet)
  const d = byAges(GUEST_AGES, ages), n = ages.length, r = new GuestRules(GUEST, d, n), who = ages.map((_, i) => new Actor(i, n)), dt = 1 / 30, c = {}, time = {}; let t = 0; if (kind === 'lazy') for (const a of who) a.lazy = true;
  for (; t < 900 && !r.done; t += dt) {
    const bodies = who.map((a) => { const b = places(a.step(dt, r).lm, A); if (kind === 'wild' && r.phase === 'pet') { b.hand[1] = { x: r.pos.x + Math.sin(t * 22) * b.T * 0.6, y: r.pos.y }; } return b; });
    time[r.phase] = (time[r.phase] ?? 0) + dt; for (const e of r.update(dt, bodies, VIEW)) c[e.type] = (c[e.type] ?? 0) + 1;
    assert.ok(Number.isFinite(r.pos.x + r.pos.y) && r.progress >= 0 && r.progress <= 1);
    if (r.fly === 0 && r.gap <= 0 && !r.done && r.body && r.seat.on !== 'free') { const q = anchor(r.seat, r.body); if (r.seat.on !== 'hide') q.y = Math.min(q.y, 1 - r.T * 0.416); assert.ok(dist(r.pos, q) < 1e-6, 'he sits exactly on his seat'); }
  }
  return { r, t, c, time };
}
for (const ages of [[4], [8], [14], [6, 30]]) {
  const g = play(ages), z = play(ages, 'lazy'), w = play(ages, 'wild');
  console.log(ages.join('+'), `good ${g.t.toFixed(0)} s stars ${g.r.stars} help ${g.c.help ?? 0} ${Object.entries(g.time).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(' ')} | lazy ${z.t.toFixed(0)} s help ${z.c.help} | wild frights ${w.r.frights} ${w.t.toFixed(0)} s`);
  assert.ok(g.r.done && g.t > 60 && g.t < 220 && !g.c.fright, `${JSON.stringify(g.c)}`); assert.ok((g.c.help ?? 0) <= 2, 'a player who does the right thing needs no help');
  assert.ok(z.r.done && z.t > g.t && z.t < 420, 'even standing still the visit reaches its end'); assert.ok(w.r.done && w.r.frights > 0 && w.r.frights <= 4);
}
// one of two goes away in the middle
{ const r = new GuestRules(GUEST, byAges(GUEST_AGES, [8, 8]), 2), who = [new Actor(0, 2), new Actor(1, 2)]; let t = 0; for (; t < 600 && !r.done; t += 1 / 30) r.update(1 / 30, who.map((a, i) => (i === 0 && t > 20 ? null : places(a.step(1 / 30, r).lm, A))), VIEW); assert.ok(r.done, 'the visit goes on with who is here'); }
// the trail: a body between two detections is found in between, also when the hand is fast
{ const T = new Trail(), lm = (x) => Float32Array.from({ length: 132 }, (_, i) => (i % 4 === 0 ? x : i % 4 === 3 ? 1 : 0.5)); for (let k = 0; k < 10; k++) T.push(k * 66, lm(k * 0.05)); assert.ok(Math.abs(T.at(330 + 33)[0] - 5.5 * 0.05) < 0.006, `${T.at(363)[0]}`); assert.equal(T.at(5000), null, 'too old: nobody'); T.push(660, null); assert.equal(T.at(660), null); }
console.log('ok');
