// node tests/light.mjs — when the "turn on the light" hint shows.
import assert from 'node:assert/strict';
import { LightWatch } from '../src/platform/light.js';
const run = (b, fps, seen, sec = 60) => { const w = new LightWatch(); let shown = 0; for (let t = 0; t < sec; t += 2) shown += w.update(b, fps, seen, t * 1000) ? 2 : 0; return shown; };
assert.equal(run(120, 30, false), 0); assert.equal(run(120, 8, false), 0, 'a slow camera in a lit room: no hint');
assert.equal(run(70, 12, false), 0); assert.equal(run(40, 10, true), 0, 'dark but the player is seen well: no hint');
assert.ok(run(40, 10, false) >= 6 && run(40, 10, false) <= 10, 'really dark: one short hint'); assert.ok(run(15, 30, false) > 0);
assert.equal(run(null, 0, false), 0);
console.log('ok');
