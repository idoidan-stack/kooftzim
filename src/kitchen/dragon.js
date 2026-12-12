// The hungry dragon: round, green and friendly. It waits, tastes the soup and reacts.
import * as THREE from '../../vendor/three/three.module.js';
import { ease, merged } from '../platform/play-world.js';

const tint = new THREE.Color(), s = Math.sin;
export class Dragon {
  constructor(scene) {
    const ball = new THREE.SphereGeometry(1, 18, 13), cone = new THREE.ConeGeometry(1, 1, 12), mat = this.mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const G = '#58c48b', D = '#3aa274', C = '#fff0c2', H = '#ffb85c', root = this.root = new THREE.Group(); scene.add(root);
    const add = (parts, to = root) => { const m = merged(parts, mat, true); to.add(m); return m; }, both = (f) => [-1, 1].flatMap(f), group = (x, y, z, to = root) => { const g = new THREE.Group(); g.position.set(x, y, z); to.add(g); return g; };
    add([
      [ball, G, [0, 0.62, 0], [0.56, 0.62, 0.5]], [ball, C, [0, 0.58, 0.14], [0.42, 0.5, 0.4]], // body and belly
      ...both((d) => [[ball, D, [d * 0.3, 0.1, 0.16], [0.2, 0.12, 0.27]], [ball, C, [d * 0.3, 0.1, 0.4], [0.12, 0.07, 0.05]]]), // feet
      ...[0, 1, 2, 3].map((i) => [ball, G, [0.28 + i * 0.24, 0.22 + i * i * 0.035, -0.4 - i * 0.04], 0.24 - i * 0.045]), [cone, H, [1.2, 0.72, -0.5], [0.12, 0.26, 0.06], [0, 0, -0.5]], // tail
      ...[0, 1, 2].map((i) => [cone, H, [0, 1.02 - i * 0.28, -0.46 - i * 0.05], [0.07, 0.2, 0.12], [-1.2, 0, 0]]),
    ]);
    this.wings = [-1, 1].map((d) => { const g = group(d * 0.42, 0.95, -0.28); add([[ball, '#ffd27a', [d * 0.3, 0.14, 0], [0.34, 0.2, 0.04], [0, 0, d * 0.5]], [ball, '#ffc25e', [d * 0.3, -0.04, 0.01], [0.24, 0.13, 0.04], [0, 0, d * 0.1]]], g); return g; });
    this.arms = [-1, 1].map((d) => { const g = group(d * 0.46, 0.84, 0.18); add([[ball, G, [d * 0.06, -0.13, 0.05], [0.1, 0.2, 0.11], [0, 0, d * 0.3]], [ball, D, [d * 0.11, -0.3, 0.08], 0.1]], g); return g; });
    const head = this.head = group(0, 1.32, 0.06);
    add([
      [ball, G, [0, 0.12, 0], [0.47, 0.42, 0.42]], [ball, '#6dd49b', [0, -0.04, 0.3], [0.33, 0.22, 0.24]], [cone, H, [0, 0.62, -0.02], [0.06, 0.2, 0.1]], // head and snout
      ...both((d) => [
        [cone, H, [d * 0.24, 0.6, -0.06], [0.07, 0.26, 0.07], [0, 0, d * -0.3]], [ball, D, [d * 0.46, 0.22, -0.08], [0.2, 0.09, 0.05], [0, 0, d * 0.5]], [ball, '#2f7d5a', [d * 0.1, 0.06, 0.51], [0.03, 0.025, 0.02]],
        [ball, '#ffffff', [d * 0.18, 0.27, 0.31], [0.13, 0.16, 0.08]], [ball, '#ff9d8a', [d * 0.34, 0.0, 0.29], [0.08, 0.05, 0.04]],
      ]),
    ], head);
    this.pupils = group(0, 0, 0, head); add(both((d) => [[ball, '#2a2140', [d * 0.17, 0.27, 0.375], [0.07, 0.095, 0.035]], [ball, '#ffffff', [d * 0.17 + 0.025, 0.31, 0.405], [0.025, 0.03, 0.012]]]), this.pupils);
    this.lids = add([-1, 1].map((d) => [ball, D, [d * 0.18, 0.27, 0.315], [0.14, 0.165, 0.09]]), head);
    this.mouth = group(0, -0.1, 0.49, head); add([[ball, '#7a2336', [0, 0, 0], [0.16, 0.09, 0.06]], [ball, '#ff8f9c', [0, -0.045, 0.02], [0.1, 0.045, 0.05]]], this.mouth);
    this.bib = add([[new THREE.CircleGeometry(0.3, 20), '#ffffff', [0, 0.82, 0.57], [1, 0.95, 1], [-0.25, 0, 0]], [ball, '#e8407a', [0, 0.79, 0.59], [0.07, 0.07, 0.01], [-0.25, 0, 0]]]);
    this.t = 0; this.blink = 2; this.open = 0; this.mood = 'wait';
  }
  // mood: 'wait' | 'look' | 'sniff' | 'eat' | 'yum' | 'fire' | 'tears' | 'hiccup' | 'cold' | 'dance'. lookX: to which side
  update(dt, lookX = 0) {
    const t = (this.t += dt), m = this.mood, e = ease(dt, 6), party = m === 'dance';
    this.bib.visible = ['sniff', 'eat', 'yum', 'fire', 'tears', 'hiccup', 'cold', 'dance'].includes(m); // dressed for dinner
    this.blink -= dt; if (this.blink < -0.14) this.blink = 1.5 + Math.random() * 3;
    const shut = this.blink < 0 || ['sniff', 'yum', 'tears'].includes(m), hic = m === 'hiccup' ? Math.max(0, s(t * 4.2)) ** 10 : 0;
    this.lids.scale.y = shut ? 1 : 0.001; this.lids.visible = shut; this.pupils.visible = !shut;
    const open = { fire: 1.7 + 0.2 * s(t * 30), eat: 0.8 + 0.8 * s(t * 10), yum: 0.9, dance: 1.1 + 0.2 * s(t * 8), look: 0.75, tears: 0.6 + 0.2 * s(t * 5), hiccup: 0.4 + hic, cold: 0.55 + 0.15 * s(t * 45) }[m] ?? 0.5;
    this.open += (open - this.open) * ease(dt, 18); this.mouth.scale.set(m === 'yum' ? 1.35 : 1, this.open, 1);
    this.head.rotation.y += (Math.max(-0.7, Math.min(0.7, lookX * 0.5)) - this.head.rotation.y) * e;
    this.head.rotation.x += (({ sniff: 0.35, fire: -0.2 }[m] ?? 0.05) - this.head.rotation.x) * e;
    this.head.rotation.z = (party ? 0.16 : 0.04) * s(t * (party ? 5 : 1.1)); this.head.position.y = 1.32 + 0.015 * s(t * 2) + hic * 0.12;
    this.root.position.y = party || m === 'yum' ? Math.abs(s(t * 5)) * 0.14 : hic * 0.14; this.root.rotation.z = m === 'cold' ? s(t * 42) * 0.02 : 0;
    const up = { dance: 2.5, fire: 2.5, yum: 0.5, eat: 1.2, look: 0.6 }[m] ?? 0.1;
    this.arms.forEach((a, i) => { a.rotation.z += ((i ? 1 : -1) * (up + 0.15 * s(t * 6 + i)) - a.rotation.z) * e; });
    this.wings.forEach((w, i) => { w.rotation.y = (i ? -1 : 1) * (0.25 + 0.3 * s(t * (party || m === 'fire' ? 16 : 2.4))); });
    this.mat.emissive.lerp(tint.set({ fire: '#8a1c00', cold: '#0a3a78' }[m] ?? '#000000'), ease(dt, 3)); // red-hot, or blue with cold
  }
}
