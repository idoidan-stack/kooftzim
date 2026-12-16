// node tests/duet.mjs — the rules of "Me and me", with the built-in dance as pretend players.
import assert from 'node:assert/strict';
import { DUET, DUET_AGES, byAges } from '../src/config.js';
import { dance } from '../src/duet/dance.js';
import { DuetRules, Recording, likeness, limbs } from '../src/duet/rules.js';

// kind: 'copy' = dances the same dance again in the duet, 'other' = a different dance, 'still', 'away' (nobody seen)
function play(ages, kind = 'copy') {
  const d = byAges(DUET_AGES, ages), r = new DuetRules(DUET, d, ages.length), dt = 1 / 15, n = {}; let t = 0;
  for (; t < 400 && !r.done; t += dt) {
    const inputs = ages.map((_, i) => {
      if (kind === 'away') return null; if (kind === 'still') return dance(0, 0);
      const p = r.phase, mine = i; // in the duet one dances what the partner recorded: a copy is that dance
      if (p === 'duet') return kind === 'copy' ? dance(r.t, r.partner(i)) : dance(r.t + 3, 1 - r.partner(i));
      return dance(r.t, mine);
    });
    for (const e of r.update(dt, inputs)) n[e.type] = (n[e.type] ?? 0) + 1;
    for (const e of r.echoes()) assert.ok(r.recs[e.rec] && e.time >= 0 && e.time <= r.len + 0.01, `echo time ${e.time}`);
    assert.ok(Number.isFinite(r.progress));
  }
  return { r, t, n };
}
const body = dance(1.3, 0), f = limbs(body.world, body.lm);
assert.ok(likeness(f, f) > 0.99, 'the same body'); assert.ok(likeness(f, limbs(dance(3, 0).world, dance(3, 0).lm)) < 0.9, 'another move');
const rec = Recording.demo(4); assert.ok(Math.abs(rec.length - 4) < 0.1 && rec.seen === 1 && rec.sample(2.03).lm.length === 132);
for (const ages of [[4], [8], [14], [5, 9]]) {
  const copy = play(ages), other = play(ages, 'other'), still = play(ages, 'still'), away = play(ages, 'away');
  console.log(ages.join('+'), `${copy.t.toFixed(0)} s stars ${copy.r.stars} together ${(copy.r.together * 100).toFixed(0)}% | other ${(other.r.together * 100).toFixed(0)}% stars ${other.r.stars} | still stars ${still.r.stars} | away ${away.t.toFixed(0)} s ${JSON.stringify(away.n)}`);
  assert.ok(copy.r.done && copy.t > 50 && copy.t < 160, `${copy.t}`);
  assert.ok(copy.r.together > 0.6 && other.r.together < copy.r.together - 0.3, 'dancing like the echo counts');
  assert.ok(copy.r.stars > other.r.stars && other.r.stars > still.r.stars, 'more stars for dancing, and more for dancing together');
  assert.ok(away.r.done && away.n.empty === ages.length && away.n.demo === ages.length && away.r.recs.every((q) => q.demo), 'nobody seen: once more, then the built-in dance');
}
console.log('ok');
