// Synthetic MediaPipe output for tests without a camera (npm is not needed; used from the
// browser console). Coordinates follow MediaPipe: x = image right, y = down, z = away from
// the camera. The person faces the camera, so their LEFT side is at image right (+x).
// Directions are given from the person's point of view: [out, up, forward].
export function fakeBody(pose = {}, { x = 0.5, scale = 1, hipY = 0.6, lean = 0 } = {}) {
  const A = 16 / 9, w = new Float32Array(99), lm = new Float32Array(132);
  const pos = {}, S = { L: 1, R: -1 };
  const add = (p, side, [out, up, fwd], len) => {
    const n = Math.hypot(out, up, fwd) || 1;
    return [p[0] + (S[side] * out / n) * len, p[1] - (up / n) * len, p[2] - (fwd / n) * len];
  };
  const hip = { L: [0.1, 0, 0], R: [-0.1, 0, 0] };
  const sh = { L: [0.17, -0.48 * Math.cos(lean), -0.48 * Math.sin(lean)], R: [-0.17, -0.48 * Math.cos(lean), -0.48 * Math.sin(lean)] };
  const ids = { L: { sh: 11, el: 13, wr: 15, hip: 23, kn: 25, an: 27, ear: 7 }, R: { sh: 12, el: 14, wr: 16, hip: 24, kn: 26, an: 28, ear: 8 } };
  for (const s of ['L', 'R']) {
    const i = ids[s], g = (k, d) => pose[k + s] ?? pose[k] ?? d;
    pos[i.sh] = sh[s]; pos[i.hip] = hip[s];
    pos[i.el] = add(sh[s], s, g('upper', [0.2, -1, 0]), 0.27); pos[i.wr] = add(pos[i.el], s, g('fore', g('upper', [0.15, -1, 0.1])), 0.25);
    pos[i.kn] = add(hip[s], s, g('thigh', [0.05, -1, 0]), 0.4); pos[i.an] = add(pos[i.kn], s, g('shin', [0, -1, 0]), 0.4);
    pos[i.ear] = [sh[s][0] * 0.42, sh[s][1] - 0.2, sh[s][2]];
  }
  pos[0] = [0, sh.L[1] - 0.19, sh.L[2] - 0.1];
  for (const k of Object.keys(pos)) {
    const [px, py, pz] = pos[k];
    w.set([px, py, pz], k * 3);
    lm.set([x + (px * 0.3 * scale) / A, hipY + py * 0.3 * scale, pz * 0.3, 0.95], k * 4);
  }
  return { lm, world: w };
}

// A body that stands on the floor: crouch 0..1 bends the knees and the back (the feet stay where
// they are), lift = a jump (in standing heights).
export function groundBody(pose = {}, { x = 0.5, scale = 1, lift = 0, crouch = 0 } = {}) {
  const k = crouch, legs = k ? { thighL: [0.1, -(1 - 0.85 * k), k], thighR: [0.1, -(1 - 0.85 * k), k], shinL: [0, -1, -0.25 * k], shinR: [0, -1, -0.25 * k] } : {};
  const b = fakeBody({ ...legs, ...pose }, { x, scale, hipY: 0.6, lean: 0.8 * k }), ground = 0.6 + 0.8 * 0.3 * scale, low = Math.max(b.lm[27 * 4 + 1], b.lm[28 * 4 + 1]), dy = ground - low - lift * 1.575 * 0.3 * scale;
  for (let j = 0; j < 33; j++) if (b.lm[j * 4 + 3]) b.lm[j * 4 + 1] += dy;
  return b;
}
