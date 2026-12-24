// How the on-screen people look: bodies, hair, clothes and faces. All original designs, built
// from simple shapes (no model files). human.js makes them move.
import { t as tr } from './i18n.js';
import * as THREE from '../vendor/three/three.module.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2, WHITE = '#ffffff';

// Body sizes in meters. Children: bigger head, shorter and rounder limbs.
const CHILD = { thigh: 0.27, shin: 0.26, foot: 0.075, torso: 0.35, upper: 0.19, fore: 0.17, sh: 0.138, hip: 0.07, neck: 0.03, head: 0.192, arm: 0.041, leg: 0.06, chest: 0.134, waist: 0.128, depth: 0.102 };
const ADULT = { thigh: 0.39, shin: 0.38, foot: 0.085, torso: 0.47, upper: 0.265, fore: 0.24, sh: 0.195, hip: 0.09, neck: 0.055, head: 0.17, arm: 0.05, leg: 0.075, chest: 0.188, waist: 0.155, depth: 0.12 };
const SLIM = { ...ADULT, sh: 0.162, chest: 0.155, waist: 0.122, hip: 0.094, arm: 0.041, upper: 0.25, fore: 0.23, torso: 0.44, depth: 0.108 };

export const PEOPLE = {
  boy: { name: tr('ילד'), body: CHILD, skin: '#f6c7a0', hair: '#6b4226', eyes: '#5a3a20', pants: '#34518f', shoes: '#ff5a4d', style: 'boy', top: 'hoodie', badge: 'star' },
  girl: { name: tr('ילדה'), body: { ...CHILD, sh: 0.13 }, skin: '#f7cba8', hair: '#9a5428', eyes: '#3f8a57', pants: '#6f5bd0', shoes: '#ff7eb3', style: 'girl', top: 'overall', badge: 'heart', lashes: true },
  boy2: { name: tr('ילד'), body: CHILD, skin: '#9a623c', hair: '#2a1a14', eyes: '#3a2213', pants: '#3f7f6b', shoes: '#ffd23f', style: 'curly', top: 'raglan', badge: 'bolt' },
  girl2: { name: tr('ילדה'), body: { ...CHILD, sh: 0.13 }, skin: '#fbd5bb', hair: '#d9702c', eyes: '#3f78b8', pants: '#2f6f9f', shoes: '#7ad0ff', style: 'pony', top: 'tied', badge: 'flower', lashes: true, freckles: true },
  man: { name: tr('גבר'), body: ADULT, skin: '#e8b088', hair: '#352620', eyes: '#4a3222', pants: '#3a4a6b', shoes: '#f4f6fa', long: true, grown: true, style: 'man', top: 'polo', beard: true },
  woman: { name: tr('אישה'), body: SLIM, skin: '#f0bd96', hair: '#573220', eyes: '#54702f', pants: '#33355f', shoes: '#ffd166', long: true, grown: true, style: 'woman', top: 'tee', lashes: true, lips: '#d2566a' },
  grandpa: { name: tr('סבא'), body: { ...ADULT, waist: 0.178, chest: 0.19, depth: 0.135 }, skin: '#f0c3a2', hair: '#e9e9ee', eyes: '#4d7396', pants: '#6b5a48', shoes: '#7a4a2c', long: true, grown: true, style: 'grandpa', top: 'vest', glasses: '#4a3222', moustache: true },
  grandma: { name: tr('סבתא'), body: { ...SLIM, waist: 0.14, chest: 0.162, depth: 0.12 }, skin: '#f3c8a8', hair: '#cfcbd8', eyes: '#5b7f58', pants: '#5c4a7d', shoes: '#e58ba8', long: true, grown: true, style: 'grandma', top: 'tee', glasses: '#c2477c', lashes: true, lips: '#cf6a78', pearls: true },
};

export const B = { pelvis: 0, chest: 1, head: 2, uaL: 3, faL: 4, haL: 5, uaR: 6, faR: 7, haR: 8, thL: 9, shL: 10, ftL: 11, thR: 12, shR: 13, ftR: 14, tail: 15 };

// ---- geometry: colored, skinned parts collected into one mesh --------------------------
class Builder {
  constructor() { this.p = []; this.c = []; this.si = []; this.sw = []; this.idx = []; this.line = []; this.inked = true; }
  _vert(x, y, z, col, w) {
    this.p.push(x, y, z); this.c.push(col.r, col.g, col.b); this.line.push(this.inked ? 1 : -1);
    this.si.push(w[0], w[2] ?? 0, 0, 0); this.sw.push(w[1], w[3] ?? 0, 0, 0);
  }
  _grid(base, rows, seg) {
    for (let r = 0; r < rows; r++) for (let k = 0; k < seg; k++) {
      const a = base + r * seg + k, b = base + r * seg + (k + 1) % seg, c = a + seg, d = b + seg;
      this.idx.push(a, b, c, b, d, c);
    }
  }
  // A vertical tube. rings = [[y, rx, rz, xOffset, zOffset], …] from top to bottom.
  tube(x, z, rings, color, weight, seg = 14) {
    const col = new THREE.Color(color), base = this.p.length / 3;
    rings.forEach(([y, rx, rz = rx, ox = 0, oz = 0]) => {
      const w = weight(y);
      for (let k = 0; k < seg; k++) { const a = (k / seg) * TAU; this._vert(x + ox + Math.cos(a) * rx, y, z + oz + Math.sin(a) * rz, col, w); }
    });
    this._grid(base, rings.length - 1, seg);
  }
  // A limb with rounded ends. radius(t) = thickness along the way, 0 = top, 1 = bottom.
  limb(x, z, y0, y1, radius, color, weight, seg = 14) {
    const rings = [], cap = 3, n = 12, r0 = radius(0), r1 = radius(1);
    for (let i = 0; i <= cap; i++) { const a = (i / cap) * Math.PI / 2; rings.push([y0 + r0 * Math.cos(a), Math.max(0.0005, r0 * Math.sin(a))]); }
    for (let i = 1; i < n; i++) rings.push([lerp(y0, y1, i / n), radius(i / n)]);
    for (let i = 0; i <= cap; i++) { const a = (i / cap) * Math.PI / 2; rings.push([y1 - r1 * Math.sin(a), Math.max(0.0005, r1 * Math.cos(a))]); }
    this.tube(x, z, rings, color, weight, seg);
  }
  ball(c, r, color, bone, rot = null, seg = 14) {
    const col = new THREE.Color(color), base = this.p.length / 3, rows = Math.max(5, Math.round(seg * 0.7));
    const R = Array.isArray(r) ? r : [r, r, r], e = rot ? new THREE.Euler(...rot) : null, v = new THREE.Vector3();
    for (let i = 0; i <= rows; i++) for (let k = 0; k < seg; k++) {
      const th = (i / rows) * Math.PI, a = (k / seg) * TAU, s = Math.max(0.0004, Math.sin(th));
      v.set(Math.cos(a) * s * R[0], Math.cos(th) * R[1], Math.sin(a) * s * R[2]);
      if (e) v.applyEuler(e);
      this._vert(c[0] + v.x, c[1] + v.y, c[2] + v.z, col, [bone, 1]);
    }
    this._grid(base, rows, seg);
  }
  // A lock of hair, a strap, a frame: a soft tube through points. flat < 1 = flattened.
  lock(points, radius, color, bone, { seg = 8, steps = 12, flat = 1, closed = false, tip = null } = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed), base = this.p.length / 3;
    const c0 = new THREE.Color(color), c1 = new THREE.Color(tip ?? color), col = new THREE.Color();
    const n = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3(), R = typeof radius === 'function' ? radius : () => radius;
    const side = new THREE.Vector3();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps; curve.getPoint(t, q); const tan = curve.getTangent(t);
      if (i === 0) { // n = outward from the middle of the body
        n.set(q.x, 0.001, q.z).normalize(); if (Math.abs(n.dot(tan)) > 0.9) n.set(0, 1, 0);
      }
      n.addScaledVector(tan, -n.dot(tan)).normalize(); b.crossVectors(tan, n); // carried along the curve: no sudden twists
      const r = Math.max(0.0005, R(t)), w = typeof bone === 'function' ? bone(t) : [bone, 1]; col.copy(c0).lerp(c1, t);
      for (let k = 0; k < seg; k++) {
        const a = (k / seg) * TAU; side.copy(n).multiplyScalar(Math.cos(a) * r * flat).addScaledVector(b, Math.sin(a) * r);
        this._vert(q.x + side.x, q.y + side.y, q.z + side.z, col, w);
      }
    }
    this._grid(base, steps, seg);
  }
  // A shell around the head. at(az, el) = [x, y, z]. az: 0 = the face, ±π = the back.
  shell(at, color, bone, seg = 44, rows = 30) {
    const base = this.p.length / 3, col = new THREE.Color();
    for (let i = 0; i <= rows; i++) for (let k = 0; k < seg; k++) {
      const el = Math.PI / 2 - (i / rows) * Math.PI, az = (k / seg) * TAU - Math.PI;
      col.set(color(az, el)); this._vert(...at(az, el), col, [bone, 1]);
    }
    this._grid(base, rows, seg);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.idx); g.computeVertexNormals();
    g.userData.line = this.line; // which vertices get an outline (small details don't)
    return g;
  }
}

// Weight that moves from bone a (above) to bone b (below) around height y0, over ±half.
const blend = (a, b, y0, half) => (y) => { const s = smooth((y0 + half - y) / (2 * half)); return [a, 1 - s, b, s]; };
const only = (b) => () => [b, 1];
const shade = (c, k) => { const q = new THREE.Color(c); return k < 1 ? q.multiplyScalar(k) : q.lerp(new THREE.Color(WHITE), k - 1); };
const css = (c) => '#' + c.getHexString();

// The shape of the head. az 0 = the face (−z), el = up. → a point, in head sizes.
function headShape(P) {
  const grown = P.grown;
  return (az, el, k = 1) => {
    const c = Math.cos(el), x = Math.sin(az) * c, y = Math.sin(el), z = -Math.cos(az) * c;
    const cheek = Math.exp(-(((y + 0.28) / 0.3) ** 2)) * (grown ? 0.02 : 0.07), jaw = y < -0.3 ? smooth((-0.3 - y) / 0.7) * (grown ? 0.2 : 0.14) : 0;
    const back = z < 0 ? 1 : 1.04; // the back of the head is a little fuller
    return [x * (0.93 + cheek) * (1 - jaw) * k, y * (grown ? 1.06 : 0.98) * k, (z * 0.93 * back - jaw * 0.1 * (z < 0 ? 1 : -1)) * k];
  };
}
// The hairline: the height (el) where hair begins, by direction from the face (|az|).
const HAIRLINE = {
  boy: [[0, 0.62], [0.55, 0.6], [0.95, 0.42], [1.2, 0.0], [1.42, -0.12], [1.75, -0.1], [2.1, -0.55], [3.15, -0.62]],
  curly: [[0, 0.68], [0.6, 0.62], [1.0, 0.4], [1.25, -0.02], [1.45, -0.1], [1.8, -0.1], [2.1, -0.5], [3.15, -0.58]],
  girl: [[0, 0.7], [0.5, 0.6], [0.95, 0.3], [1.25, 0.0], [1.6, -0.15], [2.1, -0.5], [3.15, -0.6]],
  pony: [[0, 0.72], [0.5, 0.64], [0.95, 0.36], [1.25, 0.08], [1.6, 0.0], [2.1, -0.4], [3.15, -0.55]],
  man: [[0, 0.72], [0.5, 0.7], [0.85, 0.5], [1.15, 0.05], [1.35, -0.3], [1.6, -0.12], [2.1, -0.6], [3.15, -0.66]],
  woman: [[0, 0.74], [0.45, 0.62], [0.9, 0.22], [1.15, -0.3], [1.6, -0.6], [2.1, -0.9], [3.15, -0.95]],
  grandpa: [[0, 0.98], [0.5, 0.92], [0.95, 0.55], [1.15, 0.0], [1.4, -0.2], [1.7, -0.1], [2.1, -0.5], [3.15, -0.6]],
  grandma: [[0, 0.72], [0.5, 0.6], [0.95, 0.3], [1.25, 0.02], [1.6, -0.1], [2.1, -0.45], [3.15, -0.55]],
};
const table = (list, v) => {
  for (let i = 1; i < list.length; i++) if (v <= list[i][0]) { const a = list[i - 1], b = list[i]; return lerp(a[1], b[1], smooth((v - a[0]) / (b[0] - a[0]))); }
  return list[list.length - 1][1];
};

// The outline of the torso from top to bottom, and its size at a height.
const torsoRings = (s, hipY, shY, belly) => {
  const T = s.torso;
  return [
    [shY + 0.034, 0.001, 0.001], [shY + 0.03, s.sh * 0.42, s.depth * 0.5], [shY + 0.012, s.sh * 0.78, s.depth * 0.7], [shY - T * 0.05, s.sh * 0.98, s.depth * 0.86],
    [shY - T * 0.14, Math.max(s.sh, s.chest * 0.98), s.depth * 0.96], [shY - T * 0.27, s.chest, s.depth], [shY - T * 0.45, lerp(s.chest, s.waist, 0.55), s.depth * 0.99 * belly],
    [shY - T * 0.65, s.waist, s.depth * 0.98 * belly], [shY - T * 0.82, s.waist * 1.03, s.depth * belly], [hipY + 0.015, s.waist * 1.12, s.depth * 1.07], [hipY + 0.011, s.waist * 0.8, s.depth * 0.8],
  ];
};
const torsoAt = (rings, y) => {
  for (let i = 1; i < rings.length; i++) if (y >= rings[i][0]) {
    const a = rings[i - 1], b = rings[i], t = clamp((a[0] - y) / (a[0] - b[0]), 0, 1); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  }
  const e = rings[rings.length - 2]; return [e[1], e[2]];
};

// A piece of cloth that lies on the torso (a bib).
function patch(g, rings, a0, a1, y0, y1, out, color, weight, round = 0) { // round: how much the lower corners rise
  const col = new THREE.Color(color), base = g.p.length / 3, n = 12, m = 7;
  for (let i = 0; i <= m; i++) for (let k = 0; k < n; k++) {
    const y = lerp(y0, y1 + round * Math.abs(2 * k / (n - 1) - 1) ** 3, i / m), a = lerp(a0, a1, k / (n - 1)), [rx, rz] = torsoAt(rings, y), edge = k === 0 || k === n - 1 || i === 0 ? -0.012 : out;
    g._vert(Math.sin(a) * (rx + edge), y, -Math.cos(a) * (rz + edge), col, weight(y));
  }
  for (let r = 0; r < m; r++) for (let k = 0; k < n - 1; k++) { const a = base + r * n + k, b = a + 1, c = a + n, d = c + 1; g.idx.push(a, b, c, b, d, c); }
}

// A soft hand: palm, four fingers close together, a thumb.
function hand(g, x, wrist, d, h, skin, bone) {
  const y = wrist - 0.03 * h;
  g.ball([x, y, 0], [0.021 * h, 0.036 * h, 0.036 * h], skin, bone, null, 12);
  [0.025, 0.032, 0.032, 0.027].forEach((len, i) => { const f = i - 1.5; g.ball([x, y - (0.026 + len * 0.7) * h, f * 0.0165 * h], [0.0115 * h, len * h, 0.0105 * h], skin, bone, [f * 0.09, 0, 0], 8); });
  g.ball([x - d * 0.004 * h, y + 0.004 * h, -0.037 * h], [0.0125 * h, 0.028 * h, 0.0125 * h], skin, bone, [-0.7, 0, 0], 8);
}

function shoe(g, x, ankle, f, P, ft, w, tab) { // w: how chunky
  const pale = P.shoes === '#f4f6fa', sole = pale ? '#9aa7bd' : WHITE, c = P.shoes, tip = shade(c, pale ? 0.9 : 1.35);
  const F = f * w;
  g.ball([x, ankle - 0.012 * f, 0.006 * F], [0.047 * F, 0.05 * f, 0.056 * F], c, ft);
  g.ball([x, ankle - 0.03 * f, -0.055 * F], [0.052 * F, 0.036 * f, 0.085 * F], c, ft);
  g.ball([x, ankle - 0.035 * f, -0.112 * F], [0.044 * F, 0.026 * f, 0.034 * F], tip, ft, null, 10);
  g.ball([x, ankle - 0.056 * f, -0.04 * F], [0.057 * F, 0.017 * f, 0.112 * F], sole, ft);
  g.ball([x, ankle + 0.006 * f, 0.052 * F], [0.016 * F, 0.03 * f, 0.01 * F], tab, ft, null, 8); // the tab at the heel
  g.inked = false;
  for (let i = 0; i < 3; i++) g.ball([x, ankle + (0.004 - i * 0.009) * f, -(0.052 + i * 0.021) * F], [0.027 * F, 0.006 * f, 0.006 * f], pale ? '#9aa7bd' : WHITE, ft, [0.3, 0, 0], 7); // laces
  g.inked = true;
}

export function buildPerson(P, shirt) {
  const s = P.body, g = new Builder(), kid = !P.grown;
  const hipY = s.thigh + s.shin + s.foot, shY = hipY + s.torso, headY = shY + s.neck + s.head * 0.9, T = s.torso, R = s.head;
  const dark = shade(shirt, 0.74), light = shade(shirt, 1.45), cream = '#fdfcf8', skinLow = shade(P.skin, 0.93);
  const raglan = P.top === 'raglan' || P.top === 'hoodie', sleeve = raglan || P.top === 'vest' ? cream : shirt;

  // --- torso: hips, then the shirt, bending at the waist
  const waist = blend(B.chest, B.pelvis, hipY + T * 0.22, T * 0.2);
  const hips = [[hipY + 0.085, s.waist * 0.96, s.depth * 0.9], [hipY + 0.03, s.waist * 1.06, s.depth], [hipY - 0.025, s.hip + s.leg * 1.04, s.depth * 1.02], [hipY - 0.07, s.hip + s.leg * 0.84, s.depth * 0.88], [hipY - 0.1, 0.001, 0.001]];
  g.tube(0, 0, hips, P.pants, only(B.pelvis), 22);
  const torso = torsoRings(s, hipY, shY, kid ? 1.05 : 1);
  g.tube(0, 0, torso, shirt, waist, 24);
  const band = (y, h, out, color) => {
    const a = torsoAt(torso, y + h), b = torsoAt(torso, y);
    g.tube(0, 0, [[y + h + 0.002, a[0] * 0.97, a[1] * 0.97], [y + h, a[0] + out, a[1] + out], [y, b[0] + out, b[1] + out], [y - 0.002, b[0] * 0.97, b[1] * 0.97]], color, waist, 24);
  };
  if (P.top !== 'overall') band(hipY + 0.014, 0.022, 0.006, dark); // hem
  const nr = s.arm * 1.32, neckY = shY + 0.018; // collar
  if (P.top === 'polo' || P.top === 'vest') for (const d of [-1, 1]) g.ball([d * nr * 0.74, neckY - 0.004, -nr * 0.95], [nr * 0.78, 0.011, nr * 0.46], P.top === 'vest' ? cream : light, B.chest, [0.75, d * 0.5, d * -0.35], 10);
  g.lock(Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU; return [Math.cos(a) * nr * 1.12, neckY + Math.sin(a) * 0.012, Math.sin(a) * nr * 1.08]; }), s.arm * 0.27,
    P.top === 'vest' ? cream : raglan ? dark : light, B.chest, { closed: true, steps: 20, seg: 7 });
  if (P.top === 'overall') { // dungarees: a high waist, a bib and two straps
    const bibTop = shY - T * 0.36, at = (a, y, o) => { const [rx, rz] = torsoAt(torso, y); return [Math.sin(a) * (rx + o), y, -Math.cos(a) * (rz + o)]; };
    band(hipY + T * 0.04, T * 0.26, 0.009, P.pants);
    patch(g, torso, -0.62, 0.62, bibTop, hipY + T * 0.2, 0.009, P.pants, waist);
    for (const d of [-1, 1]) {
      g.lock([at(d * 0.5, bibTop - 0.012, 0.008), at(d * 0.58, shY - T * 0.16, 0.009), [d * s.sh * 0.56, shY + 0.024, 0], at(d * 2.6, shY - T * 0.16, 0.008), at(d * 2.75, hipY + T * 0.28, 0.008)], 0.016, P.pants, B.chest, { flat: 0.32, steps: 18 });
      g.ball(at(d * 0.5, bibTop - 0.014, 0.014), [0.012, 0.012, 0.006], '#ffd23f', B.chest, null, 8);
    }
  }
  if (P.top === 'vest') for (let i = 0; i < 4; i++) { const y = shY - T * (0.3 + i * 0.16); g.ball([0, y, -torsoAt(torso, y)[1] - 0.003], 0.0095, '#ffe9b0', B.chest, null, 7); }
  // what makes each child someone to recognise from behind, too
  if (P.top === 'hoodie') { // a hood that rests on the back, two strings and a big pocket
    g.ball([0, shY - 0.004, s.depth * 0.86], [s.sh * 0.86, 0.062, 0.058], shirt, B.chest, [0.25, 0, 0], 18);
    g.inked = false; g.ball([0, shY + 0.03, s.depth * 0.72], [s.sh * 0.62, 0.032, 0.05], dark, B.chest, [0.5, 0, 0], 16); g.inked = true;
    for (const d of [-1, 1]) {
      g.lock([[d * s.sh * 0.6, shY + 0.03, s.depth * 0.6], [d * nr * 1.5, shY + 0.036, 0], [d * nr * 0.8, shY - 0.012, -s.depth * 0.8]], 0.019, shirt, B.chest, { flat: 0.7, steps: 10 });
      g.lock([[d * nr * 0.7, shY - 0.02, -s.depth * 0.9], [d * nr * 0.8, shY - T * 0.13, -s.depth * 1.02], [d * nr * 0.72, shY - T * 0.2, -s.depth * 1.05]], 0.0058, cream, B.chest, { steps: 6, seg: 6 });
    }
    patch(g, torso, -0.85, 0.85, hipY + T * 0.34, hipY + 0.04, 0.009, dark, waist, 0.03);
  }
  if (P.top === 'raglan') for (const d of [-1, 1]) patch(g, torso, d * Math.PI / 2 - 0.26, d * Math.PI / 2 + 0.26, shY - T * 0.3, hipY + 0.04, 0.005, cream, waist); // stripes down the sides
  if (P.top === 'tied') { // a sweatshirt tied around the waist
    const c = '#ffd166', y = hipY + 0.035, rx = s.waist * 1.16, rz = s.depth * 1.12, on = only(B.pelvis);
const skirt = [[hipY + 0.06, rx, rz], [hipY - 0.02, rx * 1.04, rz * 1.1], [hipY - 0.16, rx * 1.12, rz * 1.24]];
    patch(g, skirt, Math.PI - 1.35, Math.PI + 1.35, y + 0.02, hipY - 0.15, 0.004, shade(c, 0.9), on, 0.09); patch(g, skirt, Math.PI - 0.8, Math.PI + 0.8, y + 0.02, hipY - 0.115, 0.01, c, on, 0.06);
    g.lock(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU; return [Math.sin(a) * rx, y - 0.012 * Math.cos(a), -Math.cos(a) * rz]; }), 0.021, c, B.pelvis, { closed: true, steps: 28, seg: 8, flat: 0.7 });
    g.ball([0, y - 0.012, -rz - 0.012], [0.026, 0.024, 0.018], c, B.pelvis, null, 10);
    for (const d of [-1, 1]) g.lock([[d * 0.008, y - 0.014, -rz - 0.012], [d * 0.042, y - 0.06, -rz - 0.018], [d * 0.05, y - 0.115, -rz - 0.008]], (t) => 0.014 + 0.006 * t, c, B.pelvis, { flat: 0.6, steps: 8, tip: shade(c, 0.9) });
  } else for (const d of [-1, 1]) patch(g, hips, Math.PI + d * 0.5 - 0.27, Math.PI + d * 0.5 + 0.27, hipY - 0.004, hipY - 0.062, 0.012, shade(P.pants, 0.8), only(B.pelvis), 0.012); // back pockets
  if (P.style === 'man') band(shY - T * 0.8, T * 0.09, 0.005, cream); // a wide stripe
  if (P.style === 'woman') band(hipY + 0.045, 0.024, 0.007, '#ffd166'); // a belt
  if (P.style === 'grandma') { // a wide round collar
    const ys = [0.024, 0.012, -T * 0.05, -T * 0.11, -T * 0.155], at = ys.map((y) => [shY + y, ...torsoAt(torso, shY + y).map((r) => r + 0.007)]), e = at[4]; at.push([e[0] - 0.003, e[1] - 0.02, e[2] - 0.02]);
    g.tube(0, 0, at, cream, waist, 24);
  }
  if (P.top === 'vest') { // a bow tie, and the strap behind
    const ty = shY - T * 0.075, tz = -torsoAt(torso, ty)[1] - 0.008;
    for (const d of [-1, 1]) g.ball([d * 0.026, ty, tz], [0.026, 0.019, 0.011], '#e5484d', B.chest, [0, 0, d * 0.25], 9);
    g.ball([0, ty, tz - 0.006], 0.01, '#b8323a', B.chest, null, 8);
    patch(g, torso, Math.PI - 0.8, Math.PI + 0.8, shY - T * 0.74, shY - T * 0.82, 0.006, dark, waist); g.ball([0, shY - T * 0.78, torsoAt(torso, shY - T * 0.78)[1] + 0.006], [0.014, 0.012, 0.006], '#ffe9b0', B.chest, null, 8);
  }
  if (P.pearls) for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * 2.4; g.ball([Math.sin(a) * nr * 1.5, neckY - 0.012 - Math.cos(a) * 0.028, -Math.cos(a) * nr * 1.55], 0.0085, '#fffaf0', B.chest, null, 7); }

  // --- arms: skin all the way, a sleeve on top
  for (const [d, ua, fa, ha] of [[-1, B.uaL, B.faL, B.haL], [1, B.uaR, B.faR, B.haR]]) {
    const x = d * s.sh, elbow = shY - s.upper, wrist = elbow - s.fore, bend = blend(ua, fa, elbow, 0.05);
    g.limb(x, 0, shY - 0.02, wrist, (t) => s.arm * (1.06 - 0.12 * smooth(t * 2) + 0.1 * Math.exp(-(((t - 0.62) / 0.13) ** 2)) - 0.34 * smooth((t - 0.62) / 0.38)), P.skin, bend);
    const long = P.top === 'vest', cuff = long ? wrist + 0.03 : shY - s.upper * 0.66, r = s.arm * 1.36, n = long ? 9 : 3;
    const rings = [[shY + r * 0.78, 0.001], [shY + r * 0.68, r * 0.55], [shY + r * 0.35, r * 0.95], [shY - r * 0.2, r * 1.08]];
    for (let i = 1; i <= n; i++) rings.push([lerp(shY - r * 0.2, cuff, i / n), r * (long ? 1.06 - 0.2 * i / n : 1.07 + 0.05 * i / n)]);
    const end = r * (long ? 0.86 : 1.12); rings.push([cuff - 0.002, end * 0.8]);
    g.tube(x, 0, rings, sleeve, long ? bend : only(ua), 16);
    g.tube(x, 0, [[cuff + 0.024, end * 0.98], [cuff + 0.022, end * 1.06], [cuff, end * 1.07], [cuff - 0.003, end * 0.82]], raglan ? shirt : long ? shade(cream, 0.9) : dark, only(long ? fa : ua), 16);
    hand(g, x, wrist, d, s.arm / 0.041 * (kid ? 1.12 : 1), P.skin, ha);
    const band2 = (y0, y1, k, color) => g.tube(x, 0, [[wrist + y0, s.arm * 0.66], [wrist + y0 - 0.002, s.arm * k], [wrist + y1 + 0.002, s.arm * k], [wrist + y1, s.arm * 0.66]], color, only(fa));
    if (P.style === 'man' && d === -1) { band2(0.034, 0.01, 0.86, '#2b2d42'); g.ball([x + d * s.arm * 0.8, wrist + 0.022, 0], [0.008, 0.018, 0.018], '#ffd166', fa, null, 10); } // watch
    if ((P.style === 'woman' || P.style === 'girl') && d === 1) band2(0.026, 0.012, 0.84, P.style === 'girl' ? '#ffd23f' : '#ffe9a8'); // bracelet
  }

  // --- legs
  for (const [d, th, sh, ft] of [[-1, B.thL, B.shL, B.ftL], [1, B.thR, B.shR, B.ftR]]) {
    const x = d * s.hip, knee = hipY - s.thigh, ankle = knee - s.shin, w = blend(th, sh, knee, 0.06), top = blend(B.pelvis, th, hipY - 0.005, 0.05), weight = (y) => (y > knee + 0.1 ? top(y) : w(y));
    if (P.long) {
      g.limb(x, 0, hipY - 0.05, ankle + 0.04, (t) => s.leg * (1.14 - 0.24 * smooth(t * 1.9) + 0.05 * Math.exp(-(((t - 0.7) / 0.14) ** 2)) - 0.12 * smooth((t - 0.6) / 0.4)), P.pants, weight, 16);
      g.tube(x, 0, [[ankle + 0.052, s.leg * 0.74], [ankle + 0.05, s.leg * 0.87], [ankle + 0.02, s.leg * 0.88], [ankle + 0.017, s.leg * 0.7]], shade(P.pants, 1.22), only(sh), 16); // turned-up cuff
      g.limb(x, 0, ankle + 0.05, ankle - 0.01, () => s.leg * 0.52, cream, only(sh));
    } else {
      g.limb(x, 0, hipY - 0.04, ankle, (t) => s.leg * (0.98 - 0.2 * smooth(t * 2.1) + 0.1 * Math.exp(-(((t - 0.68) / 0.12) ** 2)) - 0.16 * smooth((t - 0.65) / 0.35)), P.skin, weight);
      const end = knee + 0.03; // shorts
      g.tube(x, 0, [[hipY + 0.03, s.leg * 0.9], [hipY - 0.03, s.leg * 1.2], [lerp(hipY, end, 0.6), s.leg * 1.25], [end + 0.02, s.leg * 1.3], [end - 0.002, s.leg * 1.02]], P.pants, top, 16);
      g.tube(x, 0, [[end + 0.024, s.leg * 1.2], [end + 0.022, s.leg * 1.34], [end, s.leg * 1.35], [end - 0.003, s.leg * 1.05]], shade(P.pants, P.top === 'overall' ? 1.25 : 0.78), top, 16);
      g.tube(x, 0, [[ankle + 0.085, s.leg * 0.66], [ankle + 0.082, s.leg * 0.82], [ankle + 0.06, s.leg * 0.83], [ankle + 0.055, s.leg * 0.75], [ankle - 0.01, s.leg * 0.66]], cream, only(sh)); // socks
      g.inked = false; g.tube(x, 0, [[ankle + 0.077, s.leg * 0.8], [ankle + 0.076, s.leg * 0.85], [ankle + 0.067, s.leg * 0.85], [ankle + 0.066, s.leg * 0.8]], shirt, only(sh)); g.inked = true;
    }
    shoe(g, x, ankle, s.foot / 0.07, P, ft, kid ? 1.16 : 1.05, shirt);
  }

  // --- neck and head (the face at −z; eyes and mouth are painted, see faceTexture)
  g.limb(0, 0.005, shY + s.neck + 0.05, shY - 0.005, () => s.arm * (kid ? 1.12 : 1.22), skinLow, blend(B.head, B.chest, shY + s.neck * 0.7, 0.03));
  const shape = headShape(P), H = (az, el, k = 1) => { const [x, y, z] = shape(az, el, k); return [x * R, headY + y * R, z * R]; };
  const Q = (x, y, z) => [x * R, headY + y * R, z * R], D = (a, b, c) => [a * R, b * R, c * R];
  g.shell((az, el) => H(az, el), () => P.skin, B.head, 36, 24);
  for (const d of [-1, 1]) {
    g.ball(Q(d * 0.93, -0.1, 0.06), D(0.12, 0.21, 0.16), P.skin, B.head, [0, d * 0.25, 0]);
    g.inked = false; g.ball(Q(d * 0.985, -0.1, 0.03), D(0.07, 0.12, 0.09), shade(P.skin, 0.86), B.head, null, 8); g.inked = true;
  }
  const nose = H(0, -0.2);
  g.inked = false; g.ball([0, nose[1], nose[2] - R * 0.02], D(kid ? 0.1 : 0.12, kid ? 0.085 : 0.12, 0.11), shade(P.skin, 0.97), B.head, null, 12); g.inked = true;

  hairOf(g, P, H, Q, D, R, headY, shirt);

  if (P.glasses) {
    g.inked = false; const frame = (pts, o) => g.lock(pts, R * 0.029, P.glasses, B.head, { seg: 6, ...o });
    for (const d of [-1, 1]) {
      const c = H(d * 0.36, 0.03, 1.05);
      frame(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU, o = Math.cos(a) * d; return [c[0] + Math.cos(a) * R * 0.25, c[1] + Math.sin(a) * R * 0.235, c[2] - R * 0.05 + Math.max(0, o) * R * 0.12]; }), { closed: true, steps: 22 });
      frame([[c[0] + d * R * 0.25, c[1], c[2] + R * 0.07], Q(d * 0.9, 0.06, -0.35), Q(d * 0.99, 0.0, 0.05)], { steps: 8 });
    }
    const m = H(0, 0.05, 1.09); frame([[-R * 0.12, m[1], m[2]], [0, m[1] + R * 0.035, m[2] - R * 0.02], [R * 0.12, m[1], m[2]]], { steps: 6 });
    g.inked = true;
  }
  return g.build();
}

function hairOf(g, P, H, Q, D, R, headY, shirt) {
  const style = P.style, hair = P.hair, hi = css(new THREE.Color(hair).lerp(new THREE.Color('#ffd9a0'), P.grown && P.glasses ? 0 : 0.09).multiplyScalar(1.12)), lo = css(shade(hair, 0.8)), line = HAIRLINE[style];
  const thick = { boy: 1.12, curly: 1.06, man: 1.09, woman: 1.13, grandpa: 1.06, girl: 1.1, pony: 1.08, grandma: 1.1 }[style];
  const n = style === 'curly' ? 0 : 13, strand = (az) => Math.abs(Math.sin(az * n / 2 + Math.sin(az * 3) * 0.5));
  // the cap follows the hairline exactly; below it the shell hides inside the head
  g.shell((az, el) => {
    const over = el - table(line, Math.abs(az)), k = over > 0 ? thick + (n ? 0.022 * strand(az) * Math.min(1, over * 3) : 0) + 0.03 * Math.max(0, Math.sin(el)) : 1;
    return H(az, el, lerp(0.9, k, smooth((over + 0.05) / 0.14)));
  }, (az, el) => (style === 'girl' && Math.PI - Math.abs(az) < 0.08 && el < 1.3 ? shade(lo, 0.72) : n && strand(az) < 0.28 ? lo : el > 0.75 ? hi : hair), B.head, 64, 34);
  const at = H, L = (pts, r, o = {}) => g.lock(pts, r, hair, o.bone ?? B.head, { flat: 0.55, tip: hi, ...o });
  const taper = (r0) => (t) => R * r0 * Math.sin(Math.PI * Math.min(1, 0.25 + t * 0.75)) * (1 - t * 0.55);
  const tail = (t) => R * (0.12 + 0.18 * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.7) * (1 - 0.5 * t ** 4);

  if (style === 'boy') { // a tousled fringe swept to one side
    for (const [a, w, e, dx] of [[-0.75, 0.2, 0.42, 0.18], [-0.45, 0.24, 0.36, 0.2], [-0.12, 0.26, 0.4, 0.22], [0.22, 0.25, 0.44, 0.22], [0.55, 0.22, 0.46, 0.18]]) L([at(a - 0.25, 1.25, 1.1), at(a, 0.95, 1.22), at(a + dx, e + 0.3, 1.2), at(a + dx + 0.1, e + 0.1, 1.1)], taper(w));
    for (const [a, e, o] of [[2.6, 1.15, 0.3], [-2.7, 1.2, -0.35], [1.4, 1.2, 0.2]]) L([at(a, e, 1.08), at(a + o * 0.5, e + 0.12, 1.22), at(a + o, e + 0.02, 1.34)], taper(0.15));
    for (const [e0, e1, k, w, n2, off] of [[0.12, -0.6, 1.24, 0.27, 5, 0], [0.62, -0.08, 1.27, 0.26, 4, 0.2], [1.1, 0.42, 1.27, 0.24, 3, 0]]) for (let i = 0; i < n2; i++) { // layers down the back, their ends flicked out
      const a = Math.PI + (i - (n2 - 1) / 2) * 0.52 + off * 0.5; L([at(a, e0 + 0.12, 1.06), at(a + 0.03, lerp(e0, e1, 0.45), k - 0.05), at(a + 0.1, e1 + 0.08, k - 0.04), at(a + 0.18, e1 - 0.06, k + 0.06)], taper(w), { steps: 10 });
    }
  } else if (style === 'curly') {
    const N = 58;
    for (let i = 0; i < N; i++) {
      const el = Math.asin(1 - (i + 0.5) / N * 1.55), az = ((i * 2.39996) % TAU) - Math.PI;
      if (el < table(line, Math.abs(az)) + 0.08 || Math.abs(el - 0.3 - 0.12 * Math.cos(az)) < 0.2) continue; // room for the headband
      g.ball(at(az, el, 1.1 + 0.03 * Math.sin(i * 7)), R * (0.185 + 0.03 * Math.sin(i * 3)), i % 3 ? hair : shade(hair, 1.05), B.head, null, 8);
    }
    const ring = (a) => at(a, 0.3 + 0.12 * Math.cos(a), 1.15); // a headband, tied behind
    g.lock(Array.from({ length: 16 }, (_, i) => ring(i / 16 * TAU)), R * 0.125, shirt, B.head, { closed: true, steps: 36, seg: 8, flat: 0.45 });
    const k = ring(Math.PI); g.ball([0, k[1], k[2] + R * 0.06], R * 0.12, shade(shirt, 0.8), B.head, null, 10);
    for (const d of [-1, 1]) g.lock([[0, k[1], k[2] + R * 0.06], [d * R * 0.2, k[1] - R * 0.25, k[2] + R * 0.2], [d * R * 0.32, k[1] - R * 0.72, k[2] + R * 0.16]], (t) => R * (0.06 + 0.07 * t), shirt, B.tail, { steps: 9, flat: 0.35 });
  } else if (style === 'man') { // brushed up and back
    for (const [a, w] of [[-0.6, 0.2], [-0.25, 0.25], [0.12, 0.27], [0.48, 0.24]]) L([at(a, 0.78, 1.08), at(a + 0.05, 0.98, 1.3), at(a + 0.25, 1.25, 1.28), at(a + 0.6, 1.4, 1.12)], taper(w));
    for (const [e0, e1, w, n2] of [[0.1, -0.42, 0.24, 5], [0.65, 0.05, 0.25, 4]]) for (let i = 0; i < n2; i++) { const a = Math.PI + (i - (n2 - 1) / 2) * 0.5; L([at(a, e0 + 0.1, 1.04), at(a, lerp(e0, e1, 0.5), 1.14), at(a + 0.05, e1, 1.09)], taper(w), { steps: 8 }); } // short layers behind
  } else if (style === 'grandpa') {
    for (const d of [-1, 1]) for (const [a, e] of [[1.5, 0.3], [1.75, 0.0], [2.05, 0.25], [2.35, -0.1]]) g.ball(at(d * a, e, 1.08), D(0.17, 0.2, 0.17), e > 0.1 ? hi : hair, B.head, null, 10);
  } else { // a parted fringe for the girls and the women
    const part = { woman: 0.35, grandma: -0.3 }[style] ?? 0.12, low = { girl: 0.42, pony: 0.5, woman: 0.1, grandma: 0.42 }[style];
    for (const d of [-1, 1]) for (let i = 0; i < 3; i++) {
      const u = i / 2, reach = lerp(0.35, 1.08, u);
      L([at(part + d * 0.04, 1.2 - u * 0.1, 1.08), at(part + d * (0.16 + reach * 0.35), 1.02 - u * 0.1, 1.21), at(part + d * reach * 0.9, lerp(0.72, low + 0.2, u), 1.2), at(part * 0.5 + d * (reach + 0.12), lerp(0.56, low - 0.05, u), 1.09)], taper(0.25 + 0.04 * u), { steps: 14 });
    }
    if (style === 'girl') for (const d of [-1, 1]) { // two bouncy pigtails with bows in the shirt color
      const b = Q(d * 0.98, 0.34, 0.2);
      g.lock([b, Q(d * 1.34, 0.4, 0.22), Q(d * 1.58, -0.02, 0.22), Q(d * 1.44, -0.52, 0.2), Q(d * 1.66, -0.86, 0.16), Q(d * 1.86, -0.72, 0.14)], (t) => tail(t) * 1.16, hair, B.tail, { steps: 16, seg: 10, tip: hi });
      for (const e of [-1, 1]) g.ball([b[0] + d * R * 0.1, b[1] + e * R * 0.17, b[2] - R * 0.06], D(0.12, 0.22, 0.14), shirt, B.head, [0, 0, e * d * -0.5], 10);
      g.ball([b[0] + d * R * 0.1, b[1], b[2] - R * 0.07], R * 0.085, shade(shirt, 0.78), B.head, null, 8);
    } else if (style === 'pony') { // one high ponytail
      const b = Q(0, 0.72, 0.82);
      g.ball(b, D(0.27, 0.27, 0.15), shirt, B.head, [0.8, 0, 0], 12);
      g.lock([b, Q(0, 0.98, 1.2), Q(0.04, 0.5, 1.55), Q(-0.03, -0.25, 1.5), Q(0.05, -0.85, 1.28)], (t) => tail(t) * 1.45, hair, B.tail, { steps: 18, seg: 12, tip: hi });
    } else if (style === 'woman') { // long waves over the shoulders and down the back
      for (const d of [-1, 1]) for (const [a, r, z] of [[1.25, 0.24, -0.22], [1.6, 0.3, 0.08], [2.0, 0.32, 0.34]]) {
        L([at(d * a, 0.75, 1.02), at(d * a, 0.1, 1.15), Q(d * (1.02 - z * 0.2), -0.6, z + 0.12), Q(d * (0.98 - z * 0.25), -1.1, z + 0.22), Q(d * (0.82 - z * 0.25), -1.45, z + 0.24)], (t) => R * r * (0.75 + 0.35 * Math.sin(t * Math.PI)) * (1 - 0.65 * t ** 5), { steps: 18, seg: 10, flat: 0.75 });
      }
      for (const x of [-0.45, 0, 0.45]) L([Q(x, 0.5, 0.75), Q(x * 1.1, -0.3, 0.98), Q(x * 1.05, -1.05, 0.96), Q(x * 0.9, -1.7, 0.9)], (t) => R * 0.42 * (0.8 + 0.2 * Math.sin(t * 6)) * (1 - 0.6 * t ** 5), { steps: 16, seg: 10, flat: 0.6, bone: (t) => [B.head, 1 - smooth(t), B.tail, smooth(t)] });
    } else { // grandma: a bun with a ribbon
      g.ball(Q(0, 1.12, 0.42), D(0.42, 0.36, 0.42), hair, B.head, null, 16);
      g.lock(Array.from({ length: 14 }, (_, k) => { const a = k * 0.75, h = k / 13, r = 0.43 * Math.cos(h * 1.25); return Q(Math.cos(a) * r, 1.14 + h * 0.36, 0.42 + Math.sin(a) * r); }), (t) => R * 0.06 * (1 - t * 0.5), hi, B.head, { steps: 48, seg: 6 });
      const y = headY + R * 0.93; g.tube(0, R * 0.42, [[y + R * 0.06, R * 0.3], [y + R * 0.05, R * 0.38], [y - R * 0.04, R * 0.4], [y - R * 0.05, R * 0.3]], shirt, only(B.head));
      for (const d of [-1, 1]) g.ball(Q(d * 0.98, -0.34, 0.02), R * 0.06, '#fffaf0', B.head, null, 8);
    }
  }
  if (P.beard) {
    const edge = [[0, -0.3], [0.35, -0.3], [0.7, -0.48], [1.1, -0.3], [1.4, -0.05]];
    g.shell((az, el) => {
      const a = Math.abs(az), mouth = Math.hypot(a / 0.3, (el + 0.47) / 0.1) - 1, over = Math.min(table(edge, a) - el, mouth * 0.14, (1.62 - a) * 0.7);
      return H(az, el, lerp(0.9, 1.06, smooth((over + 0.02) / 0.1)));
    }, (az) => (strand(az * 1.4) < 0.2 ? lo : hair), B.head, 72, 44);
  }
  if (P.moustache) for (const d of [-1, 1]) g.lock([at(d * 0.02, -0.36, 1.02), at(d * 0.2, -0.36, 1.1), at(d * 0.42, -0.44, 1.07), at(d * 0.55, -0.4, 1.03)], (t) => R * 0.1 * (1 - t * 0.75), hair, B.head, { flat: 0.7, steps: 9 });
}

// ---- the face: painted once per character, in six moods -----------------------------------
// The picture is wrapped on the front of the head: az ±SPAN, el from LOW to HIGH.
const SPAN = 1.15, LOW = -1.05, HIGH = 0.95, CELL = 512;
const COLS = 3, ROWS = 2;
export const FACES = { calm: 0, blink: 1, happy: 2, wow: 3, laugh: 4, oops: 5 }, faceAt = (mood) => [(FACES[mood] % COLS) / COLS, 1 - (Math.floor(FACES[mood] / COLS) + 1) / ROWS]; // cells of a sheet

function sheet(rows, cols, put) { // a grid of points with uv
  const p = [], uv = [], nor = [], idx = [];
  for (let i = 0; i <= rows; i++) for (let k = 0; k <= cols; k++) put(i / rows, k / cols, p, nor, uv);
  for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) { const a = i * (cols + 1) + k, b = a + 1, c = a + cols + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  return { p, uv, nor, idx };
}
function geometryOf({ p, uv, nor, idx }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

// In the head bone's space; y0 = the middle of the head above the bone. Seen from the front
// (from −z) the character's right, +x, is on the left of the picture.
export function faceGeometry(P, y0) {
  const shape = headShape(P), R = P.body.head;
  return geometryOf(sheet(20, 22, (v, u, p, nor, uv) => {
    const az = lerp(-SPAN, SPAN, u), el = lerp(HIGH, LOW, v), [x, y, z] = shape(az, el, 1.012);
    p.push(x * R, y0 + y * R, z * R); nor.push(...new THREE.Vector3(x, y, z).normalize().toArray()); uv.push(1 - u, 1 - v);
  }));
}

export function faceTexture(P) {
  const c = document.createElement('canvas'); c.width = CELL * COLS; c.height = CELL * ROWS;
  const g = c.getContext('2d'), u = CELL / 100, kid = !P.grown, ink = '#3a2420', X = (az) => (az / (2 * SPAN)) * CELL, Y = (el) => ((HIGH - el) / (HIGH - LOW)) * CELL;
  const brow = P.hair === '#e9e9ee' || P.hair === '#cfcbd8' ? '#a9a4b6' : css(shade(P.hair, 0.85));
  for (const [mood, i] of Object.entries(FACES)) {
    g.save(); g.beginPath(); const cx = (i % COLS) * CELL, cy = Math.floor(i / COLS) * CELL; g.rect(cx, cy, CELL, CELL); g.clip(); g.translate(cx + CELL / 2, cy);
    g.lineCap = g.lineJoin = 'round';
    const w = (kid ? 9.6 : 7.6) * u, h = (kid ? 12.2 : 9) * u * (mood === 'wow' ? 1.08 : 1);
    for (const d of [-1, 1]) { // blush, freckles
      const bx = d * X(0.62), by = Y(-0.36), b = g.createRadialGradient(bx, by, 1, bx, by, 9 * u), a = kid ? 0.5 : 0.3;
      b.addColorStop(0, `rgba(255,105,95,${a})`); b.addColorStop(1, 'rgba(255,105,95,0)'); g.fillStyle = b; g.fillRect(bx - 9 * u, by - 9 * u, 18 * u, 18 * u);
      if (P.freckles) { g.fillStyle = 'rgba(190,100,50,0.55)'; for (const [fx, fy] of [[0.28, -0.24], [0.4, -0.3], [0.5, -0.22], [0.36, -0.38], [0.56, -0.34]]) { g.beginPath(); g.arc(d * X(fx), Y(fy), 0.85 * u, 0, TAU); g.fill(); } }
    }
    for (const d of [-1, 1]) { g.save(); g.translate(d * X(0.36), Y(0.02)); eye(g, P, d, w, h, u, mood, ink, brow, kid); g.restore(); }
    mouth(g, P, Y(-0.47), (kid ? 10 : 9.5) * u, u, mood, kid);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1 / COLS, 1 / ROWS); t.anisotropy = 4; return t;
}
const oval = (g, x, y, rx, ry, color, a0 = 0, a1 = TAU) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, a0, a1); if (color) { g.fillStyle = color; g.fill(); } else g.stroke(); };

function eye(g, P, d, w, h, u, mood, ink, brow, kid) {
  if (mood === 'laugh') { // eyes closed by a big laugh
    g.strokeStyle = ink; g.lineWidth = 2.6 * u; g.beginPath(); g.arc(0, h * 0.42, w * 0.98, Math.PI + 0.32, TAU - 0.32); g.stroke();
    if (P.lashes) { g.lineWidth = 1.5 * u; g.beginPath(); g.moveTo(d * w * 0.93, h * 0.42 - w * 0.31); g.lineTo(d * w * 1.32, h * 0.42 - w * 0.5); g.stroke(); }
  } else if (mood === 'blink') {
    g.strokeStyle = ink; g.lineWidth = 2.1 * u; g.beginPath(); g.arc(0, -h * 0.32, w * 0.95, 0.35, Math.PI - 0.35); g.stroke();
    if (P.lashes) for (const q of [0.45, 0.8]) { g.lineWidth = 1.4 * u; g.beginPath(); g.moveTo(d * w * Math.cos(q), -h * 0.32 + w * 0.95 * Math.sin(q)); g.lineTo(d * w * (Math.cos(q) + 0.3), -h * 0.32 + w * (Math.sin(q) + 0.28)); g.stroke(); }
  } else {
    g.save(); oval(g, 0, 0, w, h, WHITE); g.clip();
    const ir = w * 0.8, ix = -d * w * 0.1, iy = h * 0.05, gr = g.createRadialGradient(ix, iy + ir * 0.5, ir * 0.1, ix, iy, ir);
    gr.addColorStop(0, css(shade(P.eyes, 1.45))); gr.addColorStop(0.6, P.eyes); gr.addColorStop(1, css(shade(P.eyes, 0.45)));
    oval(g, ix, iy, ir, ir * 1.14, gr); oval(g, ix, iy, ir * 0.5, ir * 0.58, '#17121c');
    oval(g, ix + ir * 0.34, iy - ir * 0.45, ir * 0.3, ir * 0.35, WHITE); oval(g, ix - ir * 0.38, iy + ir * 0.5, ir * 0.15, ir * 0.15, 'rgba(255,255,255,0.8)');
    const sh = g.createLinearGradient(0, -h, 0, -h * 0.35); sh.addColorStop(0, 'rgba(60,40,80,0.35)'); sh.addColorStop(1, 'rgba(60,40,80,0)'); g.fillStyle = sh; g.fillRect(-w, -h, 2 * w, h); g.restore();
    g.strokeStyle = ink; g.lineWidth = (P.lashes ? 2.3 : 1.8) * u; oval(g, 0, 0, w, h, null, Math.PI * 1.08, Math.PI * 1.92); // upper lid
    g.lineWidth = 0.6 * u; g.globalAlpha = 0.45; oval(g, 0, 0, w, h, null, 0.25, Math.PI - 0.25); g.globalAlpha = 1;
    if (P.lashes) { g.lineWidth = 1.5 * u; for (const q of [0.28, 0.58, 0.88]) { const x = d * w * Math.cos(q), y = -h * Math.sin(q); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x * 1.2, y * 1.05, x * 1.32, y * 1.28 - u * 0.6); g.stroke(); } }
  }
  const by = -h - (kid ? 5 : 5.4) * u - ({ wow: 4.2, happy: 2.2, laugh: 1.4, oops: 2 }[mood] ?? 0) * u, bw = w * 1.02, thin = P.lashes; // eyebrow: thick inside, thin outside
  if (mood === 'oops') { g.translate(0, by); g.rotate(d * 0.3); g.translate(0, -by); }
  g.fillStyle = brow; g.beginPath(); g.moveTo(-d * bw * 0.72, by - 0.4 * u); g.quadraticCurveTo(d * bw * 0.25, by - 4.6 * u, d * bw * 1.08, by + 2.6 * u);
  g.quadraticCurveTo(d * bw * 0.25, by - (thin ? 2.2 : 1) * u, -d * bw * 0.72, by + (thin ? 1.5 : 2.6) * u); g.closePath(); g.fill();
}

function mouth(g, P, my, mw, u, mood, kid) {
  g.strokeStyle = P.lips ?? '#8a3b34'; g.lineWidth = (P.lips ? 2.3 : 1.9) * u; g.beginPath();
  if (mood === 'oops') { // a wavy little mouth: that was funny, not sad
    g.moveTo(-mw * 0.62, my + 2 * u); g.quadraticCurveTo(-mw * 0.32, my - 3 * u, 0, my + 1.4 * u); g.quadraticCurveTo(mw * 0.32, my + 5 * u, mw * 0.62, my + 0.4 * u); g.stroke(); return;
  }
  if (mood === 'laugh') { mw *= 1.12; mood = 'happy'; }
  if (mood === 'happy' || mood === 'wow') {
    const k = mood === 'wow';
    if (k) g.ellipse(0, my + u * 1.5, mw * 0.5, mw * 0.62, 0, 0, TAU);
    else { g.moveTo(-mw, my - 2 * u); g.quadraticCurveTo(0, my + 1.5 * u, mw, my - 2 * u); g.bezierCurveTo(mw * 0.9, my + 11 * u, -mw * 0.9, my + 11 * u, -mw, my - 2 * u); }
    g.closePath(); g.fillStyle = '#7a2530'; g.fill(); g.stroke(); g.save(); g.clip();
    if (!k) { g.fillStyle = WHITE; g.beginPath(); g.moveTo(-mw, my - 4 * u); g.lineTo(mw, my - 4 * u); g.lineTo(mw * 0.85, my + 1.6 * u); g.quadraticCurveTo(0, my + 3.6 * u, -mw * 0.85, my + 1.6 * u); g.fill(); }
    oval(g, 0, my + (k ? 7 : 8.6) * u, mw * 0.55, 3.4 * u, '#f08080'); g.restore();
  } else {
    g.moveTo(-mw * 0.86, my - 2 * u); g.quadraticCurveTo(0, my + 7.4 * u, mw * 0.86, my - 2 * u); g.stroke();
    if (kid) { g.lineWidth = 1.3 * u; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * mw * 0.74, my - 3.4 * u); g.quadraticCurveTo(d * mw * 1.02, my - 3.1 * u, d * mw * 1.0, my - 0.8 * u); g.stroke(); } }
  }
}

// ---- the picture on the chest and the number on the back (one mesh, one texture) -------------
// In the chest bone's space; y0 = the height of that bone.
export function badgeGeometry(P, y0) {
  const s = P.body, T = s.torso, hipY = s.thigh + s.shin + s.foot, shY = hipY + T, rings = torsoRings(s, hipY, shY, P.grown ? 1 : 1.05), all = { p: [], uv: [], nor: [], idx: [] };
  const add = (mid, half, top, low, u0, out) => {
    const base = all.p.length / 3, one = sheet(6, 8, (v, u, p, nor, uv) => {
      const a = mid + lerp(-half, half, u), y = shY - T * lerp(top, low, v), [rx, rz] = torsoAt(rings, y);
      p.push(Math.sin(a) * (rx + out), y - y0, -Math.cos(a) * (rz + out)); nor.push(Math.sin(a), 0, -Math.cos(a)); uv.push(u0 + (1 - u) * 0.5, 1 - v);
    });
    for (const k of ['p', 'uv', 'nor']) all[k].push(...one[k]); all.idx.push(...one.idx.map((q) => q + base));
  };
  if (P.badge) { if (P.top === 'overall') add(0, 0.46, 0.42, 0.7, 0, 0.0125); else add(0, 0.66, 0.2, 0.58, 0, 0.004); }
  const low = { woman: 0.28, pony: 0.06 }[P.style] ?? 0; add(Math.PI, 0.64, 0.18 + low, 0.64 + low, 0.5, P.top === 'overall' ? 0.0125 : 0.005);
  return geometryOf(all);
}
const BADGE = {
  star: ['#ffd23f', (g) => { for (let i = 0; i < 10; i++) { const r = i % 2 ? 44 : 92, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r + 6); } }],
  bolt: ['#ffd23f', (g) => { for (const [x, y] of [[18, -96], [-56, 14], [-8, 14], [-26, 96], [58, -22], [8, -22], [40, -96]]) g.lineTo(x, y); }],
  heart: ['#ff6b8b', (g) => { g.moveTo(0, 82); g.bezierCurveTo(-120, 0, -70, -92, 0, -38); g.bezierCurveTo(70, -92, 120, 0, 0, 82); }],
  flower: ['#ffffff', (g) => { for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.moveTo(Math.cos(a) * 46 + 36, Math.sin(a) * 46); g.arc(Math.cos(a) * 46, Math.sin(a) * 46, 36, 0, TAU); } }],
};
export function badgeTexture(P, number) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.lineJoin = 'round'; g.translate(128, 128);
  if (P.badge) {
    const [color, path] = BADGE[P.badge]; g.beginPath(); path(g); if (P.badge !== 'flower') { g.closePath(); g.lineWidth = 16; g.strokeStyle = WHITE; g.stroke(); }
    g.fillStyle = color; g.fill(); if (P.badge === 'flower') oval(g, 0, 0, 30, 30, '#ffc93c');
  }
  g.translate(256, 0); g.font = '900 210px "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 22;
  g.strokeStyle = 'rgba(35,38,66,0.9)'; g.strokeText(number, 0, 12); g.fillStyle = WHITE; g.fillText(number, 0, 12);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// The same shape pushed outward and drawn inside-out = a thin outline, in a dark shade of each
// part's own color (softer than black).
export function outlineOf(geo, width) {
  const g = geo.clone(), p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, line = geo.userData.line;
  for (let i = 0; i < p.count; i++) {
    const w = width * line[i]; p.setXYZ(i, p.getX(i) + n.getX(i) * w, p.getY(i) + n.getY(i) * w, p.getZ(i) + n.getZ(i) * w);
    c.setXYZ(i, c.getX(i) * 0.22 + 0.012, c.getY(i) * 0.18 + 0.008, c.getZ(i) * 0.22 + 0.02);
  }
  return g;
}

// Soft cartoon light: smooth shading, warm shadows underneath, and a bright rim around the body.
// Most of it is the character's own light, the same in every world, so a face never turns grey in the
// evening; the rest comes from the world around, and what glows (emissive) still glows in full.
export function skinMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRimN; varying vec3 vRimV;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRimN = normalize(transformedNormal); vRimV = normalize(-mvPosition.xyz);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRimN; varying vec3 vRimV;')
      .replace('#include <opaque_fragment>', `vec3 rn = normalize(vRimN);
        float rim = pow(1.0 - clamp(dot(rn, normalize(vRimV)), 0.0, 1.0), 2.6), below = clamp(0.1 - rn.y * 0.5, 0.0, 1.0);
        outgoingLight *= mix(vec3(1.0), vec3(0.86, 0.7, 0.74), below * 0.7);
        float up = clamp(rn.y * 0.6 + 0.4, 0.0, 1.0);
        vec3 own = diffuseColor.rgb * mix(vec3(0.88, 0.8, 0.82), vec3(1.16, 1.1, 1.05), up);
        outgoingLight = mix(outgoingLight, own + totalEmissiveRadiance, 0.62);
        outgoingLight += diffuseColor.rgb * rim * 0.5 + rim * 0.07;
        #include <opaque_fragment>`);
  };
  return m;
}
