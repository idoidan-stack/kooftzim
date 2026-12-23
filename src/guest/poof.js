// Poof: a round, furry guest with tiny wings and a curl on his head. One unit = his height.
// Moods glide into one another, like everything he does.
import * as THREE from '../../vendor/three/three.module.js';
import { clamp01, ease, merged } from '../platform/play-world.js';
import { fur } from '../shy/friend.js';

const s = Math.sin, CALM = { joy: 0.3, wide: 0, shut: 0, open: 0, flap: 0.05, lean: 0, squash: 0, look: 0, blush: 0.3, tremble: 0 };
export const COLORS = [['#9a78f5', '#f1e8ff', '#6f4fd0'], ['#ff86b0', '#ffeaf2', '#d9558a'], ['#58b4f7', '#e8f6ff', '#2f82cc'], ['#8fd45a', '#f4ffe4', '#5da32f']]; // fur, belly, wings
export const THINGS = ['', 'party', 'bow', 'scarf', 'crown'];

export class Poof {
  constructor() {
    this.root = new THREE.Group(); this.now = { ...CALM }; this.want = { ...CALM }; this.t = 0; this.blink = 2; this.colour = -1;
    this.body = new THREE.Group(); this.root.add(this.body); this.V = new THREE.MeshLambertMaterial({ vertexColors: true }); this.two = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); this.look(0, 0);
  }
  // his colour and what he wears (they change from visit to visit)
  look(colour, thing) {
    if (this.colour === colour && this.thing === thing) return; this.colour = colour; this.thing = thing; const B = this.body, V = this.V; B.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); B.clear();
    const [F, L, W] = COLORS[colour % COLORS.length], ball = new THREE.SphereGeometry(1, 20, 14), low = new THREE.SphereGeometry(1, 10, 8), cone = new THREE.ConeGeometry(1, 1, 14), ring = new THREE.TorusGeometry(1, 0.22, 8, 24), part = (list, to = B) => { const m = merged(list, V, true); to.add(m); return m; };
    part([[ball, F, [0, 0, 0], [0.4, 0.39, 0.36]], [ball, L, [0, -0.1, 0.1], [0.27, 0.24, 0.285]], [low, F, [0, 0.42, 0.02], [0.035, 0.09, 0.035]], [low, F, [0.03, 0.5, 0.02], [0.04, 0.04, 0.04]], [low, L, [0.075, 0.52, 0.02], [0.048, 0.048, 0.048]]]);
    B.add(fur([[[0, 0, 0], [0.4, 0.39, 0.36], F, L, 1100, 0.075, (x, y, z) => z > 0.55 && Math.abs(x) < 0.68 && y < 0.55 && y > -0.75]], this.two));
    this.feet = [-1, 1].map((d) => { const g = new THREE.Group(); g.position.set(d * 0.15, -0.37, 0.08); part([[low, '#ffb347', [0, 0, 0.05], [0.1, 0.05, 0.13]]], g); B.add(g); return g; });
    this.wings = [-1, 1].map((d) => { const g = new THREE.Group(); g.position.set(d * 0.33, -0.05, -0.1); g.scale.setScalar(1.25); part([[ball, W, [d * 0.13, 0.02, 0], [0.17, 0.09, 0.03], [0, 0, d * 0.35]], [ball, W, [d * 0.11, -0.06, 0.005], [0.13, 0.065, 0.03], [0, 0, d * -0.1]], [ball, L, [d * 0.12, 0.02, 0.015], [0.11, 0.05, 0.025], [0, 0, d * 0.35]]], g); B.add(g); return g; });
    this.eyes = [-1, 1].map((d) => { const e = new THREE.Group(); e.position.set(d * 0.135, 0.07, 0.34); part([[ball, '#ffffff', [0, 0, 0], [0.108, 0.125, 0.05]]], e); const p = part([[ball, '#2a1d3d', [0, 0, 0.03], [0.07, 0.088, 0.035]], [low, '#ffffff', [0.022, 0.034, 0.06], [0.026, 0.03, 0.012]], [low, '#ffffff', [-0.022, -0.03, 0.06], [0.013, 0.014, 0.01]]], e), lid = part([[ball, F, [0, 0, 0.012], [0.118, 0.135, 0.075]]], e); B.add(e);
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 14, Math.PI), new THREE.MeshBasicMaterial({ color: '#2a1d3d' })); arc.position.set(d * 0.135, 0.045, 0.43); B.add(arc); return { e, p, lid, arc }; });
    this.cheek = new THREE.MeshBasicMaterial({ color: '#ff7fa5', transparent: true, opacity: 0.4 }); for (const d of [-1, 1]) { const m = new THREE.Mesh(low, this.cheek); m.position.set(d * 0.24, -0.055, 0.31); m.scale.set(0.055, 0.036, 0.02); B.add(m); }
    this.smile = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.013, 6, 14, Math.PI), new THREE.MeshBasicMaterial({ color: '#5b2b46' })); this.smile.rotation.z = Math.PI; this.smile.position.set(0, -0.055, 0.395); B.add(this.smile);
    this.mouth = part([[ball, '#7a2648', [0, 0, 0], [0.075, 0.075, 0.03]], [low, '#ff8fa8', [0, -0.035, 0.012], [0.045, 0.028, 0.025]]]); this.mouth.position.set(0, -0.09, 0.385);
    const T = THINGS[thing % THINGS.length];
    if (T === 'party') part([[cone, '#ffcf3f', [-0.12, 0.47, 0.04], [0.13, 0.27, 0.13], [0, 0, 0.3]], [low, '#ff5f8f', [-0.165, 0.61, 0.04], [0.045, 0.045, 0.045]], [ring, '#ff5f8f', [-0.083, 0.36, 0.04], [0.115, 0.115, 0.1], [Math.PI / 2, 0.3, 0]]]);
    if (T === 'bow') part([[ball, '#ff4f6d', [-0.1, -0.235, 0.335], [0.09, 0.06, 0.03], [0, 0, 0.35]], [ball, '#ff4f6d', [0.1, -0.235, 0.335], [0.09, 0.06, 0.03], [0, 0, -0.35]], [low, '#d42c4d', [0, -0.235, 0.35], [0.035, 0.035, 0.03]]]);
    if (T === 'scarf') part([[ring, '#ff8a3d', [0, -0.21, 0], [0.34, 0.31, 0.3], [Math.PI / 2, 0, 0]], [ball, '#ff8a3d', [0.17, -0.33, 0.28], [0.06, 0.13, 0.035], [0, 0, 0.2]], [ball, '#ffd9a0', [0.185, -0.41, 0.285], [0.058, 0.03, 0.037], [0, 0, 0.2]]]);
    if (T === 'crown') part([[new THREE.CylinderGeometry(1, 1, 1, 18, 1), '#ffc93c', [0, 0.38, 0.02], [0.15, 0.08, 0.15]], ...[0, 1, 2, 3, 4].flatMap((k) => { const a = k / 5 * Math.PI * 2 + Math.PI / 2; return [[cone, '#ffc93c', [Math.cos(a) * 0.125, 0.46, 0.02 + s(a) * 0.125], [0.05, 0.12, 0.03]], [low, k % 2 ? '#ff5f8f' : '#4fc6ff', [Math.cos(a) * 0.125, 0.53, 0.02 + s(a) * 0.125], [0.024, 0.024, 0.024]]]; })]);
  }
  show(o) { Object.assign(this.want, CALM, o); }
  update(dt) {
    const N = this.now, W = this.want, t = (this.t += dt); for (const k in W) N[k] += (W[k] - N[k]) * ease(dt, k === 'open' ? 16 : 8);
    if ((this.blink -= dt) < -0.13) this.blink = 1.5 + Math.random() * 3; const shut = Math.max(N.shut, this.blink < 0 ? 1 : 0), happy = N.joy > 0.85 && N.wide < 0.3 || N.shut > 0.7, br = s(t * (N.shut > 0.7 ? 1.4 : 2.4)) * 0.02;
    this.body.scale.set(1 + N.squash * 0.14 - br * 0.5, 1 - N.squash * 0.16 + br, 1); this.body.position.set(N.tremble * s(t * 38) * 0.02, -N.squash * 0.05, 0); this.body.rotation.set(0, N.look * 0.45, N.lean + s(t * 1.3) * 0.03);
    for (const { e, p, lid, arc } of this.eyes) { arc.visible = happy; arc.rotation.z = N.shut > 0.7 ? Math.PI : 0; e.visible = !happy; const w = 1 + N.wide * 0.22; e.scale.set(w, w, 1); p.position.x = N.look * 0.025; lid.visible = shut > 0.05; lid.scale.y = shut; lid.position.y = (1 - shut) * 0.12; }
    this.mouth.visible = N.open > 0.12; this.smile.visible = !this.mouth.visible; this.mouth.scale.set(0.7 + N.open * 0.4, N.open * 1.15, 1); this.smile.scale.set(0.7 + N.joy * 0.6, 0.35 + N.joy * 0.8, 1); this.cheek.opacity = 0.2 + N.blush * 0.6;
    this.wings.forEach((g, i) => { const d = i ? 1 : -1; g.rotation.z = d * (0.1 + s(t * (8 + N.flap * 34)) * (0.06 + N.flap * 0.75) + N.joy * 0.2); }); this.feet.forEach((g, i) => { g.rotation.x = N.flap > 0.5 ? 0.5 : 0; g.position.y = -0.37 + (this.walking ? Math.max(0, s(t * 12 + i * Math.PI)) * 0.06 : 0); });
  }
}

// The egg he comes in; crack: 0..3
export function makeEgg() {
  const g = new THREE.Group(), ball = new THREE.SphereGeometry(1, 24, 18), V = new THREE.MeshLambertMaterial({ vertexColors: true }), dots = []; for (let i = 0; i < 11; i++) { const y = -0.7 + i * 0.14, a = i * 2.4, r = Math.sqrt(1 - y * y); dots.push([ball, ['#9a78f5', '#ff9fc4', '#6fcdf2'][i % 3], [Math.cos(a) * r * 0.3, y * 0.4, s(a) * r * 0.3], [0.055, 0.055, 0.055]]); }
  g.add(merged([[ball, '#fff3dc', [0, 0, 0], [0.31, 0.4, 0.31]], ...dots], V, true)); const line = new THREE.MeshBasicMaterial({ color: '#6b4a3a' });
  g.cracks = [[[-0.2, 0.1], [-0.1, 0.02], [-0.03, 0.12], [0.05, 0.03]], [[0.05, 0.03], [0.12, 0.13], [0.2, 0.05]], [[-0.1, 0.02], [-0.13, -0.1], [-0.04, -0.16], [-0.07, -0.25]]].map((p) => { const c = new THREE.Group(); for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], z = (q) => 0.31 * Math.sqrt(Math.max(0, 1 - (q[0] / 0.31) ** 2 - (q[1] / 0.4) ** 2)) + 0.012, m = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.012, 0.016, 0.01), line); m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (z(a) + z(b)) / 2 + 0.01); m.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]); c.add(m); } g.add(c); return c; });
  return g;
}
// Fruits, and the present he leaves
export function makeFruits() {
  const ball = new THREE.SphereGeometry(1, 16, 12), V = new THREE.MeshLambertMaterial({ vertexColors: true }), leaf = (x, y) => [[ball, '#5c8f3c', [x, y, 0], [0.02, 0.08, 0.02]], [ball, '#7cc653', [x + 0.09, y + 0.05, 0], [0.09, 0.035, 0.03], [0, 0, 0.4]]], M = (l) => merged(l, V, true);
  return { berry: M([[ball, '#f0384f', [0, 0, 0], [0.27, 0.27, 0.24]], [ball, '#f0384f', [0, -0.17, 0], [0.18, 0.2, 0.17]], ...[0, 1, 2, 3, 4, 5].map((i) => [ball, '#ffd873', [-0.15 + (i % 3) * 0.15, 0.06 - Math.floor(i / 3) * 0.17, 0.225 - Math.floor(i / 3) * 0.03], [0.018, 0.026, 0.02]]), ...leaf(0, 0.29)]), pear: M([[ball, '#c9dc49', [0, -0.09, 0], [0.27, 0.26, 0.25]], [ball, '#c9dc49', [0, 0.14, 0], [0.16, 0.2, 0.15]], ...leaf(0, 0.37)]), melon: M([[ball, '#37a35a', [0, 0, 0], [0.33, 0.3, 0.2]], [ball, '#f4ffe6', [0, 0.01, 0.05], [0.29, 0.26, 0.17]], [ball, '#ff5d6c', [0, 0.01, 0.085], [0.25, 0.22, 0.15]], ...[-0.12, 0, 0.12].map((x) => [ball, '#3a2020', [x, Math.abs(x) - 0.04, 0.225], [0.016, 0.026, 0.012]])]), cherry: M([[ball, '#d3203c', [-0.15, -0.1, 0], [0.17, 0.17, 0.17]], [ball, '#e53350', [0.16, -0.13, 0.03], [0.17, 0.17, 0.17]], [ball, '#5c8f3c', [-0.07, 0.13, 0], [0.018, 0.17, 0.018], [0, 0, -0.4]], [ball, '#5c8f3c', [0.08, 0.12, 0], [0.018, 0.17, 0.018], [0, 0, 0.4]], ...leaf(0, 0.29)]), plum: M([[ball, '#8b3fc4', [0, 0, 0], [0.27, 0.26, 0.26]], [ball, '#c58cf0', [-0.09, 0.1, 0.2], [0.06, 0.08, 0.04]], ...leaf(0, 0.29)]) };
}
export const makeGift = () => { const box = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.SphereGeometry(1, 12, 9); return merged([[box, '#ff7eb0', [0, 0, 0], [0.5, 0.4, 0.4]], [box, '#ff9cc4', [0, 0.22, 0], [0.56, 0.1, 0.46]], [box, '#ffe27a', [0, 0.01, 0], [0.09, 0.43, 0.42]], [box, '#ffe27a', [0, 0.225, 0], [0.095, 0.105, 0.47]], [ball, '#ffe27a', [-0.1, 0.33, 0], [0.11, 0.06, 0.05], [0, 0, -0.4]], [ball, '#ffe27a', [0.1, 0.33, 0], [0.11, 0.06, 0.05], [0, 0, 0.4]]], new THREE.MeshLambertMaterial({ vertexColors: true })); };
