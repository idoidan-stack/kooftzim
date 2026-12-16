// The museum at night: a long hall with paintings and pedestals, and walls of red beams that come
// down the hall and pass through the players. At the end of each room a round safe, and a glowing
// guide that shows the secret pose; at the end the diamond. The players stand facing the screen,
// like a mirror, and step, jump and duck for real.
import * as THREE from '../../vendor/three/three.module.js';
import { Person } from '../human.js';
import { PlayWorld, Sparks, clamp01, ease, emojiTexture, glowTexture, merged } from '../platform/play-world.js';
import { KINDS, beams } from './rules.js';

// a beam cut to |x| < m (the frozen wall of the replay is narrower)
const cut = ([x1, y1, x2, y2], m) => { if (x1 === x2) return Math.abs(x1) <= m ? [x1, y1, x2, y2] : null; const at = (x) => y1 + (y2 - y1) * (x - x1) / (x2 - x1), a = Math.max(-m, Math.min(x1, x2)), b = Math.min(m, Math.max(x1, x2)); return a < b ? [a, at(a), b, at(b)] : null; };
const s = Math.sin, FAR = -15, BEAMS = 60, WALLS = 4, UP = new THREE.Vector3(0, 1, 0);
const ROOMS = [['#22305e', '#d9b45a', '#3c4f8f'], ['#1f4a44', '#c9a35a', '#2f6b5f'], ['#4a2347', '#e0b066', '#6d3767'], ['#3a2a1c', '#e6c06a', '#5c4430']]; // wall, frames, floor

export class LaserWorld extends PlayWorld {
  constructor(runWorld) {
    super(runWorld); // views: 'stage' (menus) | 'play' | 'end'
    const scene = this.scene, V = new THREE.MeshLambertMaterial({ vertexColors: true }), box = new THREE.BoxGeometry(1, 1, 1), tube = new THREE.CylinderGeometry(1, 1, 1, 12), ball = new THREE.SphereGeometry(1, 14, 10);
    scene.background = new THREE.Color('#0c1024'); scene.fog = new THREE.Fog('#0c1024', 10, 26);
    this.light = new THREE.HemisphereLight('#c9d6ff', '#3a2f48', 1.5); scene.add(this.light);
    const key = new THREE.DirectionalLight('#ffe7c4', 1.1); key.position.set(-0.4, 1, 0.8); scene.add(key);
    // the hall: a checked floor, walls, columns, paintings and pedestals with vases
    const F = []; for (let i = 0; i < 12; i++) for (let j = 0; j < 24; j++) F.push([box, (i + j) % 2 ? '#e9e2d4' : '#b9b0a2', [-5.5 + i, -0.05, 2.5 - j], [1, 0.1, 1]]);
    this.floor = merged(F, new THREE.MeshLambertMaterial({ vertexColors: true }), true); scene.add(this.floor);
    this.wallMat = new THREE.MeshLambertMaterial({ color: ROOMS[0][0] });
    for (const d of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 5, 26), this.wallMat); m.position.set(d * 4.4, 2.5, -10); scene.add(m); }
    const back = new THREE.Mesh(new THREE.BoxGeometry(9, 5, 0.3), this.wallMat); back.position.set(0, 2.5, -21); scene.add(back);
    const P = [], art = ['#e8553f', '#3fa7e8', '#f2c94c', '#7bd389', '#c86fd6', '#ff8fb1'];
    for (let k = 0; k < 7; k++) for (const d of [-1, 1]) {
      const z = 0.8 - k * 3, c = art[(k * 2 + (d > 0)) % 6];
      P.push([box, '#d9b45a', [d * 4.22, 2.1, z], [0.06, 1.35, 1.7]], [box, '#f4efe4', [d * 4.18, 2.1, z], [0.05, 1.12, 1.47]], [ball, c, [d * 4.15, 2.1 + (k % 2 ? 0.15 : -0.1), z + (k % 3 - 1) * 0.3], [0.03, 0.33, 0.33]], [box, art[(k + 3) % 6], [d * 4.14, 1.82, z - 0.3], [0.03, 0.22, 0.5]]); // a painting
      P.push([tube, '#ece6da', [d * 3.6, 2.4, z + 1.5], [0.22, 4.8, 0.22]], [box, '#d8d1c3', [d * 3.6, 0.1, z + 1.5], [0.55, 0.2, 0.55]]); // a column
      if (k % 2) P.push([box, '#e9e2d4', [d * 3.0, 0.45, z], [0.5, 0.9, 0.5]], [ball, ['#4f86c6', '#d0644f', '#58a66b'][k % 3], [d * 3.0, 1.12, z], [0.2, 0.26, 0.2]], [tube, ['#4f86c6', '#d0644f', '#58a66b'][k % 3], [d * 3.0, 1.42, z], [0.08, 0.16, 0.08]]); // a vase
    }
    for (let k = 0; k < 8; k++) P.push([box, '#262a44', [0, 5, 1 - k * 3], [9, 0.3, 0.4]]); // beams of the ceiling
    scene.add(merged(P, V, true));
    const warm = glowTexture([[0, 'rgba(255,230,170,0.9)'], [0.4, 'rgba(255,200,120,0.25)'], [1, 'rgba(255,190,110,0)']]);
    for (let k = 0; k < 7; k++) for (const d of [-1, 1]) this.sprite(warm, 0.9, [d * 4.05, 3.05, 0.8 - k * 3]); // lamps over the paintings
    // the beams: one instanced red core and one wide soft glow, the posts that carry them, and a red line on the floor
    const red = new THREE.MeshBasicMaterial({ color: '#ff3b3b', fog: false }), glow = new THREE.MeshBasicMaterial({ color: '#ff2020', transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    this.core = this.instanced(cyl, red, BEAMS, (o) => o.scale.setScalar(0)); this.glow = this.instanced(cyl, glow, BEAMS, (o) => o.scale.setScalar(0));
    this.posts = this.instanced(new THREE.BoxGeometry(0.14, 1, 0.14), new THREE.MeshLambertMaterial({ color: '#8f97b3' }), WALLS * 2, (o) => o.scale.setScalar(0));
    this.lines = this.instanced(new THREE.BoxGeometry(1, 0.01, 0.05), glow, WALLS, (o) => o.scale.setScalar(0));
    this.icons = Array.from({ length: WALLS }, () => { const q = this.sprite(emojiTexture('⬆️'), 0.55, [0, -9, 0]); q.visible = false; return q; }); this.iconOf = {};
    this.obj = new THREE.Object3D(); this.tint = new THREE.Color();
    // the safe and the glowing guide who shows the secret pose
    const S = merged([[tube, '#9aa3bf', [0, 0, 0], [1.05, 0.25, 1.05], [Math.PI / 2, 0, 0]], [tube, '#c3cadf', [0, 0, 0.14], [0.85, 0.06, 0.85], [Math.PI / 2, 0, 0]], [tube, '#5c6585', [0, 0, 0.2], [0.2, 0.1, 0.2], [Math.PI / 2, 0, 0]], ...[0, 1, 2, 3].map((k) => [box, '#5c6585', [Math.cos(k * Math.PI / 2) * 0.35, Math.sin(k * Math.PI / 2) * 0.35, 0.2], [0.1, 0.1, 0.12]])], V, true);
    this.door = new THREE.Group(); S.position.x = 1.05; this.door.add(S); this.safe = new THREE.Group(); this.safe.add(this.door); const frame = merged([[box, '#3b4160', [0, 0, -0.1], [2.6, 2.6, 0.2]]], V); this.safe.add(frame); this.door.position.x = -1.05;
    this.safe.position.set(0, 1.35, -5.5); this.safe.visible = false; scene.add(this.safe);
    this.guide = new Person(); this.guide.mat.emissive = new THREE.Color('#4fd8ff'); this.guide.mat.emissiveIntensity = 0.55; this.guide.inkMat.vertexColors = false; this.guide.inkMat.color.set('#bff3ff'); this.guide.inkMat.needsUpdate = true; this.guide.root.visible = false; scene.add(this.guide.root);
    this.poseIcon = this.sprite(emojiTexture('🙌'), 0.7, [0, -9, 0]);
    // the diamond
    this.gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshLambertMaterial({ color: '#9ff3ff', emissive: '#4fc6ff', emissiveIntensity: 0.6, flatShading: true }));
    this.gemGlow = this.sprite(glowTexture([[0, 'rgba(180,250,255,0.9)'], [0.4, 'rgba(120,220,255,0.3)'], [1, 'rgba(100,200,255,0)']]), 2.6, [0, -9, 0], { blending: THREE.AdditiveBlending });
    this.stand = merged([[box, '#e9e2d4', [0, 0.45, 0], [0.7, 0.9, 0.7]], [box, '#d9b45a', [0, 0.92, 0], [0.8, 0.06, 0.8]]], V); scene.add(this.gem, this.stand);
    this.sparks = new Sparks(scene, 220, 0.15);
    // the slow replay at the end: the best pass, as a glowing echo
    this.echo = null; this.reset();
  }
  reset() { this.rules = null; this.flash = [0, 0]; this.green = new Map(); this.zapT = [-9, -9]; this.openK = 0; this.gemK = 0; this.homes = null; this.room = -1; this.xs = [0, 0]; this.frames = [null, null]; }
  leave() { super.leave(); this.rules?.forget(); this.rules = null; }
  zap(i) { this.zapT[i] = this.t; const p = this.crew[i]?.root.position; if (p) this.sparks.burst(p.x, 0.9, p.z + 0.2, 16, 1.6, '#ffffff', 2); }
  pass(w, i) { this.green.set(w, this.t); const p = this.crew[i]?.root.position; if (p) this.sparks.burst(p.x, 1.4, p.z, 10, 1.3, '#7dffb0', 1.6); }
  burst(x, y, z, c = '#ffe27a', n = 22) { this.sparks.burst(x, y, z, n, 2, c, 1.5); }
  home(i) { return this.pair ? (i ? -1.1 : 1.1) : 0; }
  // where along the hall a wall is now (0 = where the players stand)
  zOf(w, t) { return Math.min(2.5, FAR * (w.at - t) / w.lead); }

  update(dt, motions) {
    this.t += dt; const t = this.t, R = this.rules, play = this.view === 'play' && R, end = this.view === 'end';
    this.sparks.update(dt);
    if (R && R.room !== this.room && R.room >= 0) { this.room = R.room; this.wallMat.color.set(ROOMS[R.room % 4][0]); }
    // the players: placed where the game measured them, so that the beams meet the bodies where they meet them
    if (this.view === 'stage') this.standStage(dt, motions);
    else this.crew.forEach((p, i) => {
      const m = motions[i], live = m?.body ? m : null, f = this.frames[i], H = p.height, x = this.home(i) + (f?.p[23] && f.p[24] ? (f.p[23][0] + f.p[24][0]) / 2 : 0) * H;
      this.xs[i] += (x - this.xs[i]) * ease(dt, 12);
      p.animate({ dt, speed: 0, arc: 0, jumpHeight: 0.45, crouch: 0, lane: this.xs[i], world: live?.world ?? null, lm: live?.lm ?? null, posing: true, kbPose: live || end ? null : 'rest', hit: 0, mood: end && !live ? 'cheer' : 'mirror', boost: 0 });
      p.root.position.x = this.xs[i]; p.root.position.y = 0; p.root.position.z = 0; p.root.rotation.set(0, 0, 0); p.root.visible = p.shadow.visible = true;
      const z = t - this.zapT[i]; p.mat.emissive?.set(z < 0.5 ? '#ff4040' : '#000000'); p.root.updateMatrixWorld(true);
    });
    // the walls of beams
    let b = 0, w = 0; const H = this.tallest, o = this.obj;
    const put = (mesh, k, x1, y1, x2, y2, z, r) => { const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy); o.position.set((x1 + x2) / 2, (y1 + y2) / 2, z); o.quaternion.setFromUnitVectors(UP, new THREE.Vector3(dx / l, dy / l, 0)); o.scale.set(r, l, r); o.updateMatrix(); mesh.setMatrixAt(k, o.matrix); };
    const walls = play && R.phase === 'room' ? R.walls.filter((q) => R.t > q.at - q.lead && R.t < q.at + 1.2).slice(0, WALLS) : end && R?.clip ? [] : [];
    for (const q of walls) {
      const z = this.zOf(q, R.t), ok = this.green.has(q) && t - this.green.get(q) < 0.6, lanes = this.crew.map((_, i) => this.home(i)), span = this.pair ? 1.05 : 1.75 * H;
      const m = this.pair ? 1.02 / H : 9; // two players: each lane shows only its own half of the hall
      for (const L0 of beams(q, R.d, R.t - q.at)) for (const x0 of lanes) { const L = cut(L0, m); if (!L) continue; if (b >= BEAMS) break; put(this.core, b, x0 + L[0] * H, Math.max(0.02, L[1] * H), x0 + L[2] * H, Math.max(0.02, L[3] * H), z, 0.022); put(this.glow, b, x0 + L[0] * H, Math.max(0.02, L[1] * H), x0 + L[2] * H, Math.max(0.02, L[3] * H), z, 0.085); this.core.setColorAt(b, this.tint.set(ok ? '#6dff9e' : '#ff3b3b')); b++; }
      const x1 = Math.min(...lanes) - span, x2 = Math.max(...lanes) + span;
      for (const [k, x] of [[0, x1], [1, x2]]) { o.position.set(x, 0.75 * H, z); o.quaternion.identity(); o.scale.set(1, 1.5 * H, 1); o.updateMatrix(); this.posts.setMatrixAt(w * 2 + k, o.matrix); }
      o.position.set((x1 + x2) / 2, 0.012, z); o.scale.set(x2 - x1, 1, 1); o.updateMatrix(); this.lines.setMatrixAt(w, o.matrix);
      const ic = this.icons[w]; if (this.iconOf[w] !== q.kind) { this.iconOf[w] = q.kind; ic.material.map = emojiTexture(KINDS[q.kind]); } ic.visible = z < -1.5; ic.position.set(0, 1.55 * H, z);
      w++;
    }
    const hide = (mesh, from, n) => { o.scale.setScalar(0); o.position.set(0, -9, 0); o.updateMatrix(); for (let k = from; k < n; k++) mesh.setMatrixAt(k, o.matrix); mesh.instanceMatrix.needsUpdate = true; };
    hide(this.core, b, BEAMS); hide(this.glow, b, BEAMS); hide(this.posts, w * 2, WALLS * 2); hide(this.lines, w, WALLS); if (this.core.instanceColor) this.core.instanceColor.needsUpdate = true;
    for (let k = w; k < WALLS; k++) this.icons[k].visible = false;
    // the safe, and the guide showing the pose
    const vault = play && R.phase === 'vault', opened = play && R.phase === 'room' && R.room > 0 && R.t < 2.5;
    this.safe.visible = vault || opened; this.openK += ((opened ? 1 : 0) - this.openK) * ease(dt, opened ? 3 : 20); this.door.rotation.y = -this.openK * 1.9;
    const g = this.guide, show = vault; g.root.visible = show;
    if (show) { g.animate({ dt, speed: 0, arc: 0, jumpHeight: 0, crouch: 0, lane: 0, world: null, lm: null, posing: true, kbPose: R.pose, hit: 0, mood: 'mirror', boost: 0 }); const gz = this.pair ? -1.4 : -0.7; g.root.position.set(this.pair ? 0 : -1.35, 0, gz); g.mat.emissiveIntensity = 0.45 + 0.15 * s(t * 4); g.root.updateMatrixWorld(true); this.poseIcon.position.set(g.root.position.x, g.height + 0.5, gz); }
    this.poseIcon.visible = show;
    // the diamond
    const gem = (play && R.phase === 'escape') || end; this.gemK += ((gem ? 1 : 0) - this.gemK) * ease(dt, 1.5);
    const gx = this.pair ? 0 : -1.5, gz = -2.4; this.stand.visible = this.gem.visible = this.gemGlow.visible = this.gemK > 0.02; this.stand.position.set(gx, -1 + this.gemK, gz);
    this.gem.position.set(gx, -1 + this.gemK + 0.95 + 0.45 + 0.08 * s(t * 2), gz); this.gem.rotation.y = t * 1.3; this.gemGlow.position.copy(this.gem.position); this.gemGlow.material.opacity = this.gemK * (0.7 + 0.2 * s(t * 3));
    // the slow replay of the best pass
    this._replay(dt, end && R?.clip ? R.clip : null);
    // the camera: in front of the players, looking down the hall
    const h = this.tallest, wide = this.pair ? 1.3 : 0;
    this.shoot(dt, end ? [0.6, h * 0.8, 5.4 + wide, -0.4, h * 0.6, -2, 44] : vault ? [0, h * 0.85, 4.9 + wide, -0.3, h * 0.65, -3, 46] : [0, h * 0.82, 4.4 + wide, 0, h * 0.55, -4, 48], 2.6);
  }
  _replay(dt, clip) {
    if (!clip) { if (this.echo) this.echo.root.visible = false; return; }
    if (!this.echo) { const e = this.echo = new Person(); e.mat.emissive = new THREE.Color('#8f7dff'); e.mat.emissiveIntensity = 0.45; e.inkMat.vertexColors = false; e.inkMat.color.set('#efe6ff'); e.inkMat.needsUpdate = true; this.scene.add(e.root); }
    const e = this.echo, F = clip.frames, len = F[F.length - 1].t - F[0].t, k = ((this.t * 0.4) % (len + 0.8)), at = F[0].t + Math.min(len, k);
    let i = 0; while (i < F.length - 1 && F[i + 1].t <= at) i++; const f = F[i];
    const p = this.crew[clip.who] ?? this.crew[0]; if (e.lookKey !== p.lookKey) { const [who, color, number] = p.lookKey.split('|'); e.setLook(color, who, +number); }
    e.animate({ dt, speed: 0, arc: 0, jumpHeight: 0.45, crouch: 0, lane: 1.7, world: f.world, lm: f.lm, posing: true, kbPose: null, hit: 0, mood: 'mirror', boost: 0 });
    const H = e.height; e.root.position.set(1.7 + f.hx * H, 0, -1.6); e.root.visible = true; e.root.updateMatrixWorld(true);
    // its wall, frozen at the moment it passed
    const o = this.obj, R = this.rules; let b = 0;
    for (const L of beams(clip.wall, R.d, 0).map((q) => cut(q, 0.8)).filter(Boolean)) { if (b >= BEAMS) break; const x1 = 1.7 + L[0] * H, x2 = 1.7 + L[2] * H, y1 = Math.max(0.02, L[1] * H), y2 = Math.max(0.02, L[3] * H), dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1e-3;
      o.position.set((x1 + x2) / 2, (y1 + y2) / 2, -1.6 - 0.25 + 0.5 * clamp01(k / Math.max(0.1, len))); o.quaternion.setFromUnitVectors(UP, new THREE.Vector3(dx / l, dy / l, 0)); o.scale.set(0.016, l, 0.016); o.updateMatrix(); this.core.setMatrixAt(b, o.matrix); this.core.setColorAt(b, this.tint.set('#ff3b3b')); o.scale.set(0.06, l, 0.06); o.updateMatrix(); this.glow.setMatrixAt(b, o.matrix); b++; }
    this.core.instanceMatrix.needsUpdate = this.glow.instanceMatrix.needsUpdate = true; if (this.core.instanceColor) this.core.instanceColor.needsUpdate = true;
  }
}
