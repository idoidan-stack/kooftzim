// node tests/ease.mjs — a slow computer gets a smaller picture; a fast one, a short stall and a hidden page don't.
import assert from 'node:assert/strict';
import { Ease } from '../src/platform/ease.js';
const run = (fps, s, e = new Ease(), t0 = 1000, playing = true) => { const out = []; for (let t = 0; t < s * 1000; t += 1000 / 20) { const r = e.tick(t0 + t, typeof fps === 'function' ? fps(t / 1000) : fps, playing); if (r) out.push([t / 1000, r]); } return out; };
assert.deepEqual(run(30, 60), []);
assert.deepEqual(run(18, 60).map((x) => x[1]), [0.82, 0.66]); // two steps, never more
assert.ok(run(18, 60)[0][0] >= 7);
assert.deepEqual(run((t) => (t % 6 < 3 ? 15 : 30), 60), []); // short stalls
assert.deepEqual(run(10, 60, new Ease(), 1000, false), []); // menus
{ const e = new Ease(); for (let k = 0; k < 10; k++) assert.deepEqual(run(15, 5, e, 1000 + k * 60000), []); } // hidden in between
console.log('ok');
