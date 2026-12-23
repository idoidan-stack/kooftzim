// A shy friend: small, round and furry, with huge ears that say how he feels. Everything he shows
// comes from a few numbers (ears, arms, squash, look…) that glide, so moods melt into one another.
import { t as tr } from '../i18n.js';
import * as THREE from '../../vendor/three/three.module.js';
import { clamp01, ease, merged } from '../platform/play-world.js';

const s = Math.sin, c = Math.cos, lerp = (a, b, k) => a + (b - a) * k;
// fur, light fur, dark fur, inside of the ears; ears: [width, length]
export const FRIENDS = [
  { name: tr('שוש'), fur: '#f2a66f', light: '#ffe9cf', dark: '#d97f4e', inner: '#ff9d8a', ear: [2.0, 1] },
  { name: tr('פופי'), fur: '#7fcdb4', light: '#eefbe6', dark: '#4fa592', inner: '#ffd27a', ear: [2.4, 0.72] },
  { name: tr('נימי'), fur: '#b59bea', light: '#f7ecff', dark: '#8a6fcb', inner: '#ffb0d0', ear: [2.1, 1.12] },
];

// Short hair all over round shapes: every tuft is a tiny three-sided spike that hangs a little.
// list = [[center, radii, color, tip color, how many, length, skip(direction)]]
export function fur(list, material) {
  const pos = [], nor = [], col = [], n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3(), C = new THREE.Color(), T = new THREE.Color();
  for (const [at, r, color, tip, count, len, skip] of list) for (let i = 0; i < count; i++) {
    const y = 1 - (2 * i + 1) / count, w = Math.sqrt(1 - y * y), f = i * 2.39996; if (skip?.(c(f) * w, y, s(f) * w)) continue;
    p.set(at[0] + c(f) * w * r[0], at[1] + y * r[1], at[2] + s(f) * w * r[2]); n.set(c(f) * w / r[0], y / r[1], s(f) * w / r[2]).normalize();
    a.set(-n.z, 0, n.x); if (a.lengthSq() < 1e-4) a.set(1, 0, 0); a.normalize(); b.crossVectors(n, a); const g = len * 0.42, l = len * (0.75 + ((i * 7) % 5) * 0.12), k = 1 - ((i * 13) % 7) * 0.012; C.set(color).multiplyScalar(k); T.set(tip);
    const end = [p.x + n.x * l, p.y + n.y * l - l * 1.0, p.z + n.z * l], foot = [0, 1, 2].map((q) => { const u = q * 2.0944 + i; return [p.x + (a.x * c(u) + b.x * s(u)) * g - n.x * 0.012, p.y + (a.y * c(u) + b.y * s(u)) * g - n.y * 0.012, p.z + (a.z * c(u) + b.z * s(u)) * g - n.z * 0.012]; });
    for (let q = 0; q < 3; q++) { pos.push(...foot[q], ...foot[(q + 1) % 3], ...end); for (let h = 0; h < 3; h++) nor.push(n.x, n.y, n.z); col.push(C.r, C.g, C.b, C.r, C.g, C.b, T.r, T.g, T.b); }
  }
  const G = new THREE.BufferGeometry(); for (const [k, v] of [['position', pos], ['normal', nor], ['color', col]]) G.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); return new THREE.Mesh(G, material);
}

// What he shows. ears: 1 up, 0 down · out: 0 standing, -1 hiding low · small: squashed · look: up/down · arm: raised (rad) · wide: eyes · shut: lids · smile · lean · tremble
export const CALM = { ears: 0.85, small: 0, lookX: 0, lookY: 0, armL: 0.25, armR: 0.25, wide: 0, shut: 0, smile: 0.3, lean: 0, tremble: 0, glow: 0.35, brow: 0, tilt: 0 };

export class Friend {
  constructor(kind, V) {
    const K = (this.kind = FRIENDS[kind]), ball = new THREE.SphereGeometry(1, 20, 14), low = new THREE.SphereGeometry(1, 10, 8), two = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), part = (list, to) => { const m = merged(list, V, true); to.add(m); return m; };
    this.root = new THREE.Group(); this.now = { ...CALM }; this.want = { ...CALM }; this.ear = 0.85; this.earV = 0; this.t = kind * 7; this.blink = 2;
    const B = this.body = new THREE.Group(); this.root.add(B);
    part([[ball, K.fur, [0, 0.4, 0], [0.33, 0.37, 0.29]], [ball, K.light, [0, 0.38, 0.09], [0.24, 0.29, 0.225]], ...[-1, 1].flatMap((d) => [[ball, K.dark, [d * 0.15, 0.055, 0.1], [0.11, 0.07, 0.17]], [low, K.light, [d * 0.15, 0.05, 0.25], [0.06, 0.035, 0.03]]]), [ball, K.light, [0, 0.3, -0.3], 0.13]], B);
    B.add(fur([[[0, 0.4, 0], [0.33, 0.37, 0.29], K.fur, K.light, 900, 0.06, (x, y, z) => z > 0.5 && Math.abs(x) < 0.62 && y < 0.75], [[0, 0.3, -0.3], [0.13, 0.13, 0.13], K.light, '#ffffff', 90, 0.07]], two));
    this.arms = [-1, 1].map((d) => { const g = new THREE.Group(); g.position.set(d * 0.27, 0.6, 0.06); B.add(g); part([[ball, K.fur, [0, -0.16, 0], [0.075, 0.2, 0.075]], [ball, K.dark, [0, -0.33, 0.01], [0.085, 0.08, 0.08]], [low, K.light, [0, -0.335, 0.075], [0.045, 0.04, 0.02]]], g); g.add(fur([[[0, -0.16, 0], [0.075, 0.2, 0.075], K.fur, K.light, 70, 0.05]], two)); return g; });
    const H = this.head = new THREE.Group(); H.position.set(0, 0.72, 0.02); B.add(H);
    part([[ball, K.fur, [0, 0.26, 0], [0.4, 0.35, 0.34]], [ball, K.light, [-0.14, 0.24, 0.12], [0.2, 0.22, 0.235]], [ball, K.light, [0.14, 0.24, 0.12], [0.2, 0.22, 0.235]], [ball, K.light, [0, 0.13, 0.17], [0.17, 0.12, 0.2]], [low, '#6b3b46', [0, 0.2, 0.375], [0.036, 0.026, 0.022]], ...[-1, 1].flatMap((d) => [[0.2, 0.185], [0.25, 0.2], [0.3, 0.175]].map(([x, y]) => [low, K.dark, [d * x, y, 0.335 - (x - 0.2) * 0.55], 0.011])), ...[-1, 1].map((d) => [low, '#ff9fa5', [d * 0.25, 0.14, 0.275], [0.06, 0.038, 0.02]])], H);
    H.add(fur([[[0, 0.26, 0], [0.4, 0.35, 0.34], K.fur, K.light, 1050, 0.06, (x, y, z) => z > 0.42 && y < 0.62 && y > -0.75 && Math.abs(x) < 0.8], [[0, 0.6, 0.06], [0.07, 0.05, 0.05], K.dark, K.light, 26, 0.09]], two));
    this.leaf = part([[low, '#6b8f4e', [0, 0.06, 0], [0.013, 0.08, 0.013]], [ball, '#8fcf6a', [-0.085, 0.15, 0.01], [0.1, 0.05, 0.02], [0, 0, -0.5]], [ball, '#a9e07e', [0.085, 0.16, 0.01], [0.1, 0.05, 0.02], [0, 0, 0.5]]], H); this.leaf.position.set(0, 0.6, 0.04);
    this.eyes = [-1, 1].map((d) => {
      const e = new THREE.Group(); e.position.set(d * 0.145, 0.285, 0.315); H.add(e); part([[ball, '#2a1d3d', [0, 0, 0], [0.082, 0.1, 0.05]]], e);
      const shine = part([[low, '#ffffff', [0.024, 0.036, 0.047], [0.027, 0.03, 0.012]], [low, '#cdbcff', [-0.026, -0.036, 0.045], [0.016, 0.016, 0.01]]], e), lid = part([[ball, K.light, [0, 0, 0.004], [0.095, 0.112, 0.056]]], e), brow = part([[low, K.dark, [0, 0, 0], [0.065, 0.016, 0.02]]], H); brow.position.set(d * 0.15, 0.43, 0.325); const smile = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.013, 6, 14, Math.PI), new THREE.MeshBasicMaterial({ color: '#2a1d3d' })); smile.position.set(d * 0.145, 0.265, 0.36); H.add(smile); return { e, shine, lid, brow, smile, d };
    });
    const arc = new THREE.TorusGeometry(0.05, 0.011, 6, 14, Math.PI), dark = new THREE.MeshBasicMaterial({ color: '#6b3b46' }); this.mouth = new THREE.Mesh(arc, dark); this.mouth.position.set(0, 0.145, 0.375); this.mouth.rotation.z = Math.PI; H.add(this.mouth);
    this.inner = new THREE.MeshLambertMaterial({ color: K.inner, emissive: K.inner, emissiveIntensity: 0.3 }); const [ew, el] = K.ear;
    this.ears = [-1, 1].map((d) => { // two joints: the tip always comes a little later than the ear
      const g = new THREE.Group(); g.position.set(d * 0.27, 0.43, -0.02); H.add(g); const tip = new THREE.Group(); tip.position.y = 0.36 * el; g.add(tip);
      const shell = (to, r, y) => { part([[ball, K.fur, [0, y, 0], r]], to); const m = new THREE.Mesh(ball, this.inner); m.position.set(0, y, r[2] * 0.62); m.scale.set(r[0] * 0.66, r[1] * 0.84, r[2] * 0.7); to.add(m); to.add(fur([[[0, y, 0], r, K.fur, K.light, 120, 0.06, (x, yy, z) => z > 0.45]], two)); };
      shell(g, [0.125 * ew, 0.25 * el, 0.055], 0.19 * el); shell(tip, [0.115 * ew, 0.24 * el, 0.05], 0.1 * el); return { g, tip, d };
    });
  }
  show(o) { Object.assign(this.want, CALM, o); } // a new mood
  update(dt, speed = 6) {
    const N = this.now, W = this.want, t = (this.t += dt); for (const k in W) N[k] += (W[k] - N[k]) * ease(dt, k.startsWith('arm') ? 12 : speed);
    this.earV += ((W.ears - this.ear) * 130 - this.earV * 13) * Math.min(dt, 0.04); this.ear += this.earV * Math.min(dt, 0.04); // the ears swing past and back
    if ((this.blink -= dt) < -0.14) this.blink = 1.6 + Math.random() * 3; const shut = Math.max(N.shut, this.blink < 0 ? 1 : 0), shake = N.tremble * s(t * 34) * 0.012, breath = s(t * 2.1) * 0.012;
    this.body.position.set(shake, 0, 0); this.body.scale.set(1 + N.small * 0.1, (1 - N.small * 0.3) * (1 + breath), 1 + N.small * 0.08); this.body.rotation.z = N.lean;
    const H = this.head; H.rotation.set(-N.lookY * 0.42, N.lookX * 0.5 + s(t * 0.7) * 0.04, N.tilt - N.lean * 0.4 + s(t * 0.9) * 0.02); H.position.y = 0.72 - N.small * 0.05;
    for (const { e, shine, lid, brow, smile, d } of this.eyes) { const w = 1 + N.wide * 0.16; smile.visible = shut > 0.8; e.visible = !smile.visible; e.scale.set(w, w, 1); shine.position.set(N.lookX * 0.02, N.lookY * 0.025, 0); lid.visible = shut > 0.05; lid.scale.y = Math.max(0.02, shut); lid.position.y = 0.1 * (1 - shut); lid.position.z = 0.004 * shut; shine.visible = shut < 0.6; brow.position.y = 0.43 + N.wide * 0.03 + N.brow * 0.02; brow.rotation.z = -d * N.brow * 0.5; }
    this.mouth.scale.set(0.55 + N.smile * 0.75, 0.25 + N.smile * 0.95, 1);
    this.arms.forEach((g, i) => { const d = i ? 1 : -1, a = i ? N.armR : N.armL; g.rotation.set(-0.35 * clamp01(1 - Math.abs(a) / 1.2) - N.tremble * 0.7, 0, d * a); });
    const up = this.ear, sway = s(t * 1.7) * 0.035; for (const { g, tip, d } of this.ears) { g.rotation.set(lerp(0.25, -0.04, up), 0, -d * (lerp(2.2, 0.42, up) + sway * d) + shake * 4); tip.rotation.set(lerp(0.3, 0.05, up), 0, -d * (lerp(0.35, -0.22, up) - this.earV * 0.05) + s(t * 1.7 - 0.8) * 0.06); }
    this.leaf.rotation.z = s(t * 1.9) * 0.1 - this.earV * 0.03; this.leaf.rotation.x = lerp(0.9, 0, clamp01(up));
    this.inner.emissiveIntensity = 0.12 + N.glow * 0.75 + (N.glow > 0.8 ? s(t * 5) * 0.1 : 0);
  }
}
