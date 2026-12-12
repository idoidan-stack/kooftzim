// node tests/seats.mjs — who is who when two people play together.
import assert from 'node:assert/strict';
import { fakeBody } from './fake-body.js';
import { Seats, HandPicker } from '../src/platform/seats.js';
const P = (x, pose = {}, o = {}) => { const b = fakeBody(pose, { x, ...o }); return { landmarks: b.lm, world: b.world }; };
const s = new Seats(), right = P(0.3), left = P(0.7); // raw picture x: 0.3 = right side of the mirrored picture
assert.deepEqual(s.assign([right, left]), [right, left]); assert.deepEqual(s.assign([left, right]), [right, left]);
assert.deepEqual(s.assign([left]), [null, left]); assert.deepEqual(s.assign([right]), [right, null]); assert.deepEqual(s.assign([]), [null, null]);
assert.deepEqual(s.assign([right, P(0.302)]), [right, null], 'the same person found twice counts once');
const far = P(0.5, {}, { scale: 0.4 }); assert.deepEqual(s.assign([far, right, left]), [right, left], 'somebody in the background is ignored');
const h = new HandPicker(), up = P(0.7, { upperR: [0.3, 1, 0] });
assert.equal(h.pick([right, up]).person, up); assert.equal(h.pick([right, up]).changed, false);
console.log('ok');
