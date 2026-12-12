// node tests/runner-side.mjs — side steps in Runner, with a pretend player who runs in place.
import assert from 'node:assert/strict';
import { difficulty } from '../src/config.js';
import { Motion } from '../src/motion.js';
import { fakeBody } from './fake-body.js';

const TORSO = 0.48 * 0.3; // of the pretend body, in picture heights
// x(t) = where the player stands, in torso lengths (+ = the player's right, seen mirrored); lean in radians
function run(age, x, sec, { on = () => {}, lean = () => 0, fps = 12 } = {}) {
  const m = new Motion(); m.setDifficulty(difficulty(age)); const out = [];
  for (let i = 0; i < sec * fps; i++) {
    const t = i / fps, sway = 0.1 * Math.sin(t * 2 * Math.PI * 1.4), at = (x(t) + sway) * TORSO * 9 / 16, b = fakeBody({}, { x: 0.5 - at });
    const l = lean(t) * TORSO * 9 / 16; for (const k of [0, 7, 8, 11, 12]) b.lm[k * 4] -= l; for (let j = 0; j < 132; j++) if (j % 4 < 2) b.lm[j] += (Math.random() - 0.5) * 0.004;
    m.update(b.lm, 1000 + t * 1000, b.world); if (!i) m.forceBaseline(); on(m, t, 1000 + t * 1000); out.push({ t, lane: m.currentLane, side: m.visualSide(1000 + t * 1000, 2.2) });
  }
  return { m, out, lanes: (a, b) => new Set(out.filter((q) => q.t >= a && q.t <= b).map((q) => q.lane)) };
}
const only = (s, v, msg) => assert.deepEqual([...s], [v], msg), step = (from, to, at, dur = 0.35) => (t) => from + (to - from) * Math.max(0, Math.min(1, (t - at) / dur));
for (const age of [4, 6, 8, 13]) {
  const still = run(age, () => 0, 20); only(still.lanes(0, 20), 0, `${age}: running in place is not a step`); assert.ok(Math.max(...still.out.map((q) => Math.abs(q.side))) < 0.5, `${age}: calm while running`);
  for (const d of [-1, 1]) {
    const r = run(age, (t) => (t < 5 ? step(0, 0.6 * d, 3)(t) : step(0.6 * d, 0, 5)(t)), 8); only(r.lanes(3.45, 4.9), d, `${age}: a step of 0.6`); only(r.lanes(5.6, 8), 0, `${age}: and back`);
    const l = run(age, () => 0, 6, { lean: (t) => step(0, 0.6 * d, 3)(t) }); only(l.lanes(3.5, 4.5), d, `${age}: leaning`);
    const far = run(age, (t) => (t < 4 ? -0.9 * d * Math.min(1, t / 1) : -0.9 * d + step(0, 0.6 * d, 5)(t)), 7, { on: (m, t, now) => { if (Math.abs(t - 4) < 0.01) m.announceSide(d, now); } }); only(far.lanes(5.5, 6.5), d, `${age}: one step is enough after drifting the other way`);
    const wait = run(age, step(0, 0.6 * d, 2), 8, { on: (m, t, now) => { if (Math.abs(t - 1.5) < 0.01) m.announceSide(d, now); } }); only(wait.lanes(2.5, 8), d, `${age}: waiting aside for the crates`);
    const stay = run(age, step(0, 0.6 * d, 2), 12); only(stay.lanes(9, 12), 0, `${age}: a new middle`);
  }
}
console.log('ok');
