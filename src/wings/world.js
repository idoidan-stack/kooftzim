// Wings in 3D: a bright sky over a sea of clouds, floating islands, rings and stars.
// The players stay near the middle and the sky comes toward them. Feather wings are fixed to
// the arms of the characters, so they beat exactly like the arms of the players.
import * as THREE from '../../vendor/three/three.module.js';
import { PlayWorld, canvasTexture, clamp01, ease, glowTexture, merged, rand, skyDome } from '../platform/play-world.js';

const TAU = Math.PI * 2, AHEAD = 75; // how far ahead rings and stars appear, m
export const RING_COLORS = ['#ffc93c', '#5fd0ff']; // with two players each has rings of their own color
const FEATHERS = [['#ffffff', '#ffe08a', '#ff9f5a'], ['#ffffff', '#a8e6ff', '#5aa8ff']];
const starTex = () => canvasTexture(128, (g) => {
  g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 25 : 54, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(64 + Math.cos(a) * r, 66 + Math.sin(a) * r); }
  g.closePath(); g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = '#ffffff'; g.stroke(); g.fillStyle = '#ffcf3f'; g.fill();
});

export class WingsWorld extends PlayWorld {
  constructor(runWorld) {
    super(runWorld); // views: 'stage' (menus) | 'play' | 'end'
    const scene = this.scene, lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
    scene.add(new THREE.HemisphereLight('#ffffff', '#b9d8f0', 2.3));
    const sun = new THREE.DirectionalLight('#fff3d6', 1.9); sun.position.set(0.6, 1, 0.7); scene.add(sun);
    scene.fog = new THREE.Fog('#cdeeff', 35, 110);
    scene.add(skyDome('#3f9fe8', '#d6f3ff'));
    this.sprite(glowTexture([[0, 'rgba(255,252,225,1)'], [0.18, 'rgba(255,244,190,0.95)'], [0.3, 'rgba(255,240,190,0.35)'], [1, 'rgba(255,240,200,0)']]), 60, [45, 58, -150]).renderOrder = -2;
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.wingMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#4a4a55' });

    // the sea of clouds: rolls toward the players and starts over
    this.clouds = Array.from({ length: 110 }, () => ({ x: rand(-42, 42), z: rand(-100, 8), s: rand(1.5, 3.6), y: rand(-2.6, -1.7) }));
    this.cloudMesh = this.instanced(new THREE.SphereGeometry(1, 10, 7), lam('#ffffff', { emissive: '#5f7688' }), 110, (o, i, c) => c.set(i % 3 ? '#ffffff' : '#e6f5ff'));
    this._o = new THREE.Object3D();

    this.home = this._island(2.6, true); this.home.position.y = 0;
    this.islands = Array.from({ length: 7 }, (_, i) => { const g = this._island(rand(1.8, 3.4), i % 2 === 0); g.userData = { z: -12 - i * 14, side: i % 2 ? 1 : -1 }; this._place(g); return g; });

    const torus = new THREE.TorusGeometry(1, 0.085, 8, 30);
    this.ringMats = RING_COLORS.map((c) => lam(c, { emissive: c, emissiveIntensity: 0.45 }));
    this.rings = Array.from({ length: 9 }, () => { const m = new THREE.Mesh(torus, this.ringMats[0]); m.visible = false; scene.add(m); return m; });
    const st = starTex(); this.stars = Array.from({ length: 34 }, () => { const s = this.sprite(st, 0.62); s.visible = false; return s; });
    // streaks of wind, and sparks
    const glow = glowTexture([[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,240,170,0.7)'], [1, 'rgba(255,230,150,0)']]);
    this.wind = Array.from({ length: 40 }, () => [rand(-9, 9), rand(0, 8), rand(-45, 5)]);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(240), 3));
    this.windLines = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, fog: false })); this.windLines.frustumCulled = false; scene.add(this.windLines);
    this.sparks = Array.from({ length: 60 }, () => ({ p: new THREE.Vector3(0, -50, 0), v: new THREE.Vector3(), life: 0 })); this.sparkAt = 0;
    const kg = new THREE.BufferGeometry(); kg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(180).fill(-50), 3));
    this.sparkDots = new THREE.Points(kg, new THREE.PointsMaterial({ map: glow, size: 0.45, transparent: true, depthWrite: false, fog: false })); this.sparkDots.frustumCulled = false; scene.add(this.sparkDots);
    this.wings = []; this.rules = null; this.dist = 0; this.hip = new THREE.Vector3();
  }

  // A floating island. full: with a tree and a house (the house's place is free of players).
  _island(r, full) {
    const ball = new THREE.IcosahedronGeometry(1, 1), cone = new THREE.ConeGeometry(1, 1, 9), box = new THREE.BoxGeometry(1, 1, 1), tube = new THREE.CylinderGeometry(1, 1, 1, 8);
    const parts = [
      [new THREE.CylinderGeometry(1, 0.92, 1, 16), '#7ccf5f', [0, -0.16, 0], [r, 0.32, r]], [new THREE.CylinderGeometry(1, 0.75, 1, 12), '#a9794f', [0, -0.75, 0], [r * 0.93, 0.9, r * 0.93]],
      [cone, '#8d6443', [0, -1.2 - r * 0.5, 0], [r * 0.72, r * 1.05, r * 0.72], [Math.PI, 0, 0]], [cone, '#9b7050', [r * 0.4, -1.1 - r * 0.2, 0.2], [r * 0.3, r * 0.6, r * 0.3], [Math.PI, 0, 0]],
      [tube, '#8a5a36', [-r * 0.68, 0.4, -r * 0.45], [0.1, 0.9, 0.1]], [ball, '#4fae57', [-r * 0.68, 1.15, -r * 0.45], 0.56], [ball, '#63c068', [-r * 0.5, 0.95, -r * 0.55], 0.4],
    ];
    for (let i = 0; i < 9; i++) { const a = rand(0, TAU), q = r * rand(0.7, 0.92); parts.push([ball, ['#ff7eb3', '#ffd93d', '#ffffff', '#ff9f5a'][i % 4], [Math.cos(a) * q, 0.06, Math.sin(a) * q], 0.075]); }
    if (full) parts.push([box, '#fff1d6', [r * 0.6, 0.36, -r * 0.52], [0.7, 0.72, 0.6]], [new THREE.ConeGeometry(0.72, 0.55, 4), '#ff6b6b', [r * 0.6, 0.98, -r * 0.52], 1, [0, Math.PI / 4, 0]], [box, '#8a5a36', [r * 0.6, 0.2, -r * 0.52 + 0.31], [0.2, 0.4, 0.02]]);
    const m = merged(parts, this.mat); this.scene.add(m); return m;
  }
  _place(g) { g.position.x = g.userData.side * rand(8.5, 17); g.position.y = rand(-0.2, 5.5); g.rotation.y = rand(0, TAU); }

  // Feathers along the arms. They hang off the arm bones, pointing toward the feet when the arms are open.
  _wear(i) {
    const p = this.people[i], w = this.wings[i];
    if (w && w.bones === p.b) return;
    w?.meshes.forEach((m) => { m.removeFromParent(); m.geometry.dispose(); });
    const s = p.s, ball = new THREE.SphereGeometry(1, 7, 4), F = FEATHERS[i], meshes = [], big = (s.upper + s.fore) * 1.05;
    for (const [d, side] of [['L', 1], ['R', -1]]) { // side: where the body is when the arm is open
      const feather = (y, len, tilt, c, lift) => { const a = new THREE.Vector3(side * Math.cos(tilt), -Math.sin(tilt), 0).multiplyScalar(len / 2); return [ball, c, [a.x, y + a.y, 0.045 + lift], [len / 2, len * 0.15 + 0.02, 0.012], [0, 0, -side * tilt]]; };
      const row = (n, from, to, len0, len1, t0, t1) => Array.from({ length: n }, (_, k) => { const u = k / (n - 1), l = big * (len0 + (len1 - len0) * u), t = t0 + (t1 - t0) * u, y = from + (to - from) * u; return [feather(y, l, t, F[2], 0), feather(y, l * 0.76, t, F[1], 0.012), feather(y, l * 0.48, t, F[0], 0.024)]; }).flat();
      const up = merged(row(4, -0.01, -s.upper, 0.62, 0.8, -0.05, 0.1), this.wingMat), low = merged(row(6, -0.02, -s.fore * 1.2, 0.84, 1.2, 0.14, 1.15), this.wingMat);
      up.rotation.y = low.rotation.y = -side * 0.45; // a little behind the body, so they fold over the back
      p.b[`ua${d}`].add(up); p.b[`fa${d}`].add(low); meshes.push(up, low);
    }
    for (const m of meshes) m.frustumCulled = false;
    this.wings[i] = { bones: p.b, meshes };
  }
  enter() { super.enter(); this.wings[0]?.meshes.forEach((m) => { m.visible = true; }); }
  leave() { super.leave(); this.wings[0]?.meshes.forEach((m) => { m.visible = false; }); } // the first player's character goes on to other games
  reset() { this.rules = null; this.dist = 0; this.at = null; for (const m of [...this.rings, ...this.stars]) m.visible = false; }
  burst(x, y, n = 12, speed = 2.5) { for (let i = 0; i < n; i++) { const s = this.sparks[this.sparkAt = (this.sparkAt + 1) % this.sparks.length], a = rand(0, TAU), v = rand(0.4, 1) * speed; s.p.set(x, y, -0.6); s.v.set(Math.cos(a) * v, Math.sin(a) * v, rand(-2, 1)); s.life = rand(0.4, 0.8); } }

  update(dt, motions) {
    this.t += dt; const R = this.rules, play = this.view === 'play' && R, d = play ? R.dist : this.dist, move = play ? Math.max(0, d - this.dist) : dt * 0.5;
    if (play) this.dist = d;
    this.crew.forEach((p, i) => this._wear(i));
    if (play) this._fly(dt, motions); else if (this.view === 'end') this._cheer(dt); else this.standStage(dt, motions);

    this.home.position.z = play ? (d < R.length / 2 ? d : d - R.length - 7) : 0; this.home.position.y = 0; this.home.visible = this.home.position.z < 9;
    this.clouds.forEach((c, i) => { c.z += move; if (c.z > 9) { c.z -= 108; c.x = rand(-42, 42); } const o = this._o; o.position.set(c.x, c.y + Math.sin(this.t * 0.5 + i) * 0.12, c.z); o.scale.set(c.s * 1.6, c.s * 0.55, c.s); o.updateMatrix(); this.cloudMesh.setMatrixAt(i, o.matrix); }); this.cloudMesh.instanceMatrix.needsUpdate = true;
    for (const g of this.islands) { g.userData.z += move; if (g.userData.z > 10) { g.userData.z -= 98; this._place(g); } g.position.z = g.userData.z; g.position.y += Math.sin(this.t * 0.8 + g.position.x) * 0.0012; }
    const wp = this.windLines.geometry.attributes.position, boost = play ? R.boost : 0, len = 0.7 + boost * 2.5; this.windLines.visible = !!play; this.windLines.material.opacity = 0.3 + boost * 0.4;
    if (play) { this.wind.forEach((w, i) => { w[2] += move * 1.7; if (w[2] > 5) { w[2] -= 50; w[0] = rand(-9, 9); w[1] = rand(0, 8); } wp.setXYZ(i * 2, ...w); wp.setXYZ(i * 2 + 1, w[0], w[1], w[2] - len); }); wp.needsUpdate = true; }
    const sp = this.sparkDots.geometry.attributes.position;
    this.sparks.forEach((s, i) => { if (s.life > 0) { s.life -= dt; s.p.addScaledVector(s.v, dt); if (s.life <= 0) s.p.y = -50; } sp.setXYZ(i, s.p.x, s.p.y, s.p.z); }); sp.needsUpdate = true;
    this._course(play ? R : null, d);
    this._camera(dt, play ? R : null);
  }

  _course(R, d) {
    const near = (list, back) => (R ? list.filter((o) => o.at > d - back && o.at < d + AHEAD) : []);
    const rings = near(R?.rings ?? [], 4), dots = near(R?.dots ?? [], 1.5).filter((o) => !o.got);
    this.rings.forEach((m, i) => {
      const r = rings[i]; m.visible = !!r; if (!r) return;
      const u = r.got ? Math.max(0, d - r.got) / 4 : 0, size = r.r * (1 + u * 0.8) * Math.min(1, (d + AHEAD - r.at) / 8);
      m.material = this.ringMats[R.n > 1 ? r.who : 0]; m.position.set(r.x, r.y, d - r.at); m.scale.setScalar(Math.max(0.01, size)); m.rotation.z = this.t * 0.8 + u * 5;
    });
    this.stars.forEach((s, i) => { const o = dots[i]; s.visible = !!o; if (o) { s.position.set(o.x, o.y + Math.sin(this.t * 3 + o.at) * 0.06, d - o.at); s.material.rotation = Math.sin(this.t * 2 + o.at) * 0.3; } });
  }

  _fly(dt, motions) {
    this.crew.forEach((p, i) => {
      const m = motions[i], live = !!m?.body, f = this.rules.flyers[i]; this.pose ??= [{ p: 0.5, r: 0 }, { p: 0.5, r: 0 }]; const q = this.pose[i];
      p.animate({ dt, speed: 0, arc: 0, jumpHeight: 0, crouch: 0, lane: 0, world: live ? m.world : null, lm: live ? m.lm : null, posing: false, kbPose: live ? null : 'star', hit: 0, mood: 'run', boost: 0 });
      q.p += ((f.dive ? 1.25 : 0.6 - f.vy * 0.09) - q.p) * ease(dt, 6); q.r += (f.vx / -7 - q.r) * ease(dt, 6);
      p.root.rotation.set(-q.p, 0, q.r); const hip = p.s.thigh + p.s.shin; this.hip.set(0, hip, 0).applyEuler(p.root.rotation);
      p.root.position.set(f.x - this.hip.x, f.y - this.hip.y + Math.sin(this.t * 2 + i) * 0.04, -this.hip.z); p.root.visible = true; p.shadow.visible = false;
    });
  }
  _cheer(dt) { this.crew.forEach((p, i) => { const x = this.pair ? (i ? -0.55 : 0.55) : 0; p.animate({ dt, speed: 0, arc: 0, jumpHeight: 0, crouch: 0, lane: 0, world: null, lm: null, posing: true, kbPose: null, hit: 0, mood: 'cheer', boost: 0 }); p.root.rotation.set(0, 0, 0); p.root.position.set(x, 0, 0.5); p.root.visible = p.shadow.visible = true; }); }

  _camera(dt, R) {
    if (!R) return this.shoot(dt, [Math.sin(this.t * 0.25) * 1.2, 1.9, 6.2, 0, 1.25, 0, 46]);
    const F = R.flyers.slice(0, this.crew.length), x = F.reduce((s, f) => s + f.x, 0) / F.length, y = F.reduce((s, f) => s + f.y, 0) / F.length, wide = this.pair ? Math.max(1.6, Math.abs(F[0].x - F[1].x) * 0.5) : 0;
    this.shoot(dt, [x * 0.8, y * 0.75 + 1.9, 5.0 + wide * 1.1, x * 0.9, y * 0.82 + 0.5, -7, 56 + R.boost * 5], 5);
  }
}
