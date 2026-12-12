// node tests/band.mjs — the rules of the monster band, with simple pretend players.
import assert from 'node:assert/strict';
import { BAND, BAND_AGES, byAges } from '../src/config.js';
import { BandRules, MOVES } from '../src/band/rules.js';
function play(ages, { rate = [1, 1], alone = false } = {}) {
  const d = byAges(BAND_AGES, ages), r = new BandRules(BAND, d, ages.length), n = {}, dt = 1 / 30, k = [0, 0]; let t = 0, last = null;
  assert.equal(r.moves.length, BAND.rounds); r.moves.forEach((m, i) => assert.ok(!i || m !== r.moves[i - 1]));
  for (; t < 400 && !r.done; t += dt) {
    const p = r.phase, q = ages.map((_, i) => { if (alone && i) return null; const out = { energy: 0.6 * rate[i] }; if (p.type === 'copy' && p.who.includes(i)) { const C = MOVES[p.move]; k[i] += dt * d.bpm / 60 * C.plenty / 8 * rate[i]; if (k[i] >= 1) { k[i]--; out[C.count] = 1; } } return out; });
    for (const e of r.update(dt, q)) { n[e.type] = (n[e.type] ?? 0) + 1; last = e; }
  }
  assert.equal(last.type, 'done'); assert.equal(r.layers, BAND.rounds, 'the whole song in the end'); return { r, t, n };
}
for (const ages of [[4], [8], [13], [6, 13], [4, 4]]) {
  const a = play(ages, { rate: [1.15, 1.15] }), slow = play(ages, { rate: [0.7, 0.7] }), off = play(ages, { rate: [0, 0] });
  console.log(ages.join('+'), `${a.t.toFixed(0)} s, rounds ${a.r.got}, stars ${a.r.stars}`, JSON.stringify(a.n), `| slow: rounds ${slow.r.got} stars ${slow.r.stars} | nothing: ${off.t.toFixed(0)} s stars ${off.r.stars}`);
  assert.equal(a.r.got, BAND.rounds); assert.ok(a.t > 60 && a.t < 125); assert.equal(off.r.stars, 0); assert.ok(off.t < 220); if (Math.max(...ages) < 5) assert.ok(slow.r.got >= 7, 'little ones may be slow'); assert.ok(Math.abs(a.r.progress - 1) < 0.02);
}
assert.equal(play([6, 13], { alone: true, rate: [1.15, 0] }).r.got, BAND.rounds, 'one of two left');
console.log('ok');
