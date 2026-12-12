// Pose matching for the pose wall: compare joint angles to the target pose.
//   shoulder angle = elbow–shoulder–hip   (arm down ≈ 15°, sideways ≈ 90°, up ≈ 170°)
//   elbow angle    = shoulder–elbow–wrist (straight arm ≈ 180°)
//   hip angle      = shoulder–hip–knee in 3D (standing ≈ 175°, bent forward ≈ 100°)
//   leg spread     = distance between the ankles / shoulder width (standing ≈ 0.7, star ≈ 1.6+)
// Shoulder/elbow angles use the 2D image (corrected for its aspect ratio); the hip
// angle uses MediaPipe's 3D "world" landmarks, since bending forward toward the camera
// is invisible in a flat front view.
// Tolerances scale with age: `s` > 1 makes every threshold more forgiving.

const VIS = 0.35;
const RAD = 180 / Math.PI;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function angle(a, b, c) { // angle at b, any dimension
  let dot = 0, n1 = 0, n2 = 0;
  for (let k = 0; k < a.length; k++) {
    const u = a[k] - b[k], v = c[k] - b[k];
    dot += u * v; n1 += u * u; n2 += v * v;
  }
  if (!n1 || !n2) return null;
  return Math.acos(Math.max(-1, Math.min(1, dot / Math.sqrt(n1 * n2)))) * RAD;
}

// Joint features from one detection result (or null if the torso isn't visible).
export function poseFeatures(lm, world, aspect, base) {
  if (!lm) return null;
  const vis = (i) => lm[i * 4 + 3];
  const ok = (...ids) => ids.every((i) => vis(i) >= VIS);
  if (!ok(11, 12, 23, 24)) return null;
  const P = (i) => [lm[i * 4] * aspect, lm[i * 4 + 1]];
  const f = {};
  // "A" = the person's left side (MediaPipe 11/13/15/23), "B" = right side.
  f.shoulderA = ok(13) ? angle(P(13), P(11), P(23)) : null;
  f.shoulderB = ok(14) ? angle(P(14), P(12), P(24)) : null;
  f.elbowA = ok(13, 15) ? angle(P(11), P(13), P(15)) : null;
  f.elbowB = ok(14, 16) ? angle(P(12), P(14), P(16)) : null;
  const shoulderWidth = Math.abs(lm[11 * 4] - lm[12 * 4]) || 1e-3;
  if (ok(27, 28)) f.legSpread = Math.abs(lm[27 * 4] - lm[28 * 4]) / shoulderWidth;
  else if (ok(25, 26)) f.legSpread = (Math.abs(lm[25 * 4] - lm[26 * 4]) / shoulderWidth) * 1.35; // knees spread less
  else f.legSpread = null;
  if (world && ok(25, 26)) {
    const W = (i) => [world[i * 3], world[i * 3 + 1], world[i * 3 + 2]];
    const a = angle(W(11), W(23), W(25)), b = angle(W(12), W(24), W(26));
    f.hipFlex = a != null && b != null ? (a + b) / 2 : null;
  } else f.hipFlex = null;
  if (base) {
    const shY = (lm[11 * 4 + 1] + lm[12 * 4 + 1]) / 2, hipY = (lm[23 * 4 + 1] + lm[24 * 4 + 1]) / 2;
    f.torsoRatio = (hipY - shY) / base.torso; // shrinks when bending toward the camera
    f.drop = (shY - base.shY) / base.torso;
  } else { f.torsoRatio = null; f.drop = null; }
  return f;
}

// --- criteria helpers: each gives { name, v, ok, close (0..1 how near it is) } ---
function atLeast(name, v, thr, span, optional = false) {
  if (v == null) return { name, v, ok: optional, close: optional ? 1 : 0 };
  return { name, v, ok: v >= thr, close: v >= thr ? 1 : clamp01(1 - (thr - v) / span) };
}
function atMost(name, v, thr, span, optional = false) {
  if (v == null) return { name, v, ok: optional, close: optional ? 1 : 0 };
  return { name, v, ok: v <= thr, close: v <= thr ? 1 : clamp01(1 - (v - thr) / span) };
}
function between(name, v, lo, hi, span) {
  if (v == null) return { name, v, ok: false, close: 0 };
  const d = v < lo ? lo - v : v > hi ? v - hi : 0;
  return { name, v, ok: d === 0, close: clamp01(1 - d / span) };
}
const maxN = (a, b) => (a == null ? b : b == null ? a : Math.max(a, b));
const minN = (a, b) => (a == null ? b : b == null ? a : Math.min(a, b));

const CHECKS = {
  handsUp: (f, s) => [
    atLeast('shoulder L', f.shoulderA, 180 - 50 * s, 90),
    atLeast('shoulder R', f.shoulderB, 180 - 50 * s, 90),
    atLeast('elbow L', f.elbowA, 180 - 70 * s, 60, true),
    atLeast('elbow R', f.elbowB, 180 - 70 * s, 60, true),
  ],
  star: (f, s) => [
    between('shoulder L', f.shoulderA, 100 - 40 * s, 100 + 40 * s, 40),
    between('shoulder R', f.shoulderB, 100 - 40 * s, 100 + 40 * s, 40),
    atLeast('elbow L', f.elbowA, 180 - 70 * s, 60, true),
    atLeast('elbow R', f.elbowB, 180 - 70 * s, 60, true),
    atLeast('legs apart', f.legSpread, 1.45 - (s - 1) * 0.8, 0.8, true),
  ],
  // Either hand may be the raised one (children copy the wall like a mirror, or not).
  oneHandUp: (f, s) => [
    atLeast('arm up', maxN(f.shoulderA, f.shoulderB), 180 - 50 * s, 90),
    atMost('other arm down', minN(f.shoulderA, f.shoulderB), 45 * s + 10, 60),
  ],
  // Bending forward: 3D hip angle closes, or (fallback) the torso looks much shorter
  // in the image while the shoulders drop.
  bendForward: (f, s) => {
    const flex = atMost('hip angle', f.hipFlex, 130 + 30 * (s - 1), 40);
    const shrink = f.torsoRatio != null && f.drop != null
      ? { ok: f.torsoRatio <= 0.7 + 0.15 * (s - 1) && f.drop >= 0.3 / s, close: clamp01((1 - f.torsoRatio) / 0.3) }
      : { ok: false, close: 0 };
    return [{ name: 'bend', v: f.hipFlex, ok: flex.ok || shrink.ok, close: Math.max(flex.close, shrink.close) }];
  },
};

export const POSE_KEYS = ['handsUp', 'star', 'bendForward', 'oneHandUp']; // keyboard 1–4

// { ok, score 0..1, criteria[] } for the target pose.
export function checkPose(key, f, tolScale = 1) {
  if (!f) return { ok: false, score: 0, criteria: [] };
  const criteria = CHECKS[key](f, tolScale);
  const score = criteria.reduce((sum, c) => sum + c.close, 0) / criteria.length;
  return { ok: criteria.every((c) => c.ok), score, criteria };
}

export function featureLine(f) {
  if (!f) return 'POSE    (no body)';
  const n = (v, d = 0) => (v == null ? '–' : v.toFixed(d));
  return `POSE    shoulders ${n(f.shoulderA)}°/${n(f.shoulderB)}°  elbows ${n(f.elbowA)}°/${n(f.elbowB)}°  hip ${n(f.hipFlex)}°  legs ${n(f.legSpread, 2)}  torso ${n(f.torsoRatio, 2)}`;
}
