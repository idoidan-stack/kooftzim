// node tests/laser.mjs — Laser thieves: the body frame, the beams, and pretend players who pass them.
import assert from 'node:assert/strict';
import { LASER, LASER_AGES, byAges } from '../src/config.js';
import { BodyFrame, LaserRules, answer, beams, poseOf, touches } from '../src/laser/rules.js';
import { groundBody } from './fake-body.js';
import { arms } from './robot.js';

const A = 16 / 9, POSE = { handsUp: arms([0.15, 1.05]), tee: arms([1.05, 0]), star: { ...arms([0.8, 0.65]), thighL: [0.35, -1, 0], thighR: [0.35, -1, 0] }, oneHandUp: arms([0.2, -0.9], [0.15, 1.05]) };
// one standing body, read through a frame that has seen it for a while
function seen(opts, pose = {}) { const f = new BodyFrame(); for (let i = 0; i < 40; i++) f.read(groundBody({}, {}).lm, A, 0.5, 1 / 15); return f.read(groundBody(pose, opts).lm, A, 0.5, 1 / 15); }
const d = byAges(LASER_AGES, [10]), stand = seen({});
assert.ok(Math.abs(stand.p.top[1] - 1) < 0.08 && Math.abs(stand.p[27][1]) < 0.02, `standing: top ${stand.p.top[1]}`);
const W = (kind, dir = 1, up = true) => ({ kind, dir, up });
assert.equal(touches(stand, beams(W('low'), d)), 1); assert.equal(touches(seen({ lift: 0.2 }), beams(W('low'), d)), 0, 'a jump passes the low beam');
assert.equal(touches(stand, beams(W('high'), d)), 1); assert.equal(touches(seen({ crouch: 1 }), beams(W('high'), d)), 0, 'ducking passes the high beam');
assert.ok(touches(stand, beams(W('side', 1), d)) > 0); assert.equal(touches(seen({ x: 0.5 + 0.09 }), beams(W('side', 1), d)), 0, 'a step aside');
assert.equal(touches(seen({ x: 0.5 - 0.09 }), beams(W('pole', 1), d)), 0); assert.ok(touches(stand, beams(W('pole', 1), d)) > 0);
for (const [k, p] of Object.entries(POSE)) { assert.ok(poseOf(seen({}, p), k), k); assert.ok(!poseOf(stand, k), `${k} standing`); }

// kind: 'good' (does the right thing, a little late), 'still', 'late' (more than a second too late)
function play(ages, kind = 'good') {
  const d = byAges(LASER_AGES, ages), r = new LaserRules(LASER, d, ages.length), dt = 1 / 15, n = {}, frames = ages.map(() => new BodyFrame()); let t = 0;
  for (; t < 900 && !r.done; t += dt) {
    const inputs = ages.map((_, i) => {
      const mid = ages.length > 1 ? (i ? 0.32 : 0.68) : 0.5, o = { x: mid, scale: ages.length > 1 ? 0.8 : 1 }; let pose = {};
      if (kind !== 'still' && r.phase === 'room') {
        const late = kind === 'late' ? 1.3 : 0.05, w = r.walls.find((q) => !q.over && r.t > q.at - 1.6), u = w ? r.t - w.at - late : -9, a = w ? answer(w) : {};
        if (a.jump && Math.abs(u) < 0.25) o.lift = 0.22 * Math.cos(u / 0.25 * Math.PI / 2);
        if (a.duck && u > -0.6 && u < 0.6) o.crouch = 1;
        if (a.step && u > -1.3 && u < 0.7) o.x -= a.step * 0.1 * o.scale * Math.min(1, (u + 1.3) / 0.5);
      }
      if (kind !== 'still' && r.phase === 'vault' && r.t > 1.5) pose = POSE[r.pose];
      const b = groundBody(pose, o); return { body: frames[i].read(b.lm, A, mid, dt), lm: b.lm, world: b.world };
    });
    for (const e of r.update(dt, inputs)) n[e.type] = (n[e.type] ?? 0) + 1;
    assert.ok(Number.isFinite(r.progress) && r.progress <= 1);
  }
  return { r, t, n };
}
for (const ages of [[7], [10], [14], [9, 30]]) {
  const good = play(ages), still = play(ages, 'still'), late = play(ages, 'late');
  console.log(ages.join('+'), `${good.t.toFixed(0)} s, passed ${good.r.passed} touched ${good.r.touched} stars ${good.r.stars} time ${good.r.time.toFixed(0)} | still: passed ${still.r.passed} touched ${still.r.touched} ${still.t.toFixed(0)} s | late: passed ${late.r.passed} touched ${late.r.touched} | clip ${good.r.clip?.wall.kind} ${good.r.clip?.frames.length}`);
  assert.ok(good.r.done && good.t > 60 && good.t < 260, `${good.t}`); assert.ok(good.r.touched <= good.r.passed * 0.08, 'doing the right thing passes');
  assert.ok(still.r.done && still.r.passed === 0 && still.r.helped === still.r.rooms, 'standing still: every beam is touched, and the safes open by themselves in the end');
  assert.ok(late.r.touched > late.r.passed * 0.6, 'too late is touched'); assert.ok(good.r.clip?.frames.length > 20);
}
console.log('ok');
