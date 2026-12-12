// The picture of the rescue team: a tree with a kitten, a small house that needs water, a forest
// path with low branches, and the way home with a basket. All the animals are made of simple balls.
import * as THREE from '../../vendor/three/three.module.js';
import { PlayWorld, Sparks, clamp01, ease, emojiTexture, glowTexture, merged, rand, skyDome } from '../platform/play-world.js';

const s = Math.sin, c = Math.cos, TAU = Math.PI * 2, lerp = (a, b, k) => a + (b - a) * k, soft = (k) => k * k * (3 - 2 * k), LONG = 17; // LONG: how far the forest path goes (m)
export const HOME = 1.2;
const KINDS = { cat: ['#ffb35c', '#fff1dc', '#e0863a'], dog: ['#c98f5a', '#fff1dc', '#8a5a34'], bear: ['#a8714a', '#f0cfa6', '#7d4f30'] };

function animal(V, kind) { // looks to +z, about 0.55 m tall
  const ball = new THREE.SphereGeometry(1, 16, 11), cone = new THREE.ConeGeometry(1, 1, 8), [a, b, d] = KINDS[kind], P = [[ball, a, [0, 0.17, 0], [0.16, 0.17, 0.15]], [ball, b, [0, 0.15, 0.07], [0.105, 0.125, 0.1]], [ball, a, [0, 0.41, 0.03], [0.18, 0.165, 0.16]], [ball, b, [0, 0.365, 0.15], [0.08, 0.055, 0.05]], [ball, '#4a2c30', [0, 0.39, 0.198], [0.024, 0.018, 0.014]]];
  for (const q of [-1, 1]) {
    P.push([ball, '#2b1d3a', [q * 0.068, 0.445, 0.172], [0.026, 0.034, 0.018]], [ball, '#ffffff', [q * 0.068 + 0.009, 0.457, 0.189], 0.009], [ball, '#ff9fae', [q * 0.118, 0.385, 0.135], [0.03, 0.02, 0.016]], [ball, a, [q * 0.09, 0.03, 0.09], [0.055, 0.04, 0.075]], [ball, a, [q * 0.15, 0.2, 0.06], [0.045, 0.085, 0.05], [0, 0, q * 0.5]]);
    if (kind === 'cat') P.push([cone, a, [q * 0.1, 0.585, 0.02], [0.062, 0.12, 0.045], [0, 0, -q * 0.25]], [cone, '#ffb3bd', [q * 0.1, 0.575, 0.045], [0.034, 0.075, 0.02], [0, 0, -q * 0.25]]);
    else if (kind === 'dog') P.push([ball, d, [q * 0.185, 0.4, 0.02], [0.048, 0.12, 0.07], [0, 0, q * 0.25]]); else P.push([ball, a, [q * 0.13, 0.555, 0.01], [0.062, 0.062, 0.035]], [ball, b, [q * 0.13, 0.553, 0.035], [0.036, 0.036, 0.02]]);
  }
  if (kind === 'cat') { for (const i of [-1, 0, 1]) P.push([ball, d, [i * 0.055, 0.565 - Math.abs(i) * 0.012, 0.06], [0.013, 0.02, 0.06]]); P.push([ball, a, [0.15, 0.22, -0.13], [0.035, 0.15, 0.035], [0, 0, -0.5]]); } else P.push([ball, kind === 'dog' ? d : a, [0.03, 0.2, -0.16], kind === 'dog' ? [0.03, 0.09, 0.03] : 0.045]);
  const g = new THREE.Group(); g.add(merged(P, V, true)); return g;
}

export class RescueWorld extends PlayWorld {
  constructor(runWorld) {
    super(runWorld); // views: 'stage' (menus) | 'play' | 'end'
    const scene = this.scene, V = this.V = new THREE.MeshLambertMaterial({ vertexColors: true }), ball = new THREE.SphereGeometry(1, 16, 11), cone = new THREE.ConeGeometry(1, 1, 10), tube = new THREE.CylinderGeometry(1, 1, 1, 16), box = new THREE.BoxGeometry(1, 1, 1); Object.assign(this, { ball, cone, tube, box });
    scene.fog = new THREE.Fog('#d5efff', 15, 55); scene.add(skyDome('#55b4f2', '#fff0d4')); scene.add(new THREE.HemisphereLight('#ffffff', '#a5cf8a', 2.0)); const sun = new THREE.DirectionalLight('#fff0cf', 1.5); sun.position.set(0.5, 1, 0.9); scene.add(sun);
    const P = [[tube, '#86cf62', [0, -0.25, -10], [34, 0.5, 34]]]; for (const [x, z, r, h, q] of [[-16, -28, 13, 6, '#6cb95c'], [15, -30, 15, 7.5, '#5fae5a'], [0, -38, 24, 8, '#7cc476'], [30, -24, 13, 6, '#74bf60'], [-31, -26, 14, 7, '#5fae5a']]) P.push([ball, q, [x, -0.7, z], [r, h, r * 0.7]]); for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) P.push([ball, '#ffffff', [-16 + i * 8 + k * 1.3, 8.5 + (i % 3) * 1.6 + (k === 1 ? 0.4 : 0), -30], [1.3, 0.75, 0.8]]); scene.add(merged(P, V, true));
    this.sets = {}; this._tree(); this._fire(); this._path(); this._car();
    this.kids = { cat: animal(V, 'cat'), dog: animal(V, 'dog'), bear: animal(V, 'bear') }; this.mom = animal(V, 'bear'); for (const a of [...Object.values(this.kids), this.mom]) { a.visible = false; scene.add(a); }
    this.tray = new THREE.Group(); this.tray.add(merged([[tube, '#c98a4b', [0, -0.02, 0], [0.3, 0.16, 0.2]], [tube, '#e3ab68', [0, 0.06, 0], [0.33, 0.045, 0.225]], [tube, '#fff1dc', [0, 0.07, 0], [0.28, 0.03, 0.18]], ...[-1, 1].map((q) => [ball, '#a86a34', [q * 0.34, 0.05, 0], [0.06, 0.035, 0.06]])], V, true)); this.tray.visible = false; scene.add(this.tray);
    this.hearts = Array.from({ length: 6 }, () => { const q = this.sprite(emojiTexture('❤️'), 0.28, [0, -9, 0]); q.visible = false; return q; }); this.sparks = new Sparks(scene, 130, 0.17); this._v = new THREE.Vector3(); this._w = new THREE.Vector3(); this.off = [0, 0]; this.reset();
  }
  set(name) { const g = new THREE.Group(); g.visible = false; this.scene.add(g); return (this.sets[name] = g); }
  _tree() {
    const { V, ball, tube, box } = this, g = this.set('tree'), P = [[tube, '#9a6a40', [-0.5, 1.8, -3.6], [0.32, 3.8, 0.32]], [tube, '#9a6a40', [0.35, 3.3, -3.5], [0.13, 1.9, 0.13], [0, 0, -1.35]], [tube, '#8a5c36', [-1.3, 2.9, -3.6], [0.12, 1.4, 0.12], [0, 0, 0.9]]];
    for (const [x, y, z, r, q] of [[-0.6, 4.5, -3.9, 1.15, '#5cb24c'], [-1.7, 3.9, -3.8, 0.85, '#4fa64a'], [0.5, 4.7, -4.1, 0.9, '#6cc04f'], [-0.6, 5.2, -4.0, 0.9, '#7acc58'], [-2.2, 3.3, -3.7, 0.5, '#6cc04f']]) P.push([ball, q, [x, y, z], [r, r * 0.8, r * 0.8]]); for (let i = 0; i < 6; i++) P.push([ball, '#ff5f5f', [-2 + i * 0.35, 3.7 + s(i * 2.3) * 0.6 + (i > 2 ? 0.6 : 0), -3.02 - (i % 2) * 0.15], 0.085]);
    P.push([tube, '#d8dee8', [1.25, 3.5, -3.45], [0.14, 0.07, 0.14], [Math.PI / 2, 0, 0]], [box, '#8fd46c', [0, 0.005, -3.6], [5, 0.03, 2.4]]); g.add(merged(P, V, true)); this.pulley = new THREE.Vector3(1.25, 3.62, -3.4);
    this.lift = new THREE.Group(); this.lift.add(merged([[tube, '#c98a4b', [0, 0.14, 0], [0.34, 0.28, 0.3]], [tube, '#e3ab68', [0, 0.28, 0], [0.37, 0.05, 0.33]], ...[-1, 1].map((q) => [tube, '#f4e3c0', [q * 0.17, 0.62, 0], [0.013, 0.78, 0.013], [0, 0, q * 0.45]])], V, true)); g.add(this.lift);
    const rope = () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 6).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: '#f4e3c0' })); g.add(m); return m; }; this.ropes = [rope(), rope(), rope()];
  }
  _fire() {
    const { V, ball, tube, box, cone } = this, g = this.set('fire'), P = [[box, '#ffe7bd', [0, 1.25, -5.6], [4.6, 2.5, 2]], [new THREE.CylinderGeometry(1, 1, 1, 3), '#e8604c', [0, 2.95, -5.6], [1.5, 5.0, 1.6], [0, 0, Math.PI / 2]], [box, '#a8683a', [0, 0.06, -4.55], [4.8, 0.12, 0.25]], [tube, '#8a5a34', [0, 2.95, -3.95], [0.46, 0.5, 0.46], [Math.PI / 2, 0, 0]], [tube, '#4a3a6a', [0, 2.95, -3.92], [0.39, 0.5, 0.39], [Math.PI / 2, 0, 0]]];
    for (let i = 0; i < 5; i++) P.push([box, '#ffffff', [-1.7 + i * 0.85, 1.25, -4.58], [0.5, 0.75, 0.05]], [box, '#8fd8ff', [-1.7 + i * 0.85, 1.25, -4.55], [0.4, 0.64, 0.05]]); for (const q of [-1, 1]) for (let i = 0; i < 3; i++) P.push([ball, ['#5cb24c', '#6cc04f', '#4fa64a'][i], [q * (2.7 + i * 0.4), 0.25, -4.7 + i * 0.2], [0.4, 0.42, 0.36]]); g.add(merged(P, V, true));
    const fire = emojiTexture('🔥'); this.glow = glowTexture([[0, 'rgba(255,190,80,0.75)'], [1, 'rgba(255,120,40,0)']]); this.fires = Array.from({ length: 5 }, () => { const w = this.sprite(this.glow, 1.5, [0, 0, 0]), q = this.sprite(fire, 0.95, [0, 0, 0]); q.renderOrder = 3; w.renderOrder = 2; q.warm = w; g.add(w, q); return q; });
    const water = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshLambertMaterial({ color: '#6fd0ff', emissive: '#1f6fa8' }), 26); water.frustumCulled = false; g.add(water); this.water = water; this.o = new THREE.Object3D();
    this.pump = new THREE.Group(); this.pump.add(merged([[tube, '#e8432e', [0, 0.32, 0], [0.24, 0.5, 0.24]], [tube, '#ffd23f', [0, 0.58, 0], [0.26, 0.05, 0.26]], [tube, '#d8dee8', [0, 0.68, 0], [0.06, 0.2, 0.06]], [box, '#3a3f5c', [0, 0.05, 0], [0.62, 0.1, 0.4]]], V, true)); this.lever = merged([[tube, '#d8dee8', [0, 0, 0], [0.028, 1.0, 0.028], [0, 0, Math.PI / 2]], ...[-1, 1].map((q) => [ball, '#3a3f5c', [q * 0.5, 0, 0], [0.085, 0.045, 0.045]])], V, true); this.lever.position.y = 0.8; this.pump.add(this.lever); g.add(this.pump);
    this.nozzle = merged([[tube, '#ffd23f', [0, 0, -0.14], [0.045, 0.34, 0.045], [Math.PI / 2, 0, 0]], [cone, '#e8432e', [0, 0, -0.3], [0.075, 0.14, 0.075], [Math.PI / 2, 0, 0]]], V, true); g.add(this.nozzle);
    this.hose = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ color: '#e8432e' })); this.hose.frustumCulled = false; g.add(this.hose);
    this.mark = this.sprite(emojiTexture('🎯'), 0.42, [0, 0, 0], { depthTest: false }); this.mark.renderOrder = 5; g.add(this.mark);
  }
  _path() {
    const { V, ball, tube, cone, box } = this, g = this.set('path'), P = [[box, '#e8cf9a', [0, 0.012, -LONG / 2], [3.4, 0.02, LONG * 3 + 20]]], N = 46;
    for (let i = 0; i < N; i++) { const q = i % 2 ? 1 : -1, z = 8 - i * (LONG * 2.6) / N * 1.15, x = q * (2.9 + (i % 5) * 0.75), k = 0.85 + (i % 4) * 0.18; if (i % 3) P.push([tube, '#8a5a3a', [x, 0.7 * k, z], [0.15, 1.5 * k, 0.15]], [ball, ['#5cb24c', '#4fa64a', '#78c85a'][i % 3], [x, 2.1 * k, z], [0.85 * k, 0.95 * k, 0.85 * k]], [ball, '#8ad468', [x - 0.2, 2.6 * k, z + 0.2], [0.5 * k, 0.5 * k, 0.5 * k]]); else P.push([tube, '#8a5a3a', [x, 0.3, z], [0.13, 0.7, 0.13]], [cone, '#3f9150', [x, 1.3 * k, z], [0.85 * k, 1.7 * k, 0.85 * k]], [cone, '#57ab64', [x, 2.2 * k, z], [0.6 * k, 1.2 * k, 0.6 * k]]); P.push([ball, ['#ff8fb0', '#ffd23f', '#ffffff', '#b79bff'][i % 4], [q * (1.95 + (i % 3) * 0.15), 0.08, z + 0.6], 0.07]); if (i % 4 === 0) P.push([ball, '#e8432e', [q * 2.1, 0.16, z], [0.15, 0.09, 0.15]], [tube, '#fff1dc', [q * 2.1, 0.07, z], [0.05, 0.14, 0.05]]); }
    this.walk = merged(P, V, true); g.add(this.walk); this.sets.home = g;
    this.logs = Array.from({ length: 3 }, () => { const m = merged([[tube, '#9a6a40', [0, 0, 0], [0.1, 4.6, 0.1], [0, 0, Math.PI / 2 + 0.05]], [tube, '#8a5c36', [-2.3, -0.4, 0], [0.16, 3.4, 0.16]], ...Array.from({ length: 9 }, (_, i) => [ball, ['#5cb24c', '#78c85a', '#4fa64a'][i % 3], [-2 + i * 0.5, (i % 2 ? 0.1 : -0.1), 0.06], [0.28, 0.12, 0.2]])], V, true); g.add(m); return m; });
  }
  _car() {
    const { V, ball, tube, box } = this, P = [[box, '#e8432e', [0, 0.72, 0], [2.3, 0.62, 0.95]], [box, '#e8432e', [0.72, 1.2, 0], [0.86, 0.5, 0.92]], [box, '#bfeaff', [0.8, 1.24, 0], [0.78, 0.32, 0.98]], [box, '#ffffff', [0, 0.62, 0], [2.34, 0.12, 0.99]], [tube, '#4f9dff', [0.62, 1.54, 0], [0.12, 0.16, 0.12]], [box, '#d8dee8', [-0.4, 1.22, 0], [1.5, 0.07, 0.12]], ...[-1, 1].map((q) => [box, '#d8dee8', [-0.4, 1.12, q * 0.3], [1.5, 0.06, 0.05]]), [ball, '#ffe27a', [1.17, 0.72, 0.28], [0.05, 0.1, 0.1]]];
    for (const x of [-0.7, 0.7]) for (const z of [-0.42, 0.42]) P.push([tube, '#2f3350', [x, 0.32, z], [0.31, 0.2, 0.31], [Math.PI / 2, 0, 0]], [tube, '#e6ebf5', [x, 0.32, z * 1.22], [0.14, 0.06, 0.14], [Math.PI / 2, 0, 0]]); this.car = merged(P, V); this.car.visible = false; this.scene.add(this.car);
  }

  reset() { this.rules = null; this.at = null; this.put = [0, 0]; this.duckT = [0, 0]; this.act = [0, 0]; this.off.fill(0); this.jet = 0; this.jetTo = [0, 1.2]; this.leverA = 0; this.leverV = 0; this.shown = 0; this.z = 0; this.hoseK = ''; for (const k in this.sets) this.sets[k].visible = false; for (const a of [...Object.values(this.kids), this.mom, this.tray, this.car, ...this.hearts]) a.visible = false; for (const k in this.kids) { this.kids[k].rotation.set(0, 0, 0); this.kids[k].scale.setScalar(1); } }
  flameAt(f) { return [f.x * (this.pair ? 1.55 : 1.14), 1.3, -4.35]; }
  pumpNow(f) { this.jet = 0.55; this.leverA = 1; const [x, y] = f ? this.flameAt(f) : [this.rules.aim * (this.pair ? 1.55 : 1.14), 0.7]; this.jetTo = [x, y]; }
  love(x, y, z) { this.heartT = this.t; this.heartAt = [x, y, z]; }
  hand(p, k, to) { return to.setFromMatrixPosition(p.b[k].matrixWorld); }

  update(dt, motions) {
    this.t += dt; const R = this.rules, play = this.view === 'play' && R && R.stage >= 0, end = this.view === 'end', t = this.t, name = play ? R.name : end ? 'end' : ''; this.sparks.update(dt);
    for (const a of [...Object.values(this.kids), this.mom, this.tray, this.car]) a.visible = false; for (const k in this.sets) this.sets[k].visible = false;
    if (play && this.sets[name]) this.sets[name].visible = true; this.hearts.forEach((q, i) => { const k = (t - (this.heartT ?? -9)) / 2 - i * 0.12; q.visible = (play || end) && k > 0 && k < 1; if (q.visible) { const [x, y, z] = this.heartAt; q.position.set(x + s(i * 2.1 + k * 3) * 0.45, y + k * 1.2, z + 0.2); q.material.opacity = 1 - k; } });
    const front = name === 'home' || (name === 'path' && false); if (this.view === 'stage') this.standStage(dt, motions); else if (end) this.mirrorPlayers(dt, motions, { home: 0.8, cheer: true, z: 0.1 }); else if (front) this.mirrorPlayers(dt, motions, { home: 0.8, reach: 0.2, gain: 0.5 }); else this._backs(dt, motions, name);
    if (name === 'tree') this._drawTree(dt, R); else if (name === 'fire') this._drawFire(dt, R); else if (name === 'path') this._drawPath(dt, R); else if (name === 'home') this._drawHome(dt, R); else if (end) this._drawEnd();
    const h = this.tallest, wide = this.pair ? 0.8 : 0, low = h * 0.95 + 0.95, back = 2.6 + h * 0.85 + wide, cut = this.cut !== name; this.cut = name; if (cut) this.at = null;
    this.shoot(dt, end ? [s(t * 0.3) * 0.5, 1.6, 4.9, 0, 1.15, -1, 46] : name === 'tree' ? [0, low, back + 0.5, 0, 1.75, -3.4, 47] : name === 'fire' ? [0, low, back, 0, 1.35, -4.2, 46] : name === 'home' ? [0, h * 0.8 + 0.5, 2.6 + h * 1.0 + wide, 0, h * 0.5 + 0.12, 0, 44] : [0, low, back, 0, 1.05, -3, 46]);
  }
  _backs(dt, motions, name) { // seen from behind, working into the picture
    this.crew.forEach((p, i) => {
      const m = motions[i], live = !!m?.body, home = this.pair ? (i ? -HOME : HOME) * (name === 'tree' ? 1.25 : 1) : name === 'tree' ? -0.9 : 0, mid = this.pair ? (i ? 0.32 : 0.68) : 0.5, walk = name === 'path', to = live ? Math.max(-0.75, Math.min(0.75, (m.body.hipX - mid) * 2.4)) * (walk ? 0.5 : 1) : this.put[i]; this.off[i] += (to - this.off[i]) * ease(dt, 9); this.duckT[i] = Math.max(0, this.duckT[i] - dt); this.act[i] = Math.max(0, this.act[i] - dt * 3);
      p.animate({ dt, speed: 0, arc: 0, jumpHeight: 0, crouch: !live && this.duckT[i] > 0 ? 0.9 : 0, lane: 0, world: live ? m.world : null, lm: live ? m.lm : null, posing: true, kbPose: live ? null : walk ? 'rest' : this.act[i] > 0.4 ? 'climbL' : 'climbR', hit: 0, mood: 'run', boost: 0 });
      p.root.position.set(home + this.off[i], 0, 0); p.root.rotation.set(0, 0, 0); p.root.visible = p.shadow.visible = true; p.root.updateMatrixWorld(true);
    });
  }
  _carIn(R, x) { const k = R.stage && R.phase !== 'intro' ? 1 : R.phase === 'intro' ? soft(clamp01(R.t / 1.8)) : 1; this.car.visible = true; this.car.position.set(lerp(x < 0 ? 9 : -9, x, k), Math.abs(s(this.t * 16)) * 0.03 * (1 - k), -3.1); this.car.rotation.y = x < 0 ? Math.PI : 0; }
  _line(m, a, b) { const l = a.distanceTo(b); m.position.copy(a); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(UP, this._w2.copy(b).sub(a).divideScalar(l || 1)); }
  _w2 = new THREE.Vector3(); _a = new THREE.Vector3(); _b = new THREE.Vector3();
  _drawTree(dt, R) {
    this._carIn(R, -3.3); const happy = R.phase === 'happy', t = this.t, down = happy ? soft(clamp01((R.t - 1) / 1.8)) : 0; this.shown += ((happy ? 1 : R.part) - this.shown) * ease(dt, 7); if (R.phase === 'intro') this.shown = 0;
    const y = lerp(0.1, 2.35, this.shown) * (1 - down) + 0.1 * down, cat = this.kids.cat, hop = happy ? clamp01(R.t / 0.8) : 0; this.lift.position.set(1.25, y, -3.2); this.lift.rotation.z = s(t * 2.2) * 0.04; cat.visible = true; cat.scale.setScalar(1.25); cat.position.set(lerp(0.45, 1.25, hop), lerp(3.42, y + 0.14, hop) + s(hop * Math.PI) * 0.5, lerp(-3.35, -3.2, hop)); cat.rotation.set(0, s(t * 1.5) * 0.25, s(t * (happy ? 9 : 4)) * 0.06);
    this._a.copy(this.pulley); this._a.y = Math.max(this._a.y, y + 1.0); this._b.set(1.25, y + 0.95, -3.2); this._line(this.ropes[2], this._b, this._a);
    this.ropes.slice(0, 2).forEach((m, i) => { const p = this.crew[i]; m.visible = !!p; if (!p) return; const L = this.hand(p, 'haL', this._v), r = this.hand(p, 'haR', this._w); this._line(m, L.y > r.y ? L : r, this._a); });
  }
  _drawFire(dt, R) {
    this._carIn(R, 3.4); const t = this.t, dog = this.kids.dog, happy = R.phase === 'happy', A = this.crew[R.aimer], P = this.crew[R.pumper], k = this.pair ? 1.55 : 1.14, k2 = happy ? soft(clamp01(R.t / 1.2)) : 0; dog.visible = true; dog.scale.setScalar(1.2); dog.position.set(this.pair ? 0 : -0.95 * k2, lerp(2.62, 0, k2) + s(k2 * Math.PI) * 0.6 + (happy && k2 === 1 ? Math.abs(s(t * 7)) * 0.15 : 0), lerp(-3.6, -2.6, k2)); dog.rotation.set(0, s(t * 2) * 0.2, s(t * 5) * 0.06);
    this.fires.forEach((q, i) => { const f = R.flames[i], on = !!f && f.left > 0; q.visible = q.warm.visible = on; if (!on) return; const [x, y, z] = this.flameAt(f), z0 = (0.55 + f.left * 0.6) * (1 + 0.08 * s(t * 11 + i * 2)); q.position.set(x, y + z0 * 0.25, z); q.scale.set(z0 * (1 + 0.06 * s(t * 17 + i)), z0, 1); q.warm.position.set(x, y + 0.1, z - 0.05); q.warm.scale.setScalar(z0 * 1.7); });
    this.mark.visible = R.phase === 'go'; const aim = R.target ? this.flameAt(R.target)[0] : R.aim * k; this.markX = (this.markX ?? 0) + (aim - (this.markX ?? 0)) * ease(dt, 12); this.mark.position.set(this.markX, 0.72, -4.1);
    this.pump.position.set(P.root.position.x + (this.pair ? 0 : 0.95), 0, -0.75); const v = R.phase === 'go' ? this.leverA : 0; this.leverA = Math.max(0, this.leverA - dt * 2.6); this.lever.rotation.z = s(v * Math.PI) * 0.4 + 0.1;
    const H = this.hand(A, 'haR', this._v); this.nozzle.position.copy(H).add(this._w.set(0, 0.02, -0.08)); this.nozzle.rotation.set(0.18, -(this.markX - H.x) * 0.2, 0);
    const key = `${H.x.toFixed(1)} ${H.y.toFixed(1)} ${this.pump.position.x.toFixed(1)}`; if (key !== this.hoseK) { this.hoseK = key; const px = this.pump.position.x; this.hose.geometry.dispose(); this.hose.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(px, 0.35, -0.95), new THREE.Vector3(lerp(px, H.x, 0.35), 0.05, -1.15), new THREE.Vector3(lerp(px, H.x, 0.75) + 0.1, 0.1, -0.9), new THREE.Vector3(H.x, H.y, H.z - 0.06)]), 18, 0.035, 6); }
    this.jet = Math.max(0, this.jet - dt); const o = this.o, n = this.water.count, on = this.jet > 0; this.water.visible = on; if (on) { const [x, y] = this.jetTo, a = this.nozzle.position; for (let i = 0; i < n; i++) { const q = ((i / n) + t * 2.4) % 1, edge = clamp01((0.55 - this.jet) * 5 - q + 0.2) > 0 ? 1 : 0; o.position.set(lerp(a.x, x, q) + s(i * 7) * 0.05, lerp(a.y, y, q) + s(q * Math.PI) * 0.55 + c(i * 5) * 0.05, lerp(a.z - 0.3, -4.3, q)); o.scale.setScalar((0.045 + 0.05 * q) * edge); o.updateMatrix(); this.water.setMatrixAt(i, o.matrix); } this.water.instanceMatrix.needsUpdate = true; }
  }
  _drawPath(dt, R) {
    const t = this.t, cub = this.kids.bear, want = R.part * LONG; if (R.phase === 'intro') this.z = 0; this.z += (want - this.z) * ease(dt, 5); this.walk.position.z = this.z % 100;
    this.logs.forEach((m, i) => { const b = R.branches[i]; m.visible = !!b; if (!b) return; const low = this.tallest * 0.78 + 0.1, self = b.over && !b.under.some(Boolean); m.lift = (b === R.branches[i] && self ? Math.min(1.3, (m.lift ?? 0) + dt * 2) : 0); m.position.set(0, low + m.lift, this.z - b.at * LONG - 0.95); m.rotation.z = s(t * 1.6 + i) * 0.012; });
    const happy = R.phase === 'happy', k = happy ? soft(clamp01(R.t / 1)) : 0; cub.visible = true; cub.scale.setScalar(1.5); cub.position.set(this.pair ? 0 : 0.85, (happy ? Math.abs(s(t * 7)) * 0.2 : 0), this.z - LONG - 1.9 + k * 0.4); cub.rotation.set(0, s(t * 1.8) * 0.2, s(t * (happy ? 8 : 3)) * 0.07);
  }
  _drawHome(dt, R) { // now seen from the front: the basket is in the hands
    const t = this.t, cub = this.kids.bear, happy = R.phase === 'happy', k = happy ? soft(clamp01((R.t - 0.3) / 1.4)) : 0, want = R.part * LONG; if (R.phase === 'intro') this.z = 0; this.z += (want - this.z) * ease(dt, 5); this.walk.position.z = 12 - this.z; for (const m of this.logs) m.visible = false;
    const pts = this.crew.map((p) => { const a = this.hand(p, 'haL', new THREE.Vector3()), b = this.hand(p, 'haR', new THREE.Vector3()); return a.x < b.x ? [a, b] : [b, a]; }), tray = this.tray; tray.visible = true; let x, y, z, tilt;
    if (this.pair) { const [p, q] = pts, m1 = p[0].clone().add(p[1]).multiplyScalar(0.5), m2 = q[0].clone().add(q[1]).multiplyScalar(0.5); x = (m1.x + m2.x) / 2; y = Math.max(0.5, (m1.y + m2.y) / 2); z = 0.42; tilt = -Math.max(-0.6, Math.min(0.6, R.tilt * -0.7)); }
    else { const [a, b] = pts[0]; x = (a.x + b.x) / 2; y = Math.max(0.5, (a.y + b.y) / 2); z = Math.max(a.z, b.z, 0.3) + 0.1; tilt = Math.max(-0.6, Math.min(0.6, Math.atan2(b.y - a.y, Math.max(0.25, b.x - a.x)))); }
    tray.position.lerp(this._v.set(x, y, z), this.trayOn === R ? ease(dt, 14) : 1); this.trayOn = R; tray.rotation.z += (tilt + s(t * 13) * 0.05 * R.wobble - tray.rotation.z) * ease(dt, 12); tray.scale.setScalar(this.pair ? 1.35 : 1.1);
    const T = tray.position, big = this.pair ? 1.0 : 0.72, gx = this.pair ? 0 : 1.15, gz = 0.95; cub.visible = true; cub.scale.setScalar(lerp(big, 1, k)); cub.position.set(lerp(T.x - s(tray.rotation.z) * 0.1, gx - 0.28, k), lerp(T.y + 0.06, 0, k) + s(k * Math.PI) * 0.5 + (happy && k === 1 ? Math.abs(s(t * 8)) * 0.1 : 0), lerp(T.z, gz + 0.12, k)); cub.rotation.set(0, s(t * 2) * 0.12, tray.rotation.z * (1 - k) + s(t * (6 + R.wobble * 14)) * (0.03 + R.wobble * 0.12));
    const near = Math.max(soft(clamp01((R.part - 0.8) / 0.2)), happy ? 1 : 0); this.mom.visible = near > 0; this.mom.scale.setScalar(2.2); this.mom.position.set(lerp(4.4, gx + 0.35, near), Math.abs(s(t * (near < 1 ? 7 : 3))) * 0.06, this.pair ? -0.35 : 0.55); this.mom.rotation.set(0, lerp(-0.9, -0.3, near), s(t * 4) * 0.04);
  }
  _drawEnd() { const t = this.t, K = this.kids; this.car.visible = true; this.car.position.set(0, 0, -2.6); this.car.rotation.y = 0; [[K.cat, -2.0, -0.6, 1.5], [K.dog, 2.0, -0.6, 1.5], [K.bear, this.pair ? 0 : 0.95, 0.3, 1.1], [this.mom, 2.9, -1.6, 2.3]].forEach(([a, x, z, k], i) => { a.visible = true; a.scale.setScalar(k); a.position.set(x, Math.abs(s(t * 5 + i * 0.8)) * 0.16, z); a.rotation.set(0, -x * 0.12, s(t * 5 + i) * 0.09); }); }
}
const UP = new THREE.Vector3(0, 1, 0);
