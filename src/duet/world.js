// The stage of "Me and me": a small theater with a red curtain, spotlights, footlights and a row
// of animal friends watching from below. The echoes are the players' own characters, glowing:
// they dance what was recorded, as the rules say (echoes()).
import * as THREE from '../../vendor/three/three.module.js';
import { Person } from '../human.js';
import { PlayWorld, Sparks, clamp01, ease, glowTexture, merged } from '../platform/play-world.js';

const UP = new THREE.Vector3(0, 1, 0), s = Math.sin, lerp = (a, b, k) => a + (b - a) * k, CURTAIN_Z = -1.05;
const TINT = { none: '#9f8cff', slow: '#6fb0ff', back: '#c086ff', fast: '#ffd34d', giant: '#ff7ac8' };

export class DuetWorld extends PlayWorld {
  constructor(runWorld) {
    super(runWorld); // views: 'stage' (menus) | 'play' | 'end'
    const scene = this.scene, V = new THREE.MeshLambertMaterial({ vertexColors: true }), box = new THREE.BoxGeometry(1, 1, 1), tube = new THREE.CylinderGeometry(1, 1, 1, 10), ball = new THREE.SphereGeometry(1, 14, 10);
    scene.background = new THREE.Color('#1c0f2c');
    this.light = new THREE.HemisphereLight('#ffe9f4', '#5b3a6e', 1.9); scene.add(this.light);
    const key = new THREE.DirectionalLight('#fff0dc', 1.6); key.position.set(0.3, 1, 1.1); scene.add(key);
    // the stage floor, its front edge, the back curtain and the frame
    const P = []; for (let i = 0; i < 14; i++) P.push([box, i % 2 ? '#b7794c' : '#a86b42', [-5.59 + i * 0.86, -0.06, -1.35], [0.86, 0.12, 6.0]]);
    P.push([box, '#5a2a3c', [0, -0.42, 1.68], [11.4, 0.66, 0.12]], [box, '#d9a441', [0, -0.07, 1.66], [11.4, 0.05, 0.16]]);
    for (let i = 0; i < 30; i++) P.push([tube, i % 2 ? '#8a1d38' : '#9e2643', [-6 + i * 0.41, 2.3, -4.2 + (i % 2) * 0.12], [0.24, 4.9, 0.18]]); // folds
    P.push([box, '#7a1832', [0, 4.25, -0.9], [12, 0.9, 0.3]], [box, '#d9a441', [0, 3.78, -0.74], [12, 0.08, 0.06]]); // the top
    for (const d of [-1, 1]) P.push([box, '#5d1429', [d * 5.4, 2, -0.9], [1.2, 4.6, 0.4]], [box, '#d9a441', [d * 4.8, 2, -0.7], [0.08, 4.6, 0.06]]);
    P.push([tube, '#e0b34a', [0, 0.4, -2.05], [0.62, 0.8, 0.62]], [tube, '#f2d27a', [0, 0.81, -2.05], [0.58, 0.03, 0.58]], [tube, '#c99434', [0, 0.55, -2.05], [0.63, 0.06, 0.63]]); // the riser in the middle, for the band
    scene.add(merged(P, V, true));
    // the curtain in front, in two halves: closed while recording, it opens for the echo
    this.halves = [-1, 1].map((d) => { const F = []; for (let i = 0; i < 9; i++) F.push([tube, i % 2 ? '#a3203f' : '#b82b4b', [d * (0.18 + i * 0.36), 2.1, (i % 2) * 0.1], [0.22, 4.3, 0.16]]); F.push([box, '#d9a441', [d * 1.6, 0.05, 0.05], [3.25, 0.08, 0.2]]); const m = merged(F, V, true); m.position.z = CURTAIN_Z; scene.add(m); return m; });
    this.open = 1; this.openTo = 1;
    // spotlights from above, and their pools of light on the floor
    const pool = glowTexture([[0, 'rgba(255,245,220,0.75)'], [0.5, 'rgba(255,230,190,0.25)'], [1, 'rgba(255,220,180,0)']]);
    this.spots = [0, 1, 2].map((i) => {
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.75, 4.6, 18, 1, true), new THREE.MeshBasicMaterial({ color: ['#ffe6a8', '#b8a2ff', '#ff9fd0'][i], transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: pool, color: ['#ffe6a8', '#b8a2ff', '#ff9fd0'][i], transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
      floor.position.y = 0.012; scene.add(cone, floor); return { cone, floor, at: [0, 0, 0], lamp: new THREE.Vector3((i - 1) * 2.6, 4.3, 1.6 - Math.abs(i - 1) * 0.4) };
    });
    // footlights along the front edge
    const warm = glowTexture([[0, 'rgba(255,236,170,0.95)'], [0.35, 'rgba(255,200,120,0.35)'], [1, 'rgba(255,190,110,0)']]);
    this.foot = Array.from({ length: 11 }, (_, i) => this.sprite(warm, 0.5, [-5 + i, 0.06, 1.62]));
    // friends watching: a row of round heads with ears, seen from behind
    const heads = []; this.fans = Array.from({ length: 7 }, (_, i) => { const x = -3.9 + i * 1.3 + (i % 2) * 0.15, ears = i % 3; const g = merged([[ball, '#2e1b40', [0, 0, 0], [0.42, 0.4, 0.38]], ...[-1, 1].map((d) => [ball, '#2e1b40', [d * (ears === 0 ? 0.28 : 0.2), ears === 1 ? 0.5 : 0.34, 0], ears === 1 ? [0.09, 0.26, 0.08] : [0.14, 0.14, 0.1]])], new THREE.MeshBasicMaterial({ vertexColors: true }), true); g.position.set(x, -0.25, 3.15 + (i % 2) * 0.2); scene.add(g); heads.push(g); return g; });
    this.sparks = new Sparks(scene, 240, 0.16);
    this.recLamp = this.sprite(glowTexture([[0, 'rgba(255,70,80,1)'], [0.3, 'rgba(255,40,60,0.7)'], [1, 'rgba(255,0,40,0)']]), 0.45, [0, -9, 0]);
    // the echoes: up to three glowing copies, made when first needed
    this.echoMen = []; this.halo = glowTexture([[0, 'rgba(255,255,255,0.55)'], [0.45, 'rgba(255,255,255,0.16)'], [1, 'rgba(255,255,255,0)']]);
    this.reset();
  }
  reset() { this.rules = null; this.homes = null; this.cheerT = -9; this.flash = 0; this.tint = 'none'; for (const e of this.echoMen) e.shown = 0; this.openTo = 1; }
  leave() { super.leave(); this.rules?.forget(); this.rules = null; } // the recorded dances are not kept
  cheer() { this.cheerT = this.t; }
  burst(x, y, z, color = '#ffe27a', n = 18) { this.sparks.burst(x, y, z, n, 1.9, color, 1.6); }
  confetti() { for (let i = 0; i < 5; i++) this.sparks.burst(-3 + i * 1.5, 3.4, -0.5, 16, 1.2, ['#ff7ac8', '#ffd34d', '#6fe0ff', '#9dff8a', '#c086ff'][i], 0.9); }

  _echo(k) {
    let e = this.echoMen[k]; if (e) return e;
    const p = new Person(), halo = this.sprite(this.halo, 2.2, [0, -9, 0], { blending: THREE.AdditiveBlending }); this.scene.add(p.root);
    p.mat.emissive = new THREE.Color(TINT.none); p.mat.emissiveIntensity = 0.42; p.inkMat.vertexColors = false; p.inkMat.color.set('#efe6ff'); p.inkMat.needsUpdate = true; p.mat.needsUpdate = true;
    e = this.echoMen[k] = { p, halo, shown: 0, look: null }; return e;
  }
  _aim(q) { // the cone from the lamp down to the floor where it shines
    const to = (this._v ??= new THREE.Vector3()).set(q.at[0], 0, q.at[2]), d = (this._d ??= new THREE.Vector3()).subVectors(q.lamp, to), len = d.length();
    q.cone.position.addVectors(q.lamp, to).multiplyScalar(0.5); q.cone.quaternion.setFromUnitVectors(UP, d.normalize()); q.cone.scale.set(1, len / 4.6, 1);
  }
  get slots() { // where everybody stands: [x, y, z, scale]
    const two = this.pair;
    return two ? { center: [0, 0.82, -2.05], side0: [2.05, 0, -0.35], side1: [-2.05, 0, -0.35], giant0: [1.15, 0, -3.0], giant1: [-1.15, 0, -3.0], band0: [2.1, 0, -0.55], band1: [-2.1, 0, -0.55], band2: [0, 0.82, -2.05] }
      : { center: [0, 0.82, -2.05], side0: [-0.8, 0, -0.25], side1: [0.8, 0, -0.25], giant0: [-1.2, 0, -2.9], giant1: [-1.2, 0, -2.9], band0: [-1.75, 0, -0.45], band1: [1.75, 0, -0.45], band2: [0, 0.82, -2.05] };
  }
  // where the players themselves stand now
  _home(i) {
    const R = this.rules, p = R?.phase, two = this.pair;
    if (two) return [i ? -0.8 : 0.8, 0, p === 'band' || p === 'bow' ? 0.25 : 0];
    if (!R || p === 'record' || p === 'ready' || p === 'intro') return [0, 0, 0];
    if (p === 'reveal') return [1.45, 0, 0.35];
    if (p === 'band' || p === 'bow' || p === 'done') return [0, 0, 0.3];
    return [p === 'magic' && R.magic === 'giant' ? 1.1 : 0.8, 0, 0.1];
  }
  update(dt, motions) {
    this.t += dt; const t = this.t, R = this.rules, play = this.view === 'play' && R, end = this.view === 'end'; this.sparks.update(dt);
    // the players
    if (this.view === 'stage') this.standStage(dt, motions);
    else this.crew.forEach((p, i) => {
      const m = motions[i], live = m?.body ? m : null, to = this._home(i), h = (this.homes ??= [])[i] ??= [...to];
      for (let j = 0; j < 3; j++) h[j] += (to[j] - h[j]) * ease(dt, 3.5);
      p.animate({ dt, speed: 0, arc: 0, jumpHeight: 0.45, crouch: 0, lane: h[0], world: live?.world ?? null, lm: live?.lm ?? null, posing: true, kbPose: live || end ? null : 'rest', hit: 0, mood: end && !live ? 'cheer' : 'mirror', boost: 0 });
      p.root.position.y = h[1]; p.root.position.z = h[2]; p.root.rotation.set(0, 0, 0); p.root.visible = p.shadow.visible = true; p.root.updateMatrixWorld(true);
    });
    // the echoes
    const list = play ? R.echoes() : end && R ? (this.pair ? [0, 1] : [0, 0]).map((k, j) => ({ rec: k, time: (t * 0.9 + j * 1.1) % R.len, scale: 1, slot: `band${j}` })).filter((e) => R.recs[e.rec]) : [], S = this.slots, tint = new THREE.Color(TINT[play && R.phase === 'magic' ? R.magic : 'none']);
    for (let k = 0; k < 3; k++) {
      const want = list[k], e = want || this.echoMen[k] ? this._echo(k) : null; if (!e) continue; const p = e.p;
      const on = !!want, was = e.shown > 0.5; e.shown += ((on ? 1 : 0) - e.shown) * ease(dt, on ? 7 : 10); p.root.visible = e.halo.visible = e.shown > 0.02; if (!p.root.visible) continue;
      if (want) {
        const owner = this.crew[want.rec] ?? this.crew[0]; if (e.look !== owner.lookKey) { e.look = owner.lookKey; const [who, color, number] = owner.lookKey.split('|'); p.setLook(color, who, +number); }
        const b = R.recs[want.rec]?.sample(want.time); e.at = S[want.slot] ?? S.center; e.scale = want.scale;
        p.animate({ dt, speed: 0, arc: 0, jumpHeight: 0.45, crouch: 0, lane: 0, world: b?.world ?? null, lm: b?.lm ?? null, posing: true, kbPose: b ? null : 'rest', hit: 0, mood: 'mirror', boost: 0 });
        if (!was && e.shown > 0.3) this.burst(e.at[0], 1.0 * want.scale, e.at[2] + 0.3, '#d8c8ff', 22);
      }
      const [x, y, z] = e.at ?? S.center, sc = (e.scale ?? 1) * (0.25 + 0.75 * clamp01(e.shown)); p.root.scale.setScalar(sc); p.root.position.set(x + p.sway * (e.scale ?? 1), y, z);
      p.mat.emissive.lerp(tint, ease(dt, 3)); p.mat.emissiveIntensity = 0.38 + 0.08 * s(t * 3 + k); p.root.updateMatrixWorld(true);
      e.halo.position.set(x, y + p.height * sc * 0.55, z - 0.15); e.halo.scale.setScalar(p.height * sc * 1.6); e.halo.material.color.copy(p.mat.emissive); e.halo.material.opacity = 0.75 * e.shown;
    }
    // the curtain: closed while somebody records alone, open for the echoes
    this.openTo = play ? (['ready', 'record'].includes(R.phase) && !this.pair ? 0 : R.phase === 'intro' ? (R.t > 2.5 ? 1 : 0) : 1) : 1;
    this.open += (this.openTo - this.open) * ease(dt, 2.2); this.halves.forEach((m, i) => { m.position.x = (i ? 1 : -1) * lerp(0.02, 3.4, this.open); });
    // the lights follow the dancers
    const who = [...this.crew.map((p) => p.root.position), ...this.echoMen.filter((e) => e.p.root.visible).map((e) => e.p.root.position)];
    this.spots.forEach((q, i) => { const p = who[i % Math.max(1, who.length)]; const to = p ? [p.x, 0, p.z] : [s(t * 0.4 + i * 2) * 2, 0, -0.5]; for (let j = 0; j < 3; j++) q.at[j] += (to[j] - q.at[j]) * ease(dt, 2.5); this._aim(q); q.floor.position.set(q.at[0], 0.012, q.at[2]); q.cone.material.opacity = 0.07 + 0.02 * s(t * 2 + i); });
    this.foot.forEach((q, i) => { q.material.opacity = 0.65 + 0.35 * s(t * (play && R.phase === 'band' ? 9 : 2) + i * 0.9); });
    // the friends below jump when something good happens
    const since = t - this.cheerT; this.fans.forEach((g, i) => { g.position.y = -0.25 + (since < 2.2 ? Math.abs(s(since * 9 + i)) * 0.22 * (1 - since / 2.2) : 0) + (end ? Math.abs(s(t * 6 + i)) * 0.15 : 0.012 * s(t * 2 + i)); });
    // the red lamp while recording
    const rec = play && R.phase === 'record', recP = rec ? this.crew[this.pair ? R.who : 0] : null; this.recLamp.visible = !!recP && s(t * 6) > -0.4; if (recP) this.recLamp.position.set(recP.root.position.x, recP.height + 0.35, recP.root.position.z);
    // the camera
    const h = this.tallest, R2 = R?.phase, wide = this.pair ? 1 : 0, giant = R2 === 'magic' && R.magic === 'giant';
    this.shoot(dt, end ? [0, h * 0.75, 6.4 + wide, 0, h * 0.62, -0.7, 42]
      : giant ? [0, h * 0.95 + 0.6, 7.2 + wide, 0, h * 1.05, -1.4, 44]
        : R2 === 'reveal' ? [0.3, h * 0.65, 5.0 + wide, 0.2, h * 0.58, -0.9, 40]
          : R2 === 'band' || R2 === 'bow' ? [0, h * 0.72, 6.6 + wide * 1.2, 0, h * 0.6, -0.8, 42]
            : R2 === 'record' || R2 === 'ready' ? [0, h * 0.62, 4.1 + wide * 1.4, 0, h * 0.55, -0.3, 38]
              : [0, h * 0.66, 5.2 + wide * 1.2, 0, h * 0.57, -0.4, 40], 2.6);
  }
}
