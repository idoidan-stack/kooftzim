// The picture of the Crazy Kitchen: a warm kitchen, a big cauldron, the cooks, and a hungry dragon.
import * as THREE from '../../vendor/three/three.module.js';
import { PlayWorld, Sparks, canvasTexture, clamp01, ease, emojiTexture, glowTexture, merged, rand } from '../platform/play-world.js';
import { Dragon } from './dragon.js';

const TAU = Math.PI * 2, s = Math.sin, Z = 0.42; // Z: how far in front of the cooks the food falls
const disc = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const repeat = (t, x, y) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); return t; };
const ringTex = () => canvasTexture(128, (g) => { g.lineWidth = 9; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(64, 64, 56, 0, TAU); g.stroke(); });
const cakeTex = () => canvasTexture(128, (g) => {
  const r = g.createRadialGradient(64, 60, 8, 64, 64, 60); r.addColorStop(0, '#ffd98c'); r.addColorStop(0.75, '#f0ad4e'); r.addColorStop(1, '#c77b2c'); disc(g, 64, 64, 62, r);
  for (const [x, y] of [[44, 50], [82, 54], [62, 84], [78, 88], [40, 78]]) disc(g, x, y, 4, 'rgba(255,245,210,0.8)');
});
const tileTex = () => canvasTexture(128, (g) => { g.fillStyle = '#f7d9a8'; g.fillRect(0, 0, 128, 128); [['#ffe9c4', 3, 3], ['#ffe3b5', 67, 3], ['#ffe3b5', 3, 67], ['#ffe9c4', 67, 67]].forEach(([c, x, y]) => { g.fillStyle = c; g.fillRect(x, y, 58, 58); }); });
const woodTex = () => canvasTexture(256, (g) => {
  for (let i = 0; i < 4; i++) {
    g.fillStyle = ['#c98a52', '#bd7e48', '#d0935c', '#c48650'][i]; g.fillRect(0, i * 64, 256, 62); g.strokeStyle = 'rgba(110,65,30,0.25)'; g.lineWidth = 2;
    for (let k = 0; k < 3; k++) { const y = i * 64 + 14 + k * 17; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y - 6, 170, y + 10, 256, y); g.stroke(); }
  }
});
const eveningTex = () => canvasTexture(256, (g) => {
  const k = g.createLinearGradient(0, 0, 0, 256); k.addColorStop(0, '#3a3a86'); k.addColorStop(0.65, '#f08a7a'); k.addColorStop(1, '#ffd08a'); g.fillStyle = k; g.fillRect(0, 0, 256, 256); disc(g, 176, 70, 22, '#fff6d0');
  g.fillStyle = '#4a4a80'; g.beginPath(); g.moveTo(0, 256); g.lineTo(0, 190); g.quadraticCurveTo(60, 140, 120, 195); g.quadraticCurveTo(180, 150, 256, 200); g.lineTo(256, 256); g.fill();
});

export class KitchenWorld extends PlayWorld {
  constructor(runWorld) {
    super(runWorld); // views: 'stage' (menus) | 'play' | 'taste' | 'end'
    const scene = this.scene; this.lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra }); this.V = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.shapes = { box: new THREE.BoxGeometry(1, 1, 1), ball: new THREE.SphereGeometry(1, 16, 12), can: new THREE.CylinderGeometry(1, 1, 1, 20) };
    scene.background = new THREE.Color('#f3c98b'); scene.add(new THREE.HemisphereLight('#fff6e6', '#d39a66', 2));
    const sun = new THREE.DirectionalLight('#ffe6bd', 1.5); sun.position.set(-0.6, 1, 1); scene.add(sun);
    this._room(); this._cauldron(); this._tools0();
    this.food = new Map(); this.spare = []; this.tex = {}; this.dragon = new Dragon(scene); this.sparks = new Sparks(scene, 130); this._v = new THREE.Vector3();
    this.x = [0, 0]; this.rim = [0.9, 0.9]; this.reset();
  }

  _room() {
    const { box, ball, can } = this.shapes, { lam, scene, V } = this, P = [];
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 9), lam('#ffffff', { map: repeat(woodTex(), 4, 5) })); floor.rotation.x = -Math.PI / 2; floor.position.z = 1;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), lam('#ffffff', { map: repeat(tileTex(), 14, 7) })); wall.position.set(0, 3.5, -2.6); scene.add(floor, wall);
    for (const x of [-2.9, 2.9]) { // shelves with jars and bowls
      P.push([box, '#a8683a', [x, 1.95, -2.35], [2.2, 0.08, 0.45]], [box, '#a8683a', [x, 2.65, -2.35], [2.2, 0.08, 0.45]]);
      for (let i = 0; i < 6; i++) {
        const jx = x - 0.88 + i * 0.35, h = 0.2 + (i % 3) * 0.07;
        P.push([can, ['#e8604c', '#ffc94d', '#7cc36a', '#b58ad6', '#6db7e8', '#ff9a5c'][(i * 5 + (x > 0 ? 2 : 0)) % 6], [jx, 1.99 + h / 2, -2.3], [0.1, h, 0.1]], [can, '#8a5a34', [jx, 2.01 + h, -2.3], [0.085, 0.05, 0.085]]);
        if (i % 2) P.push([ball, ['#fff3d6', '#ff8f7a', '#9fd3c7'][i >> 1], [jx, 2.82, -2.3], [0.15, 0.13, 0.12]]);
      }
    }
    for (const x of [-3.2, 3.2]) { // counters
      P.push([box, '#e07a4f', [x, 0.45, -2.05], [2.8, 0.9, 0.95]], [box, '#fff1d8', [x, 0.93, -2.0], [2.95, 0.08, 1.1]]);
      for (const d of [-0.65, 0.65]) P.push([box, '#f0926a', [x + d, 0.46, -1.56], [1.1, 0.7, 0.03]], [ball, '#ffe1a1', [x + d + (x > 0 ? -0.4 : 0.4), 0.55, -1.53], 0.045]);
    }
    P.push([box, '#8a5a34', [0, 3.22, -2.4], [2.4, 0.07, 0.07]]); // peppers and garlic on strings
    for (let i = 0; i < 5; i++) P.push([can, '#6b4a3a', [-0.9 + i * 0.45, 3.0 - (i % 2) * 0.08, -2.4], [0.012, 0.42, 0.012]], [ball, ['#e0533f', '#f4e6c8', '#e0533f', '#7fb35c', '#f4e6c8'][i], [-0.9 + i * 0.45, 2.72 - (i % 2) * 0.08, -2.38], [0.09, 0.13, 0.08]]);
    P.push([new THREE.TorusGeometry(0.74, 0.07, 10, 32), '#a8683a', [0, 2.05, -2.55]], [box, '#a8683a', [0, 2.05, -2.56], [1.45, 0.05, 0.05]], [box, '#a8683a', [0, 2.05, -2.56], [0.05, 1.45, 0.05]]);
    scene.add(merged(P, V, true));
    const view = new THREE.Mesh(new THREE.CircleGeometry(0.72, 32), new THREE.MeshBasicMaterial({ map: eveningTex() })); view.position.set(0, 2.05, -2.58); scene.add(view);
  }

  _cauldron() {
    const { ball, can } = this.shapes, { lam, V } = this, C = this.cauldron = new THREE.Group(); this.scene.add(C); C.position.set(1.35, 0, -0.6);
    const iron = new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0], [0.3, 0.03], [0.46, 0.16], [0.52, 0.34], [0.46, 0.52], [0.42, 0.57], [0.47, 0.61], [0.49, 0.64], [0.45, 0.65], [0.41, 0.6], [0.42, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 30), lam('#4b4a66', { side: THREE.DoubleSide })); iron.position.y = 0.14;
    C.add(iron, merged([...[0, 1, 2].map((i) => [can, '#8a5430', [Math.cos(i * 2.1) * 0.2, 0.06, s(i * 2.1) * 0.2], [0.06, 0.6, 0.06], [Math.PI / 2, 0, i * 2.1]]), ...[-1, 1].map((d) => [new THREE.TorusGeometry(0.1, 0.025, 8, 16), '#6a6a8c', [d * 0.54, 0.55, 0], 1, [0, Math.PI / 2, 0]])], V, true));
    this.soup = new THREE.Mesh(new THREE.CircleGeometry(0.43, 28), lam('#f0b45a', { emissive: '#4a2a10' })); this.soup.rotation.x = -Math.PI / 2; this.soup.position.y = 0.71; this.soupColor = new THREE.Color('#f0b45a');
    this.swirl = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.022, 6, 24, 4.4), lam('#fff1cf')); this.swirl.rotation.x = -Math.PI / 2; this.swirl.position.y = 0.715;
    this.spoon = merged([[can, '#c98a4e', [0, 0.35, 0], [0.024, 0.85, 0.024]], [ball, '#c98a4e', [0, -0.08, 0], [0.075, 0.1, 0.05]]], V, true); C.add(this.soup, this.swirl, this.spoon);
    const glow = glowTexture([[0, 'rgba(255,245,200,1)'], [0.3, 'rgba(255,170,70,0.75)'], [1, 'rgba(255,90,30,0)']]), puff = glowTexture([[0, 'rgba(255,255,255,0.5)'], [0.6, 'rgba(255,255,255,0.22)'], [1, 'rgba(255,255,255,0)']]);
    this.fire = [0, 1, 2].map((i) => { const f = this.sprite(glow, 0.4, [(i - 1) * 0.2, 0.1, 0.32], { blending: THREE.AdditiveBlending }); C.add(f); return f; });
    this.steam = [0, 1, 2, 3].map((i) => { const f = this.sprite(puff, 0.4); C.add(f); f.k = i / 4; return f; });
  }

  // What the cooks hold: a pot for catching, a pan with a pancake, and the ring that closes in.
  _tools0() {
    const { lam, scene } = this, ring = ringTex(), top = lam('#ffffff', { map: cakeTex() }), side = lam('#d9933d'), M = (geo, mat) => new THREE.Mesh(geo, mat), flat = (g) => g.rotateX(-Math.PI / 2);
    this.tools = [0, 1].map(() => {
      const pot = new THREE.Group(), pan = new THREE.Group(), cake = M(new THREE.CylinderGeometry(0.19, 0.19, 0.035, 26), [side, top, top]);
      pot.add(M(new THREE.CylinderGeometry(0.23, 0.19, 0.2, 24, 1, true), lam('#e8503f', { side: THREE.DoubleSide })), M(new THREE.TorusGeometry(0.23, 0.018, 8, 28).rotateX(Math.PI / 2).translate(0, 0.1, 0), lam('#fff1d8')), M(flat(new THREE.CircleGeometry(0.21, 20)).translate(0, 0.03, 0), lam('#7a2f2a')), ...[-1, 1].map((d) => M(new THREE.TorusGeometry(0.05, 0.016, 8, 12).translate(d * 0.27, 0.04, 0), lam('#4b4a66'))));
      pan.add(M(new THREE.CylinderGeometry(0.25, 0.21, 0.06, 26), lam('#4b4a66')), M(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 8).rotateX(Math.PI / 2).translate(0, 0, -0.38), lam('#8a5430')));
      scene.add(pot, pan, cake); const r = this.sprite(ring, 0.6, [0, -9, 0]); r.renderOrder = 6;
      return { pot, pan, cake, ring: r, up: 0, v: 0, flip: false, bump: 0 };
    });
  }

  reset() {
    for (const q of this.food.values()) { q.visible = false; this.spare.push(q); } this.food.clear(); this.items = []; this.roles = [];
    this.turn = this.stir = this.tasteT = 0; this.reaction = null; this.at = null; this.put = [0, 0]; this.arc = [0, 0]; this.ringK = [null, null]; this.soupColor.set('#f0b45a'); this.dragon.mood = 'wait';
  }
  caught(o) { this.soupColor.lerp(new THREE.Color(o.color), 0.3); this.tools[o.who].bump = 1; this.sparks.burst(o.x, this.rim[o.who], 0.45, 8, 1.3, o.color); this.crew[o.who]?.smile(); }
  flip(i, good) { const t = this.tools[i]; t.v = good ? 4.4 : 2.1; t.up = 0.01; t.flip = good; if (good) { this.crew[i]?.smile(); this.sparks.burst(this.x[i], this.rim[i] + 0.2, 0.5, 14, 2, '#ffd35c'); } }
  salt(i) { const p = this.crew[i]; if (p) for (const b of ['haL', 'haR']) { this._v.setFromMatrixPosition(p.b[b].matrixWorld); this.sparks.burst(this._v.x, this._v.y, 0.35, 4, 0.5, '#ffffff', 4); } }

  update(dt, motions) {
    this.t += dt; const { view } = this, play = view === 'play', show = view === 'taste' || view === 'end', stage = view === 'stage', h = this.tallest;
    if (stage) this.standStage(dt, motions);
    else { this.arc = this.arc.map((a) => Math.max(0, a - dt * 1.6)); this.mirrorPlayers(dt, motions, { home: show ? 1.25 : 0.8, reach: show ? 0.2 : this.pair ? 0.62 : 1.15, gain: 2.9, cheer: view === 'end', z: 0, put: this.put, arc: this.arc.map((a) => s(a * Math.PI)) }); if (show && !this.pair) this.people[0].root.position.x += 1.15; }
    this.crew.forEach((p, i) => { this.x[i] = p.root.position.x; this.rim[i] = p.s.thigh + p.s.shin + p.s.foot + p.s.torso * 0.42; });
    // the cauldron: behind the cooks while catching, in front of whoever stirs or seasons
    const stirrer = play ? this.roles.indexOf('stir') : -1, c = this.cauldron.position, e = ease(dt, 3.5);
    const to = stage ? [1.35, -0.6] : show ? [0, 0.8] : stirrer >= 0 ? [this.x[stirrer], 0.62] : this.roles[0] === 'season' ? [this.pair ? 0 : this.x[0], 0.62] : [this.pair ? 0 : 1.75, -0.9];
    c.x += (to[0] - c.x) * e; c.z += (to[1] - c.z) * e; const size = this.cauldron.scale.x; this.cauldron.scale.setScalar(size + ((h > 1.5 ? 1.12 : 0.9) * (show ? 0.72 : 1) - size) * e);
    this.turn += this.stir * 0.5; this.stir *= 1 - Math.min(1, dt * 6); const a = this.turn * TAU, t = this.t;
    this.spoon.visible = view !== 'end'; this.spoon.position.set(Math.cos(a) * 0.17, 0.74, s(a) * 0.17); this.spoon.rotation.set(-s(a) * 0.25, 0, Math.cos(a) * 0.25 - 0.15); this.swirl.rotation.z = -a;
    this.soup.material.color.lerp(this.soupColor, e); this.fire.forEach((f, i) => { const k = 0.34 + 0.09 * s(t * (9 + i * 2) + i); f.scale.set(k, k * 1.5, 1); });
    this.steam.forEach((q, i) => { q.k = (q.k + dt * 0.28) % 1; q.position.set(s(q.k * 5 + i) * 0.12, 0.75 + q.k * 0.9, 0); q.scale.setScalar(0.3 + q.k * 0.5); q.material.opacity = s(q.k * Math.PI) * 0.75; });
    this._tools(play); this._toolsFly(dt); this._food(dt); this._dragon(dt); this.sparks.update(dt);
    const wide = this.pair ? 0.85 : 0; this.shoot(dt, show ? [s(t * 0.3) * 0.25, 1.35, 4.5 + wide * 0.5, 0, view === 'end' ? 1.22 : 1.0, 0, 42] : [0, h * 0.75 + 0.55, 2.1 + h * 1.5 + wide, 0, h * 0.78, 0, 44]);
  }
  _toolsFly(dt) { for (const t of this.tools) { t.bump = Math.max(0, t.bump - dt * 4); if (t.up > 0) { t.up += t.v * dt; t.v -= 9.8 * dt; if (t.up <= 0) { t.up = 0; t.flip = false; t.bump = 1; } } } }
  _tools(play) {
    this.tools.forEach((t, i) => {
      const p = this.crew[i], role = play && p ? this.roles[i] : null, x = this.x[i], y = this.rim[i], z = p ? p.s.depth + 0.3 : 0.4, hop = p ? p.body.position.y * 0.5 : 0, b = t.bump * 0.12;
      t.pot.visible = role === 'catch'; t.pan.visible = t.cake.visible = role === 'flip';
      t.pot.position.set(x, y - 0.1 - t.bump * 0.05, z); t.pot.scale.set(1 + b, 1 - b, 1 + b);
      t.pan.position.set(x, y - 0.08 + hop, z); t.pan.rotation.x = t.up > 0 ? 0 : 0.18; t.cake.position.set(x, y - 0.02 + t.up + hop, z); t.cake.rotation.x = 0.22 + t.up * (t.flip ? 5.5 : 0.6);
      const k = this.ringK[i], on = role === 'flip' && k != null && k < 1 && t.up === 0; t.ring.visible = on;
      if (on) { const q = Math.max(0, k), r = 0.52 + q * 1.25; t.ring.position.set(x, y + 0.02, z + 0.05); t.ring.scale.set(r, r, 1); t.ring.material.opacity = 1 - q * 0.6; t.ring.material.color.set(k < 0.13 ? '#6dffa5' : '#ffffff'); }
    });
  }
  _food(dt) {
    const live = new Set(this.items), c = this.cauldron.position; for (const [o, q] of this.food) if (!live.has(o)) { q.visible = false; this.spare.push(q); this.food.delete(o); }
    for (const o of this.items) {
      let q = this.food.get(o); if (!q) { const map = (this.tex[o.icon] ??= emojiTexture(o.icon)); q = this.spare.pop() ?? this.sprite(map, 0.4); q.material.map = map; q.material.needsUpdate = true; q.visible = true; q.renderOrder = 3; this.food.set(o, q); }
      const m = q.material; m.opacity = 1;
      if (!o.over) { q.position.set(o.x, o.y + 0.12, Z); q.scale.setScalar(0.42 * Math.min(1, o.age / 0.3)); m.rotation = o.spin * o.age * 0.8; }
      else if (o.over === 'caught') { // hop, into the soup
        const u = clamp01(o.end / 0.75), x0 = this.x[o.who]; q.position.set(x0 + (c.x - x0) * u, o.y + (0.75 - o.y) * u + s(u * Math.PI) * 0.9, Z + (c.z - Z) * u); q.scale.setScalar(0.36 * (1 - u * 0.4)); if (u === 1) m.opacity = 0;
        if (u === 1 && !o.in) { o.in = true; this.sparks.burst(c.x, 0.75, c.z, 8, 1.2, o.color, 4); }
      } else { const u = o.end; q.position.set(o.x + o.spin * u * 0.5, Math.max(0.12, o.y - u * 2.4 + Math.abs(s(u * 7)) * 0.25 * (1 - u)), Z); q.scale.set(0.4, 0.4 - 0.12 * clamp01(u * 2), 1); m.opacity = clamp01(1.2 - u); }
    }
  }
  _dragon(dt) {
    const d = this.dragon, { view } = this, show = view === 'taste' || view === 'end', e = ease(dt, 2.6), to = show ? [0, -0.15] : view === 'stage' ? [-1.5, -1.1] : [this.pair ? 0 : -1.85, -1.5];
    d.root.position.x += (to[0] - d.root.position.x) * e; d.root.position.z += (to[1] - d.root.position.z) * e;
    if (view === 'taste') {
      const t = (this.tasteT += dt), was = d.mood; d.mood = t < 1.6 ? 'sniff' : t < 3.6 ? 'eat' : this.reaction ?? 'yum'; if (d.mood !== was) this.onMood?.(d.mood);
      const now = (perSec) => Math.random() < dt * perSec, S = this.sparks, y = 1.32;
      if (d.mood === 'fire' && now(40)) for (const c of ['#ff7a2a', '#ffd23f']) S.burst(rand(-0.1, 0.1), y - 0.05, 0.7, 2, 2.6, c, -1.5);
      else if (d.mood === 'tears' && now(14)) for (const x of [-0.25, 0.25]) S.burst(x, y + 0.2, 0.5, 2, 0.9, '#7fd0ff', 5);
      else if (d.mood === 'cold' && now(12)) S.burst(rand(-0.6, 0.6), y + rand(0, 0.6), 0.5, 1, 0.5, '#e6f6ff', 0.6);
      else if (d.mood === 'hiccup' && now(5)) S.burst(0, y, 0.7, 4, 1, '#b8f0ff', -0.8);
      else if (d.mood === 'yum' && now(9)) S.burst(rand(-0.5, 0.5), y + 0.5, 0.4, 2, 0.9, '#ff7fa8', -0.6);
    } else d.mood = view === 'end' ? 'dance' : view === 'stage' || this.roles.includes('flip') ? 'look' : 'wait';
    d.update(dt, show ? 0 : this.x[0] - d.root.position.x);
  }
}
