// node tests/blink.mjs — blinks are found in a made-up row of eye values, and the rules of the staring contest.
import assert from 'node:assert/strict';
import { STARE, STARE_AGES, byAges } from '../src/config.js';
import { StareRules } from '../src/blink/rules.js';
import { BlinkSense } from '../src/blink/sense.js';
function run({ fps, open, shut, noise, at, dur, sec = 24, down = null }) {
  const s = new BlinkSense(), got = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  for (let t = 0; t < sec; t += (1 + rnd() * 0.5) / fps) { const b = at.find((a) => t >= a && t < a + dur), k = b == null ? 0 : Math.sin((t - b) / dur * Math.PI) ** 0.5; let v = open + (shut - open) * k + rnd() * noise; if (down && t > down[0] && t < down[1]) v += 0.2 * Math.min(1, (t - down[0]) / 1.5); if (s.update(t, v) === 'close') got.push(t); }
  return at.filter((a) => got.some((g) => g >= a - 0.05 && g < a + dur + 0.1)).length + ' of ' + at.length + ' extra ' + got.filter((g) => !at.some((a) => g >= a - 0.05 && g < a + dur + 0.1)).length;
}
const at = [3, 5.3, 7.1, 9.6, 12, 15.2, 18, 21];
for (const [fps, dur] of [[25, 0.2], [15, 0.22], [12, 0.25], [10, 0.3]]) for (const [open, shut] of [[0.05, 0.7], [0.2, 0.75], [0.35, 0.85]]) { const r = run({ fps, open, shut, noise: 0.06, at, dur }); console.log(`${fps} fps, blink ${dur} s, open ${open}: ${r}`); assert.equal(r, '8 of 8 extra 0'); }
assert.equal(run({ fps: 15, open: 0.1, shut: 0.7, noise: 0.08, at: [], dur: 0.2 }), '0 of 0 extra 0');
assert.equal(run({ fps: 15, open: 0.1, shut: 0.7, noise: 0.06, at: [], dur: 0.2, down: [4, 12] }), '0 of 0 extra 0', 'looking down a little is not a blink');
const s = new BlinkSense(); s.update(0, 0.1); s.update(0.1, 0.1); s.update(0.2, null); assert.equal(s.update(0.9, null), null); assert.equal(s.update(1, 0.6), null, 'a new face is learned first');
// hold: after how many seconds each player blinks in a round; away: when somebody leaves for a moment
function play(ages, hold, { away = null, faces = true } = {}) {
  const r = new StareRules(STARE, ages.map((a) => byAges(STARE_AGES, [a]))), n = {}, how = [], dt = 1 / 30; let t = 0, f = 0;
  for (; t < 400 && !r.done; t += dt) {
    const closed = []; ages.forEach((_, i) => { if (r.phase === 'stare' && r.lanes[i].out == null && r.t >= hold[i]) closed.push(i); if (r.phase === 'flies' && (f + i * 9) % 25 === 0) closed.push(i); }); f++;
    for (const e of r.update(dt, ages.map((_, i) => faces && !(i === 0 && away && t > away[0] && t < away[1])), closed)) { n[e.type] = (n[e.type] ?? 0) + 1; if (e.type === 'end') how.push(e.how + (e.winner ?? '')); }
  }
  return { r, n, how, t };
}
for (const [ages, hold, want] of [[[6], [99], 'player0'], [[6], [3], 'owl'], [[13], [99], 'player0'], [[6, 9], [4, 8], 'winner1'], [[6, 9], [9, 4], 'winner0'], [[6, 9], [5, 5.15], 'together'], [[4, 13], [99, 99], 'both']]) {
  const a = play(ages, hold); console.log(ages.join('+'), 'hold', hold.join('/'), `${a.t.toFixed(0)} s stars ${a.r.stars} best ${a.r.best.toFixed(1)}`, a.how.join(' '), JSON.stringify(a.n)); assert.ok(a.r.done && a.t < 150 && a.how.length === 3 && a.how.every((h) => h === want)); assert.ok(a.r.stars >= 3 && a.r.best <= 24.1);
}
const b = play([6, 9], [6, 9], { away: [8, 12] }); assert.ok(b.r.done && b.n.lost === 1 && b.how.length === 3, 'a round starts again when somebody left');
const c = play([6], [5], { faces: false }); assert.ok(!c.r.done && c.n.where > 10 && !c.how.length);
console.log('ok');
