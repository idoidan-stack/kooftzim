// The picture of the snowball fight: a sunny winter clearing, snow friends who peek out from
// behind walls of snow, the balls in the air, and a giant snowman.
import * as THREE from '../../vendor/three/three.module.js';
import { PlayWorld, Sparks, canvasTexture, clamp01, ease, merged, rand, skyDome } from '../platform/play-world.js';
import { SPOTS } from './rules.js';

const TAU = Math.PI * 2, s = Math.sin, c = Math.cos, lerp = (a, b, k) => a + (b - a) * k;
export const HOME = 1.05, REACH = 1.15; // where two players stand, and how far one can step (m)
const HATS = [['#e8432e', '#ffd23f'], ['#3f8fe0', '#ffffff'], ['#9a55d8', '#ffc0e8'], ['#f0a020', '#e8432e'], ['#ff8a1f', '#ffe9c9'], ['#20b45a', '#dcffe4']]; // the last two: the players' own colors in the duel

export class SnowWorld extends PlayWorld {
  constructor(runWorld) {
    super(runWorld); // views: 'stage' (menus) | 'play' | 'end'
    const scene = this.scene, V = this.V = new THREE.MeshLambertMaterial({ vertexColors: true }), ball = this.ball = new THREE.SphereGeometry(1, 18, 12), cone = new THREE.ConeGeometry(1, 1, 10), tube = new THREE.CylinderGeometry(1, 1, 1, 18);
    scene.fog = new THREE.Fog('#cfe6fa', 14, 60); scene.add(skyDome('#5aa9ee', '#ffe6d2')); scene.add(new THREE.HemisphereLight('#f6faff', '#bccfee', 2.15)); const sun = new THREE.DirectionalLight('#ffe9c8', 1.5); sun.position.set(-0.9, 1, 0.5); scene.add(sun);
    this._field(V, ball, cone, tube); this._friends(V, ball, cone, tube); this._giant(V, ball, cone, tube);
    const snow = this.snow = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#5a6f92' }), small = new THREE.SphereGeometry(1, 12, 9), mesh = (n) => Array.from({ length: n }, () => { const m = new THREE.Mesh(small, snow); m.visible = false; scene.add(m); return m; });
    this.balls = mesh(8); this.back = mesh(5); this.held = mesh(2); this.left = [mesh(8), mesh(8)]; // in the air, coming at us, in the hand, waiting at our feet
    this.caps = [0, 1].map(() => { const m = merged([[ball, '#ffffff', [0, 0.06, 0], [0.2, 0.1, 0.2]], [ball, '#f2f8ff', [0.09, 0.1, 0.05], 0.08], [ball, '#ffffff', [-0.1, 0.09, -0.03], 0.07], [ball, '#ffffff', [0.16, -0.3, 0.06], [0.1, 0.06, 0.09]], [ball, '#ffffff', [-0.17, -0.31, 0.05], [0.1, 0.06, 0.09]]], snow, true); m.visible = false; scene.add(m); return m; });
    const ring = canvasTexture(128, (g) => { g.strokeStyle = '#ffffff'; g.lineWidth = 11; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.stroke(); g.lineWidth = 8; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.beginPath(); g.moveTo(64 + c(a) * 38, 64 + s(a) * 38); g.lineTo(64 + c(a) * 60, 64 + s(a) * 60); g.stroke(); } });
    this.aims = ['#ff8a1f', '#20c463'].map((col) => { const q = this.sprite(ring, 1, [0, -9, 0], { color: col, depthTest: false }); q.renderOrder = 6; return q; });
    const spot = canvasTexture(128, (g) => { g.fillStyle = 'rgba(255,90,60,0.28)'; g.strokeStyle = '#ff5a3c'; g.lineWidth = 10; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fill(); g.stroke(); });
    this.spots = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: spot, transparent: true, depthWrite: false })); m.renderOrder = 1; m.visible = false; scene.add(m); return m; });
    const fg = new THREE.BufferGeometry(), fp = []; for (let i = 0; i < 260; i++) fp.push(rand(-9, 9), rand(0, 7), rand(-14, 3)); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); this.flakes = new THREE.Points(fg, new THREE.PointsMaterial({ color: '#ffffff', size: 0.055, transparent: true, opacity: 0.85, depthWrite: false, fog: false })); this.flakes.frustumCulled = false; scene.add(this.flakes);
    this.sparks = new Sparks(scene, 140, 0.2); this.hand = [0, 0]; this._v = new THREE.Vector3(); this.reset();
  }
  _field(V, ball, cone, tube) {
    const scene = this.scene, P = [[tube, '#f4f9ff', [0, -0.25, -8], [30, 0.5, 26]]]; for (const [x, z, r, h, col] of [[-16, -26, 13, 5, '#dfecfb'], [15, -30, 15, 6.5, '#d3e4f8'], [0, -36, 20, 7.5, '#c9def5'], [-30, -30, 16, 8, '#cfe1f6'], [31, -26, 15, 7, '#d9e8f9']]) P.push([ball, col, [x, -0.6, z], [r, h, r * 0.7]]);
    for (const [x, z] of SPOTS) { const n = 5; for (let i = 0; i < n; i++) P.push([ball, i % 2 ? '#ffffff' : '#e9f3fe', [x + (i - 2) * 0.24, 0.2 + (i % 2) * 0.05, -z + 0.5 + Math.abs(i - 2) * -0.05], [0.24, 0.3, 0.2]]); for (const d of [-0.5, 0.5]) P.push([ball, '#ffffff', [x + d * 0.5, 0.45, -z + 0.48], [0.2, 0.13, 0.17]]); } // the walls
    for (const d of [-1, 1]) for (let i = 0; i < 4; i++) P.push([ball, '#ffffff', [d * (2.6 + i * 0.5), 0.02, 0.6 - i * 0.6], [0.8, 0.3, 0.6]]);
    P.push(...[0, 1, 2].map((i) => [ball, ['#eaf4ff', '#dcebfb', '#f6fbff'][i], [6.6, 0.1, -9.5], [1.9 - i * 0.02, 1.7, 1.7]]), [tube, '#7fa6cf', [5.75, 0.45, -8.0], [0.55, 0.25, 0.55], [Math.PI / 2, 0, 0.3]]); // an igloo
    scene.add(merged(P, V, true));
    const tree = [[tube, '#8a5a3a', [0, 0.3, 0], [0.13, 0.6, 0.13]], ...[0, 1, 2].flatMap((i) => [[cone, ['#2f7d63', '#379071', '#41a07c'][i], [0, 0.95 + i * 0.62, 0], [0.95 - i * 0.24, 1.05, 0.95 - i * 0.24]], [cone, '#ffffff', [0, 1.2 + i * 0.62, 0], [0.62 - i * 0.17, 0.62, 0.62 - i * 0.17]]])]; const one = merged(tree, V, true);
    const trees = new THREE.InstancedMesh(one.geometry, V, 34), o = new THREE.Object3D(); for (let i = 0; i < 34; i++) { const d = i % 2 ? 1 : -1, z = -5 - (i >> 1) * 1.5; o.position.set(d * (6.3 + (i % 5) * 1.5 + (i % 3)), 0, z); o.rotation.y = i; o.scale.setScalar(1 + (i % 4) * 0.28); o.updateMatrix(); trees.setMatrixAt(i, o.matrix); } trees.frustumCulled = false; scene.add(trees);
  }
  _friends(V, ball, cone, tube) {
    this.looks = HATS.map(([a, b], k) => merged([[ball, '#ffffff', [0, 0.3, 0], [0.34, 0.33, 0.31]], [ball, '#fbfdff', [0, 0.76, 0.02], [0.27, 0.26, 0.25]], [tube, a, [0, 0.55, 0.02], [0.235, 0.085, 0.235]], [ball, b, [0.16, 0.43, 0.22], [0.055, 0.12, 0.04], [0, 0, 0.2]],
      ...[-1, 1].flatMap((d) => [[ball, '#20305a', [d * 0.1, 0.82, 0.25], [0.036, 0.046, 0.03]], [ball, '#ffffff', [d * 0.1 + 0.012, 0.838, 0.277], 0.012], [ball, '#ffb3bd', [d * 0.165, 0.735, 0.21], [0.045, 0.03, 0.02]], [tube, '#8a5a3a', [d * 0.42, 0.5, 0.04], [0.022, 0.36, 0.022], [0, 0, -d * 1.0]], [ball, a, [d * 0.58, 0.6, 0.04], 0.075]]),
      [cone, '#ff8a2a', [0, 0.755, 0.36], [0.045, 0.2, 0.045], [Math.PI / 2, 0, 0]], [ball, '#20305a', [0, 0.665, 0.25], [0.055, 0.016, 0.02]],
      ...(k % 2 ? [[ball, a, [0, 0.93, 0], [0.26, 0.17, 0.25]], [tube, b, [0, 0.9, 0], [0.265, 0.07, 0.255]], [ball, b, [0, 1.12, 0], 0.075]] : [[tube, a, [0, 1.06, 0], [0.17, 0.26, 0.17]], [tube, a, [0, 0.945, 0], [0.28, 0.035, 0.28]], [tube, b, [0, 0.99, 0], [0.175, 0.06, 0.175]]])], V, true).geometry);
    this.friends = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(this.looks[0], V); m.visible = false; this.scene.add(m); return m; });
  }
  _giant(V, ball, cone, tube) {
    const G = this.giant = new THREE.Group(); G.visible = false; this.scene.add(G); const add = (parts) => { const m = merged(parts, V, true); G.add(m); return m; };
    this.gBody = add([[ball, '#ffffff', [0, 0.95, 0], [1.35, 1.1, 1.2]], [ball, '#fafdff', [0, 2.2, 0.03], [1.0, 0.85, 0.92]], ...[0, 1, 2].map((i) => [ball, '#33406e', [0, 1.3 + i * 0.42, 1.12 - i * 0.13], 0.085])]);
    this.gHead = new THREE.Group(); this.gHead.position.set(0, 3.3, 0.06); G.add(this.gHead); this.gHead.add(merged([[ball, '#ffffff', [0, 0, 0], [0.78, 0.72, 0.72]], ...[-1, 1].flatMap((d) => [[ball, '#20305a', [d * 0.27, 0.15, 0.645], [0.095, 0.12, 0.06]], [ball, '#ffffff', [d * 0.27 + 0.03, 0.2, 0.7], 0.032], [ball, '#ffb3bd', [d * 0.47, -0.1, 0.53], [0.13, 0.085, 0.05]]])], V, true));
    this.gMouth = merged([[ball, '#7a2a44', [0, 0, 0], [0.24, 0.13, 0.06]], [ball, '#ff8aa0', [0, -0.05, 0.035], [0.14, 0.06, 0.04]]], V, true); this.gMouth.position.set(0, -0.3, 0.62); this.gHead.add(this.gMouth);
    const part = (parts, to = G) => { const m = merged(parts, V, true); to.add(m); m.home = m.position.clone(); return m; };
    this.gParts = [ // what falls off, one after the other
      part([[tube, '#33406e', [0, 0.98, 0], [0.5, 0.75, 0.5]], [tube, '#33406e', [0, 0.62, 0], [0.82, 0.08, 0.82]], [tube, '#e8432e', [0, 0.74, 0], [0.515, 0.16, 0.515]]], this.gHead),
      part([[tube, '#e8432e', [0, 2.75, 0.04], [0.72, 0.22, 0.68]], [ball, '#e8432e', [0.42, 2.35, 0.82], [0.15, 0.4, 0.09], [0, 0, 0.15]], [ball, '#ffd23f', [0.46, 2.05, 0.84], [0.14, 0.07, 0.09]]]),
      part([[cone, '#ff8a2a', [0, -0.04, 1.0], [0.13, 0.7, 0.13], [Math.PI / 2, 0, 0]]], this.gHead),
    ];
    this.gArms = [-1, 1].map((d) => { const g = new THREE.Group(); g.position.set(d * 0.9, 2.35, 0); g.add(merged([[tube, '#8a5a3a', [d * 0.5, 0, 0], [0.055, 1.0, 0.055], [0, 0, Math.PI / 2]], [ball, '#3f8fe0', [d * 1.05, 0, 0], [0.2, 0.18, 0.16]], [ball, '#3f8fe0', [d * 1.0, 0.17, 0], [0.07, 0.1, 0.07]]], V, true)); G.add(g); return g; });
  }

  reset() {
    this.rules = null; this.at = null; this.put = [0, 0]; this.duckT = [0, 0]; this.off = [0, 0]; this.fallen = 0; this.heap = 0; for (const m of [...this.friends, ...this.balls, ...this.back, ...this.held, ...this.left.flat(), ...this.caps, ...this.aims, ...this.spots]) m.visible = false;
    this.gParts.forEach((m) => { m.position.copy(m.home); m.rotation.set(0, 0, 0); m.visible = true; m.v = null; }); this.giant.visible = false; this.giant.position.set(0, 0, -7.4);
  }
  x(i) { return this.crew[i]?.root.position.x ?? 0; }
  drop(k) { const m = this.gParts[k - 1]; if (m && !m.v) m.v = [rand(-1.4, 1.4) || 1, 3.2]; }
  puff(x, y, z, n = 14, speed = 2) { this.sparks.burst(x, y, z, n, speed, '#ffffff', 4); }

  update(dt, motions) {
    this.t += dt; const R = this.rules, play = this.view === 'play' && R, end = this.view === 'end', t = this.t; this.sparks.update(dt);
    const fp = this.flakes.geometry.attributes.position; for (let i = 0; i < fp.count; i++) { let y = fp.getY(i) - dt * (0.45 + (i % 5) * 0.09); if (y < 0) y += 7; fp.setY(i, y); fp.setX(i, fp.getX(i) + s(t + i) * dt * 0.12); } fp.needsUpdate = true;
    if (this.view === 'stage') this.standStage(dt, motions); else if (end) this.mirrorPlayers(dt, motions, { home: 0.8, cheer: true, z: -0.4 }); else this._players(dt, motions);
    this._big(dt, play, end);
    if (play) this._things(R); else for (const m of [...this.friends, ...this.balls, ...this.back, ...this.held, ...this.left.flat(), ...this.caps, ...this.aims, ...this.spots]) m.visible = false;
    const h = this.tallest, wide = this.pair ? 0.8 : 0; this.shoot(dt, end ? [s(t * 0.3) * 0.5, 1.6, 4.6, 0, 1.35, -3, 46] : [0, h * 0.95 + 1.05, 2.5 + h * 0.85 + wide, 0, 0.95 + h * 0.12, -4.2, 46]);
  }
  _players(dt, motions) { // seen from behind, throwing into the picture
    this.crew.forEach((p, i) => {
      const m = motions[i], live = !!m?.body, home = this.pair ? (i ? -HOME : HOME) : 0, mid = this.pair ? (i ? 0.32 : 0.68) : 0.5, to = live ? Math.max(-REACH, Math.min(REACH, (m.body.hipX - mid) * (this.pair ? 2.7 : 3.4))) : this.put[i]; this.off[i] += (to - this.off[i]) * ease(dt, 10); this.duckT[i] = Math.max(0, this.duckT[i] - dt); this.hand[i] = Math.max(0, this.hand[i] - dt * 3);
      p.animate({ dt, speed: 0, arc: 0, jumpHeight: 0, crouch: !live && this.duckT[i] > 0 ? 0.8 : 0, lane: 0, world: live ? m.world : null, lm: live ? m.lm : null, posing: true, kbPose: live ? null : this.hand[i] > 0 ? 'rest' : 'climbR', hit: 0, mood: 'run', boost: 0 });
      p.root.position.set(home + this.off[i], 0, 0); p.root.rotation.set(0, 0, 0); p.root.visible = p.shadow.visible = true; p.root.updateMatrixWorld(true);
    });
  }
  _big(dt, play, end) {
    const G = this.giant, g = play ? play.giant : null, on = (g && play.name === 'giant') || end, t = this.t; G.visible = !!on || this.heap > 0.02; if (!G.visible) return;
    if (play && g) { const up = clamp01(play.t / 1 + (play.intro > 0 ? (3.4 - play.intro) / 1.6 : 1)); G.position.set(g.x, (up - 1) * 4.6, -7.4); } else { G.position.x += (0 - G.position.x) * ease(dt, 2); G.position.y = 0; }
    this.heap += ((end ? 1 : 0) - this.heap) * ease(dt, end ? 2.5 : 10); const k = this.heap, laugh = end ? 1 : g?.hurt ?? 0, w = s(t * 2) * 0.03 + s(t * 34) * 0.025 * laugh;
    this.gBody.scale.set(1 + 0.35 * k, 1 - 0.62 * k, 1 + 0.2 * k); this.gHead.position.y = lerp(3.3, 1.55, k) + Math.abs(s(t * 9)) * 0.06 * laugh; this.gHead.rotation.z = w * 2 + (end ? s(t * 3) * 0.1 : 0); this.gMouth.scale.set(0.8 + laugh * 0.5, 0.6 + laugh * 0.9 + s(t * 14) * 0.25 * laugh, 1);
    this.gArms.forEach((a, i) => { const d = i ? 1 : -1; a.position.y = lerp(2.35, 0.9, k); a.rotation.z = d * (0.35 + s(t * 3 + i) * 0.22 + laugh * 0.5 + (end ? 0.3 : 0)); });
    for (const m of this.gParts) if (m.v && m.visible) { m.v[1] -= dt * 7; m.position.x += m.v[0] * dt; m.position.y += m.v[1] * dt; m.position.z += dt * 1.6; m.rotation.z += m.v[0] * dt * 2; if (m.position.y < -5) m.visible = false; }
  }
  _things(R) {
    const t = this.t;
    this.friends.forEach((m, k) => {
      const q = R.targets[k]; m.visible = !!q; if (!q) return; const up = Math.min(1, q.age / 0.3), gone = q.over ? clamp01(q.end / 0.6) : 0, hit = q.over === 'hit', geo = this.looks[q.who != null ? 4 + q.who : q.look]; if (m.geometry !== geo) m.geometry = geo;
      const pop = up + s(up * Math.PI) * 0.25; m.position.set(q.x + s(t * 2 + q.id) * 0.04, (pop - 1) * 0.95 - (q.over === 'down' ? gone * 1.1 : 0) + (hit ? s(gone * Math.PI) * 0.35 - gone * gone * 1.1 : 0) + Math.abs(s(t * 4 + q.id)) * 0.04, -q.z); m.rotation.set(hit ? -gone * 0.9 : 0, -q.x * 0.07 + (hit ? gone * 5 : 0), s(t * 3 + q.id) * 0.07); m.scale.setScalar((q.z > 7 ? 1.25 : 1.1) * (hit ? 1 + s(gone * Math.PI) * 0.2 : 1));
    });
    const place = (list, items, fn) => list.forEach((m, k) => { const q = items[k]; m.visible = !!q; if (q) fn(m, q); });
    place(this.balls, R.shots, (m, q) => { const k = clamp01(q.t / q.dur), big = q.to === R.giant, y1 = big ? 2.3 : 0.75, p = this.crew[q.who]; if (!q.from) { const b = p.b[`ha${'R'}`]; this._v.setFromMatrixPosition(b.matrixWorld); q.from = [this._v.x, Math.max(this._v.y, p.height * 0.7), this._v.z - 0.2]; } const x = q.to?.x ?? q.x; m.position.set(lerp(q.from[0], x, k), lerp(q.from[1], y1, k) + s(k * Math.PI) * 0.85, lerp(q.from[2], -q.z + 0.3, k)); m.scale.setScalar(0.12); });
    place(this.back, R.coming.filter((b) => b.over !== 'splat'), (m, b) => { const k = b.t / b.dur, y0 = b.big ? 2.4 : 0.9; m.position.set(lerp(b.from, b.x, k), lerp(y0, 0.95, k) + s(Math.min(1, k) * Math.PI) * 1.5 - Math.max(0, k - 1) * 3, lerp(-b.z, 0, k)); m.scale.setScalar(b.big ? 0.3 : 0.2); });
    place(this.spots, R.coming.filter((b) => !b.over), (m, b) => { const k = b.t / b.dur; m.position.set(b.x, 0.03, 0.05); m.scale.setScalar(1.05 + 0.1 * s(t * 14) + (1 - k) * 0.5); m.material.opacity = 0.35 + 0.6 * k; });
    R.players.forEach((p, i) => {
      const who = this.crew[i]; if (!who) return; const ring = this.aims[i], a = p.aim; ring.visible = !!a && R.intro <= 0; if (a) { const big = a === R.giant; ring.position.set(a.x, big ? 2.35 : 0.72, -(a.z ?? 7.4) + (big ? 1.4 : 0.6)); ring.scale.setScalar((big ? 1.9 : 1.25) + 0.08 * s(t * 8)); ring.material.rotation = t * 0.8; }
      this.left[i].forEach((m, k) => { m.visible = k < p.balls; m.position.set(this.x(i) + 0.48 + (k % 3) * 0.17 - (k > 2 ? 0 : 0.06), 0.08 + (k > 2 ? 0.12 : 0), 0.28 - (k > 2 ? 0.05 : 0)); m.scale.setScalar(0.09); });
      const held = this.held[i], hand = who.b.haR; this._v.setFromMatrixPosition(hand.matrixWorld); held.visible = p.balls > 0; held.position.set(this._v.x, this._v.y - 0.02, this._v.z); held.scale.setScalar(0.085);
      const cap = this.caps[i]; cap.visible = p.snowy > 0; if (p.snowy > 0) { this._v.setFromMatrixPosition(who.b.head.matrixWorld); cap.position.set(this._v.x, this._v.y + who.s.head * 1.75, this._v.z); cap.scale.setScalar(Math.min(1, p.snowy) * (who.s.head / 0.17)); }
    });
    for (let i = this.crew.length; i < 2; i++) { this.aims[i].visible = this.held[i].visible = this.caps[i].visible = false; for (const m of this.left[i]) m.visible = false; }
  }
}
