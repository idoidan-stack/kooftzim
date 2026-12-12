// node tests/giant.mjs — steps, statues and the rules of the Sleeping Giant (no camera).
import assert from 'node:assert/strict';
import { fakeBody } from './fake-body.js';
import { GIANT, giantLevel } from '../src/config.js';
import { Steps, Statue } from '../src/giant/senses.js';
import { GiantRules } from '../src/giant/rules.js';

const A = 16 / 9, noise = (lm, n) => lm.map((q, i) => (i % 4 < 2 ? q + (Math.random() - 0.5) * n : q));
const lift = (side, h) => ({ [`thigh${side}`]: [0.05, -1 + h, h * 0.9], [`shin${side}`]: [0, -1, 0] });

// ---- steps: every age, at 8, 15 and 30 pictures a second
const steps = (fps, perSec, h, age, sec = 10, o = {}, hide = []) => {
  const s = new Steps(), need = giantLevel([age]).stepHeight; let n = 0;
  for (let t = 0; t < sec * 1000; t += 1000 / fps) {
    const ph = t / 1000 * perSec, up = Math.max(0, Math.sin((ph % 1) * Math.PI)) * h, lm = noise(fakeBody(h ? lift(Math.floor(ph) % 2 ? 'L' : 'R', up) : {}, o).lm, 0.004);
    for (const i of hide) lm[i * 4 + 3] = 0.1;
    n += s.push(lm, t, need);
  }
  return n;
};
for (const fps of [8, 15, 30]) for (const age of [4, 8, 13]) {
  const n = steps(fps, 2, 0.5, age);
  assert.ok(n >= 16 && n <= 21, `${fps} fps, age ${age}: 20 steps, counted ${n}`);
  assert.equal(steps(fps, 2, 0, age), 0, 'standing is not stepping');
}
const knees = steps(15, 2, 0.5, 6, 10, {}, [27, 28]);
assert.ok(knees >= 16 && knees <= 21, `knees only: ${knees}`);
for (const fps of [8, 12]) for (const age of [4, 6, 13]) { // small steps (3 cm off the floor) count as well
  const small = steps(fps, 1.6, 0.3, age); assert.ok(small >= 12 && small <= 18, `${fps} fps, age ${age}: 16 small steps, counted ${small}`);
  const sway = (() => { const q = new Steps(); let c = 0; for (let t = 0; t < 10000; t += 1000 / fps) c += q.push(noise(fakeBody({}, { x: 0.5 + 0.01 * Math.sin(t / 400) }).lm, 0.004), t, giantLevel([age]).stepHeight); return c; })();
  assert.ok(sway <= 1, `swaying is not walking: ${sway}`);
}

// ---- statue
const statue = (age, poseAt, fps = 12, sec = 4) => {
  const s = new Statue(), limit = giantLevel([age]).moveLimit; s.start();
  for (let t = 0; t < sec * 1000; t += 1000 / fps) if (s.push(noise(fakeBody(...poseAt(t / 1000)).lm, 0.004), A, t + 1, limit)) return t / 1000;
  return null;
};
for (const age of [4, 8, 13]) for (const fps of [8, 15]) {
  assert.equal(statue(age, () => [{}], fps), null, `standing still, age ${age}`);
  assert.equal(statue(age, (t) => [{}, { x: 0.5 + 0.006 * Math.sin(t * 2) }], fps), null, `a small sway is fine, age ${age}`);
  assert.ok(statue(age, (t) => [t > 1 ? { upper: [0.5, 1, 0] } : {}], fps) < 1.8, `raising the arms is caught, age ${age}`);
  assert.ok(statue(age, (t) => [lift(Math.floor(t * 2) % 2 ? 'L' : 'R', 0.9 * Math.abs(Math.sin(t * 2 * Math.PI)))], fps) != null, `walking is caught, age ${age}`);
}
{ // one broken picture doesn't wake him
  const s = new Statue(); s.start(); let woke = false;
  for (let i = 0; i < 30; i++) woke ||= s.push(fakeBody(i === 15 ? { upper: [1, 0.2, 0] } : {}).lm, A, 1 + i * 70, 0.3);
  assert.equal(woke, false);
}

// ---- rules
const play = (age, { perSec = 1.6, freeze = true, sec = 300 } = {}) => {
  const r = new GiantRules(GIANT, giantLevel([age]), () => 0.5), seen = []; let next = 0, t = 0;
  for (; t < sec && r.phase !== 'done'; t += 1 / 30) {
    const walk = r.phase === 'sleep' || !freeze; let steps = 0;
    if (walk && perSec && t >= next) { next = t + 1 / perSec; steps = 1; }
    for (const e of r.update(1 / 30, { steps, moved: !freeze && r.watching })) seen.push(e.type);
    assert.ok(r.pos >= 0 && r.pos <= GIANT.pathMeters + 1e-6);
  }
  return { r, seen, t };
};
for (const age of [4, 8, 13]) {
  const good = play(age); assert.equal(good.r.collected, 3); assert.equal(good.r.sneezes, 0);
  assert.ok(good.t > 25 && good.t < 80, `a good game: ${good.t.toFixed(0)} s`);
  const wild = play(age, { freeze: false }); assert.equal(wild.r.collected, 3, 'also without freezing everybody gets there');
  assert.ok(wild.r.sneezes >= 1 && wild.t <= GIANT.maxSec + 1);
  console.log(`age ${age}: careful ${good.t.toFixed(0)} s, never freezing ${wild.t.toFixed(0)} s with ${wild.r.sneezes} sneezes`);
}
const none = play(6, { perSec: 0 }); assert.ok(Math.abs(none.t - GIANT.maxSec) < 1); assert.equal(none.r.collected, 0);
console.log('ok');
