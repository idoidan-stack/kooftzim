// node tests/garden-poses.mjs — the garden's pose rules, on a synthetic body (no camera).
import assert from 'node:assert/strict';
import { fakeBody } from './fake-body.js';
import { poseFeatures } from '../src/pose-match.js';
import { checkCalm, armsUp, Stillness } from '../src/garden/poses.js';

const A = 16 / 9;
export const BODIES = {
  stand: {}, mountain: { upper: [0.25, 1, 0], fore: [-0.25, 1, 0] }, butterfly: { upper: [1, 0.05, 0] },
  treeL: { upper: [0.25, 1, 0], fore: [-0.25, 1, 0], thighL: [0.8, -0.8, 0.2], shinL: [-0.8, -0.6, 0] },
  treeR: { upper: [0.25, 1, 0], fore: [-0.25, 1, 0], thighR: [0.8, -0.8, 0.2], shinR: [-0.8, -0.6, 0] },
  lowTree: { thighL: [0.35, -1, 0.1], shinL: [0, -1, -0.6] }, star: { upper: [0.7, 0.7, 0], thigh: [0.4, -1, 0] },
};
const run = (id, body, tol = 1, not = null) => { const { lm, world } = fakeBody(BODIES[body]); return checkCalm(id, poseFeatures(lm, world, A, null), lm, tol, not); };

for (const [id, good] of [['mountain', ['mountain', 'treeL', 'treeR']], ['butterfly', ['butterfly']], ['tree', ['treeL', 'treeR']]])
  for (const b of ['stand', 'mountain', 'butterfly', 'treeL', 'treeR']) assert.equal(run(id, b).ok, good.includes(b), `${id} / ${b}`);
// the animals
Object.assign(BODIES, { starfish: { upper: [0.8, 0.6, 0], thigh: [0.45, -1, 0], shin: [0.3, -1, 0] }, flamingoL: { upper: [1, 0.1, 0], thighL: [0.6, -0.8, 0.2], shinL: [-0.5, -0.7, 0] }, cat: { upper: [0.35, -1, 0], fore: [0.1, 1, 0.1] } });
for (const [id, good] of [['starfish', ['starfish']], ['cat', ['cat']], ['flamingo', ['flamingoL', 'treeL', 'treeR']]])
  for (const b of ['stand', 'mountain', 'butterfly', 'starfish', 'flamingoL', 'cat', 'treeL', 'treeR']) for (const tol of [0.9, 1, 1.3]) assert.equal(run(id, b, tol).ok, good.includes(b), `${id} / ${b} / ${tol}`);
assert.equal(run('flamingo', 'flamingoL').arms, true); assert.equal(run('flamingo', 'treeL').arms, false);
assert.equal(run('tree', 'treeL').leg, 'A'); assert.equal(run('tree', 'treeR').leg, 'B');
assert.equal(run('tree', 'treeL', 1, 'A').ok, false, 'the second tree needs the other leg');
assert.equal(run('tree', 'treeR', 1, 'A').ok, true);
assert.equal(run('tree', 'stand', 1.6).ok, false, 'standing is never a tree, even when forgiving');
assert.equal(run('mountain', 'butterfly', 1.6).ok, false); assert.equal(run('butterfly', 'mountain', 1.6).ok, false);
assert.equal(checkCalm('tree', null, null).ok, false);
const arms = (b) => { const { lm, world } = fakeBody(BODIES[b]); return armsUp(poseFeatures(lm, world, A, null)); };
assert.ok(arms('stand') < 0.15 && arms('mountain') > 0.9, `${arms('stand')} ${arms('mountain')}`);

// stillness: camera jitter = calm, swaying = less calm, waving about = not calm
const level = (move) => {
  const s = new Stillness(); let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
  for (let i = 0; i < 60; i++) { const { lm } = fakeBody(BODIES.mountain, { x: 0.5 + move(i / 13) }); for (let k = 0; k < 132; k++) if (k % 4 < 2) lm[k] += rnd() * 0.006; s.push(lm, A, i * 77); }
  return s.calm(0.2, 1.1);
};
const calm = level(() => 0), sway = level((t) => Math.sin(t * 2) * 0.03), wild = level((t) => Math.sin(t * 7) * 0.08);
console.log({ calm, sway, wild });
assert.ok(calm > 0.9 && sway < calm && sway > 0.3 && wild < 0.15);
console.log('ok');
