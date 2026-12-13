// The picture of the color hunt: a chameleon on a branch who has lost its colors, in a garden
// that went grey with it. Every color that is found comes back to a part of it, with flowers.
import * as THREE from '../../vendor/three/three.module.js';
import { PlayWorld, Sparks, clamp01, ease, merged, rand, skyDome } from '../platform/play-world.js';

const s = Math.sin, c = Math.cos, lerp = (a, b, k) => a + (b - a) * k;
export const PAINT = ['#f23b46', '#ffcf1f', '#3fbf55', '#3b82f2', '#9a55e0', '#ff7fb8']; // the same order as COLORS
const GREY = '#b9bfca', DIM = '#a9b0bc';

export class HuntWorld extends PlayWorld {
  constructor(runWorld) {
    super(runWorld); // views: 'stage' (menus) | 'play' | 'end'
    const scene = this.scene, V = this.V = new THREE.MeshLambertMaterial({ vertexColors: true }), ball = new THREE.SphereGeometry(1, 18, 12), tube = new THREE.CylinderGeometry(1, 1, 1, 12), cone = new THREE.ConeGeometry(1, 1, 8);
    scene.fog = new THREE.Fog('#d9ecf2', 14, 50); scene.add(skyDome('#79c4ea', '#fff3d9')); scene.add(new THREE.HemisphereLight('#ffffff', '#c4d8bd', 2.2)); const sun = new THREE.DirectionalLight('#ffeccb', 1.5); sun.position.set(-0.7, 1, 0.8); scene.add(sun);
    const P = [[tube, '#a9cf8e', [0, -0.25, -6], [26, 0.5, 20]], [tube, '#8b6246', [0, 0.5, -0.6], [0.16, 1.0, 0.16]], [tube, '#9a6e4f', [0, 1.0, -0.6], [0.13, 3.9, 0.13], [0, 0, Math.PI / 2]], [ball, '#8b6246', [0, 0.05, -0.6], [0.4, 0.14, 0.35]], [ball, '#9a6e4f', [-1.95, 1.0, -0.6], 0.14], [ball, '#9a6e4f', [1.95, 1.0, -0.6], 0.14]];
    for (const [x, z, r, h, col] of [[-12, -22, 10, 5, '#b7d9a5'], [13, -25, 12, 6, '#a8cf9b'], [0, -30, 16, 7, '#c3dfb4']]) P.push([ball, col, [x, -0.6, z], [r, h, r * 0.6]]);
    for (let i = 0; i < 12; i++) { const d = i % 2 ? 1 : -1, x = d * (4.2 + (i % 3) * 1.6), z = -3 - i * 0.9, h = 1 + (i % 4) * 0.22; P.push([tube, '#8b6246', [x, h * 0.7, z], [0.15, h * 1.4, 0.15]], [ball, ['#86bd78', '#95c987', '#7ab16f'][i % 3], [x, h * 1.9, z], [1.05, 1.1, 1.0]], [ball, '#a5d596', [x - 0.35, h * 2.2, z + 0.5], [0.55, 0.5, 0.5]]); }
    scene.add(merged(P, V, true));
    this._chameleon(ball, tube, cone); this._flowers(V, ball, tube); this.sparks = new Sparks(scene, 150, 0.22); this._c = new THREE.Color(); this.reset();
  }
  _chameleon(ball, tube, cone) { // an original: a round belly, a curly tail, turret eyes that look each their own way
    const K = this.cham = new THREE.Group(); K.position.set(0, 1.13, -0.6); this.scene.add(K); this.skin = PAINT.map(() => new THREE.MeshLambertMaterial({ color: GREY })); this.shadeM = new THREE.MeshLambertMaterial({ vertexColors: true });
    const part = (i, list, to = K) => { const m = merged(list.map(([g, p, r, rot]) => [g, '#ffffff', p, r, rot]), this.skin[i], true); to.add(m); return m; };
    const curl = []; for (let k = 0; k < 26; k++) { const a = k * 0.36, r = 0.42 - k * 0.0135; curl.push([ball, [0.95 + 0.42 - c(a) * r, 0.1 - s(a) * r, 0], 0.125 - k * 0.0028]); } this.tail = new THREE.Group(); this.tail.position.set(0, 0.25, 0); K.add(this.tail); part(4, curl, this.tail);
    part(3, [[ball, [0.62, 0.36, 0], [0.42, 0.36, 0.33]], [ball, [0.78, 0.12, 0.2], [0.13, 0.22, 0.12]], [ball, [0.78, 0.12, -0.2], [0.13, 0.22, 0.12]], [ball, [0.76, -0.04, 0.17], [0.13, 0.08, 0.1]]]);
    part(2, [[ball, [0.12, 0.45, 0], [0.5, 0.46, 0.4]]]);
    part(1, [[ball, [-0.36, 0.45, 0], [0.4, 0.4, 0.35]], [ball, [-0.42, 0.1, 0.22], [0.12, 0.24, 0.12]], [ball, [-0.42, 0.1, -0.22], [0.12, 0.24, 0.12]], [ball, [-0.44, -0.04, 0.2], [0.13, 0.08, 0.1]]]);
    const H = this.head = new THREE.Group(); H.position.set(-0.76, 0.66, 0.08); K.add(H); part(0, [[ball, [-0.08, 0.02, 0], [0.4, 0.34, 0.33]], [ball, [-0.34, -0.06, 0.04], [0.24, 0.2, 0.22]]], H); part(5, [[ball, [0.12, 0.34, 0], [0.2, 0.22, 0.1], [0, 0, -0.5]], [ball, [0.27, 0.42, 0], [0.13, 0.15, 0.08], [0, 0, -0.5]], ...[0, 1, 2, 3].map((i) => [ball, [0.75 + i * 0.28, 0.28 - i * i * 0.035 - (i > 2 ? 0.1 : 0), 0], [0.09, 0.1, 0.07]])], H);
    this.eyes = [1, -1].map((d) => { const e = new THREE.Group(); e.position.set(-0.14, 0.15, d * 0.27); H.add(e); e.add(merged([[ball, '#e6ebf4', [0, 0, d * 0.02], [0.19, 0.19, 0.15]], [ball, '#ffffff', [0, 0, d * 0.1], [0.135, 0.135, 0.09]], [ball, '#23283f', [0, 0, d * 0.165], [0.07, 0.07, 0.035]], [ball, '#ffffff', [-0.025, 0.03, d * 0.195], 0.02]], this.shadeM, true)); return e; });
    this.mouth = merged([[ball, '#7a2a44', [0, 0, 0], [0.16, 0.06, 0.06]]], this.shadeM, true); this.mouth.position.set(-0.36, -0.14, 0.2); this.mouth.rotation.y = -0.5; H.add(this.mouth); H.add(merged([[ball, '#ff9fb0', [-0.2, -0.06, 0.28], [0.07, 0.045, 0.03]]], this.shadeM, true));
    this.tongue = merged([[tube, '#ff6f8f', [0, 0.5, 0], [0.045, 1, 0.045]]], this.shadeM, true); this.tip = merged([[ball, '#ff5a80', [0, 0, 0], 0.11]], this.shadeM, true); this.tongue.visible = this.tip.visible = false; this.scene.add(this.tongue, this.tip); this._a = new THREE.Vector3(); this._b = new THREE.Vector3(); this._up = new THREE.Vector3(0, 1, 0);
  }
  _flowers(V, ball, tube) {
    const one = (col) => merged([[tube, '#6fa860', [0, 0.16, 0], [0.018, 0.32, 0.018]], ...[0, 1, 2, 3, 4].map((i) => [ball, col, [s(i * 1.257) * 0.085, 0.34 + c(i * 1.257) * 0.085, 0], [0.06, 0.06, 0.03]]), [ball, col === '#ffcf1f' ? '#ff9d2e' : '#ffe680', [0, 0.34, 0.025], 0.045]], V, true).geometry;
    this.beds = PAINT.map((col, k) => { const g = this.instanced(one(col), V, 14, (o, i) => { const a = (k * 14 + i) * 2.4, r = 1.2 + ((k * 14 + i) % 17) * 0.24; o.position.set(c(a) * r * 1.35, 0, -1.2 + s(a) * r * 0.7); o.rotation.y = rand(-0.4, 0.4); o.scale.setScalar(rand(0.8, 1.35)); }); g.grow = 0; g.visible = false; return g; });
  }
  reset() { this.rules = null; this.at = null; this.has = PAINT.map(() => 0); this.want = PAINT.map(() => false); this.lick = null; this.joy = 0; this.look = 0; this.ask = [null, null]; for (const g of this.beds) { g.grow = 0; g.visible = false; } this.skin.forEach((m) => m.color.set(GREY)); }
  // The tongue flies to the magnifying glass (side: −1 left, 1 right) and brings the color.
  take(color, side) { this.lick = { color, side, t: 0 }; }
  bloom(color) { this.want[color] = true; this.joy = 1; const col = PAINT[color]; for (let i = 0; i < 3; i++) this.sparks.burst(this.cham.position.x + (i - 1) * 0.6, 1.7, -0.3, 12, 2, col, 3); }

  update(dt, motions) {
    this.t += dt; const t = this.t, play = this.view === 'play', end = this.view === 'end', stage = this.view === 'stage'; this.sparks.update(dt); this.joy = Math.max(0, this.joy - dt * 0.5);
    if (stage) this.standStage(dt, motions); else if (end) this.mirrorPlayers(dt, motions, { home: 1.5, cheer: true, z: 0.7, put: this.pair ? null : [1.35, 0] }); else for (const p of this.crew) p.root.visible = false; // the players are out looking for things
    const K = this.cham, happy = end ? 1 : this.joy; K.visible = !stage; K.position.y = 1.13 + Math.abs(s(t * 6)) * 0.14 * happy; K.rotation.z = s(t * 1.6) * 0.025 + s(t * 6) * 0.05 * happy; K.scale.set(1 + s(t * 2) * 0.008, 1 + s(t * 2 + 1) * 0.014, 1);
    this.skin.forEach((m, i) => { const to = this.want[i] || stage ? 1 : 0; this.has[i] += (to - this.has[i]) * ease(dt, 2.2); const wave = end ? 0.5 + 0.5 * s(t * 3 - i) : 0; m.color.set(GREY).lerp(this._c.set(PAINT[i]), this.has[i]); if (end) m.color.lerp(this._c.set(PAINT[(i + 1) % 6]), wave * 0.8); });
    this.beds.forEach((g, i) => { g.grow += ((this.want[i] || stage ? 1 : 0) - g.grow) * ease(dt, 2); g.visible = g.grow > 0.03; g.scale.y = g.grow; });
    this.tail.rotation.z = s(t * 1.3) * 0.07 + s(t * 7) * 0.12 * happy; const h = this.head; this.look += ((this.lick ? this.lick.side : s(t * 0.4) * 0.6) - this.look) * ease(dt, 4); h.rotation.set(0, 0.32 + this.look * 0.2, s(t * 1.1) * 0.05 + s(t * 6) * 0.08 * happy);
    this.eyes.forEach((e, i) => { e.rotation.set(s(t * 0.9 + i * 2) * 0.35, s(t * 0.7 + i * 3) * 0.45, 0); e.scale.y = (t * 0.37 + i * 0.1) % 1 > 0.965 ? 0.2 : 1; }); this.mouth.scale.set(1 + happy * 0.3, 0.8 + happy * 1.1 + (this.lick ? 0.8 : 0), 1);
    this._tongue(dt, play);
    const solo = !this.pair; this.shoot(dt, end ? [s(t * 0.3) * 0.4, 1.7, 5.6, 0, 1.45, -1, 42] : solo ? [-1.25, 1.85, 5.1, -1.25, 1.45, -1, 42] : [0, 1.9, 6.1, 0, 1.45, -1, 42]);
  }
  _tongue(dt, play) {
    const q = this.lick; this.tongue.visible = this.tip.visible = !!q && play; if (!q) return; q.t += dt; const k = q.t < 0.22 ? q.t / 0.22 : q.t < 0.5 ? 1 : Math.max(0, 1 - (q.t - 0.5) / 0.25); // out, stick, back
    this.head.updateWorldMatrix(true, false); this._a.set(-0.42, -0.12, 0.22).applyMatrix4(this.head.matrixWorld); this._b.set(q.side < 0 ? -3.0 : 3.0, 1.7, 1.4).sub(this._a); const len = this._b.length() * k; this._b.normalize(); this.tongue.position.copy(this._a); this.tongue.scale.set(1, Math.max(0.01, len), 1); this.tongue.quaternion.setFromUnitVectors(this._up, this._b); this.tip.position.copy(this._a).addScaledVector(this._b, len); if (q.t > 0.75) { this.lick = null; this.bloom(q.color); }
  }
}
