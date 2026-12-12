// The picture of the monster band: a small night concert, four woolly monsters and their
// instruments, spotlights that show whose turn it is, and little lamps that count the moves.
import * as THREE from '../../vendor/three/three.module.js';
import { PlayWorld, Sparks, clamp01, ease, emojiTexture, glowTexture, merged, rand } from '../platform/play-world.js';

const TAU = Math.PI * 2, s = Math.sin, c = Math.cos, DOWN = new THREE.Vector3(0, -1, 0), lerp = (a, b, k) => a + (b - a) * k;
const wave = (b) => 0.5 - 0.5 * c(b * TAU), HOME = 1.25;
// [x, z, body color, belly, size [wide, tall], the layers of the song it plays]
export const MONSTERS = [
  { x: -1.35, z: -1.5, color: '#ff8a3d', belly: '#ffd9a0', wide: 0.62, tall: 0.62, eyes: 1, horns: 'round', plays: ['drum', 'hat'] },
  { x: 1.35, z: -1.5, color: '#4aa8f0', belly: '#c5ecff', wide: 0.46, tall: 0.86, eyes: 3, horns: 'stalk', plays: ['bass', 'clap'] },
  { x: -3.25, z: -0.95, color: '#57c46b', belly: '#dcf7b8', wide: 0.56, tall: 0.72, eyes: 2, horns: 'spikes', plays: ['chords', 'bells'] },
  { x: 3.25, z: -0.95, color: '#ff77b4', belly: '#ffe0ef', wide: 0.5, tall: 0.66, eyes: 2, horns: 'ears', plays: ['tune', 'second'] },
];

class Monster {
  constructor(scene, D, V) {
    this.D = D; this.b = rand(0, 1); this.say = 0; this.k = 0; this.move = null; this.joy = 0; this.lid = rand(1, 4);
    const ball = new THREE.SphereGeometry(1, 20, 14), cone = new THREE.ConeGeometry(1, 1, 12), tube = new THREE.CylinderGeometry(1, 1, 1, 12), root = this.root = new THREE.Group(), body = this.body = new THREE.Group(); root.add(body); scene.add(root); root.position.set(D.x, 0.42, D.z); root.rotation.y = -D.x * 0.13;
    const { color, belly, wide: w, tall: h } = D, dark = new THREE.Color(color).offsetHSL(0.01, 0, -0.1).getStyle(), low = 0.3, mid = low + h * 0.72, P = [], col = (q) => new THREE.Color(q).getStyle();
    P.push([ball, color, [0, mid, 0], [w, h * 0.78, w * 0.86]], [ball, belly, [0, mid - h * 0.2, w * 0.24], [w * 0.68, h * 0.48, w * 0.7]]);
    for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 1 - (i + 0.5) / 26 * 1.5, r = Math.sqrt(Math.max(0, 1 - y * y)); if (s(a) > 0.2 && y < 0.75) continue; P.push([ball, i % 2 ? color : dark, [c(a) * r * w * 0.97, mid + y * h * 0.76, s(a) * r * w * 0.84], w * 0.17]); } // tufts of wool
    const ey = mid + h * 0.3, ex = D.eyes === 1 ? [0] : D.eyes === 2 ? [-0.2, 0.2] : [-0.22, 0, 0.22], er = D.eyes === 1 ? 0.21 : D.eyes === 2 ? 0.145 : 0.105; this.eyes = [];
    ex.forEach((x, i) => { const g = new THREE.Group(), y = ey + (D.eyes === 3 && i === 1 ? 0.15 : 0), z = w * 0.86 * Math.sqrt(Math.max(0.2, 1 - (x / w) ** 2 - ((y - mid) / (h * 0.78)) ** 2)); g.position.set(x, y, z - er * 0.25); g.add(merged([[ball, '#ffffff', [0, 0, 0], er], [ball, '#2b1d4a', [0, -er * 0.05, er * 0.62], er * 0.5], [ball, '#ffffff', [er * 0.18, er * 0.2, er * 1.03], er * 0.15]], V, true)); body.add(g); this.eyes.push(g); });
    for (const d of [-1, 1]) {
      P.push([ball, '#ff9fb0', [d * w * 0.56, mid + h * 0.06, w * 0.66], [0.075, 0.05, 0.03]]);
      if (D.horns === 'round') P.push([ball, dark, [d * w * 0.62, mid + h * 0.66, 0], [0.15, 0.17, 0.08]], [ball, belly, [d * w * 0.62, mid + h * 0.66, 0.05], [0.085, 0.1, 0.05]]);
      else if (D.horns === 'stalk') P.push([tube, dark, [d * 0.15, mid + h * 0.86, 0], [0.025, 0.3, 0.025], [0, 0, -d * 0.35]], [ball, '#ffe27a', [d * 0.21, mid + h * 1.04, 0], 0.075]);
      else if (D.horns === 'ears') P.push([ball, color, [d * 0.23, mid + h * 1.0, 0], [0.1, 0.34, 0.07], [0, 0, -d * 0.22]], [ball, belly, [d * 0.23, mid + h * 1.0, 0.045], [0.055, 0.25, 0.04], [0, 0, -d * 0.22]]);
      else P.push([cone, '#fff0d6', [d * w * 0.5, mid + h * 0.78, 0.02], [0.08, 0.22, 0.08], [0, 0, -d * 0.45]]);
    }
    if (D.horns === 'spikes') for (const k of [-1, 0, 1]) P.push([cone, '#ffc93c', [0, mid + h * (0.82 - Math.abs(k) * 0.07), -0.1 - k * 0.16], [0.08, 0.2, 0.08]]);
    body.add(merged(P, V, true));
    this.mouth = new THREE.Group(); this.mouth.position.set(0, mid + h * 0.02 - (D.eyes === 1 ? 0.05 : 0), w * 0.84); this.mouth.add(merged([[ball, '#5a1638', [0, 0, 0], [0.17, 0.1, 0.06]], [ball, '#ff7d9c', [0, -0.045, 0.03], [0.1, 0.045, 0.045]], ...[-1, 1].map((d) => [cone, '#ffffff', [d * 0.07, 0.07, 0.045], [0.026, 0.05, 0.02], [Math.PI, 0, 0]])], V, true)); body.add(this.mouth);
    const armLen = this.armLen = 0.62; this.arms = [-1, 1].map((d) => { const g = new THREE.Group(); g.position.set(d * w * 0.8, mid + h * 0.14, w * 0.2); const A = [[ball, col(color), [0, -armLen, 0], 0.13]]; for (let i = 0; i < 6; i++) A.push([ball, i % 2 ? col(color) : dark, [0, -i * armLen / 6, 0], 0.095]); for (const q of [-1, 0, 1]) A.push([ball, belly, [q * 0.07, -armLen - 0.1, 0.02], 0.045]); g.add(merged(A, V, true)); body.add(g); g.dir = new THREE.Vector3(d * 0.4, -1, 0.1).normalize(); return g; });
    this.feet = [-1, 1].map((d) => { const g = merged([[ball, dark, [0, 0.09, 0.08], [0.17, 0.1, 0.23]], [tube, color, [0, 0.22, 0], [0.09, 0.28, 0.09]], ...[-1, 0, 1].map((q) => [ball, '#fff0d6', [q * 0.085, 0.07, 0.28], 0.04])], V, true); g.position.set(d * w * 0.42, 0, 0); root.add(g); return g; });
    this.tmp = new THREE.Vector3(); this.q = new THREE.Quaternion();
  }
  // beat = place in the song, move = the move it shows (or null: plays its instrument)
  update(dt, t, beat, { move = null, playing = false, dance = false, look = 0 }) {
    const D = this.D, body = this.body, b = beat, to = this.tmp; let y = Math.abs(s(b * Math.PI)) * (playing || move || dance ? 0.05 : 0.015), tilt = 0, legs = [0, 0], open = 0.35; const m = dance ? ['up', 'sway', 'knees', 'roll'][(Math.floor(b / 8) + (D.x > 0 ? 1 : 0)) % 4] : move;
    const arm = (i, d) => {
      const half = wave(b / 2), g = this.arms[i];
      if (m === 'clap') to.set(lerp(d * 0.95, -d * D.wide * 1.1, half ** 2), 0.05, lerp(0.35, 0.95, half)); else if (m === 'up') to.set(d * 0.38, lerp(-0.95, 1, half), 0.2); else if (m === 'knees') to.set(d * 0.6, -0.5 + 0.5 * s(b * TAU / 2 + (i ? Math.PI : 0)), 0.5);
      else if (m === 'roll') to.set(-d * D.wide * 0.75, 0.1 + 0.45 * s(b * TAU * 0.75 + (i ? Math.PI : 0)), 0.75 + 0.2 * c(b * TAU * 0.75 + (i ? Math.PI : 0))); else if (m === 'sway') to.set(d * 0.8, 0.65 + d * s(b * Math.PI / 2) * 0.4, 0.1);
      else if (m === 'shake') to.set(d * 0.75, 0.05 + 0.35 * s(b * TAU * 2 + i), 0.6); else if (m === 'jump') to.set(d * 0.8, lerp(-0.6, 0.5, half), 0.15);
      else if (playing) to.set(d * 0.12, -0.42 + 0.3 * s(b * TAU / 2 * (D.horns === 'round' ? 2 : 1) + (i ? Math.PI : 0)), 0.9); else to.set(d * 0.35, -1, 0.15 + 0.05 * s(t * 2 + i));
      g.dir.lerp(to.normalize(), ease(dt, 16)).normalize(); g.quaternion.setFromUnitVectors(DOWN, g.dir);
    }; arm(0, -1); arm(1, 1);
    if (m === 'knees') { const k = s(b * Math.PI); legs = [Math.max(0, k) * 0.28, Math.max(0, -k) * 0.28]; } else if (m === 'sway') tilt = s(b * Math.PI / 2) * 0.2; else if (m === 'jump') { const u = (b / 2) % 1; y = u < 0.5 ? s(u * TAU) * 0.42 : 0; legs = [y, y]; }
    this.joy = Math.max(0, this.joy - dt); if (this.joy > 0) y += Math.abs(s(t * 9)) * 0.12; if (m || this.joy > 0) open = 1; else if (playing) open = 0.5 + 0.4 * Math.abs(s(b * Math.PI));
    body.position.y += (y - body.position.y) * ease(dt, 25); body.rotation.z += (tilt - body.rotation.z) * ease(dt, 10); body.position.x = -body.rotation.z * 0.5; const sq = 1 + s(b * TAU) * 0.018; body.scale.set(2 - sq, sq, 2 - sq);
    this.feet.forEach((f, i) => { f.position.y += (legs[i] - f.position.y) * ease(dt, 22); }); this.mouth.scale.set(lerp(0.75, 1.1, open), lerp(0.35, 1.25, open), 1);
    this.lid -= dt; if (this.lid < -0.13) this.lid = rand(1.8, 4.5); for (const e of this.eyes) { e.scale.y = this.lid < 0 ? 0.12 : 1; e.rotation.y = look * 0.4; }
  }
}

export class BandWorld extends PlayWorld {
  constructor(runWorld) {
    super(runWorld); // views: 'stage' (menus) | 'play' | 'end'
    const scene = this.scene, V = this.V = new THREE.MeshLambertMaterial({ vertexColors: true }), ball = new THREE.SphereGeometry(1, 18, 12), box = new THREE.BoxGeometry(1, 1, 1), tube = new THREE.CylinderGeometry(1, 1, 1, 28); scene.background = new THREE.Color('#241547');
    scene.add(new THREE.HemisphereLight('#f3e6ff', '#7a4fa8', 2.0)); const sun = new THREE.DirectionalLight('#fff0dc', 1.7); sun.position.set(0.4, 1.2, 1.3); scene.add(sun);
    this._hall(V, ball, box, tube); this._tools(V, ball, box, tube);
    this.monsters = MONSTERS.map((D) => new Monster(scene, D, V));
    // light beams from above: one for the monster that shows the move, one for each player
    const beam = glowTexture([[0, 'rgba(255,255,255,0.9)'], [0.6, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]);
    this.beams = ['#fff0b0', '#ffc98a', '#9ff0c0'].map((col) => { const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 1, 1, 28, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { color: { value: new THREE.Color(col) }, k: { value: 0 } }, vertexShader: 'varying float h; varying vec3 n; void main(){ h = uv.y; n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 color; uniform float k; varying float h; varying vec3 n; void main(){ float e = pow(abs(n.z), 1.6); gl_FragColor = vec4(color, e * k * (0.12 + 0.35 * h)); }' })); cone.scale.set(0.95, 5.5, 0.95); cone.renderOrder = 5; scene.add(cone); const floor = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: beam, color: col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); floor.renderOrder = 1; scene.add(floor); return { cone, floor, k: 0 }; });
    const lamp = this.lampTex = glowTexture([[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.95)'], [0.5, 'rgba(255,255,255,0.35)'], [1, 'rgba(255,255,255,0)']]);
    this.lamps = [0, 1].map(() => Array.from({ length: 8 }, () => { const q = this.sprite(lamp, 0.2, [0, -9, 0], { depthTest: false }); q.renderOrder = 6; q.pop = 0; return q; }));
    this.noteTex = ['🎵', '🎶', '⭐'].map(emojiTexture); this.notes = Array.from({ length: 12 }, (_, i) => { const q = this.sprite(this.noteTex[i % 2], 0.3, [0, -9, 0]); q.life = 0; return q; }); this.noteAt = 0;
    this.sparks = new Sparks(scene, 110); this.reset();
  }
  _hall(V, ball, box, tube) {
    const scene = this.scene, P = [[tube, '#8a5ac0', [0, -0.1, 0.1], [6.2, 0.2, 3.1]], [tube, '#b98ae8', [0, 0.005, 0.1], [6.0, 0.02, 2.95]], [tube, '#6d3fa6', [0, 0.2, -1.75], [4.9, 0.42, 1.35]], [tube, '#c79af0', [0, 0.415, -1.75], [4.75, 0.02, 1.28]], [box, '#432470', [0, -0.6, 4], [40, 0.1, 30]]];
    for (let i = 0; i < 13; i++) { const x = (i - 6) * 1.35; P.push([tube, i % 2 ? '#6a2f7f' : '#7d3b93', [x, 3.2, -4.4 - (i % 2) * 0.12], [0.72, 7.4, 0.3]]); } // the curtain
    for (const d of [-1, 1]) { P.push([box, '#2f2350', [d * 5.1, 0.95, -1.6], [1.15, 1.9, 0.8]]); for (const [y, r] of [[0.55, 0.42], [1.35, 0.3]]) P.push([tube, '#5a4a86', [d * 5.1, y, -1.2], [r, 0.06, r], [Math.PI / 2, 0, 0]], [ball, '#8f7fc0', [d * 5.1, y, -1.17], [r * 0.45, r * 0.45, 0.06]]); }
    scene.add(merged(P, V, true));
    this.bulbs = this.instanced(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 44, (o, i, col) => { const row = i < 26, u = row ? i / 25 : (i - 26) / 17; row ? o.position.set((u - 0.5) * 13, 4.3 - s(u * Math.PI * 3) ** 2 * 0.45, -3.6) : (() => { const a = Math.PI * (0.16 + 0.68 * u); o.position.set(c(a) * 6.1, 0.03, 0.1 + s(a) * 3.0); })(); col.set(['#ffd23f', '#ff7ab0', '#6fd8ff', '#9df07a'][i % 4]); }); // lights on a string, and around the stage
    this.star = this.sprite(glowTexture([[0, 'rgba(190,120,255,0.75)'], [1, 'rgba(120,60,200,0)']]), 11, [0, 2.2, -4]); this.star.renderOrder = -1;
  }
  _tools(V, ball, box, tube) { // each one in front of its monster
    const G = (D, parts) => { const g = merged(parts, V, true); g.position.set(D.x, 0.42, D.z); g.rotation.y = -D.x * 0.13; this.scene.add(g); return g; }, M = MONSTERS;
    this.tools = [
      G(M[0], [[tube, '#e8432e', [0, 0.28, 0.78], [0.3, 0.3, 0.3], [Math.PI / 2, 0, 0]], [tube, '#fff6e6', [0, 0.28, 0.94], [0.27, 0.02, 0.27], [Math.PI / 2, 0, 0]], [ball, '#ffc93c', [0, 0.28, 0.95], [0.09, 0.09, 0.02]], ...[-1, 1].flatMap((d) => [[tube, '#ffc93c', [d * 0.42, 0.46, 0.72], [0.2, 0.2, 0.2], [0.35, 0, 0]], [tube, '#fff6e6', [d * 0.42, 0.565, 0.755], [0.185, 0.02, 0.185], [0.35, 0, 0]], [tube, '#f4c542', [d * 0.82, 0.82, 0.45], [0.24, 0.015, 0.24], [0.25, 0, d * 0.15]], [tube, '#c9c2dd', [d * 0.82, 0.4, 0.45], [0.018, 0.84, 0.018]]])]),
      G(M[1], [[ball, '#b5622c', [0.02, 0.5, 0.62], [0.32, 0.36, 0.11]], [ball, '#c97a3a', [0.02, 0.82, 0.62], [0.23, 0.24, 0.1]], [tube, '#3d2416', [0.02, 0.56, 0.73], [0.07, 0.02, 0.07], [Math.PI / 2, 0, 0]], [box, '#5a3018', [0.02, 1.28, 0.62], [0.07, 0.75, 0.05]], [ball, '#b5622c', [0.02, 1.7, 0.62], [0.09, 0.1, 0.06]], ...[-1, 0, 1].map((q) => [box, '#fff3d0', [0.02 + q * 0.02, 1.0, 0.735], [0.007, 1.2, 0.007]])]),
      G(M[2], [[box, '#f25c7a', [0, 0.62, 0.72], [1.15, 0.12, 0.36]], ...Array.from({ length: 9 }, (_, i) => [box, '#ffffff', [(i - 4) * 0.12, 0.69, 0.78], [0.108, 0.04, 0.22]]), ...[0, 1, 3, 4, 5, 7].map((i) => [box, '#2b1d4a', [(i - 3.5) * 0.12, 0.72, 0.72], [0.06, 0.04, 0.12]]), ...[-1, 1].map((d) => [tube, '#c9c2dd', [d * 0.4, 0.3, 0.72], [0.025, 0.62, 0.025], [0, 0, d * 0.25]])]),
      G(M[3], [[tube, '#c9c2dd', [0.0, 0.42, 0.72], [0.018, 0.84, 0.018]], [tube, '#8f7fc0', [0, 0.02, 0.72], [0.18, 0.03, 0.18]], [ball, '#3b2c5c', [0, 0.88, 0.72], [0.085, 0.1, 0.085]], [tube, '#ffc93c', [0, 0.82, 0.72], [0.07, 0.03, 0.07]]]),
    ];
  }

  reset() { this.rules = null; this.pos = 0; this.at = null; this.active = -1; this.off = [0, 0]; for (const r of this.lamps) for (const q of r) { q.visible = false; q.pop = 0; } for (const q of this.notes) { q.visible = false; q.life = 0; } }
  who(layer) { return MONSTERS.findIndex((m) => m.plays.includes(layer)); }
  hit(i, n) { const q = this.lamps[i][Math.max(0, n - 1)]; if (q) q.pop = 1; }
  note(x, y, z, star = false) { const q = this.notes[this.noteAt = (this.noteAt + 1) % this.notes.length]; q.material.map = this.noteTex[star ? 2 : this.noteAt % 2]; q.material.needsUpdate = true; q.life = 1; q.position.set(x, y, z); q.dx = rand(-0.3, 0.3); }

  update(dt, motions) {
    this.t += dt; const R = this.rules, play = this.view === 'play' && R, end = this.view === 'end', stage = this.view === 'stage', p = play ? R.phase : null; this.pos = play ? R.pos : this.pos + dt * 1.5; const b = this.pos; this.sparks.update(dt);
    if (stage) this.standStage(dt, motions); else this.mirrorPlayers(dt, motions, { home: HOME, reach: 0.5, gain: 1.8, z: 0.95, cheer: end });
    const count = play ? R.layers : end ? 8 : 0, shown = play && p.move ? this.active : -1, dance = end || p?.type === 'finale';
    this.monsters.forEach((m, i) => { const on = this.songs?.slice(0, count).some((l) => MONSTERS[i].plays.includes(l)), mine = i === shown; m.update(dt, this.t, b, { move: mine ? p.move : null, playing: !!on, dance, look: mine ? 0 : shown >= 0 ? Math.sign(MONSTERS[shown].x - MONSTERS[i].x) : 0 }); if (on && Math.random() < dt * 0.35) this.note(m.D.x + rand(-0.4, 0.4), 2.1, m.D.z + 0.3); });
    // whose turn: light from above
    const want = [p?.type === 'show' ? 1 : p?.type === 'copy' ? 0.35 : 0, ...[0, 1].map((i) => (dance || (p?.type === 'copy' && p.who.includes(i)) ? 1 : 0))];
    this.beams.forEach((q, k) => { const who = this.crew[k - 1], x = k ? who?.root.position.x ?? 0 : shown >= 0 ? MONSTERS[shown].x : q.cone.position.x, z = k ? 0.95 : shown >= 0 ? MONSTERS[shown].z : q.cone.position.z; q.k += ((k && !who || stage ? 0 : want[k]) - q.k) * ease(dt, 7); q.cone.material.uniforms.k.value = q.k; q.cone.visible = q.floor.visible = q.k > 0.02; q.cone.position.set(x, k ? 0 : 0.42, z); q.floor.position.set(x, k ? 0.03 : 0.44, z); q.floor.material.opacity = q.k * 0.55; });
    // the little lamps in front of every player: one for each move that is needed
    this.lamps.forEach((row, i) => { const on = play && p.move && this.crew[i] && (p.who.includes(i) || (p.type === 'show' && R.queue[0]?.who.includes(i)) || R.won?.[i]); row.forEach((q, n) => { q.visible = !!on && n < R.need; q.pop = Math.max(0, q.pop - dt * 3); if (!q.visible) return; const lit = n < Math.floor(R.hits[i] + 1e-6); q.position.set((this.pair ? (i ? -HOME : HOME) : 0) + (n - (R.need - 1) / 2) * 0.2, 0.06, 1.8); q.scale.setScalar((lit ? 0.4 : 0.27) * (1 + q.pop * 0.9)); q.material.color.set(R.won?.[i] ? '#7dffa0' : lit ? '#ffe14d' : '#5b3f9a'); }); });
    for (const q of this.notes) { if (q.life <= 0) { q.visible = false; continue; } q.life -= dt * 0.55; q.visible = true; q.position.y += dt * 0.55; q.position.x += (q.dx + s(this.t * 4 + q.dx * 9) * 0.25) * dt; q.material.opacity = clamp01(q.life * 2); q.scale.setScalar(0.3); }
    this.bulbs.scale.y = 1; this.bulbs.material.color.setScalar(0.75 + 0.45 * Math.max(0, c(b * TAU)) * (play || end ? 1 : 0.3)); this.star.scale.setScalar(11 + (play || end ? c(b * TAU) * 0.6 : 0));
    const h = this.tallest; this.shoot(dt, end ? [s(this.t * 0.3) * 0.5, 1.6, 6.6, 0, 1.28, -0.4, 44] : [0, 1.45 + h * 0.15, 6.2 + (h - 1.2) * 0.8, 0, 1.2 + h * 0.1, -0.4, 44]);
  }
}
