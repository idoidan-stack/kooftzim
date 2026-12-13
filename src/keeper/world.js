// The picture of the goalkeeper game: a little stadium in the evening sun. We stand in the goal,
// seen from behind; the octopus (or the other player) kicks from the spot, and the crowd jumps.
import * as THREE from '../../vendor/three/three.module.js';
import { PlayWorld, Sparks, canvasTexture, clamp01, ease, merged, rand, skyDome } from '../platform/play-world.js';
import { SIZE } from './rules.js';

const TAU = Math.PI * 2, s = Math.sin, c = Math.cos, lerp = (a, b, k) => a + (b - a) * k;
export const SPOT = -6.2, REACH = 1.2; // where the ball is kicked from, how far a keeper can move (m)
const POST = 2.05, BAR = 2.9, NET = 0.7; // the goal: half its width, its height, how deep
const CROWD = ['#ff6b5a', '#ffd23f', '#4fb6ff', '#8bdc65', '#ff9ad0', '#b48bff', '#ffa14a'];

export class KeeperWorld extends PlayWorld {
  constructor(runWorld) {
    super(runWorld); // views: 'stage' (menus) | 'play' | 'end'
    const scene = this.scene, V = this.V = new THREE.MeshLambertMaterial({ vertexColors: true }), ball = this.ball = new THREE.SphereGeometry(1, 18, 12), tube = this.tube = new THREE.CylinderGeometry(1, 1, 1, 14);
    scene.fog = new THREE.Fog('#bfe6ff', 22, 70); scene.add(skyDome('#3f9df0', '#fff0cf')); scene.add(new THREE.HemisphereLight('#ffffff', '#b9d8a8', 2.2)); const sun = new THREE.DirectionalLight('#ffe9c0', 1.5); sun.position.set(-0.8, 1, 0.6); scene.add(sun);
    this._pitch(V, ball, tube); this._goal(V, tube); this._octopus(V, ball, tube); this._balls(V, ball);
    const glove = (d) => { const m = merged([[ball, '#ffffff', [0, -0.045, 0], [0.062, 0.085, 0.07]], [ball, '#ff7a1f', [0, 0.03, 0], [0.056, 0.035, 0.06]], [ball, '#20c463', [d * 0.02, -0.06, 0.062], [0.03, 0.045, 0.03]], ...[-1, 0, 1].map((i) => [ball, '#f4f7ff', [0, -0.125, i * 0.036], [0.026, 0.045, 0.022]])], V, true); m.visible = false; m.matrixAutoUpdate = false; scene.add(m); return m; };
    this.gloves = [0, 1].map(() => [glove(1), glove(-1)]);
    const ring = canvasTexture(128, (g) => { g.fillStyle = 'rgba(255,255,255,0.22)'; g.strokeStyle = '#ffffff'; g.lineWidth = 11; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.fill(); g.stroke(); });
    this.rings = Array.from({ length: 5 }, () => { const q = this.sprite(ring, 1, [0, -9, 0], { depthTest: false }); q.renderOrder = 5; q.visible = false; return q; });
    this.sparks = new Sparks(scene, 130, 0.2); this._v = new THREE.Vector3(); this.reset();
  }
  _pitch(V, ball, tube) {
    const scene = this.scene, grass = canvasTexture(512, (g, n) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#58bd4c' : '#4bae43'; g.fillRect(0, i * n / 8, n, n / 8); } g.globalAlpha = 0.12; for (let i = 0; i < 1500; i++) { g.fillStyle = i % 2 ? '#2e8a33' : '#a5ec7a'; g.fillRect(rand(0, n), rand(0, n), 2, 5); } });
    grass.wrapS = grass.wrapT = THREE.RepeatWrapping; grass.repeat.set(4, 2); const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 34).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: grass })); floor.position.set(0, 0, -11); scene.add(floor);
    const lines = canvasTexture(1024, (g) => { g.strokeStyle = g.fillStyle = 'rgba(255,255,255,0.92)'; g.lineWidth = 8; g.strokeRect(90, 340, 844, 680); g.strokeRect(290, 700, 444, 320); g.beginPath(); g.arc(512, 478, 11, 0, 7); g.fill(); g.beginPath(); g.arc(512, 478, 190, Math.PI + 0.82, TAU - 0.82); g.stroke(); g.fillRect(0, 1012, 1024, 10); });
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 11.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: lines, transparent: true, depthWrite: false })); mark.position.set(0, 0.012, -5.65); mark.renderOrder = -1; scene.add(mark);
    const P = []; // the stands, boards and flags
    for (let k = 0; k < 4; k++) P.push([new THREE.BoxGeometry(1, 1, 1), ['#f2f5fb', '#dfe6f3'][k % 2], [0, 0.5 + k * 0.55, -15.5 - k * 1.25], [34, 1.1 + k * 1.1, 1.25]]);
    ['#ff7a1f', '#20a7c4', '#ffc92e', '#8a5be0', '#ff5f8a', '#33b863', '#2f7fe0', '#ff7a1f'].forEach((col, i) => P.push([new THREE.BoxGeometry(1, 1, 1), col, [-12.25 + i * 3.5, 0.42, -13.6], [3.4, 0.84, 0.16]]));
    for (const d of [-1, 1]) { P.push([tube, '#e9eef8', [d * 13, 4, -14.5], [0.16, 8, 0.16]], [new THREE.BoxGeometry(1, 1, 1), '#f7faff', [d * 13, 8.1, -14.4], [3, 1.5, 0.3]]); for (let i = 0; i < 6; i++) P.push([ball, '#fff6c9', [d * 13 - 0.95 + (i % 3) * 0.95, 7.75 + (i > 2 ? 0.7 : 0), -14.2], [0.33, 0.28, 0.12]]); for (const [z, h] of [[-9, 2.2], [-5, 2.6], [-12, 2]]) P.push([tube, '#8a5a3a', [d * (10 + (z % 3)), 0.6, z], [0.2, 1.2, 0.2]], [ball, '#3c9c45', [d * (10 + (z % 3)), h, z], [1.5, 1.4, 1.4]], [ball, '#4fb154', [d * (9.3 + (z % 3)), h - 0.5, z + 0.5], [0.9, 0.9, 0.9]]); }
    scene.add(merged(P, V, true));
    const lite = new THREE.SphereGeometry(1, 9, 6); // the crowd is far away
    const fan = merged([[lite, '#ffffff', [0, 0.36, 0], [0.34, 0.4, 0.3]], ...[-1, 1].flatMap((d) => [[lite, '#ffffff', [d * 0.12, 0.5, 0.24], [0.1, 0.12, 0.07]], [lite, '#1c2346', [d * 0.11, 0.5, 0.3], [0.045, 0.06, 0.03]], [lite, '#ffffff', [d * 0.38, 0.5, 0], [0.09, 0.2, 0.09], [0, 0, -d * 0.6]]]), [lite, '#7a2a44', [0, 0.3, 0.27], [0.1, 0.055, 0.03]]], V, true).geometry;
    this.fans = [0, 1, 2].map((g) => this.instanced(fan, V, 26, (o, i, col) => { const k = i * 3 + g, row = k % 4; o.position.set(-13.6 + ((k / 4) | 0) * 1.42 + (row % 2) * 0.6, 1.05 + row * 1.1, -15.4 - row * 1.25); o.scale.setScalar(1.12 + ((k * 7) % 5) * 0.07); col.set(CROWD[(k * 5 + row) % CROWD.length]); }));
  }
  _goal(V, tube) {
    const z0 = 0.2, G = this.goal = new THREE.Group(); this.scene.add(G); G.add(merged([[tube, '#ffffff', [-POST, BAR / 2, z0], [0.06, BAR + 0.1, 0.06]], [tube, '#ffffff', [POST, BAR / 2, z0], [0.06, BAR + 0.1, 0.06]], [tube, '#ffffff', [0, BAR, z0], [0.06, POST * 2, 0.06], [0, 0, Math.PI / 2]], ...[-1, 1].flatMap((d) => [[tube, '#c9d3e6', [d * POST, 0.03, z0 + NET / 2], [0.03, NET, 0.03], [Math.PI / 2, 0, 0]]])], V, true));
    const net = (pts, opacity) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity, depthWrite: false })); m.frustumCulled = false; G.add(m); return m; };
    const side = [], back = [], step = 0.2; for (const d of [-1, 1]) { for (let y = 0; y <= BAR + 0.01; y += step) side.push(d * POST, y, z0, d * POST, y, z0 + NET); for (let z = 0; z <= NET; z += step) side.push(d * POST, 0, z0 + z, d * POST, BAR, z0 + z); }
    for (let x = -POST; x <= POST + 0.01; x += 0.205) side.push(x, BAR, z0, x, BAR, z0 + NET); for (let z = 0; z <= NET; z += step) side.push(-POST, BAR, z0 + z, POST, BAR, z0 + z);
    const nx = 20, ny = 10, at = (i, j) => [-POST + i * POST * 2 / nx, j * BAR / ny, z0 + NET]; for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { if (i < nx) back.push(...at(i, j), ...at(i + 1, j)); if (j < ny) back.push(...at(i, j), ...at(i, j + 1)); }
    net(side, 0.55); this.net = net(back, 0.26); this.netHome = Float32Array.from(back); this.bulge = { x: 0, y: 1, k: 0 };
  }
  _octopus(V, ball, tube) { // an original little star: eight legs, eight socks, and nobody knows which one will kick
    const O = this.octo = new THREE.Group(); const low = new THREE.SphereGeometry(1, 12, 8); O.position.set(0, 0, SPOT - 1.1); O.scale.setScalar(1.2); this.scene.add(O); const skin = '#9b6bf0', dark = '#7d4fd6', socks = ['#ff7a1f', '#ffd23f', '#22b8c9', '#ff5f8a'];
    this.oHead = new THREE.Group(); this.oHead.position.y = 1.0; O.add(this.oHead);
    this.oHead.add(merged([[ball, skin, [0, 0.35, 0], [0.62, 0.66, 0.56]], [ball, skin, [0, -0.12, 0], [0.48, 0.32, 0.45]], [tube, '#ff5f3c', [0, 0.62, 0], [0.585, 0.13, 0.53]], [tube, '#ffffff', [0, 0.62, 0], [0.59, 0.04, 0.535]], ...[-1, 1].flatMap((d) => [[ball, '#ffffff', [d * 0.22, 0.3, 0.44], [0.17, 0.2, 0.12]], [ball, '#1c2346', [d * 0.2, 0.28, 0.54], [0.085, 0.11, 0.05]], [ball, '#ffffff', [d * 0.2 + 0.03, 0.33, 0.585], 0.028], [ball, '#ffa3c4', [d * 0.4, 0.1, 0.38], [0.1, 0.06, 0.05]], [ball, dark, [d * 0.3, 0.86, 0.3], [0.07, 0.05, 0.05]]]), [ball, dark, [0.1, 0.93, 0.2], [0.09, 0.05, 0.07]]], V, true));
    this.oMouth = merged([[ball, '#6a1f4a', [0, 0, 0], [0.15, 0.085, 0.05]], [ball, '#ff8aa0', [0, -0.03, 0.03], [0.09, 0.04, 0.03]]], V, true); this.oMouth.position.set(0, 0.02, 0.44); this.oHead.add(this.oMouth);
    this.oLegs = Array.from({ length: 8 }, (_, i) => { // the front four can kick
      const a = i < 4 ? -0.9 + i * 0.6 : Math.PI - 0.9 + (i - 4) * 0.6, L = new THREE.Group(), parts = []; for (let k = 0; k < 12; k++) { const u = k / 11; parts.push([low, k > 8 ? socks[i % 4] : i % 2 ? skin : '#a477f5', [0, -0.78 * s(u * 1.35), 0.2 + u * u * 0.42], [0.15 - u * 0.045, 0.14 - u * 0.02, 0.15 - u * 0.045]]); } parts.push([ball, '#ffffff', [0, -0.79, 0.7], [0.11, 0.08, 0.16]]);
      const m = merged(parts, V, true); L.add(m); L.position.set(s(a) * 0.2, 0.88, c(a) * 0.16); L.rotation.y = a; L.leg = m; O.add(L); return L;
    });
  }
  _balls(V, ball) {
    const G = {}, around = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)), ico = new THREE.IcosahedronGeometry(1, 0).attributes.position, dots = []; for (let i = 0; i < ico.count; i++) { const p = [ico.getX(i), ico.getY(i), ico.getZ(i)]; if (!dots.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 0.1)) dots.push(p); }
    const spotted = (base, spot) => merged([[ball, base, [0, 0, 0], 1], ...dots.map((p) => [ball, spot, p.map((v) => v * 0.79), 0.3])], V, true).geometry;
    G.ball = spotted('#ffffff', '#2b3358'); G.curve = spotted('#ff8ad0', '#ffffff'); G.gold = spotted('#ffd21f', '#ff9d00'); G.giant = merged(around(6, (i) => { const a = i * TAU / 6; return [ball, ['#ff5f5a', '#ffffff', '#ffd23f', '#ffffff', '#3fa8ff', '#ffffff'][i], [c(a) * 0.14, 0, s(a) * 0.14], [0.88, 0.97, 0.88]]; }), V, true).geometry;
    G.melon = merged([[ball, '#2f9e4f', [0, 0, 0], [1.12, 1, 1]], ...around(7, (i) => { const a = i * TAU / 7; return [ball, '#1c6e37', [0, c(a) * 0.13, s(a) * 0.13], [1.05, 0.9, 0.16], [a, 0, 0]]; })], V, true).geometry;
    this.looks = G; this.ballM = Array.from({ length: 7 }, () => { const m = new THREE.Mesh(G.ball, V); m.visible = false; this.scene.add(m); return m; });
    const sh = canvasTexture(64, (g) => { const r = g.createRadialGradient(32, 32, 3, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,0.45)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
    this.shade = [...this.ballM, 0].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: sh, transparent: true, depthWrite: false })); m.visible = false; this.scene.add(m); return m; });
    this.rest = new THREE.Mesh(G.ball, V); this.scene.add(this.rest);
  }

  reset() { this.rules = null; this.at = null; this.put = [0, 0]; this.off = [0, 0]; this.lift = [0.9, 0.9]; this.fun = 0; this.kickT = 9; this.leg = 0; this.parts = [null, null]; this.sad = 0; for (const m of [...this.ballM, ...this.rings, ...this.gloves.flat(), ...this.shade]) m.visible = false; }
  cheer(k = 1) { this.fun = Math.max(this.fun, k); }
  // where the player's hands, head, body and feet are in the goal (m); the hands come first
  body(i) {
    const p = this.crew[i], v = this._v, at = (b, dy = 0) => { v.setFromMatrixPosition(b.matrixWorld); return [v.x, v.y + dy]; }, b = p.b, head = at(b.head, p.s.head * 0.9);
    return { h: p.height, parts: [at(b.haL), at(b.haR), head, at(b.chest, p.s.torso * 0.5), at(b.chest), at(b.pelvis), at(b.faL), at(b.faR), at(b.shL), at(b.shR), at(b.ftL), at(b.ftR)] };
  }

  update(dt, motions) {
    this.t += dt; const R = this.rules, play = this.view === 'play' && R, end = this.view === 'end', t = this.t; this.sparks.update(dt); this.fun = Math.max(0, this.fun - dt * 0.7);
    this.fans.forEach((m, g) => { const k = end ? 1 : this.fun; m.position.y = Math.abs(s(t * (3 + k * 4) + g * 2.1)) * (0.05 + 0.45 * k); });
    if (!play) for (const p of this.crew) p.root.scale.setScalar(1);
    if (this.view === 'stage') this.standStage(dt, motions); else if (end) this.mirrorPlayers(dt, motions, { home: 0.85, cheer: true, z: -0.7 }); else this._players(dt, motions);
    const duel = play && play.kicker != null; this.goal.visible = this.view !== 'stage'; this._octo(dt, play, end, duel); this._net(dt); this._flying(dt, play, end);
    this.crew.forEach((p, i) => { const on = this.view !== 'stage' && !(duel && play.kicker === i); this.gloves[i].forEach((m, k) => { m.visible = on; if (!on) return; const b = p.b[k ? 'haR' : 'haL']; m.matrix.copy(b.matrixWorld); m.matrix.scale(this._v.setScalar(1.15 * (p.s.arm / 0.041))); }); }); if (!this.pair) for (const m of this.gloves[1]) m.visible = false;
    const h = this.tallest; this.shoot(dt, end ? [s(t * 0.3) * 0.4, 1.5, 3.4, 0, 1.15, -3, 46] : duel ? [0, h * 0.75 + 1.6, 3.8, 0, 0.6, -4.5, 46] : [0, h * 0.8 + 1.45, 3.75, 0, 0.65, -4.5, 46]);
  }
  _players(dt, motions) {
    const R = this.rules; this.crew.forEach((p, i) => {
      const m = motions[i], live = !!m?.body, kicks = R?.kicker === i, home = R?.home(i) ?? 0, mid = this.pair ? (i ? 0.32 : 0.68) : 0.5, reach = kicks ? 0.6 : REACH, to = live ? Math.max(-reach, Math.min(reach, (m.body.hipX - mid) * (this.pair ? 4.6 : 4))) : this.put[i]; this.off[i] += (to - this.off[i]) * ease(dt, 11);
      const kick = !live && kicks && this.kickT < 0.4; // without a camera the hands follow `lift`
      p.animate({ dt, speed: 0, arc: 0, jumpHeight: 0, crouch: !live && !kicks && this.lift[i] < 0.5 ? 0.7 : 0, lane: 0, world: live ? m.world : null, lm: live ? m.lm : null, posing: true, kbPose: live ? null : kick ? 'star' : kicks ? 'rest' : this.lift[i] > 0.75 ? 'star' : 'rest', hit: 0, mood: kicks ? 'mirror' : 'run', boost: 0 });
      p.root.position.set(home + this.off[i], 0, kicks ? SPOT - 0.75 : 0); p.root.rotation.set(0, 0, 0); p.root.scale.setScalar(kicks ? 1.6 : 1); p.root.visible = p.shadow.visible = true; p.root.updateMatrixWorld(true); // the kicker a little larger: far away
    });
  }
  leave() { for (const p of this.people) p.root.scale.setScalar(1); super.leave(); }
  _octo(dt, play, end, duel) {
    const O = this.octo, t = this.t; O.visible = this.view !== 'stage'; if (!O.visible) return; this.kickT += dt; const storm = play?.name === 'storm', wind = play && play.kicker == null && play.phase === 'wait' && !storm ? clamp01(play.p / 0.8) : 0, x = duel ? -3.5 : end ? -2.1 : storm ? s(t * 0.9) * 1.1 : 0, z = duel ? SPOT - 1.6 : end ? -2.6 : SPOT - 1.1; O.position.x += (x - O.position.x) * ease(dt, storm ? 5 : 3); O.position.z += (z - O.position.z) * ease(dt, 3);
    O.rotation.y = duel ? 0.5 : end ? 0.4 : 0; const happy = Math.max(this.fun, end ? 1 : 0), k = this.kickT < 0.45 && !duel ? s(this.kickT / 0.45 * Math.PI) : 0; O.position.y = Math.abs(s(t * 7)) * 0.18 * happy; this.oHead.position.y = 1.0 + s(t * 2.4) * 0.03 - wind * 0.12; this.oHead.rotation.set(-wind * 0.2 + k * 0.25, 0, s(t * 1.7) * 0.06 + s(t * 8) * 0.08 * happy); this.oHead.scale.set(1 + wind * 0.06, 1 - wind * 0.07, 1); this.oMouth.scale.set(0.8 + happy * 0.5, 0.7 + happy * 0.9 + k, 1);
    this.oLegs.forEach((L, i) => { const me = i === this.leg, w = s(t * 3 + i * 1.9) * 0.1; L.leg.rotation.x = me ? wind * 0.75 - k * 1.5 : w + (duel || end ? s(t * 6 + i) * 0.12 * happy : 0); L.leg.rotation.z = w * 0.7; }); // the leg goes back, then forward
  }
  _net(dt) {
    const b = this.bulge; if (b.k <= 0 && !b.was) return; b.k = Math.max(0, b.k - dt * 1.3); b.was = b.k > 0; const p = this.net.geometry.attributes.position, h = this.netHome, f = b.k * (1 + 0.25 * s(this.t * 22) * b.k); for (let i = 0; i < p.count; i++) { const dx = h[i * 3] - b.x, dy = h[i * 3 + 1] - b.y; p.setZ(i, h[i * 3 + 2] + 0.55 * f * Math.exp(-(dx * dx + dy * dy) * 3.2)); } p.needsUpdate = true;
  }
  // where a ball is now; it always arrives at its ring
  place(b, out) {
    const k = b.t / b.dur, f = b.from ?? [0, 0.16, SPOT]; if (!b.over) { const u = Math.min(1, k); out.set(lerp(f[0], b.x, k) + b.bend * s(u * Math.PI), lerp(f[1], b.y, k) + s(u * Math.PI) * (b.kind === 'giant' ? 0.7 : 0.45), lerp(f[2], -0.18, k)); return out; }
    const e = b.end; if (b.over === 'goal') { const g = Math.min(1, e / 0.16), drop = Math.max(0, e - 0.4); return out.set(b.x * 1.02, Math.max(b.r, b.y - drop * drop * 5), lerp(-0.05, 0.62, g) - Math.min(0.35, drop)); }
    if (b.over === 'catch' && e < 0.9) return out.set(b.x, b.y, -0.2); const q = b.over === 'catch' ? e - 0.9 : e, d = b.x >= (b.mid ?? 0) ? 1 : -1; return out.set(b.x + d * q * 2.1, Math.abs(b.y + q * 2.6 - q * q * 5) + b.r * 0.6, -0.2 - q * 5);
  }
  _flying(dt, play, end) {
    const t = this.t, list = play ? play.balls : [], v = this._v;
    this.ballM.forEach((m, i) => {
      const b = list[i], gone = b && b.kind === 'melon' && b.over; m.visible = !!b && !gone; this.shade[i].visible = !!b && !gone; if (!m.visible) return; if (m.geometry !== this.looks[b.kind]) m.geometry = this.looks[b.kind];
      this.place(b, v); m.position.copy(v); const pop = b.over === 'catch' ? 1 + 0.12 * s(Math.min(1, b.end / 0.25) * Math.PI) : 1; m.scale.setScalar(b.r * pop); if (b.over !== 'catch') { m.rotation.x += dt * 8; if (b.bend) m.rotation.y += dt * 12 * Math.sign(b.bend); } if (b.kind === 'gold' && !b.over && Math.random() < dt * 20) this.sparks.burst(v.x, v.y, v.z, 2, 0.5, '#ffe27a');
      const g = this.shade[i]; g.position.set(v.x, 0.02, v.z); g.scale.setScalar(b.r * 3.2 * (1 - Math.min(0.5, v.y * 0.2))); if (v.z > 0.1) g.visible = false;
    });
    this.rings.forEach((m, i) => { const b = list.filter((q) => !q.over && q.t / q.dur > q.ring)[i]; m.visible = !!b; if (!b) return; const k = clamp01(b.t / b.dur), R = b.r * 2.1; m.position.set(b.x, b.y, 0); m.scale.setScalar(R * (1.15 + (1 - k) * 1.9)); m.material.opacity = 0.35 + 0.65 * k; m.material.color.set(b.kind === 'gold' ? '#ffd21f' : k > 0.82 ? '#7dff8a' : '#ffffff'); });
    // the next ball waits on its spot
    const wait = play && play.next && (play.phase === 'ready' || play.phase === 'wait'), r = this.rest, g = this.shade.at(-1); r.visible = g.visible = !!wait || end; if (!r.visible) return; const kind = wait ? play.next : 'ball', size = SIZE[kind], in2 = wait && play.phase === 'ready' ? clamp01(play.p / 0.4) : 1; if (r.geometry !== this.looks[kind]) r.geometry = this.looks[kind]; r.scale.setScalar(size * (end ? 1.3 : 1)); if (end) { r.position.set(0.3, size + Math.abs(s(t * 4)) * 0.5, -1.9); r.rotation.x = t * 3; } else r.position.set(0, size + (1 - in2) * 1.6 + s(in2 * Math.PI) * 0.1, SPOT); g.position.set(r.position.x, 0.02, r.position.z); g.scale.setScalar(size * 3);
  }
  burstAt(b, color, n = 18) { this.place(b, this._v); this.sparks.burst(b.x, b.y, 0, n, 2.4, color, 4); }
  goalAt(b) { Object.assign(this.bulge, { x: b.x, y: b.y, k: 1, was: true }); }
}
