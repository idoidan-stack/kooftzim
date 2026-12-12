// node tests/moves.mjs — reading the moves of Kitchen, Climbers and the Band from pretend players.
import assert from 'node:assert/strict';
import { fakeBody } from './fake-body.js';
import { Moves } from '../src/platform/moves.js';

// Directions of the two arm parts so that the wrist is at (out, up) in torso lengths from the shoulder.
export function armTo(out, up) {
  const u = 0.27, f = 0.25, dx = out * 0.48, dy = up * 0.48, d = Math.max(0.05, Math.min(Math.hypot(dx, dy), 0.515)), a = Math.atan2(dy, dx), A = Math.acos(Math.max(-1, Math.min(1, (u * u + d * d - f * f) / (2 * u * d))));
  const t = a - A, ex = Math.cos(t) * u, ey = Math.sin(t) * u; return { upper: [Math.cos(t), Math.sin(t), 0], fore: [Math.cos(a) * d - ex, Math.sin(a) * d - ey, 0.001] };
}
export const arms = (L, R) => { const a = armTo(...L), b = armTo(...R); return { upperL: a.upper, foreL: a.fore, upperR: b.upper, foreR: b.fore }; };
const TAU = Math.PI * 2, s = Math.sin, c = Math.cos;
const D = { // p = seconds → [pose, options]
  still: () => [{}], talking: (p) => [arms([0.3 + 0.05 * s(p * 3), -0.6 + 0.06 * s(p * 2)], [0.3, -0.7])],
  stir: (p) => [arms([-0.2 + 0.28 * c(p * TAU * 0.8), -0.55 + 0.25 * s(p * TAU * 0.8)], [-0.2 - 0.28 * c(p * TAU * 0.8), -0.55 + 0.25 * s(p * TAU * 0.8)])],
  shake: (p) => [arms([0.2, -0.3 + 0.16 * s(p * TAU * 2.6)], [0.2, -0.3 - 0.16 * s(p * TAU * 2.6)])],
  climb: (p) => [arms([0.1, 0.45 + 0.45 * s(p * TAU * 0.8)], [0.1, 0.45 - 0.45 * s(p * TAU * 0.8)])],
  clap: (p) => [arms([0.05 + 0.35 * c(p * TAU), -0.3], [0.05 + 0.35 * c(p * TAU), -0.3])],
  handsUp: (p) => [p % 2 < 1 ? arms([0.2, 0.9], [0.2, 0.9]) : {}],
  roll: (p) => [arms([-0.2 + 0.14 * c(p * TAU * 1.5), -0.4 + 0.18 * s(p * TAU * 1.5)], [-0.2 - 0.14 * c(p * TAU * 1.5), -0.4 - 0.18 * s(p * TAU * 1.5)])],
  jump: (p) => [{}, { hipY: 0.6 - 0.05 * Math.max(0, s((p % 2) * TAU)) * (p % 2 < 0.5 ? 1 : 0) }], duck: (p) => [{}, { hipY: p % 4 > 2 ? 0.66 : 0.6 }],
  throwing: (p) => { const u = p % 1.25; return [arms([0.3, -0.8], [0.25, u < 0.5 ? -0.8 + 1.4 * Math.min(1, u / 0.4) : 0.6 - 1.4 * Math.min(1, (u - 0.5) / 0.25)])]; }, pump: (p) => [arms([0.1, -0.35 + 0.35 * s(p * TAU * 0.9)], [0.1, -0.35 + 0.35 * s(p * TAU * 0.9)])],
  sway: (p) => [{}, { x: 0.5 + 0.035 * s(p * TAU * 0.5) }], march: (p) => { const q = p * 1.8, k = 0.3 * Math.max(0, s((q % 1) * Math.PI)), L = Math.floor(q) % 2; return [{ [`thigh${L ? 'L' : 'R'}`]: [0.05, -1 + k, k * 0.9], [`shin${L ? 'L' : 'R'}`]: [0, -1, 0] }]; },
};
const table = {}; let duck;
for (const [name, f] of Object.entries(D)) for (const fps of [10, 20]) {
  const m = new Moves(); duck = 0;
  for (let i = 0; i < 10 * fps; i++) { const [pose, o = {}] = f(i / fps), b = fakeBody(pose, o); for (let j = 0; j < 132; j++) if (j % 4 < 2) b.lm[j] += (Math.random() - 0.5) * 0.004; m.feed(b.lm, 16 / 9, 1000 + i * 1000 / fps); if (m.duck) duck++; }
  table[`${name} ${fps}`] = Object.fromEntries([...['turns', 'shakes', 'jumps', 'pulls', 'claps', 'steps', 'sways', 'rolls', 'raised', 'throws', 'pumps'].map((k) => [k, +m[k].toFixed(1)]), ['duck', +(duck / fps).toFixed(1)]]);
}
console.table(table);
for (const fps of [10, 20]) {
  const T = (n) => table[`${n} ${fps}`], near = (v, a, b, what) => assert.ok(v >= a && v <= b, `${what} at ${fps} fps: ${v}, expected ${a}–${b}`);
  for (const n of ['still', 'talking']) { const q = T(n); near(q.turns, 0, 2, n); near(q.shakes, 0, 2.5, n); for (const k of ['jumps', 'pulls', 'claps', 'raised', 'duck', 'rolls', 'throws', 'pumps']) near(q[k], 0, 0.5, `${n} ${k}`); near(q.steps, 0, 3, `${n} steps`); near(q.sways, 0, 1, `${n} sways`); }
  near(T('stir').turns, 6, 10, 'stirring'); near(T('shake').shakes, 12, 75, 'shaking'); near(T('climb').pulls, 12, 17, 'climbing'); near(T('clap').claps, 8, 11, 'clapping');
  near(T('handsUp').raised, 4, 6, 'hands up'); near(T('roll').rolls, 5, 40, 'rolling'); near(T('jump').jumps, 4, 6, 'jumping'); near(T('duck').duck, 3, 6.5, 'ducking'); near(T('sway').sways, 8, 11, 'swaying'); near(T('march').steps, 14, 20, 'marching'); near(T('throwing').throws, 7, 9, 'throwing'); near(T('pump').pumps, 8, 10, 'pumping');
}
console.log('ok');
