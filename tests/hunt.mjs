// node tests/hunt.mjs — telling colors apart, and the rules of the color hunt.
import assert from 'node:assert/strict';
import { HUNT, HUNT_AGES, byAges } from '../src/config.js';
import { COLORS, HuntRules, balanceOf, colorOf, sharesOf } from '../src/hunt/rules.js';
const is = (name, ...list) => list.forEach((c) => assert.equal(colorOf(...c), COLORS.indexOf(name), `${c} is ${name ?? 'nothing'}`));
is('red', [200, 30, 35], [150, 20, 30], [120, 25, 25]); is('yellow', [240, 210, 40], [200, 170, 50], [250, 225, 110]); is('green', [40, 150, 60], [30, 80, 40], [150, 210, 70]); is('blue', [40, 80, 190], [50, 70, 110], [60, 150, 220]); is('purple', [120, 60, 170], [90, 50, 140]); is('pink', [240, 110, 170], [230, 150, 190]);
const SKIN = [[224, 172, 140], [198, 134, 98], [141, 85, 56], [240, 200, 175], [90, 56, 40], [205, 130, 80]]; is('nothing', ...SKIN, [128, 128, 128], [250, 250, 250], [20, 20, 22], [160, 115, 70], [120, 80, 45], [235, 225, 205]);
// the same things in a room with yellow lamps, and one with bluish light
const px = (list) => Uint8ClampedArray.from(list.flatMap((c) => [...c, 255])), room = (tint) => { const all = [], n = 1200; for (let i = 0; i < n; i++) { const c = i % 3 === 0 ? [215, 210, 205] : i % 3 === 1 ? [120, 118, 115] : i % 2 ? SKIN[i % 5] : [70, 75, 80]; all.push(c.map((v, k) => v * tint[k] * (0.9 + Math.random() * 0.2))); } return all; };
for (const tint of [[1, 1, 1], [1.15, 0.97, 0.72], [0.85, 0.97, 1.15]]) {
  const walls = room(tint), gain = balanceOf(px(walls)), none = sharesOf(px(walls), gain); console.log(tint.join(), 'empty room', none.map((v) => v.toFixed(3)).join(' ')); assert.ok(none.slice(0, 1).concat(none.slice(4)).every((v) => v < 0.06));
  for (const [name, c] of [['red', [190, 35, 40]], ['yellow', [235, 205, 50]], ['green', [50, 150, 70]], ['blue', [45, 85, 180]], ['purple', [115, 60, 165]], ['pink', [235, 115, 170]]]) { const pic = walls.map((w, i) => (i % 5 ? w : c.map((v, k) => v * tint[k]))), got = sharesOf(px(pic), balanceOf(px(pic))), k = COLORS.indexOf(name); assert.ok(got[k] - none[k] > 0.13, `${name} in ${tint}: ${got.map((v) => v.toFixed(2))}`); }
}
function play(ages, { after = 12, finds = true, wall = null, seen = true } = {}) {
  const r = new HuntRules(HUNT, ages.map((a) => byAges(HUNT_AGES, [a]))), n = {}, asked = [], dt = 1 / 30; let t = 0;
  for (; t < 900 && !r.done; t += dt) {
    const s = r.lanes.map((l) => { if (!seen) return null; const q = COLORS.map((_, k) => (wall === k ? 0.3 : 0.01) + Math.random() * 0.01); if (finds && l.phase === 'seek' && l.p > after) q[l.color] += 0.25; if (finds && r.name === 'rainbow' && r.t > 2) q[Math.floor(r.t / 5) % 6] += 0.25; return q; });
    for (const e of r.update(dt, s)) { n[e.type] = (n[e.type] ?? 0) + 1; if (e.type === 'ask') asked.push(COLORS[e.color]); }
  }
  return { r, t, n, asked };
}
for (const ages of [[4], [8], [13], [6, 13], [4, 4]]) { const a = play(ages), z = play(ages, { finds: false }); console.log(ages.join('+'), `${a.t.toFixed(0)} s stars ${a.r.stars}`, JSON.stringify(a.n), a.asked.join(' '), `| nothing found ${z.t.toFixed(0)} s`, JSON.stringify(z.n)); assert.ok(a.r.done && a.n.found === a.r.total && a.n.extra >= 5 && a.t < 190); assert.ok(z.r.done && !z.n.found && !z.n.extra && z.r.stars === 0); assert.equal(new Set(z.r.found).size, z.r.total); }
for (let i = 0; i < 20; i++) { const a = play([8], { wall: 2 }); assert.notEqual(a.asked[0], 'green', 'not what is already behind us'); assert.ok(a.r.done && a.n.found === 6, 'a green wall does not disturb'); }
assert.ok(play([8], { seen: false }).r.done);
console.log('ok');
