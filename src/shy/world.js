// The picture of the shy friend: a quiet forest just after sunset, a big rock, and somebody with
// huge ears behind it. The forest lights its lanterns one by one as he gets less shy.
import * as THREE from '../../vendor/three/three.module.js';
import { PlayWorld, Sparks, clamp01, ease, emojiTexture, glowTexture, merged, rand, skyDome } from '../platform/play-world.js';
import { FRIENDS, Friend } from './friend.js';

const s = Math.sin, c = Math.cos, lerp = (a, b, k) => a + (b - a) * k, soft = (k) => k * k * (3 - 2 * k), ROCK = -4.7, FAR = 0.1, NEAR = -1.75, LAMPS = 16, STONES = 9, RUN = 1.1;

export class ShyWorld extends PlayWorld {
  constructor(runWorld) {
    super(runWorld); // views: 'stage' (menus) | 'play' | 'end'
    const scene = this.scene, V = this.V = new THREE.MeshLambertMaterial({ vertexColors: true }), ball = new THREE.SphereGeometry(1, 16, 11), low = new THREE.IcosahedronGeometry(1, 1), cone = new THREE.ConeGeometry(1, 1, 9), tube = new THREE.CylinderGeometry(1, 1, 1, 12), bell = new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2);
    scene.fog = new THREE.Fog('#8a6aa6', 9, 34); scene.add(skyDome('#37357f', '#ffb08a')); this.light = new THREE.HemisphereLight('#f4dcff', '#6f7a9c', 2.1); scene.add(this.light); const sun = new THREE.DirectionalLight('#ffd0a0', 1.55); sun.position.set(-0.7, 0.9, 0.9); scene.add(sun); this.sun = sun;
    const P = [[tube, '#5f8a78', [0, -0.25, -6], [30, 0.5, 26]]]; for (const [x, z, r, h, q] of [[-13, -24, 11, 6, '#6a5c9c'], [13, -26, 13, 7, '#5f5394'], [0, -31, 18, 7, '#7765a8']]) P.push([ball, q, [x, -0.6, z], [r, h, r * 0.6]]);
    for (let i = 0; i < 18; i++) { // round trees on both sides, the near ones frame the picture
      const d = i % 2 ? 1 : -1, z = -3.4 - Math.floor(i / 2) * 1.35, x = d * (3.7 + (i % 4) * 0.75 + (i % 3) * 0.5 + i * 0.06), h = 1.5 + (i % 5) * 0.28, q = ['#3f7f78', '#4b8f7f', '#57708f', '#6a6aa0'][(i * 3) % 4]; P.push([tube, '#6b4a5c', [x, h * 0.55, z], [0.14, h * 1.15, 0.14]], [ball, q, [x, h * 1.45, z], [0.95, 1.05, 0.95]], [ball, q, [x - d * 0.5, h * 1.15, z + 0.3], [0.62, 0.6, 0.6]], [ball, '#7fb39a', [x - d * 0.25, h * 1.8, z + 0.35], [0.5, 0.42, 0.45]]);
    }
    for (let i = 0; i < 26; i++) { const d = i % 2 ? 1 : -1, x = d * (1.75 + ((i * 7) % 11) * 0.32), z = -6.6 + ((i * 5) % 13) * 0.5; for (let k = -1; k < 2; k++) P.push([cone, ['#79ab85', '#6b9c80'][i % 2], [x + k * 0.06, 0.13, z], [0.03, 0.3, 0.03], [0, 0, -k * 0.35]]); }
    scene.add(merged(P, V, true));
    const R = this.rock = merged([[low, '#8f8aa8', [0, 0.42, 0], [1.0, 0.6, 0.52]], [low, '#827d9e', [-0.72, 0.28, 0.1], [0.5, 0.38, 0.42], [0, 0.6, 0]], [low, '#9b96b3', [0.68, 0.24, 0.16], [0.42, 0.34, 0.38], [0, 1.1, 0]]], V); const moss = merged([[ball, '#7fb37c', [-0.2, 0.93, 0.02], [0.5, 0.1, 0.33]], [ball, '#8fc487', [0.28, 0.9, 0.1], [0.3, 0.09, 0.24]], [ball, '#7fb37c', [-0.74, 0.6, 0.16], [0.28, 0.08, 0.24]]], V, true); this.place = new THREE.Group(); this.place.add(R, moss); scene.add(this.place);
    // the lanterns: flowers with a sleeping light in them
    const stems = []; this.lampAt = Array.from({ length: LAMPS }, (_, i) => { const d = i % 2 ? 1 : -1, k = Math.floor(i / 2), p = [d * (1.75 + (k * 0.83 % 1.9)), 0.42 + (i * 0.37 % 0.5), -2.3 - k * 0.62]; stems.push([tube, '#4d8a72', [p[0], p[1] / 2, p[2]], [0.022, p[1], 0.022]], [cone, '#5fa083', [p[0] + 0.09, 0.14, p[2]], [0.05, 0.26, 0.03], [0, 0, -0.6]]); return p; }); scene.add(merged(stems, V, true));
    this.lamps = this.instanced(bell, new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.12 }), LAMPS, (o, i) => { o.position.set(...this.lampAt[i]); o.scale.set(0.17, 0.2, 0.17); }); const warm = glowTexture([[0, 'rgba(255,226,150,0.85)'], [0.4, 'rgba(255,190,110,0.3)'], [1, 'rgba(255,170,90,0)']]); this.glows = this.lampAt.map((p) => this.sprite(warm, 1, [p[0], p[1] + 0.02, p[2] + 0.06])); this.lit = new Array(LAMPS).fill(0);
    this.stones = this.instanced(low, new THREE.MeshLambertMaterial({}), STONES, (o) => { o.scale.setScalar(0.1); }); this.col = new THREE.Color(); this.obj = new THREE.Object3D();
    const g = new THREE.BufferGeometry(); this.home = Array.from({ length: 46 }, () => [rand(-4.5, 4.5), rand(0.5, 3.4), rand(-8, -2.2), rand(0, 6)]); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(46 * 3).fill(-99), 3)); this.flies = new THREE.Points(g, new THREE.PointsMaterial({ map: warm, size: 0.34, transparent: true, depthWrite: false, fog: false })); this.flies.frustumCulled = false; this.flies.renderOrder = 6; scene.add(this.flies);
    this.friends = FRIENDS.map((_, i) => { const f = new Friend(i, V); f.root.visible = false; scene.add(f.root); return f; }); this.shade = this.friends.map(() => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#23304a', transparent: true, opacity: 0.28, depthWrite: false })); m.position.y = 0.012; scene.add(m); return m; });
    this.stumps = [0, 1].map(() => { const m = merged([[tube, '#7a5566', [0, 0.38, 0], [0.42, 0.78, 0.42]], [tube, '#e0b98c', [0, 0.78, 0], [0.4, 0.03, 0.4]], [tube, '#c99a70', [0, 0.785, 0], [0.22, 0.03, 0.22]]], V, true); m.visible = false; scene.add(m); return m; });
    this.hearts = Array.from({ length: 7 }, () => { const q = this.sprite(emojiTexture('❤️'), 0.26, [0, -9, 0]); q.visible = false; return q; }); this.sparks = new Sparks(scene, 170, 0.17); this.off = [0, 0]; this.reset();
  }
  reset() { this.rules = null; this.who = 0; this.old = []; this.p = [0, 0, 0]; this.walk = 0; this.at = null; this.joy = 0; this.heartT = -9; this.put = [null, null]; this.copy = null; this.off.fill(0); this.trust = 0; this.hugK = 0; this.fresh = true; this.lit?.fill(0); }
  get friend() { return this.friends[this.who]; }
  get spot() { return this.pair ? 0 : 0.35; } // where he lives: the middle, or beside one player
  good() { this.joy = 1; const p = this.friend.root.position; this.sparks.burst(p.x, Math.max(0.9, p.y + 1.3), p.z + 0.4, 14, 1.7, '#ffe27a', 1.4); }
  love() { this.heartT = this.t; }

  // what he shows now → his mood and where he wants to be
  _mood(R) {
    const t = this.t, k = R.kind, hide = R.phase === 'hide', gap = R.phase === 'gap', x = this.spot, out = R.out, at = out === 2 ? [x, 0, ROCK + 1.15] : out === 1 ? [x + 1.2, 0, ROCK - 0.15] : [x, -0.06, ROCK - 0.72], beat = s(t * 7);
    let m = { ears: 0.8, smile: 0.35, glow: 0.25 + R.trust * 0.5 };
    if (hide) { at[0] = x; at[1] = -0.52; at[2] = ROCK - 0.75; m = { ears: 0.75, tremble: 1, shut: 0.9, smile: 0, glow: 0.05 }; }
    else if (gap) { m.smile = 0.8; m.ears = 0.95; m.glow += 0.2; if (out === 0) at[1] = 0; }
    else if (k === 'come') { m = { ears: 1.06 + s(t * 3.4) * 0.05, wide: 0.6, smile: 0.5, lookX: -0.25 + s(t * 0.9) * 0.3, glow: 0.75, armR: 0.5 }; if (!out) at[1] = 0.14; }
    else if (k === 'wait') { m = { ears: -0.02, small: 0.7, tremble: 0.55 * (1 - R.part), lookY: -0.35, lookX: 0.35, smile: 0, brow: 1, glow: 0.04, armL: -0.35, armR: -0.35, wide: 0.5 }; if (!out) at[1] = 0.54; }
    else if (k === 'low') { const q = 0.5 + 0.5 * s(t * 2.6); m = { ears: 0.5, small: 0.35 + q * 0.65, lookY: 1, wide: 1, brow: 0.5, smile: 0.2, glow: 0.35, armL: 0.9 - q * 0.6, armR: 0.9 - q * 0.6 }; if (!out) at[1] = 0.34 + q * 0.2; }
    else if (k === 'wave') m = { ears: 0.95, armR: 2.55 + beat * 0.35, tilt: 0.12, smile: 0.9, glow: 0.7 };
    else if (k === 'up') { const q = soft(0.5 + 0.5 * s(t * 2.4)); m = { ears: 0.9 + q * 0.2, armL: 0.3 + q * 2.5, armR: 0.3 + q * 2.5, lookY: q * 0.5, smile: 1, glow: 0.7 }; }
    else if (k === 'sway') m = { ears: 0.9, lean: s(t * 2.7) * 0.28, armL: 0.9, armR: 0.9, smile: 1, glow: 0.7 };
    else if (k === 'shake') m = { ears: 0.95, armL: 1.5 + s(t * 15) * 0.4, armR: 1.5 - s(t * 15) * 0.4, smile: 1, wide: 0.3, glow: 0.7 };
    else if (k === 'mirror') { const q = this.copy; m = { ears: 0.95, smile: 1, wide: 0.5, glow: 0.8, ...(q ?? {}) }; }
    else if (k === 'open') m = { ears: 1.1, armL: 1.65 + s(t * 3) * 0.08, armR: 1.65 + s(t * 3) * 0.08, smile: 1, wide: 0.4, lookY: 0.3, glow: 1 };
    else if (k === 'hug') { const k2 = clamp01(R.t / RUN); m = { ears: 0.95 + 0.1 * s(t * 5), armL: 1.35, armR: this.pair || k2 < 1 ? 1.35 : 0.5, smile: 1, shut: k2 === 1 ? 1 : 0, lean: k2 === 1 ? (this.pair ? s(t * 1.6) * 0.07 : 0.1 + s(t * 1.6) * 0.04) : 0, tilt: k2 === 1 ? (this.pair ? s(t * 1.6) * 0.1 : 0.2) : 0, glow: 1 }; }
    return [m, at];
  }
  update(dt, motions) {
    this.t += dt; const t = this.t, R = this.rules, play = this.view === 'play' && R, end = this.view === 'end', F = this.friend, hug = play && R.kind === 'hug' && R.phase !== 'gap', held = hug && R.t > RUN, x0 = this.spot; this.sparks.update(dt); this.joy = Math.max(0, this.joy - dt * 0.9);
    this.place.position.set(x0, 0, ROCK); const way = play ? R.near : 0; this.walk += ((end ? 1 : way) - this.walk) * ease(dt, 3); const pz = this.view === 'stage' ? 0 : lerp(FAR, NEAR, this.walk); this.pz = pz;
    if (this.view === 'stage') this.standStage(dt, motions); else if (end) { this.mirrorPlayers(dt, motions, { home: 1.0, cheer: true, put: this.pair ? null : [-0.55, 0] }); for (const p of this.crew) p.root.position.z = pz; } else this._people(dt, motions, held, pz);
    // the friend
    for (const [i, f] of this.friends.entries()) { const on = f === F || this.old.includes(i); f.root.visible = on; this.shade[i].visible = on; }
    let m, at; if (play) [m, at] = this._mood(R); else if (end) { m = { ears: 1, smile: 1, armL: 2.3 + s(t * 8) * 0.4, armR: 2.3 - s(t * 8) * 0.4, glow: 1 }; at = [this.pair ? 0 : 0.55, 0, pz + 0.25]; } else { const peek = s(t * 0.5) > -0.35; m = { ears: peek ? 1 : 0.3, wide: 0.4, smile: 0.5, lookX: s(t * 0.7) * 0.5, glow: 0.6 }; at = [x0, peek ? 0.04 : -0.6, ROCK - 0.72]; }
    if (hug) { const k = soft(clamp01(R.t / RUN)), [a, b, d] = this.from ??= F.root.position.toArray(), to = this.lap(); at = [lerp(a, to[0], k), lerp(b, to[1], clamp01((k - 0.6) / 0.4)) + Math.abs(s(k * 9)) * 0.16 * (1 - k) + s(clamp01((k - 0.6) / 0.4) * Math.PI) * 0.3, lerp(d, to[2], k)]; if (held) at[1] += Math.abs(s(t * 3)) * 0.03; } else this.from = null;
    F.show(m); const P = this.p, gap = Math.hypot(at[0] - P[0], at[2] - P[2]), e = hug || this.fresh ? 1 : ease(dt, R?.phase === 'hide' ? 9 : 4.5); this.fresh = false; for (let i = 0; i < 3; i++) P[i] += (at[i] - P[i]) * e;
    const jump = end ? Math.abs(s(t * 5)) * 0.2 : hug ? 0 : Math.min(1, gap * 2) * Math.abs(s(t * 11)) * 0.16 + (R?.out ? Math.abs(s(this.joy * 9)) * this.joy * 0.22 : 0); F.root.position.set(P[0], P[1] + jump, P[2]); F.root.rotation.y = hug ? 0 : (this.pair ? 0 : -0.16) * (P[2] > ROCK ? 1 : 0.4); F.update(dt, play && R.phase === 'hide' ? 14 : 7);
    for (const q of this.stumps) q.visible = false;
    this.old.forEach((i, n) => { // the friends from the other days sit and cheer quietly
      const f = this.friends[i], d = n ? -1 : 1, x = end ? d * (this.pair ? 1.75 : 1.5) + 0.1 : x0 + d * 1.9; f.show({ ears: 0.8 + 0.15 * s(t * 2 + i), smile: 0.9, small: end ? 0 : 0.15, lookX: -d * 0.6, armL: end ? 2.4 + s(t * 8 + i) * 0.4 : this.joy > 0.2 ? 2.2 : 0.3, armR: end ? 2.4 - s(t * 8 + i) * 0.4 : this.joy > 0.2 ? 2.2 : 0.3, glow: 0.6 }); f.root.position.set(x, (end || this.joy > 0.2 ? Math.abs(s(t * 6 + i)) * 0.12 : 0) + (end ? 0 : 0.8), end ? pz - 0.5 : ROCK - 1.3); this.stumps[n].visible = !end; this.stumps[n].position.set(x, 0, ROCK - 1.3); f.root.rotation.y = -d * 0.35; f.root.scale.setScalar(0.85); f.update(dt);
    }); F.root.scale.setScalar(hug ? lerp(0.92, 0.8, clamp01(R.t / RUN)) : end ? 0.85 : 0.92);
    this.friends.forEach((f, i) => { const p = f.root.position, q = this.shade[i]; q.position.set(p.x, 0.012, p.z); q.scale.setScalar(Math.max(0.2, 1 - Math.max(0, p.y) * 0.5)); if (p.y < -0.3) q.visible = false; });
    this._forest(dt, t, play ? (hug ? 1 : R.trust * 0.75) : end ? 1 : 0.45, hug || end);
    const base = this.lap(), since = t - this.heartT; this.hearts.forEach((q, i) => { const k = (since - i * 0.35) / 2.4, u = k > 0 && since < 6.5 ? k % 1 : -1; q.visible = (hug || end) && u >= 0; if (q.visible) { q.position.set(base[0] + s(i * 2.2 + u * 3) * (0.5 + u * 0.5), base[1] + 0.9 + u * 1.2, base[2] + 0.3); q.material.opacity = Math.min(1, (1 - u) * 2); } });
    const h = this.tallest, wide = this.pair ? 0.75 : 0, x = this.pair ? 0 : -0.32, z = F.root.position.z;
    this.shoot(dt, end ? [s(t * 0.3) * 0.4, 1.75, pz + 4.6 + wide, 0, 1.0, pz, 42] : held || (hug && R.t > 0.4) ? [x - 0.25 + s(t * 0.4) * 0.25, h * 0.75 + 0.35, pz + 2.7 + h * 0.5 + wide, this.pair ? 0 : -0.62, h * 0.62, pz, 42] : [x + (this.pair ? 0 : 0.12 * (1 - this.walk)), h * 0.9 + 0.75, pz + 2.5 + h * 0.75 + wide * 1.2, x + 0.1, lerp(1.22, 1.15, this.walk), lerp(ROCK, z, 0.5), lerp(27, 37, this.walk)], hug ? 2.6 : 3.2);
  }
  lap() { return this.pair ? [0, 0, this.pz - 0.1] : [-0.95 + this.off[0] + 0.66, 0, this.pz - 0.16]; } // close beside somebody, or between two
  _people(dt, motions, held, pz) { // from behind while he is getting to know them; they turn around for the hug
    this.crew.forEach((p, i) => {
      const m = motions[i], live = !!m?.body, home = this.pair ? (i ? -1 : 1) * (held ? 0.6 : lerp(1.0, 1.3, this.walk)) : -0.95, mid = this.pair ? (i ? 0.32 : 0.68) : 0.5, to = live ? Math.max(-0.4, Math.min(0.4, (m.body.hipX - mid) * 1.8)) : 0, q = live ? null : this.put[i]; this.off[i] += (to - this.off[i]) * ease(dt, 8);
      p.animate({ dt, speed: 0, arc: 0, jumpHeight: 0, crouch: q === 'duck' ? 0.9 : 0, lane: 0, world: live ? m.world : null, lm: live ? m.lm : null, posing: true, kbPose: live || q === 'duck' ? null : (q ?? 'rest'), hit: 0, mood: held ? 'mirror' : 'run', boost: 0 });
      this.homes ??= []; this.homes[i] = (this.homes[i] ?? home) + (home - (this.homes[i] ?? home)) * ease(dt, 4); p.root.position.set(this.homes[i] + this.off[i], 0, pz); p.root.rotation.set(0, 0, held ? (i ? -1 : this.pair ? 1 : -1) * (0.07 + s(this.t * 1.6) * 0.03) : 0); p.root.visible = p.shadow.visible = true; p.root.updateMatrixWorld(true);
    });
  }
  _forest(dt, t, trust, party) {
    this.trust += (trust - this.trust) * ease(dt, 2); const col = this.col, lit = this.lit; this.light.intensity = 1.9 + this.trust * 0.5; this.sun.intensity = 1.5 + this.trust * 0.25;
    for (let i = 0; i < LAMPS; i++) { const on = this.trust * LAMPS > i + 0.5 ? 1 : 0; if (on && lit[i] < 0.05 && this.view === 'play') this.sparks.burst(...this.lampAt[i], 5, 0.8, '#ffe27a', 0.6); lit[i] += (on - lit[i]) * ease(dt, 3); const g = this.glows[i]; g.visible = lit[i] > 0.03; g.material.opacity = lit[i] * (0.8 + 0.2 * s(t * 2 + i)); g.scale.setScalar(this.lampAt[i][1] * (1.5 + lit[i] * 0.4) + (party ? Math.max(0, s(t * 5 + i)) * 0.12 : 0)); this.lamps.setColorAt(i, col.set('#7a86b8').lerp(WARM[i % 3], lit[i])); } this.lamps.instanceColor.needsUpdate = true;
    for (let i = 0; i < STONES; i++) { const k = i / (STONES - 1), o = this.obj, z = lerp(FAR - 0.5, ROCK + 1.5, k), on = this.walk * 1.05 > k * 0.95 || party; o.position.set((this.pair ? 0 : lerp(-0.95, this.spot, k)) + s(i * 2.4) * 0.12, 0.01, z); o.scale.set(0.2, 0.05, 0.15); o.rotation.y = i; o.updateMatrix(); this.stones.setMatrixAt(i, o.matrix); this.stones.setColorAt(i, col.set(on ? '#ffd98c' : '#8d8fae')); } this.stones.instanceMatrix.needsUpdate = true; this.stones.instanceColor.needsUpdate = true;
    const pos = this.flies.geometry.attributes.position, n = Math.round(6 + this.trust * 22 + (party ? 18 : 0)); this.home.forEach((h, i) => { const a = h[3]; pos.setXYZ(i, h[0] + s(t * 0.4 + a) * 0.5, i < n ? h[1] + s(t * 0.7 + a * 2) * 0.3 : -99, h[2] + c(t * 0.3 + a) * 0.4); }); pos.needsUpdate = true; this.flies.material.size = 0.3 + s(t * 2.5) * 0.04;
  }
}
const WARM = ['#ffd873', '#ffab8a', '#ffe9b0'].map((q) => new THREE.Color(q));
