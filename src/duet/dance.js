// A body for the stage when there is no camera, or when nobody was seen while recording: a short
// dance made of simple moves, in the same form the body detection gives (lm: 33 × [x, y, z, seen],
// world: 33 × [x, y, z] in meters). The person faces the camera, so their left is at image right.
const A = 16 / 9, S = { L: 1, R: -1 }, ID = { L: { sh: 11, el: 13, wr: 15, fi: 19, hip: 23, kn: 25, an: 27, ear: 7 }, R: { sh: 12, el: 14, wr: 16, fi: 20, hip: 24, kn: 26, an: 28, ear: 8 } };
const sin = Math.sin, cos = Math.cos, PI = Math.PI;

// pose: directions from the person's point of view, [out, up, forward]; o: place in the picture.
export function bodyOf(pose = {}, { x = 0.5, hipY = 0.6, scale = 1 } = {}) {
  const w = new Float32Array(99), lm = new Float32Array(132), pos = {};
  const add = (p, side, [out, up, fwd], len) => { const n = Math.hypot(out, up, fwd) || 1; return [p[0] + (S[side] * out / n) * len, p[1] - (up / n) * len, p[2] - (fwd / n) * len]; };
  for (const s of ['L', 'R']) {
    const i = ID[s], g = (k, d) => pose[k + s] ?? d, sh = [S[s] * 0.17, -0.48, 0], hip = [S[s] * 0.1, 0, 0];
    pos[i.sh] = sh; pos[i.hip] = hip;
    pos[i.el] = add(sh, s, g('upper', [0.2, -1, 0]), 0.27); pos[i.wr] = add(pos[i.el], s, g('fore', g('upper', [0.15, -1, 0.1])), 0.25); pos[i.fi] = add(pos[i.wr], s, g('fore', [0.15, -1, 0.1]), 0.08);
    pos[i.kn] = add(hip, s, g('thigh', [0.05, -1, 0]), 0.4); pos[i.an] = add(pos[i.kn], s, g('shin', [0, -1, 0]), 0.4);
    pos[i.ear] = [sh[0] * 0.42, -0.68, 0];
  }
  pos[0] = [0, -0.67, -0.1];
  for (let k = 0; k < 33; k++) {
    const [px, py, pz] = pos[k] ?? [0, -0.3, 0], seen = pos[k] ? 0.95 : 0.2;
    w.set([px, py, pz], k * 3); lm.set([x + (px * 0.3 * scale) / A, hipY + py * 0.3 * scale, pz * 0.3, seen], k * 4);
  }
  return { lm, world: w };
}

// Arms that reach a point (out, up) in torso lengths from the shoulder: upper and lower arm.
function arm(out, up) {
  const u = 0.27, f = 0.25, dx = out * 0.48, dy = up * 0.48, d = Math.max(0.12, Math.min(Math.hypot(dx, dy), (u + f) * 0.985)), a = Math.atan2(dy, dx);
  const t = a - Math.acos(Math.max(-1, Math.min(1, (u * u + d * d - f * f) / (2 * u * d)))), ex = cos(t) * u, ey = sin(t) * u;
  return [[cos(t), sin(t), 0], [(cos(a) * d - ex) / f, (sin(a) * d - ey) / f, 0.001]];
}
export const arms = (L, R = L) => { const a = arm(...L), b = arm(...R); return { upperL: a[0], foreL: a[1], upperR: b[0], foreR: b[1] }; };

// A dance of four moves, two seconds each, again and again. style 0 / 1: two different dances.
const MOVES = [
  (p) => arms([0.25, -0.75 + 1.6 * (0.5 - 0.5 * cos(p * PI * 2))]),                                    // arms up and down
  (p) => ({ ...arms([0.2, -0.8], [0.55 + 0.3 * sin(p * PI * 6), 0.75]), x: 0 }),                        // wave
  (p) => ({ ...arms([1, 0.1 + 0.2 * sin(p * PI * 2)], [1, 0.1 - 0.2 * sin(p * PI * 2)]), x: 0.04 * sin(p * PI * 2) }), // a plane that sways
  (p) => { const k = 0.32 * Math.max(0, sin((p * 2 % 1) * PI)), L = Math.floor(p * 2) % 2 ? 'L' : 'R'; return { ...arms([0.45 - 0.5 * Math.abs(sin(p * PI * 2)), -0.25]), [`thigh${L}`]: [0.05, -1 + k, k * 0.9] }; }, // knees and claps
  (p) => ({ ...arms([0.2, 0.9], [0.2, 0.9]), x: 0.05 * sin(p * PI * 2), hipY: 0.6 + 0.02 * Math.abs(sin(p * PI * 4)) }), // hands high, side to side
];
export function dance(t, style = 0, { x = 0.5, scale = 1 } = {}) {
  const order = style % 2 ? [4, 2, 1, 3] : [0, 1, 2, 3], k = Math.floor(t / 2), m = MOVES[order[((k % 4) + 4) % 4]](((t % 2) + 2) % 2 / 2);
  const { x: dx = 0, hipY = 0.6, ...pose } = m; return bodyOf(pose, { x: x + dx, hipY, scale });
}
