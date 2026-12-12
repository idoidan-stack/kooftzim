// node tests/wings.mjs — reading the arms, and flying with them.
import assert from 'node:assert/strict';
import { fakeBody } from './fake-body.js';
import { WINGS, WINGS_AGES, byAges } from '../src/config.js';
import { Flap, WingsRules } from '../src/wings/rules.js';

const A = 16 / 9, noise = (lm) => lm.map((q, i) => (i % 4 < 2 ? q + (Math.random() - 0.5) * 0.004 : q));
const arms = (up, tilt = 0) => ({ upperL: [1, up + tilt, 0], upperR: [1, up - tilt, 0] }); // tilt > 0: the right hand is lower
const read = (poseAt, fps = 12, sec = 4, o = () => ({})) => { const f = new Flap(); let push = 0; for (let t = 0; t < sec * 1000; t += 1000 / fps) { f.feed(noise(fakeBody(poseAt(t / 1000), o(t / 1000)).lm), A, t + 1); push += f.take().push; } return { push, beats: f.beats, turn: f.turn, open: f.open, dive: f.dive }; };
for (const fps of [8, 12, 20]) {
  const flap = read((t) => arms(Math.sin(t * Math.PI * 2) * 0.9), fps); assert.ok(flap.beats >= 3 && flap.beats <= 5 && flap.push > 2, `4 wing beats: ${JSON.stringify(flap)}`);
  const glide = read(() => arms(0), fps); assert.ok(glide.push < 0.15 && glide.beats === 0 && glide.open > 0.8 && glide.turn === 0);
  assert.ok(read(() => arms(0, 0.6), fps).turn > 0.6, 'right hand low: turn right'); assert.ok(read(() => arms(0, -0.6), fps).turn < -0.6);
  assert.ok(read(() => ({}), fps).open < 0.3, 'arms down: wings closed');
  assert.equal(read(() => arms(0), fps, 4, (t) => ({ hipY: t > 3 ? 0.7 : 0.6 })).dive, true, 'a crouch dives'); assert.equal(read(() => arms(0), fps).dive, false);
}

// A pretend player: flaps when below the ring, tilts toward it; skill 0..1.
function fly(ages, skill, rnd = Math.random) {
  const r = new WingsRules(WINGS, byAges(WINGS_AGES, ages), ages.length, rnd), dt = 1 / 30, n = {}; let t = 0, beat = 0;
  for (; t < 200 && !r.done; t += dt) {
    beat += dt;
    const inp = r.flyers.map((f, i) => { if (!skill) return { push: 0, turn: 0, open: 1, dive: false };
      const g = r.rings.find((q) => q.who === i && q.at > r.dist), dx = g ? g.x - f.x : 0, dy = g ? g.y - f.y : 0;
      return { push: beat > 0.8 && dy > -0.2 ? 0.9 * skill : 0, turn: Math.max(-1, Math.min(1, dx * 0.9)) * skill, open: 1, dive: false }; });
    if (beat > 0.8) beat = 0;
    for (const e of r.update(dt, inp)) n[e.type] = (n[e.type] ?? 0) + 1;
    for (const f of r.flyers) assert.ok(f.y >= WINGS.low - 1e-6 && f.y <= WINGS.high + 1e-6 && Math.abs(f.x) <= WINGS.wide);
  }
  return { t, got: r.hit, all: r.rings.length, stars: r.stars, n };
}
for (const ages of [[4], [8], [13], [6, 13]]) {
  const good = fly(ages, 0.9), idles = Array.from({ length: 20 }, () => fly(ages, 0)), idle = { got: idles.reduce((s, r) => s + r.got, 0) / 20, all: idles[0].all };
  console.log(ages.join('+'), `${good.t.toFixed(0)} s, rings ${good.got}/${good.all}, stars ${good.stars}; doing nothing: ${idle.got}/${idle.all}`);
  assert.ok(good.t > 50 && good.t < 80); assert.ok(good.got / good.all > 0.75, 'the rings can be reached'); assert.ok(idle.got / idle.all < 0.65, 'the player does the flying');
}
console.log('ok');
