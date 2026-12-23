// node tests/city.mjs — a day of the good giant, with pretend players.
import assert from 'node:assert/strict';
import { CITY, CITY_AGES, byAges } from '../src/config.js';
import { CityActor } from '../src/city/player.js';
import { CityRules, JOBS } from '../src/city/rules.js';
import { places } from '../src/guest/rules.js';

const A = 16 / 9, V = { x0: -A / 2, x1: A / 2, y0: 0, y1: 1 }, dt = 1 / 30;
function play(ages, { lazy = false, gone = 1e9, view = V } = {}) {
  const n = ages.length, r = new CityRules(CITY, byAges(CITY_AGES, ages), n), who = ages.map((_, i) => new CityActor(i, n)), c = {}, time = {}; let t = 0; for (const a of who) a.lazy = lazy;
  for (; t < 900 && !r.done; t += dt) {
    time[r.job] = (time[r.job] ?? 0) + dt; const bodies = who.map((a, i) => { const b = places(a.step(dt, r).lm, A); return i === 0 && t > gone ? null : b; }); for (const e of r.update(dt, bodies, view)) { const k = e.type === 'help' ? `help ${e.name}` : e.type; c[k] = (c[k] ?? 0) + 1; }
    assert.ok(r.progress >= 0 && r.progress <= 1 && r.night >= 0 && r.night <= 1); for (const q of [...r.things, r.cloud, r.train, r.moon]) if (q && 'x' in q) assert.ok(Number.isFinite(q.x + q.y), `${r.job}`);
  }
  return { r, t, c, time };
}
for (const ages of [[4], [8], [14], [6, 30]]) {
  const g = play(ages), z = play(ages, { lazy: true }), h = Object.keys(g.c).filter((k) => k.startsWith('help'));
  console.log(ages.join('+'), `good ${g.t.toFixed(0)} s stars ${g.r.stars} ${h.join(',') || 'no help'} | ${JOBS.map((k) => `${k} ${(g.time[k] ?? 0).toFixed(0)}`).join(' ')} | miss ${g.c.miss ?? 0} wild ${g.c.wild ?? 0} bounce ${g.c.bounce ?? 0} pass ${g.c.pass ?? 0} | lazy ${z.t.toFixed(0)} s ${JOBS.map((k) => (z.time[k] ?? 0).toFixed(0))}`);
  assert.ok(g.r.done && g.t > 70 && g.t < 230, `${g.t}`); assert.ok(h.length === 0, `a good giant needs no help: ${h}`); assert.ok(z.r.done && z.t < 480, `standing still also reaches the end (${z.t})`); assert.ok(z.r.stars < g.r.stars);
}
assert.ok(play([8, 8], { gone: 25 }).r.done, 'one of two leaves: the other goes on');
assert.ok(play([8], { view: { x0: -A / 2, x1: A / 2, y0: 0.13, y1: 0.95 } }).r.done, 'a wide phone');
console.log('ok');
