// node tests/big-moves.mjs — choosing with an arm to the side and both hands up, with a shaky body.
import assert from 'node:assert/strict';
import { BigMoves } from '../src/platform/big-moves.js';

let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), A = 16 / 9;
// hands in torso lengths from their shoulder: [out, up] of the player's right and left hand
function body(R, L, { T = 0.2, arm = 1, noise = 0.012, hide = 0 } = {}) {
  const lm = new Float32Array(132), n = () => (rnd() - 0.5) * noise, put = (i, x, y, v = 0.95) => { lm[i * 4] = x + n(); lm[i * 4 + 1] = y + n(); lm[i * 4 + 3] = v; };
  put(11, 0.55, 0.4); put(12, 0.45, 0.4); put(23, 0.53, 0.4 + T); put(24, 0.47, 0.4 + T);
  put(16, 0.45 - R[0] * arm * T / A, 0.4 - R[1] * arm * T, rnd() < hide ? 0.2 : 0.9); put(15, 0.55 + L[0] * arm * T / A, 0.4 - L[1] * arm * T, rnd() < hide ? 0.2 : 0.9); return lm;
}
function run(list, o = {}, can = { step: true, yes: true }) { // list = [[seconds, right hand, left hand]]
  const got = []; let t = 1000; const m = new BigMoves({ onStep: (d) => got.push(d > 0 ? 'R' : 'L'), onYes: () => got.push('yes') }); m.hold(0, t); let k = 0;
  for (const [sec, R, L] of list) for (const end = t + sec * 1000; t < end; t += 33) { if (k++ % 2 === 0) m.detect(R ? body(R, L, o) : null, A, t); m.frame(0.033, t, can); }
  return got.join(' ');
}
const down = [0.2, -0.95], out = [0.98, 0.02], up = [0.25, 0.95], rest = [1, down, down];
for (const o of [{}, { T: 0.12 }, { arm: 0.8 }, { hide: 0.15 }, { noise: 0.03 }]) {
  assert.equal(run([rest, [0.7, out, down], rest], o), 'R', JSON.stringify(o)); assert.equal(run([rest, [0.7, down, out], rest], o), 'L');
  assert.equal(run([rest, [1.8, up, up], rest], o), 'yes', JSON.stringify(o));
}
assert.equal(run([rest, [2.3, out, down], rest]), 'R R R', 'an arm that stays goes on');
assert.equal(run([[6, down, down]]), '', 'standing chooses nothing'); assert.equal(run([rest, [3, up, down], rest]), '', 'one hand up is not yes');
assert.equal(run([rest, [3, out, out], rest]), '', 'both arms out are nothing'); assert.equal(run([rest, [0.5, up, up], rest]), '', 'a quick cheer is not yes');
assert.equal(run([[4, up, up], rest]), '', 'hands that were up before must come down first'); assert.equal(run([[2, up, up], rest, [1.8, up, up], rest]), 'yes');
assert.equal(run([rest, [2, up, up], [3, up, up]]), 'yes', 'one yes only'); assert.equal(run([rest, [2, out, down]], {}, { yes: true }), '', 'no steps where there is nothing to turn');
assert.equal(run([rest, [0.6, up, up], [2, null, null]]), '', 'the player left');
console.log('ok');
