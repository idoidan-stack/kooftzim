// The on-screen player: four original cartoon people (boy, girl, man, woman).
//
// Each one is a single skinned body: smooth limbs bend at the shoulders, elbows, hips and
// knees, driven by a skeleton. Every bone is aimed at the direction of the matching body
// part that MediaPipe measured in 3D, so the character moves like the player, not just
// "does a jump animation". The feet are kept on the ground, so a squat, a lunge or a
// raised knee looks right by itself.
//
// Cost: 4 draw calls (body, outline, shirt number, shadow).
import * as THREE from '../vendor/three/three.module.js';

const INK = '#2b2d42', SKIN_LINE = '#b86b4b';
const DOWN = new THREE.Vector3(0, -1, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// Body sizes in meters. Children: bigger head, shorter limbs.
const CHILD = { thigh: 0.28, shin: 0.27, foot: 0.07, torso: 0.36, upper: 0.2, fore: 0.18, sh: 0.15, hip: 0.075, neck: 0.04, head: 0.17, arm: 0.04, leg: 0.06, chest: 0.145, waist: 0.125, depth: 0.1 };
const ADULT = { thigh: 0.39, shin: 0.38, foot: 0.08, torso: 0.48, upper: 0.27, fore: 0.25, sh: 0.2, hip: 0.09, neck: 0.06, head: 0.155, arm: 0.048, leg: 0.074, chest: 0.19, waist: 0.155, depth: 0.12 };

export const PEOPLE = {
  boy: { name: 'ילד', icon: '👦', body: CHILD, skin: '#f3c29b', hair: '#5b3a21', pants: '#2f4a8a', shoes: '#ff5a4d', style: 'boy' },
  girl: { name: 'ילדה', icon: '👧', body: { ...CHILD, sh: 0.142, waist: 0.115 }, skin: '#f0b98d', hair: '#8a4b23', pants: '#6a4bb5', shoes: '#ff7eb3', style: 'girl' },
  man: { name: 'גבר', icon: '👨', body: ADULT, skin: '#e2a878', hair: '#2e2320', pants: '#33415c', shoes: '#f4f6fa', long: true, style: 'man' },
  woman: { name: 'אישה', icon: '👩', body: { ...ADULT, sh: 0.168, chest: 0.16, waist: 0.125, hip: 0.095, arm: 0.041, upper: 0.255, fore: 0.235, torso: 0.45 }, skin: '#eab48a', hair: '#4a2b1c', pants: '#2b2d52', shoes: '#ffd166', long: true, style: 'woman' },
};

// ---- skeleton ----------------------------------------------------------------------
const B = { pelvis: 0, chest: 1, head: 2, uaL: 3, faL: 4, haL: 5, uaR: 6, faR: 7, haR: 8, thL: 9, shL: 10, ftL: 11, thR: 12, shR: 13, ftR: 14, tail: 15 };

// ---- geometry: colored, skinned parts collected into one mesh ------------------------
class Builder {
  constructor() { this.p = []; this.c = []; this.si = []; this.sw = []; this.idx = []; this.line = []; this.inked = true; }
  _vert(x, y, z, col, w) {
    this.p.push(x, y, z); this.c.push(col.r, col.g, col.b); this.line.push(this.inked ? 1 : -1);
    this.si.push(w[0], w[2] ?? 0, 0, 0); this.sw.push(w[1], w[3] ?? 0, 0, 0);
  }
  // A vertical tube. rings = [[y, rx, rz, xOffset, zOffset], ...] from top to bottom.
  tube(x, z, rings, color, weight, seg = 14) {
    const col = new THREE.Color(color), base = this.p.length / 3;
    rings.forEach(([y, rx, rz = rx, ox = 0, oz = 0]) => {
      const w = weight(y);
      for (let k = 0; k < seg; k++) {
        const a = (k / seg) * Math.PI * 2;
        this._vert(x + ox + Math.cos(a) * rx, y, z + oz + Math.sin(a) * rz, col, w);
      }
    });
    for (let r = 0; r < rings.length - 1; r++) for (let k = 0; k < seg; k++) {
      const a = base + r * seg + k, b = base + r * seg + (k + 1) % seg, c = a + seg, d = b + seg;
      this.idx.push(a, b, c, b, d, c);
    }
  }
  // A limb with rounded ends from y0 down to y1.
  limb(x, z, y0, y1, r0, r1, color, weight, mid = null) {
    const rings = [], cap = 3, n = 9;
    for (let i = 0; i <= cap; i++) { const a = (i / cap) * Math.PI / 2; rings.push([y0 + r0 * Math.cos(a), Math.max(0.0005, r0 * Math.sin(a))]); }
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const bulge = mid ? mid * Math.sin(Math.PI * t) : 0;
      rings.push([lerp(y0, y1, t), lerp(r0, r1, t) + bulge]);
    }
    for (let i = 0; i <= cap; i++) { const a = (i / cap) * Math.PI / 2; rings.push([y1 - r1 * Math.sin(a), Math.max(0.0005, r1 * Math.cos(a))]); }
    this.tube(x, z, rings, color, weight);
  }
  // An ellipsoid attached to one bone.
  ball(c, r, color, bone, rot = null, seg = 14) {
    const col = new THREE.Color(color), base = this.p.length / 3, rows = Math.max(6, Math.round(seg * 0.7));
    const R = Array.isArray(r) ? r : [r, r, r], e = rot ? new THREE.Euler(...rot) : null, v = new THREE.Vector3();
    for (let i = 0; i <= rows; i++) for (let k = 0; k < seg; k++) {
      const th = (i / rows) * Math.PI, a = (k / seg) * Math.PI * 2;
      const s = Math.max(0.0004, Math.sin(th));
      v.set(Math.cos(a) * s * R[0], Math.cos(th) * R[1], Math.sin(a) * s * R[2]);
      if (e) v.applyEuler(e);
      this._vert(c[0] + v.x, c[1] + v.y, c[2] + v.z, col, [bone, 1]);
    }
    for (let i = 0; i < rows; i++) for (let k = 0; k < seg; k++) {
      const a = base + i * seg + k, b = base + i * seg + (k + 1) % seg, c2 = a + seg, d = b + seg;
      this.idx.push(a, b, c2, b, d, c2);
    }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    g.userData.line = this.line; // which vertices get an outline (small face details don't)
    return g;
  }
}

// Weight that moves from bone a (above) to bone b (below) around height y0, over ±half.
const blend = (a, b, y0, half) => (y) => {
  const t = clamp((y0 + half - y) / (2 * half), 0, 1), s = t * t * (3 - 2 * t);
  return [a, 1 - s, b, s];
};
const only = (b) => () => [b, 1];

function buildPerson(P, shirt) {
  const s = P.body, g = new Builder();
  const hipY = s.thigh + s.shin + s.foot, shY = hipY + s.torso, headY = shY + s.neck + s.head * 0.98;
  const shirtDark = new THREE.Color(shirt).multiplyScalar(0.72), white = '#ffffff';

  // --- torso: hips (pants) and shirt, bending at the waist
  const waist = blend(B.chest, B.pelvis, hipY + s.torso * 0.22, s.torso * 0.2);
  g.tube(0, 0, [
    [hipY + 0.09, s.waist * 0.96, s.depth * 0.9], [hipY + 0.03, s.waist * 1.04, s.depth * 0.98],
    [hipY - 0.03, s.hip + s.leg * 1.06, s.depth * 1.0], [hipY - 0.075, s.hip + s.leg * 0.8, s.depth * 0.85], [hipY - 0.1, 0.001, 0.001],
  ], P.pants, only(B.pelvis), 18);
  const T = s.torso;
  g.tube(0, 0, [
    [shY + 0.035, 0.001, 0.001], [shY + 0.03, s.sh * 0.42, s.depth * 0.5], [shY + 0.005, s.sh * 0.86, s.depth * 0.74],
    [shY - T * 0.1, s.sh * 1.02, s.depth * 0.92], [shY - T * 0.25, s.chest, s.depth], [shY - T * 0.45, lerp(s.chest, s.waist, 0.6), s.depth * 0.97],
    [shY - T * 0.65, s.waist, s.depth * 0.95], [shY - T * 0.82, s.waist * 1.02, s.depth * 0.98], [hipY + 0.015, s.waist * 1.12, s.depth * 1.06], [hipY + 0.012, s.waist * 0.8, s.depth * 0.8],
  ], shirt, waist, 18);
  g.tube(0, 0, [[hipY + 0.035, s.waist * 1.115, s.depth * 1.055], [hipY + 0.033, s.waist * 1.135, s.depth * 1.075], [hipY + 0.012, s.waist * 1.14, s.depth * 1.08], [hipY + 0.009, s.waist * 1.1, s.depth * 1.04]], shirtDark, waist, 18); // hem
  if (P.style === 'woman') { g.inked = false; g.ball([0, shY - T * 0.34, -s.depth * 0.62], [0.12, 0.075, 0.062], shirt, B.chest); g.inked = true; }

  // --- arms: skin all the way, a sleeve on top
  for (const [d, ua, fa, ha] of [[-1, B.uaL, B.faL, B.haL], [1, B.uaR, B.faR, B.haR]]) {
    const x = d * s.sh, elbow = shY - s.upper, wrist = elbow - s.fore;
    g.limb(x, 0, shY - 0.02, wrist, s.arm * 1.08, s.arm * 0.72, P.skin, blend(ua, fa, elbow, 0.05), s.arm * 0.1);
    const cuff = shY - s.upper * 0.62, r = s.arm * 1.36;
    g.tube(x, 0, [[shY + r * 0.78, 0.001], [shY + r * 0.68, r * 0.55], [shY + r * 0.35, r * 0.93], [shY - r * 0.2, r * 1.06], [lerp(shY, cuff, 0.6), r * 1.03], [cuff, r], [cuff - 0.002, r * 0.8]], shirt, only(ua));
    g.tube(x, 0, [[cuff + 0.022, r * 1.0], [cuff + 0.02, r * 1.06], [cuff - 0.002, r * 1.06], [cuff - 0.004, r * 0.8]], white, only(ua)); // sleeve stripe
    // hand: palm, three fingers and a thumb
    const h = s.arm / 0.045, hy = wrist - 0.04 * h;
    g.ball([x, hy, 0], [0.026 * h, 0.04 * h, 0.036 * h], P.skin, ha);
    for (const f of [-1, 0, 1]) g.ball([x, hy - (0.05 - Math.abs(f) * 0.005) * h, f * 0.021 * h], [0.013 * h, 0.03 * h, 0.0125 * h], P.skin, ha, [f * 0.12, 0, 0], 8);
    g.ball([x - d * 0.006 * h, hy + 0.002 * h, -0.04 * h], [0.013 * h, 0.027 * h, 0.013 * h], P.skin, ha, [-0.75, 0, 0], 8);
    if (P.long && d === -1) g.tube(x, 0, [[wrist + 0.03, s.arm * 0.7], [wrist + 0.028, s.arm * 0.88], [wrist + 0.005, s.arm * 0.88], [wrist + 0.003, s.arm * 0.7]], INK, only(fa)); // watch
  }

  // --- legs
  for (const [d, th, sh, ft] of [[-1, B.thL, B.shL, B.ftL], [1, B.thR, B.shR, B.ftR]]) {
    const x = d * s.hip, knee = hipY - s.thigh, ankle = knee - s.shin;
    const w = blend(th, sh, knee, 0.06), top = blend(B.pelvis, th, hipY - 0.005, 0.05);
    const weight = (y) => (y > knee + 0.1 ? top(y) : w(y));
    if (P.long) {
      g.limb(x, 0, hipY - 0.05, ankle + 0.035, s.leg * 1.14, s.leg * 0.74, P.pants, weight, s.leg * 0.05);
      g.limb(x, 0, ankle + 0.05, ankle - 0.01, s.leg * 0.52, s.leg * 0.5, white, only(sh));
    } else {
      g.limb(x, 0, hipY - 0.04, ankle, s.leg * 0.98, s.leg * 0.62, P.skin, weight, s.leg * 0.08);
      const end = knee + 0.035; // shorts
      g.tube(x, 0, [[hipY + 0.03, s.leg * 0.9], [hipY - 0.03, s.leg * 1.2], [lerp(hipY, end, 0.6), s.leg * 1.22], [end, s.leg * 1.27], [end - 0.002, s.leg * 1.0]], P.pants, top);
      g.tube(x, 0, [[ankle + 0.07, s.leg * 0.6], [ankle + 0.068, s.leg * 0.76], [ankle + 0.01, s.leg * 0.74], [ankle - 0.01, s.leg * 0.6]], white, only(sh)); // socks
    }
    const f = s.foot / 0.07;
    g.ball([x, ankle - 0.012 * f, 0.004], [0.05 * f, 0.045 * f, 0.058 * f], P.shoes, ft);
    g.ball([x, ankle - 0.03 * f, -0.06 * f], [0.052 * f, 0.036 * f, 0.085 * f], P.shoes, ft);
    g.ball([x, ankle - 0.054 * f, -0.04 * f], [0.056 * f, 0.016 * f, 0.112 * f], P.shoes === '#f4f6fa' ? '#8d99ae' : white, ft);
    g.ball([x, ankle - 0.004 * f, -0.07 * f], [0.02 * f, 0.016 * f, 0.034 * f], white, ft, [0.35, 0, 0], 8); // laces
  }

  // --- neck and head (face at -z)
  g.limb(0, 0.005, shY + s.neck + 0.05, shY - 0.005, s.arm * 1.1, s.arm * 1.2, P.skin, blend(B.head, B.chest, shY + s.neck * 0.7, 0.03));
  const R = s.head, H = (x, y, z) => [x * R, headY + y * R, z * R], D = (a, b, c) => [a * R, b * R, c * R];
  g.ball(H(0, 0, 0), D(0.92, 1.02, 0.94), P.skin, B.head, null, 22);
  g.ball(H(0, -0.5, -0.12), D(0.66, 0.52, 0.66), P.skin, B.head, null, 18);
  for (const d of [-1, 1]) {
    g.ball(H(d * 0.92, -0.08, 0.04), D(0.13, 0.22, 0.16), P.skin, B.head);
    g.inked = false;
    g.ball(H(d * 0.34, 0.02, -0.82), D(0.2, 0.25, 0.12), '#ffffff', B.head);
    g.ball(H(d * 0.32, 0.0, -0.925), D(0.115, 0.15, 0.04), P.style === 'girl' ? '#3f7d4e' : '#4a3222', B.head);
    g.ball(H(d * 0.32, 0.0, -0.955), D(0.065, 0.09, 0.03), '#14141f', B.head, null, 8);
    g.ball(H(d * 0.32 - 0.04, 0.055, -0.978), D(0.032, 0.04, 0.02), '#ffffff', B.head, null, 8);
    g.ball(H(d * 0.35, 0.36, -0.84), D(0.19, 0.04, 0.07), P.hair, B.head, [0.2, d * 0.25, d * -0.12], 8);
    g.ball(H(d * 0.55, -0.3, -0.68), D(0.14, 0.085, 0.06), '#f59a8b', B.head, [0, d * 0.6, 0], 8);
    if (P.style === 'woman' || P.style === 'girl') g.ball(H(d * 0.5, 0.15, -0.8), D(0.1, 0.03, 0.04), INK, B.head, [0, d * 0.4, d * 0.5], 8);
    g.inked = true;
  }
  g.inked = false;
  g.ball(H(0, -0.16, -0.95), D(0.09, 0.085, 0.1), P.skin, B.head, null, 10);
  // smile: a row of small dots along a curve
  for (let k = -3; k <= 3; k++) g.ball(H(k * 0.08, -0.5 + 0.014 * k * k, -0.815 + 0.009 * k * k), D(0.055, 0.042, 0.05), P.style === 'woman' ? '#c8414f' : SKIN_LINE, B.head, null, 6);

  g.inked = true;

  // --- hair
  const hair = P.hair;
  g.ball(H(0, 0.16, 0.12), D(1.0, 1.0, 0.98), hair, B.head, null, 22);
  if (P.style === 'boy') {
    for (const [x, y, z, r] of [[-0.45, 0.8, -0.5, -0.4], [-0.12, 0.92, -0.58, -0.15], [0.24, 0.9, -0.56, 0.2], [0.54, 0.74, -0.46, 0.5]]) g.ball(H(x, y, z), D(0.26, 0.2, 0.36), hair, B.head, [0.5, 0, r]);
    g.ball(H(0.05, 1.14, 0.12), D(0.12, 0.2, 0.14), hair, B.head, [-0.4, 0, 0.3], 8);
  } else if (P.style === 'man') {
    g.ball(H(0, 0.82, -0.38), D(0.66, 0.26, 0.5), hair, B.head, [0.25, 0, 0.06]);
    g.ball(H(0, -0.66, -0.2), D(0.62, 0.4, 0.62), hair, B.head); // beard
    for (const d of [-1, 1]) g.ball(H(d * 0.74, -0.38, -0.16), D(0.17, 0.42, 0.3), hair, B.head);
  } else {
    for (const d of [-1, 1]) g.ball(H(d * 0.42, 0.66, -0.56), D(0.46, 0.26, 0.3), hair, B.head, [0.35, 0, d * -0.55]); // parted fringe
    if (P.style === 'girl') { // two pigtails with bands in the shirt color
      for (const d of [-1, 1]) {
        g.ball(H(d * 1.0, 0.3, 0.16), D(0.15, 0.17, 0.17), shirt, B.head);
        g.ball(H(d * 1.24, 0.06, 0.18), D(0.27, 0.34, 0.27), hair, B.tail);
        g.ball(H(d * 1.34, -0.36, 0.18), D(0.23, 0.38, 0.23), hair, B.tail);
        g.ball(H(d * 1.36, -0.72, 0.18), D(0.12, 0.24, 0.12), hair, B.tail);
      }
    } else { // long hair down the back
      for (const d of [-1, 1]) g.ball(H(d * 0.78, -0.4, 0.2), D(0.26, 0.78, 0.4), hair, B.head);
      g.ball(H(0, -0.3, 0.55), D(0.84, 0.82, 0.46), hair, B.head, null, 18);
      g.ball(H(0, -0.98, 0.64), D(0.74, 0.66, 0.34), hair, B.tail, null, 18);
      g.ball(H(0, -1.45, 0.68), D(0.5, 0.42, 0.26), hair, B.tail);
    }
  }
  return g.build();
}

// Same shape pushed outward, drawn inside-out in dark ink = a cartoon outline.
function outlineOf(geo, width) {
  const g = geo.clone(), p = g.attributes.position, n = g.attributes.normal, line = geo.userData.line;
  for (let i = 0; i < p.count; i++) { const w = width * line[i]; p.setXYZ(i, p.getX(i) + n.getX(i) * w, p.getY(i) + n.getY(i) * w, p.getZ(i) + n.getZ(i) * w); }
  return g;
}

function toonMaterial() {
  const grad = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
  return new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad });
}

// ---- reading the player's body ---------------------------------------------------------
// MediaPipe "world" landmarks (meters) → directions in the character's space, where the
// character faces -z, its left is -x and up is +y.
const SWAP = { 0: 0, 7: 8, 8: 7, 11: 12, 12: 11, 13: 14, 14: 13, 15: 16, 16: 15, 23: 24, 24: 23, 25: 26, 26: 25, 27: 28, 28: 27 };
const LIMBS = ['uaL', 'faL', 'uaR', 'faR', 'thL', 'shL', 'thR', 'shR'];
const ENDS = { uaL: [11, 13], faL: [13, 15], uaR: [12, 14], faR: [14, 16], thL: [23, 25], shL: [25, 27], thR: [24, 26], shR: [26, 28] };

// mirror: true when the character faces the player, like a mirror. tilt: camera tilt (rad).
export function readBody3D(world, lm, { mirror = false, tilt = 0 } = {}) {
  if (!world || !lm) return null;
  const id = (i) => (mirror ? SWAP[i] : i);
  const vis = (i) => lm[id(i) * 4 + 3];
  if (vis(11) < 0.5 || vis(12) < 0.5 || vis(23) < 0.4 || vis(24) < 0.4) return null;
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  const P = (i) => {
    const k = id(i) * 3, x = world[k] * (mirror ? 1 : -1), y = -world[k + 1], z = world[k + 2];
    return new THREE.Vector3(x, y * ct - z * st, y * st + z * ct);
  };
  const out = { dirs: {} };
  const sL = P(11), sR = P(12), hL = P(23), hR = P(24);
  const up = sL.clone().add(sR).sub(hL).sub(hR); up.z *= 0.85; up.normalize();
  const chestX = sR.clone().sub(sL); chestX.z *= 0.6; chestX.normalize();
  const hipX = hR.clone().sub(hL); hipX.z *= 0.5; hipX.normalize();
  out.up = up; out.chestX = chestX; out.hipX = hipX;
  for (const b of LIMBS) {
    const [i, j] = ENDS[b], leg = b.startsWith('th') || b.startsWith('sh');
    if (vis(i) < 0.35 || vis(j) < (leg ? 0.4 : 0.35)) continue;
    const d = P(j).sub(P(i)); d.z *= leg ? 0.9 : 0.85; // depth is the noisiest axis
    if (d.lengthSq() > 1e-5) out.dirs[b] = d.normalize();
  }
  if (vis(0) > 0.5 && vis(7) > 0.3 && vis(8) > 0.3) {
    const e1 = P(7), e2 = P(8), nose = P(0).sub(e1.clone().add(e2).multiplyScalar(0.5)), across = e2.clone().sub(e1);
    out.headYaw = clamp(Math.atan2(-nose.x, -nose.z) * 0.8, -0.8, 0.8);
    out.headRoll = clamp(Math.atan2(across.y, Math.max(0.02, Math.abs(across.x))), -0.5, 0.5);
  }
  return out;
}

const basis = (x, y) => { // orthonormal frame: x = right, y = up, z = back
  const yy = y.clone().normalize(), z = new THREE.Vector3().crossVectors(x, yy).normalize();
  const xx = new THREE.Vector3().crossVectors(yy, z);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, yy, z));
};
// A limb direction from angles: fwd = swing forward, out = outward (dir: -1 left, +1 right).
const dirOf = (fwd, out, dir) => new THREE.Vector3(Math.sin(out) * dir, -Math.cos(fwd) * Math.cos(out), -Math.sin(fwd) * Math.cos(out)).normalize();

// Keyboard poses (testing without a camera).
const KB = {
  handsUp: { arms: [2.95, 2.95] }, star: { arms: [1.85, 1.85], legs: 0.38 },
  oneHandUp: { arms: [0.2, 2.95] }, bendForward: { arms: [0.15, 0.15], bend: 1.15 },
};

export class Person {
  constructor() {
    this.root = new THREE.Group();  // place on the road
    this.turn = new THREE.Group();  // faces the road, or turns to face the players
    this.body = new THREE.Group();  // jumps
    this.root.add(this.turn); this.turn.add(this.body);
    this.mat = toonMaterial();
    this.inkMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    this.numMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });

    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 4, 32, 32, 31);
    grd.addColorStop(0, 'rgba(0,0,0,0.42)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.8).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    this.shadow.position.y = 0.02;
    this.root.add(this.shadow);

    this.facing = 0; this.phase = 0; this.t = 0; this.legLive = 0;
    this.seen = null;       // smoothed copy of the player's body
    this.lastWorld = null;  // last detection that was read
    this.tilt = null;       // how much the camera looks up / down
    this.hipBase = null; this.hop = 0; this.sway = 0;
    this.q = {};            // current bone rotations
    this.setLook('#ff7a00', 'boy', 1);
  }

  // Become one of PEOPLE, with a shirt in the player's color and their number on the back.
  setLook(color, who, number = 1) {
    const P = PEOPLE[who] || PEOPLE.boy, key = `${who}|${color}|${number}`;
    if (this.lookKey === key) return;
    this.lookKey = key; this.P = P; this.s = P.body;
    const s = P.body, hipY = s.thigh + s.shin + s.foot;
    if (this.mesh) { this.body.remove(this.mesh, this.ink); this.mesh.geometry.dispose(); this.ink.geometry.dispose(); this.skeleton.dispose(); }
    const bone = (x, y, z) => { const b = new THREE.Bone(); b.position.set(x, y, z); return b; };
    const b = this.b = {
      pelvis: bone(0, hipY, 0), chest: bone(0, s.torso * 0.22, 0), head: bone(0, s.torso * 0.78 + s.neck * 0.6, 0),
      uaL: bone(-s.sh, s.torso * 0.78, 0), faL: bone(0, -s.upper, 0), haL: bone(0, -s.fore, 0),
      uaR: bone(s.sh, s.torso * 0.78, 0), faR: bone(0, -s.upper, 0), haR: bone(0, -s.fore, 0),
      thL: bone(-s.hip, 0, 0), shL: bone(0, -s.thigh, 0), ftL: bone(0, -s.shin, 0),
      thR: bone(s.hip, 0, 0), shR: bone(0, -s.thigh, 0), ftR: bone(0, -s.shin, 0),
      tail: P.style === 'girl' ? bone(0, s.neck * 0.4 + s.head * 1.25, s.head * 0.16) : bone(0, s.neck * 0.4 + s.head * 1.3, s.head * 1.1),
    };
    b.pelvis.add(b.chest, b.thL, b.thR); b.chest.add(b.head, b.uaL, b.uaR); b.head.add(b.tail);
    for (const d of ['L', 'R']) { b[`ua${d}`].add(b[`fa${d}`]); b[`fa${d}`].add(b[`ha${d}`]); b[`th${d}`].add(b[`sh${d}`]); b[`sh${d}`].add(b[`ft${d}`]); }
    const geo = buildPerson(P, color);
    this.mesh = new THREE.SkinnedMesh(geo, this.mat);
    this.ink = new THREE.SkinnedMesh(outlineOf(geo, P.long ? 0.0075 : 0.0065), this.inkMat);
    this.mesh.frustumCulled = this.ink.frustumCulled = false;
    this.mesh.add(b.pelvis);
    this.body.add(this.mesh, this.ink);
    this.mesh.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(Object.keys(B).map((k) => b[k]));
    // bind in the body's own space, so building a look never depends on where the runner stands
    const inv = new THREE.Matrix4().copy(this.mesh.matrixWorld).invert();
    this.skeleton.bones.forEach((bn, i) => this.skeleton.boneInverses[i].copy(new THREE.Matrix4().multiplyMatrices(inv, bn.matrixWorld)).invert());
    this.mesh.bind(this.skeleton, new THREE.Matrix4());
    this.ink.bind(this.skeleton, new THREE.Matrix4());

    // number on the back
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.font = '900 112px "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 12; g.strokeStyle = INK; g.strokeText(number, 64, 70); g.fillStyle = '#ffffff'; g.fillText(number, 64, 70);
    this.numMat.map?.dispose();
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    this.numMat.map = tx; this.numMat.needsUpdate = true;
    const size = s.torso * 0.52, num = new THREE.Mesh(new THREE.PlaneGeometry(size, size), this.numMat);
    num.position.set(0, s.torso * 0.42, s.depth + 0.014);
    if (P.style === 'woman') num.position.y = s.torso * 0.26; // below the long hair
    b.chest.add(num);
    this.q = {}; this.height = hipY + s.torso + s.neck + s.head * 2;
  }

  // Take in a new detection: smooth it (calm when still, quick when moving).
  _listen(s) {
    if (!s.world || !s.lm) { this.seen = null; this.lastWorld = null; return; }
    if (s.world === this.lastWorld && this.seenMirror === s.mirror) return;
    const raw = readBody3D(s.world, s.lm, { mirror: s.mirror, tilt: this.tilt ?? 0 });
    const fresh = !this.lastWorld || this.seenMirror !== s.mirror;
    this.lastWorld = s.world; this.seenMirror = s.mirror;
    if (!raw) { this.seen = null; return; }
    // A camera that looks up or down makes everyone seem to lean: learn that tilt slowly
    // while the player stands upright, and take it out.
    const pitch = Math.atan2(raw.up.z, raw.up.y); // >0 = leaning back
    if (this.tilt == null) this.tilt = clamp(-pitch, -0.35, 0.35);
    else if (Math.abs(pitch) < 0.3) this.tilt = clamp(this.tilt - pitch * 0.03, -0.45, 0.45);
    if (fresh || !this.seen) { this.seen = raw; return; }
    const S = this.seen;
    const mix = (a, b) => { const ang = a.angleTo(b); return a.lerp(b, clamp(0.35 + ang * 1.6, 0.35, 0.95)).normalize(); };
    for (const k of ['up', 'chestX', 'hipX']) mix(S[k], raw[k]);
    for (const k of LIMBS) {
      if (!raw.dirs[k]) delete S.dirs[k];
      else if (S.dirs[k]) mix(S.dirs[k], raw.dirs[k]);
      else S.dirs[k] = raw.dirs[k];
    }
    S.headYaw = lerp(S.headYaw ?? 0, raw.headYaw ?? 0, 0.4); S.headRoll = lerp(S.headRoll ?? 0, raw.headRoll ?? 0, 0.4);
  }

  // s = { dt, speed, boost (0..1), arc (0..1 jump), jumpHeight, crouch (0..1), lane,
  //       world, lm, mirror, posing (copy the legs too), kbPose, hit, mood }
  // mood: 'run' | 'mirror' (stand facing the players and copy them) | 'cheer'
  animate(s) {
    const dt = s.dt, mood = s.mood || 'run', b = this.b, body = this.s;
    const t = (this.t += dt), run = mood === 'run' ? clamp(s.speed / 3.5, 0, 1) : 0, boost = run ? (s.boost ?? 0) : 0;
    const face = mood === 'run' ? 0 : Math.PI;
    this.facing += (face - this.facing) * Math.min(1, dt * 6);
    this.turn.rotation.y = this.facing;
    this._listen({ ...s, mirror: mood !== 'run', world: mood === 'cheer' ? null : s.world });
    const live = this.seen, kb = s.kbPose ? KB[s.kbPose] : null;
    this.phase += dt * (4.5 + s.speed * 0.95 + boost * 7);
    const ph = this.phase;

    // ---- target directions: a natural animation first, then the player's real body over it
    const D = {}, idle = Math.sin(t * 2.2) * 0.04;
    const tuck = s.arc * 0.9, cr = s.crouch;
    for (const [i, d] of [[0, 'L'], [1, 'R']]) {
      const side = i ? 1 : -1, p = ph + (i ? Math.PI : 0);
      // legs: a real running cycle (the knee folds while the leg swings forward)
      const amp = (0.6 + 0.25 * boost) * run, sw = Math.max(0, Math.cos(p + 0.3));
      let th = amp * Math.sin(p) + 0.16 * run, kn = run * (0.22 + (1.15 + 0.5 * boost) * sw * sw), out = 0.05;
      if (mood === 'cheer') { const j = Math.abs(Math.sin(t * 5)); th = 0.35 * (1 - j); kn = 0.7 * (1 - j); out = 0.14; }
      th = lerp(th, 0.95, tuck); kn = lerp(kn, 1.6, tuck);
      th = lerp(th, 1.35, cr); kn = lerp(kn, 2.25, cr); out = lerp(out, 0.2, cr);
      if (kb?.legs) out = kb.legs;
      D[`th${d}`] = dirOf(th, out, side); D[`sh${d}`] = dirOf(th - kn, out, side);
      // arms: swing against the legs; up in a jump
      let aF = -amp * 1.1 * Math.sin(p) + 0.05, aO = 0.16 + idle * 0.5, eF = aF + lerp(0.25, 1.35, run), eO = aO * 0.4;
      if (s.arc > 0) { aO = lerp(aO, 2.3, s.arc); eO = lerp(eO, 2.6, s.arc); aF *= 1 - s.arc; eF *= 1 - s.arc; }
      if (mood === 'cheer') { aF = 0; aO = 2.65 + Math.sin(t * 9 + i * 2) * 0.2; eF = 0; eO = 2.95 + Math.sin(t * 9 + i * 2) * 0.35; }
      if (mood === 'mirror' && !live && i === 1) { aF = 0.1; aO = 2.1; eF = 0.1; eO = 2.8 + Math.sin(t * 7) * 0.45; } // wave hello
      if (kb) { aF = eF = 0; aO = eO = kb.arms[i]; }
      aO += s.hit * 1.1; eO += s.hit * 1.3;
      const raised = (f, o) => new THREE.Vector3(Math.sin(o) * side, -Math.cos(o) * Math.cos(f), -Math.sin(f) * Math.max(0.2, Math.abs(Math.cos(o)))).normalize();
      D[`ua${d}`] = raised(aF, aO); D[`fa${d}`] = raised(eF, eO);
    }
    // Legs copy the player when standing, posing or ducking; while running along the road the
    // running cycle takes over (its pace follows how fast the player runs in place).
    const wantLegs = live && !kb && (mood === 'mirror' || s.posing || run < 0.25 || cr > 0.25) ? 1 : 0;
    this.legLive += (wantLegs - this.legLive) * Math.min(1, dt * 7);
    if (live && !kb) {
      for (const k of LIMBS) {
        const leg = k.startsWith('th') || k.startsWith('sh');
        if (!live.dirs[k]) continue;
        // in a duck keep part of the squat animation: seen from the front a squat looks flat
        const w = leg ? this.legLive * (1 - tuck) * (1 - 0.45 * cr) : 1 - 0.6 * s.hit;
        D[k].lerp(live.dirs[k], w).normalize();
      }
    }

    // ---- torso and pelvis
    let up, chestX, hipX;
    if (live && !kb) {
      up = live.up.clone(); chestX = live.chestX; hipX = live.hipX;
    } else {
      const lean = (kb?.bend ?? 0) + 0.4 * cr, roll = mood === 'mirror' ? Math.sin(t * 1.7) * 0.04 : Math.sin(ph) * 0.03 * run;
      up = new THREE.Vector3(Math.sin(roll), Math.cos(lean), -Math.sin(lean));
      const twist = Math.sin(ph) * 0.16 * run;
      chestX = new THREE.Vector3(Math.cos(twist), 0, Math.sin(twist)); hipX = new THREE.Vector3(Math.cos(twist), 0, -Math.sin(twist) * 0.6);
    }
    up.z -= 0.1 * run + 0.16 * boost + 0.5 * s.hit; up.normalize();
    const pelvisUp = new THREE.Vector3(up.x * 0.35, 1, up.z * 0.3).normalize();
    const qPelvis = basis(hipX, pelvisUp), qChest = basis(chestX, up);

    // ---- aim the bones (rotations are relative to the parent bone)
    const k = 1 - Math.exp(-dt * (live ? 20 : 16));
    const set = (name, q) => {
      const cur = this.q[name] ?? (this.q[name] = q.clone());
      cur.slerp(q, k); b[name].quaternion.copy(cur);
    };
    const aim = (parentQ, dir) => new THREE.Quaternion().setFromUnitVectors(DOWN, dir.clone().applyQuaternion(parentQ.clone().invert()).normalize());
    set('pelvis', qPelvis);
    set('chest', qPelvis.clone().invert().multiply(qChest));
    for (const d of ['L', 'R']) {
      const u = aim(qChest, D[`ua${d}`]); set(`ua${d}`, u);
      const uW = qChest.clone().multiply(u), f = aim(uW, D[`fa${d}`]); set(`fa${d}`, f);
      const h = aim(qPelvis, D[`th${d}`]); set(`th${d}`, h);
      const hW = qPelvis.clone().multiply(h), sh = aim(hW, D[`sh${d}`]); set(`sh${d}`, sh);
      // feet stay level on the ground and point down when lifted behind
      const back = clamp(D[`sh${d}`].z, 0, 1), flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -back * 1.1 - 0.35 * s.arc);
      set(`ft${d}`, hW.multiply(sh).invert().multiply(flat));
    }
    const hy = live ? live.headYaw ?? 0 : mood === 'mirror' ? Math.sin(t * 0.9) * 0.15 : 0, hr = live ? live.headRoll ?? 0 : 0;
    const level = qChest.clone().invert().slerp(new THREE.Quaternion(), 0.45); // the head stays more upright than the torso
    set('head', level.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, hy, hr))));
    const wag = Math.sin(ph) * 0.28 * run + Math.sin(t * 2) * 0.03;
    const loose = this.P.style === 'girl' ? 0.5 : 1; // pigtails swing around the head, long hair from the back
    b.tail.rotation.set((0.35 * run + 0.5 * boost + 0.5 * s.arc) * loose, 0, wag * loose);

    // ---- keep the lower foot on the ground
    const reach = (d) => {
      const a = b[`th${d}`].quaternion, v = DOWN.clone().applyQuaternion(a).applyQuaternion(b.pelvis.quaternion).multiplyScalar(body.thigh);
      const w = DOWN.clone().applyQuaternion(b[`sh${d}`].quaternion).applyQuaternion(a).applyQuaternion(b.pelvis.quaternion).multiplyScalar(body.shin);
      return -(v.y + w.y) + body.foot;
    };
    const flight = run * Math.abs(Math.sin(ph)) * (0.025 + 0.04 * boost);
    b.pelvis.position.y = Math.max(reach('L'), reach('R')) + (s.arc > 0 ? 0 : flight);

    // ---- in the menu: hop and sway with the player
    let hop = 0, sway = 0;
    if (mood === 'mirror' && live) {
      const hipY = (s.lm[23 * 4 + 1] + s.lm[24 * 4 + 1]) / 2, shY = (s.lm[11 * 4 + 1] + s.lm[12 * 4 + 1]) / 2, torso = Math.max(0.04, hipY - shY);
      this.hipBase = this.hipBase == null ? hipY : this.hipBase + (hipY - this.hipBase) * Math.min(1, dt / 1.2);
      const lift = (this.hipBase - hipY) / torso;
      hop = lift > 0.1 ? Math.min(0.5, (lift - 0.05) * body.torso * 1.4) : 0;
      sway = clamp((0.5 - (s.lm[23 * 4] + s.lm[24 * 4]) / 2) * 1.1, -0.28, 0.28);
    } else this.hipBase = null;
    this.hop += (hop - this.hop) * Math.min(1, dt * 18); this.sway += (sway - this.sway) * Math.min(1, dt * 8);
    const cheer = mood === 'cheer' ? Math.abs(Math.sin(t * 5)) * 0.2 : 0;
    this.body.position.y = s.jumpHeight * s.arc + this.hop + cheer;
    this.root.position.x = s.lane + this.sway;
    this.shadow.scale.setScalar((this.P.long ? 1.1 : 0.9) * (1 - 0.45 * Math.max(s.arc, this.hop * 1.5, cheer)));
  }
}
