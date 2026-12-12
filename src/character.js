// The on-screen runner (third-person view): a cute cartoon animal matching the avatar
// the player picked — not a person, so it suits everyone. Original designs built from
// simple shapes, with toon shading and an outline; a scarf in the player's color.
// It copies the child in real time: arms, leg spread and torso lean come straight from
// the camera landmarks; jump, duck, side step and running speed come from the game.
// Between turns it turns around to face the players and waves; at the end it cheers.
//
// Performance: every static part of the head / body is merged into one mesh, so the
// whole character is ~13 draw calls.
import * as THREE from '../vendor/three/three.module.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const INK = '#2b2d42';

// ---- animal designs: colors + which ears / tail / extras --------------------------
// c = fur, b = belly/face, ears, earC/earIn = ear colors, tail, tailC/tailTip, limbs/feet colors, extras.
export const ANIMALS = {
  '🦊': { c: '#ff8a3d', b: '#fff4e8', ears: 'pointy', earIn: '#4a2c1d', tail: 'fluffy', tailTip: '#ffffff', muzzle: '#fff4e8', feet: '#4a2c1d' },
  '🐸': { c: '#62cc6b', b: '#dff7c8', ears: 'none', tail: 'none', frogEyes: true, feet: '#4fb65a' },
  '🐼': { c: '#ffffff', b: '#ffffff', ears: 'round', earC: '#2b2d42', limbs: '#2b2d42', tail: 'stub', eyePatch: '#2b2d42', band: '#2b2d42' },
  '🦁': { c: '#f2b544', b: '#fff0c9', ears: 'round', mane: '#c9731f', tail: 'tuft', tailTip: '#c9731f', muzzle: '#fff0c9' },
  '🐯': { c: '#ff9a3c', b: '#fff6e8', ears: 'round', earIn: '#fff6e8', stripes: '#3a2a1f', tail: 'long', tailTip: '#3a2a1f', muzzle: '#fff6e8' },
  '🐨': { c: '#a3acb8', b: '#e7eaee', ears: 'big', earIn: '#f4f4f6', tail: 'none', bigNose: '#3a3d4a' },
  '🐰': { c: '#f3eef6', b: '#ffffff', ears: 'long', earIn: '#ffc4d6', tail: 'puff', blushStrong: true },
  '🐻': { c: '#9b6a43', b: '#d9b38c', ears: 'round', earIn: '#d9b38c', tail: 'stub', muzzle: '#d9b38c' },
  '🐵': { c: '#8d5a3b', b: '#f2c9a0', ears: 'side', earIn: '#f2c9a0', tail: 'curl', muzzle: '#f2c9a0', face: '#f2c9a0' },
  '🦄': { c: '#ffffff', b: '#fff6ff', ears: 'pointy', earIn: '#ffc4e8', mane: '#ff9ed8', unicornMane: true, horn: '#ffd93d', tail: 'fluffy', tailC: '#c77dff', tailTip: '#ff9ed8', feet: '#c77dff' },
  '🐱': { c: '#b8b8c8', b: '#f2f2f7', ears: 'pointy', earIn: '#ffc4d6', tail: 'long', stripes: '#8d8da3', whiskers: true },
  '🐶': { c: '#e0a96d', b: '#fff2e0', ears: 'floppy', earC: '#8a5a33', tail: 'short', muzzle: '#fff2e0' },
  '🐧': { c: '#2b2d42', b: '#ffffff', ears: 'none', tail: 'none', feet: '#ffb703', beak: '#ffb703', face: '#ffffff', flippers: true },
  '🐙': { c: '#ff6fae', b: '#ffb3d1', ears: 'none', tail: 'none', spots: '#ffd1e4', tentacles: true },
  '🦖': { c: '#6bcb77', b: '#d8f5c8', ears: 'none', spikes: '#2f9e44', tail: 'dino' },
  '🐢': { c: '#8bc34a', b: '#e6f5c8', ears: 'none', shell: '#5d7c2f', shellRim: '#e0c36a', tail: 'stub' },
  '🐝': { c: '#ffd23f', b: '#ffe680', ears: 'none', rings: '#2b2d42', antennae: '#2b2d42', wings: '#e8f6ff', tail: 'stinger' },
  '🦋': { c: '#9b5de5', b: '#c9a7f5', ears: 'none', antennae: '#2b2d42', wings: '#ff9ed8', wingDots: '#ffd93d', tail: 'none' },
  '🐷': { c: '#ffb3c7', b: '#ffd1dc', ears: 'pointy', earIn: '#ff8fab', tail: 'curl', pigNose: '#ff8fab' },
  '🐮': { c: '#ffffff', b: '#ffffff', ears: 'side', earIn: '#ffc4d6', spots: '#2b2d42', horns: '#f2e3c6', tail: 'tuft', tailTip: '#2b2d42', muzzle: '#ffc4d6' },
  '🐳': { c: '#4d96ff', b: '#dff1ff', ears: 'none', tail: 'whale', spout: true },
  '🦉': { c: '#a47148', b: '#f2d7b6', ears: 'tufts', wings: '#7a5233', tail: 'none', beak: '#ffb703', bigEyes: true },
  '🐞': { c: '#e63946', b: '#2b2d42', ears: 'none', spots: '#1b1b2f', antennae: '#1b1b2f', tail: 'none', face: '#2b2d42', limbs: '#2b2d42' },
  '🦒': { c: '#f6c453', b: '#fff0c9', ears: 'side', spots: '#b8742a', ossicones: '#b8742a', tail: 'tuft', tailTip: '#7a4a1a', muzzle: '#fff0c9' },
};

// ---- geometry helpers: colored parts merged into one mesh ----------------------------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
function part(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(_m.compose(_v.set(...pos), _q.setFromEuler(_e.set(...rot)), _s.set(...scale)));
  const c = new THREE.Color(color), n = g.attributes.position.count, cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
}
function merge(parts) {
  let n = 0;
  for (const p of parts) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const p of parts) {
    pos.set(p.attributes.position.array, o * 3); nor.set(p.attributes.normal.array, o * 3); col.set(p.attributes.color.array, o * 3);
    o += p.attributes.position.count;
    p.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const SPH = new THREE.SphereGeometry(1, 18, 12);
const SPH_LO = new THREE.SphereGeometry(1, 10, 7);
const CONE = new THREE.ConeGeometry(1, 1, 12);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
const TORUS = new THREE.TorusGeometry(1, 0.28, 8, 20);
const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 10);

// Head (center at 0,0,0, radius R). The character faces -z, so the face is at -z.
const R = 0.3;
function buildHead(a) {
  const P = [part(SPH, a.c, [0, 0, 0], [0, 0, 0], [R, R * 0.94, R])];
  const face = a.face || null;
  if (face) P.push(part(SPH, face, [0, -0.03, -0.1], [0, 0, 0], [R * 0.82, R * 0.72, R * 0.72]));
  // ears
  const earC = a.earC || a.c, earIn = a.earIn || a.b;
  for (const s of [-1, 1]) {
    switch (a.ears) {
      case 'pointy':
        P.push(part(CONE, earC, [s * 0.17, 0.27, 0.02], [0, 0, -s * 0.35], [0.1, 0.24, 0.07]));
        P.push(part(CONE, earIn, [s * 0.165, 0.255, -0.02], [0, 0, -s * 0.35], [0.055, 0.15, 0.035]));
        break;
      case 'round':
        P.push(part(SPH, earC, [s * 0.21, 0.23, 0], [0, 0, 0], [0.1, 0.1, 0.05]));
        if (a.earIn) P.push(part(SPH, earIn, [s * 0.21, 0.23, -0.03], [0, 0, 0], [0.055, 0.055, 0.03]));
        break;
      case 'big':
        P.push(part(SPH, earC, [s * 0.29, 0.17, 0.02], [0, 0, 0], [0.15, 0.15, 0.06]));
        P.push(part(SPH, earIn, [s * 0.29, 0.17, -0.02], [0, 0, 0], [0.1, 0.1, 0.04]));
        break;
      case 'long':
        P.push(part(capsule(0.055, 0.3), earC, [s * 0.1, 0.43, 0.02], [0, 0, -s * 0.15], [1, 1, 0.7]));
        P.push(part(capsule(0.03, 0.24), earIn, [s * 0.1, 0.43, -0.015], [0, 0, -s * 0.15], [1, 1, 0.5]));
        break;
      case 'floppy':
        P.push(part(SPH, earC, [s * 0.29, 0.0, 0.02], [0, 0, s * 0.35], [0.08, 0.19, 0.11]));
        break;
      case 'side':
        P.push(part(SPH, earC, [s * 0.32, 0.06, 0.02], [0, 0, -s * 0.3], [0.12, 0.06, 0.08]));
        P.push(part(SPH, earIn, [s * 0.33, 0.06, -0.01], [0, 0, -s * 0.3], [0.08, 0.035, 0.04]));
        break;
      case 'tufts':
        P.push(part(CONE, earC, [s * 0.18, 0.28, 0.02], [0, 0, -s * 0.55], [0.06, 0.16, 0.05]));
        break;
      default:
    }
  }
  // fur details on the back of the head (seen while running)
  if (a.mane) {
    if (a.unicornMane) { for (let k = 0; k < 6; k++) P.push(part(SPH_LO, a.mane, [0, 0.27 - k * 0.09, 0.12 + k * 0.03], [0, 0, 0], [0.08, 0.07, 0.07])); }
    else P.push(part(SPH, a.mane, [0, 0.0, 0.07], [0, 0, 0], [R * 1.32, R * 1.28, R * 0.95]));
  }
  if (a.stripes) {
    for (let k = -1; k <= 1; k++) P.push(part(SPH_LO, a.stripes, [k * 0.09, 0.25 - Math.abs(k) * 0.03, 0.08], [0.6, 0, k * 0.3], [0.025, 0.09, 0.03]));
    for (let k = -1; k <= 1; k++) P.push(part(SPH_LO, a.stripes, [k * 0.06, 0.22 - Math.abs(k) * 0.02, -0.19], [-0.6, 0, k * 0.4], [0.018, 0.06, 0.02])); // forehead
    for (const sd of [-1, 1]) for (const y of [-0.02, -0.08]) P.push(part(SPH_LO, a.stripes, [sd * 0.27, y, -0.1], [0, 0, Math.PI / 2], [0.015, 0.05, 0.02])); // cheeks
  }
  if (a.spots) { P.push(part(SPH_LO, a.spots, [0.14, 0.16, 0.21], [0, 0, 0], [0.07, 0.06, 0.03])); P.push(part(SPH_LO, a.spots, [-0.1, -0.02, 0.26], [0, 0, 0], [0.05, 0.05, 0.03])); }
  if (a.horn) { // a big golden horn, and a colorful forelock
    P.push(part(CONE, a.horn, [0, 0.36, -0.1], [-0.35, 0, 0], [0.065, 0.32, 0.065]));
    P.push(part(TORUS, '#ffb703', [0, 0.27, -0.06], [Math.PI / 2 - 0.35, 0, 0], [0.06, 0.06, 0.08]));
    if (a.mane) for (const [x, y] of [[-0.09, 0.24], [0.09, 0.24]]) P.push(part(SPH_LO, a.mane, [x, y, -0.16], [0, 0, 0], [0.07, 0.06, 0.06]));
  }
  if (a.horns) for (const s of [-1, 1]) P.push(part(CONE, a.horns, [s * 0.17, 0.28, 0], [0, 0, -s * 0.5], [0.04, 0.11, 0.04]));
  if (a.ossicones) for (const s of [-1, 1]) { P.push(part(CYL, a.c, [s * 0.09, 0.33, 0], [0, 0, 0], [0.025, 0.12, 0.025])); P.push(part(SPH_LO, a.ossicones, [s * 0.09, 0.4, 0], [0, 0, 0], [0.045, 0.045, 0.045])); }
  if (a.antennae) for (const s of [-1, 1]) { P.push(part(CYL, a.antennae, [s * 0.09, 0.36, -0.02], [0, 0, -s * 0.3], [0.012, 0.2, 0.012])); P.push(part(SPH_LO, a.antennae, [s * 0.14, 0.46, -0.02], [0, 0, 0], [0.04, 0.04, 0.04])); }
  if (a.spout) for (let k = 0; k < 3; k++) P.push(part(SPH_LO, '#bfe6ff', [(k - 1) * 0.05, 0.36 + (k === 1 ? 0.05 : 0), 0.03], [0, 0, 0], [0.04, 0.04, 0.04]));
  if (a.spikes) for (let k = 0; k < 3; k++) P.push(part(CONE, a.spikes, [0, 0.29 - k * 0.12, 0.1 + k * 0.08], [0.4 + k * 0.4, 0, 0], [0.05, 0.12, 0.04]));
  // face (front)
  const big = a.bigEyes ? 1.35 : 1;
  const eyeY = a.frogEyes ? 0.24 : 0.04, eyeZ = a.frogEyes ? -0.08 : -0.25, eyeX = a.frogEyes ? 0.13 : 0.11;
  for (const s of [-1, 1]) {
    if (a.frogEyes) P.push(part(SPH, a.c, [s * eyeX, eyeY - 0.02, eyeZ + 0.04], [0, 0, 0], [0.1, 0.1, 0.1]));
    if (a.eyePatch) P.push(part(SPH_LO, a.eyePatch, [s * 0.11, 0.03, -0.24], [0, 0, s * 0.4], [0.08, 0.1, 0.05]));
    P.push(part(SPH, '#ffffff', [s * eyeX, eyeY, eyeZ], [0, 0, 0], [0.075 * big, 0.085 * big, 0.04]));
    P.push(part(SPH_LO, INK, [s * eyeX, eyeY - 0.01, eyeZ - 0.03], [0, 0, 0], [0.045 * big, 0.055 * big, 0.02]));
    P.push(part(SPH_LO, '#ffffff', [s * eyeX - 0.015, eyeY + 0.015, eyeZ - 0.045], [0, 0, 0], [0.015, 0.015, 0.01]));
    P.push(part(SPH_LO, '#ff8fab', [s * 0.19, -0.07, -0.22], [0, s * 0.5, 0], [0.05, 0.03, 0.015 + (a.blushStrong ? 0.01 : 0)]));
  }
  if (a.muzzle) P.push(part(SPH, a.muzzle, [0, -0.08, -0.24], [0, 0, 0], [0.12, 0.08, 0.08]));
  if (a.beak) P.push(part(CONE, a.beak, [0, -0.06, -0.31], [-Math.PI / 2, 0, 0], [0.05, 0.1, 0.035]));
  else if (a.pigNose) { P.push(part(CYL, a.pigNose, [0, -0.06, -0.29], [Math.PI / 2, 0, 0], [0.07, 0.05, 0.05])); for (const s of [-1, 1]) P.push(part(SPH_LO, '#c75c7a', [s * 0.025, -0.06, -0.317], [0, 0, 0], [0.012, 0.018, 0.005])); }
  else if (a.bigNose) P.push(part(SPH, a.bigNose, [0, -0.05, -0.29], [0, 0, 0], [0.07, 0.09, 0.05]));
  else if (!a.frogEyes) P.push(part(SPH_LO, INK, [0, -0.04, a.muzzle ? -0.32 : -0.29], [0, 0, 0], [0.03, 0.022, 0.02]));
  P.push(part(TORUS, INK, [0, -0.13, -0.26], [0.3, 0, Math.PI], [0.035, 0.025, 0.02])); // smile
  if (a.whiskers) for (const s of [-1, 1]) for (const k of [-1, 1]) P.push(part(CYL, INK, [s * 0.17, -0.08 + k * 0.015, -0.24], [0, 0, Math.PI / 2 + k * 0.15 * s], [0.004, 0.12, 0.004]));
  return merge(P);
}

// Body (pelvis at 0,0,0). Belly faces -z, tail and back details at +z.
function buildBody(a, scarf) {
  const P = [part(SPH, a.c, [0, 0.26, 0], [0, 0, 0], [0.29, 0.34, 0.25])];
  P.push(part(SPH, a.b, [0, 0.22, -0.08], [0, 0, 0], [0.22, 0.27, 0.19]));
  if (a.band) P.push(part(SPH, a.band, [0, 0.48, 0], [0, 0, 0], [0.3, 0.12, 0.26]));
  if (a.rings) for (const y of [0.16, 0.32]) P.push(part(TORUS, a.rings, [0, y, 0], [Math.PI / 2, 0, 0], [0.27 - Math.abs(y - 0.26) * 0.4, 0.27 - Math.abs(y - 0.26) * 0.4, 0.2]));
  if (a.stripes) for (const y of [0.15, 0.3, 0.45]) for (const s of [-1, 1]) P.push(part(SPH_LO, a.stripes, [s * 0.12, y, 0.2], [0, s * 0.5, s * 0.5], [0.025, 0.09, 0.03]));
  if (a.spots) for (const [x, y, z, r] of [[0.1, 0.4, 0.2, 0.06], [-0.13, 0.24, 0.2, 0.07], [0.08, 0.1, 0.21, 0.05], [-0.04, 0.5, 0.17, 0.045]]) P.push(part(SPH_LO, a.spots, [x, y, z], [0, 0, 0], [r, r, 0.035]));
  if (a.shell) { P.push(part(SPH, a.shell, [0, 0.27, 0.1], [0, 0, 0], [0.31, 0.33, 0.24])); P.push(part(TORUS, a.shellRim, [0, 0.27, 0.12], [0, 0, 0], [0.29, 0.31, 0.15])); }
  if (a.spikes) for (let k = 0; k < 4; k++) P.push(part(CONE, a.spikes, [0, 0.52 - k * 0.13, 0.22 + (k > 1 ? 0.02 : 0)], [1.3, 0, 0], [0.05, 0.12, 0.04]));
  if (a.wings) for (const s of [-1, 1]) {
    P.push(part(SPH, a.wings, [s * 0.2, 0.4, 0.22], [0.3, s * 0.4, s * 0.6], [0.2, 0.13, 0.025]));
    if (a.wingDots) P.push(part(SPH_LO, a.wingDots, [s * 0.25, 0.43, 0.245], [0.3, s * 0.4, s * 0.6], [0.05, 0.05, 0.01]));
  }
  if (a.tentacles) for (let k = 0; k < 8; k++) { // a little skirt of curly tentacles
    const ang = (k / 8) * Math.PI * 2;
    P.push(part(SPH_LO, a.c, [Math.sin(ang) * 0.24, 0.02, Math.cos(ang) * 0.2], [0, ang, 0], [0.07, 0.09, 0.07]));
    P.push(part(SPH_LO, a.b, [Math.sin(ang) * 0.29, -0.04, Math.cos(ang) * 0.24], [0, 0, 0], [0.04, 0.04, 0.04]));
  }
  // tail (back, low)
  const tc = a.tailC || a.c, tip = a.tailTip || tc;
  switch (a.tail) {
    case 'fluffy': P.push(part(SPH, tc, [0, 0.12, 0.3], [-0.8, 0, 0], [0.11, 0.24, 0.11])); P.push(part(SPH_LO, tip, [0, 0.27, 0.43], [0, 0, 0], [0.08, 0.08, 0.08])); break;
    case 'long': P.push(part(capsule(0.04, 0.32), tc, [0.05, 0.14, 0.36], [-1.0, 0, 0.3], [1, 1, 1])); P.push(part(SPH_LO, tip, [0.1, 0.27, 0.5], [0, 0, 0], [0.05, 0.05, 0.05])); break;
    case 'puff': P.push(part(SPH, '#ffffff', [0, 0.1, 0.26], [0, 0, 0], [0.09, 0.09, 0.09])); break;
    case 'curl': P.push(part(TORUS, tc, [0, 0.12, 0.3], [0, Math.PI / 2, 0], [0.07, 0.07, 0.1])); break;
    case 'stub': P.push(part(SPH, tc, [0, 0.1, 0.25], [0, 0, 0], [0.06, 0.06, 0.06])); break;
    case 'short': P.push(part(capsule(0.04, 0.12), tc, [0, 0.16, 0.29], [-0.7, 0, 0], [1, 1, 1])); break;
    case 'tuft': P.push(part(CYL, tc, [0, 0.1, 0.33], [-1.1, 0, 0], [0.02, 0.22, 0.02])); P.push(part(SPH_LO, tip, [0, 0.15, 0.44], [0, 0, 0], [0.055, 0.07, 0.055])); break;
    case 'dino': P.push(part(CONE, tc, [0, 0.07, 0.35], [-1.9, 0, 0], [0.13, 0.38, 0.1])); break;
    case 'whale': P.push(part(CONE, tc, [0, 0.08, 0.32], [-1.7, 0, 0], [0.1, 0.26, 0.07])); for (const s of [-1, 1]) P.push(part(SPH, tc, [s * 0.1, 0.06, 0.46], [0, 0, s * 0.4], [0.12, 0.03, 0.06])); break;
    case 'stinger': P.push(part(CONE, INK, [0, 0.07, 0.27], [-2.0, 0, 0], [0.04, 0.1, 0.04])); break;
    default:
  }
  // scarf in the player's color, its end fluttering on the back
  P.push(part(TORUS, scarf, [0, 0.56, 0], [Math.PI / 2, 0, 0], [0.19, 0.19, 0.22]));
  P.push(part(new THREE.BoxGeometry(1, 1, 1), scarf, [0.08, 0.44, 0.24], [0.35, 0, 0.15], [0.09, 0.2, 0.03]));
  return merge(P);
}

function toonMaterial() {
  const data = new Uint8Array([120, 120, 120, 255, 200, 200, 200, 255, 255, 255, 255, 255]);
  const grad = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
  return new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad });
}

export class Runner {
  constructor() {
    this.root = new THREE.Group();   // lane position on the road
    this.root.scale.setScalar(0.95);
    this.turn = new THREE.Group();   // turns around to face the players between turns
    this.root.add(this.turn);
    this.body = new THREE.Group();   // bounces / jumps / crouches
    this.turn.add(this.body);
    this.mat = toonMaterial();
    this.outlineMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

    this.pelvis = new THREE.Group(); this.pelvis.position.y = 0.44; this.body.add(this.pelvis);
    this.torso = new THREE.Group(); this.pelvis.add(this.torso);
    this.bodyMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat);
    this.bodyOutline = new THREE.Mesh(SPH, this.outlineMat);
    this.bodyOutline.position.set(0, 0.26, 0); this.bodyOutline.scale.set(0.305, 0.355, 0.265);
    this.torso.add(this.bodyMesh, this.bodyOutline);

    this.head = new THREE.Group(); this.head.position.y = 0.86; this.torso.add(this.head);
    this.headMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat);
    this.headOutline = new THREE.Mesh(SPH, this.outlineMat);
    this.headOutline.scale.set(R * 1.05, R * 0.99, R * 1.05);
    this.head.add(this.headMesh, this.headOutline);

    // limbs: short and round (cartoon); geometry is rebuilt with the animal's colors
    this.limbMeshes = [];
    const limbMesh = () => { const m = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.limbMeshes.push(m); return m; };
    this.arms = [-1, 1].map((side) => {
      const shoulder = new THREE.Group(); shoulder.position.set(side * 0.26, 0.47, 0);
      const elbow = new THREE.Group(); elbow.position.y = -0.17;
      const upper = limbMesh(), fore = limbMesh();
      elbow.add(fore); shoulder.add(upper, elbow); this.torso.add(shoulder);
      return { side, shoulder, elbow, upper, fore };
    });
    this.legs = [-1, 1].map((side) => {
      const hip = new THREE.Group(); hip.position.set(side * 0.12, 0.02, 0);
      const knee = new THREE.Group(); knee.position.y = -0.2;
      const thigh = limbMesh(), shin = limbMesh();
      knee.add(shin); hip.add(thigh, knee); this.pelvis.add(hip);
      return { side, hip, knee, thigh, shin };
    });

    // fake shadow on the road
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 4, 32, 32, 31);
    grd.addColorStop(0, 'rgba(0,0,0,0.4)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.8).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    this.shadow.position.y = 0.02;
    this.root.add(this.shadow);

    this.phase = 0;
    this.facing = 0;
    this.cur = new Map(); // smoothed joint rotations
    this.setLook('#ff7a00', '🦊');
  }

  // Become the player's animal, with a scarf in their color.
  setLook(color, avatar) {
    const a = ANIMALS[avatar] || ANIMALS['🦊'];
    const swap = (mesh, geo) => { mesh.geometry.dispose(); mesh.geometry = geo; };
    swap(this.headMesh, buildHead(a));
    swap(this.bodyMesh, buildBody(a, color));
    const limb = a.limbs || a.c, paw = a.feet || a.limbs || a.c;
    for (const A of this.arms) {
      if (a.flippers) {
        swap(A.upper, merge([part(SPH, limb, [0, -0.1, 0], [0, 0, 0], [0.06, 0.15, 0.04])]));
        swap(A.fore, merge([part(SPH, limb, [0, -0.08, 0], [0, 0, 0], [0.05, 0.11, 0.035])]));
      } else {
        swap(A.upper, merge([part(capsule(0.065, 0.12), limb, [0, -0.08, 0])]));
        swap(A.fore, merge([part(capsule(0.06, 0.08), limb, [0, -0.06, 0]), part(SPH, a.b, [0, -0.16, 0], [0, 0, 0], [0.08, 0.08, 0.08])]));
      }
    }
    for (const L of this.legs) {
      swap(L.thigh, merge([part(capsule(0.085, 0.1), limb, [0, -0.09, 0])]));
      swap(L.shin, merge([part(capsule(0.075, 0.07), limb, [0, -0.07, 0]), part(SPH, paw, [0, -0.17, -0.05], [0, 0, 0], [0.1, 0.07, 0.15])]));
    }
  }

  _set(obj, axis, target, k) {
    const key = obj.uuid + axis;
    const prev = this.cur.has(key) ? this.cur.get(key) : target;
    const v = prev + wrap(target - prev) * k;
    this.cur.set(key, v);
    obj.rotation[axis] = v;
  }

  // Angles from the camera landmarks (frontal plane), mapped to the character seen
  // from behind: the child's left arm is the character's left arm (screen left).
  _fromLandmarks(lm, aspect) {
    if (!lm) return null;
    const vis = (i) => lm[i * 4 + 3] >= 0.4;
    const dir = (a, b) => { // angle that turns a bone hanging down (-y) to point from a to b
      const cx = -(lm[b * 4] - lm[a * 4]) * aspect, cy = -(lm[b * 4 + 1] - lm[a * 4 + 1]);
      return Math.atan2(cy, cx) + Math.PI / 2;
    };
    if (!vis(11) || !vis(12) || !vis(23) || !vis(24)) return null;
    const out = {};
    const armIds = [[11, 13, 15], [12, 14, 16]]; // person's left → character's left (index 0)
    out.arms = armIds.map(([s, e, w]) => {
      if (!vis(e)) return null;
      const up = dir(s, e);
      return { up, fore: vis(w) ? wrap(dir(e, w) - up) : 0 };
    });
    const legIds = [[23, 27, 25], [24, 28, 26]];
    out.legs = legIds.map(([h, a, k]) => (vis(a) ? dir(h, a) : vis(k) ? dir(h, k) : null));
    const midX = (i, j) => (lm[i * 4] + lm[j * 4]) / 2, midY = (i, j) => (lm[i * 4 + 1] + lm[j * 4 + 1]) / 2;
    const cx = -(midX(11, 12) - midX(23, 24)) * aspect, cy = -(midY(11, 12) - midY(23, 24));
    out.lean = Math.max(-0.5, Math.min(0.5, Math.atan2(cy, cx) - Math.PI / 2));
    return out;
  }

  // s = { dt, speed, arc (0..1 jump), jumpHeight, crouch (0..1), bend (rad), lm, aspect,
  //       kbPose, hit (0..1 stumble), lane (m), mood: 'run' | 'wave' | 'cheer' }
  animate(s) {
    const k = Math.min(1, s.dt * 14);
    const mood = s.mood || 'run';
    const run = mood === 'run' ? Math.min(1, s.speed / 4) : 0;
    const t = (this.t = (this.t || 0) + s.dt);
    // Running cadence: faster with speed, and much faster when the child runs in place hard
    // (boost 0..1). Strides get longer, arms pump harder and the body leans forward.
    const boost = mood === 'run' ? (s.boost ?? 0) : 0;
    this.phase += s.dt * (3 + s.speed * 1.1 + boost * 9);
    const stride = 1 + 0.35 * boost;
    const ph = this.phase;
    const live = mood === 'run' ? this._fromLandmarks(s.lm, s.aspect) : null;
    const kb = mood === 'run' && s.kbPose ? KB_POSES[s.kbPose] : null;

    // turn around to face the players between turns
    const face = mood === 'run' ? 0 : Math.PI;
    this.facing += (face - this.facing) * Math.min(1, s.dt * 5);
    this.turn.rotation.y = this.facing;

    // body height: running bounce, idle hop, jump, crouch
    const bounce = s.arc > 0 ? 0 : mood === 'cheer' ? Math.abs(Math.sin(t * 6)) * 0.18
      : mood === 'wave' ? Math.abs(Math.sin(t * 2.5)) * 0.03 : Math.abs(Math.sin(ph)) * 0.07 * run;
    this.body.position.y = bounce + s.jumpHeight * s.arc - 0.22 * s.crouch;
    this.root.position.x = s.lane;
    this.shadow.scale.setScalar(1 - 0.45 * s.arc); // shadow stays on the road, shrinks in the air

    // torso: forward bend (duck / pose), side lean from the camera, stumble on a hit
    const bend = Math.max(s.bend, kb?.bend ?? 0, 0.35 * s.crouch) + 0.6 * s.hit + 0.1 * run + 0.22 * boost;
    this._set(this.torso, 'x', -bend, k);
    this._set(this.torso, 'z', live ? live.lean : mood === 'wave' ? Math.sin(t * 2.5) * 0.06 : 0, k);
    this._set(this.head, 'z', mood === 'wave' ? Math.sin(t * 2.5 + 1) * 0.12 : 0, k);

    // legs: running cycle (faster when you run), tucked in a jump, bent in a crouch,
    // spread sideways like the child's legs (star pose)
    for (const [i, L] of this.legs.entries()) {
      const p = ph + (i ? Math.PI : 0);
      const swing = Math.sin(p) * 0.95 * run * stride * (1 - s.arc);
      const thighX = swing + 1.0 * s.arc + 1.2 * s.crouch + (mood === 'cheer' ? Math.max(0, Math.sin(t * 6)) * 0.4 : 0);
      const kneeX = -Math.max(0, -Math.sin(p + 0.5)) * 1.4 * run * (1 - s.arc) - 1.6 * s.arc - 1.9 * s.crouch;
      let spread = live?.legs?.[i] != null ? Math.max(-0.6, Math.min(0.6, wrap(live.legs[i]))) : 0;
      if (kb?.legs) spread = (i ? 1 : -1) * kb.legs;
      this._set(L.hip, 'x', thighX, k);
      this._set(L.hip, 'z', spread, k);
      this._set(L.knee, 'x', kneeX, k);
    }

    // arms: copy the child's arms when the camera sees them; otherwise swing while running,
    // wave hello between turns, or cheer at the end
    for (const [i, A] of this.arms.entries()) {
      const out = i === 0 ? -1 : 1; // outward direction for this arm
      const liveArm = live?.arms?.[i];
      let z, x = 0, elbowZ = 0, elbowX = 0;
      if (liveArm) { z = liveArm.up; elbowZ = liveArm.fore; }
      else if (kb && kb.armL != null) z = out * (i === 0 ? kb.armL : kb.armR);
      else if (mood === 'cheer') { z = out * (2.6 + Math.sin(t * 8 + i) * 0.25); }
      else if (mood === 'wave') {
        if (i === 1) { z = out * 2.5; elbowZ = out * (0.4 + Math.sin(t * 9) * 0.5); } // waving hand
        else z = out * 0.25;
      } else {
        z = out * (0.25 + 2.3 * s.arc);
        x = Math.sin(ph + (i ? 0 : Math.PI)) * 0.9 * run * stride * (1 - s.arc);
        elbowX = (0.8 + 0.5 * boost) * run * (1 - s.arc);
      }
      z += out * 1.2 * s.hit; // flail on a stumble
      this._set(A.shoulder, 'z', z, k);
      this._set(A.shoulder, 'x', x, k);
      this._set(A.elbow, 'z', elbowZ, k);
      this._set(A.elbow, 'x', elbowX, k);
    }
  }
}

// Preset poses for keyboard play (shoulder angles in the frontal plane).
const KB_POSES = {
  handsUp: { armL: Math.PI * 0.95, armR: Math.PI * 0.95 },
  star: { armL: Math.PI * 0.6, armR: Math.PI * 0.6, legs: 0.35 },
  oneHandUp: { armL: 0.2, armR: Math.PI * 0.95 },
  bendForward: { bend: 1.1 },
};
