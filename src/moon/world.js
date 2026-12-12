// Moon Guards in 3D: a soft platform of clouds in front of a big sleeping moon. The characters
// face the players like a mirror; their own hands touch the things that float in front of them.
import * as THREE from '../../vendor/three/three.module.js';
import { PlayWorld, canvasTexture, clamp01, ease, glowTexture, rand, skyDome } from '../platform/play-world.js';

export const HOME = 0.78;   // two players: each stands this far from the middle, m
const PLANE = 0.3;          // the things to catch float this far in front of the characters
const BUBBLES = ['#8fe3ff', '#ffb3e0', '#c9b3ff', '#b5ffd0'];
const TAU = Math.PI * 2;

// ---- pictures (all drawn here, no files) ----
const face = (g, x, y, s, { sleepy = true, color = '#4a3f78' } = {}) => {
  g.strokeStyle = color; g.fillStyle = color; g.lineWidth = s * 0.1; g.lineCap = 'round';
  for (const d of [-1, 1]) { g.beginPath(); if (sleepy) g.arc(x + d * s * 0.42, y, s * 0.17, 0.15, Math.PI - 0.15); else g.arc(x + d * s * 0.42, y, s * 0.08, 0, TAU); sleepy ? g.stroke() : g.fill(); }
  g.beginPath(); g.arc(x, y + s * 0.32, s * 0.15, 0.2, Math.PI - 0.2); g.stroke();
};
const puff = (g, list, color) => { g.fillStyle = color; for (const [x, y, r] of list) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } };
const CLOUD = [[76, 150, 44], [128, 112, 56], [182, 146, 46], [128, 162, 46]];
const bubbleTex = (color) => canvasTexture(256, (g) => {
  const a = g.createRadialGradient(128, 128, 40, 128, 128, 118); a.addColorStop(0, 'rgba(255,255,255,0.10)'); a.addColorStop(0.75, `${color}66`); a.addColorStop(1, color);
  g.fillStyle = a; g.beginPath(); g.arc(128, 128, 116, 0, TAU); g.fill(); g.lineWidth = 7; g.strokeStyle = 'rgba(255,255,255,0.95)'; g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.ellipse(86, 78, 26, 15, -0.7, 0, TAU); g.fill();
  g.fillStyle = '#ffe27a'; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 24 : 52, q = i * Math.PI / 5 - Math.PI / 2; g.lineTo(128 + Math.cos(q) * r, 136 + Math.sin(q) * r); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = '#ffffff'; g.stroke(); g.fill();
});
const grumpyTex = () => canvasTexture(256, (g) => { puff(g, CLOUD.map(([x, y, r]) => [x, y, r + 7]), '#ffffff'); puff(g, CLOUD, '#8d8aa8'); face(g, 128, 134, 70, { color: '#34305a' }); g.font = '900 46px Arial'; g.fillStyle = '#ffffff'; g.fillText('z', 196, 72); g.font = '900 32px Arial'; g.fillText('z', 226, 44); });
const stormTex = (tint) => canvasTexture(256, (g) => {
  puff(g, CLOUD.map(([x, y, r]) => [x, y, r + 8]), '#ffffff'); puff(g, CLOUD, tint);
  g.fillStyle = '#ffd93d'; g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.lineJoin = 'round'; g.beginPath(); for (const [x, y] of [[132, 120], [100, 180], [126, 178], [108, 236], [166, 162], [138, 164], [160, 120]]) g.lineTo(x, y); g.closePath(); g.stroke(); g.fill();
});
const meteorTex = () => canvasTexture(256, (g) => {
  const a = g.createRadialGradient(128, 128, 30, 128, 128, 126); a.addColorStop(0, '#fff6c9'); a.addColorStop(0.45, '#ffb347'); a.addColorStop(0.7, 'rgba(255,110,70,0.75)'); a.addColorStop(1, 'rgba(255,90,90,0)'); g.fillStyle = a; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#c9744f'; g.strokeStyle = '#fff0c4'; g.lineWidth = 7; g.beginPath(); g.arc(128, 128, 66, 0, TAU); g.fill(); g.stroke();
  puff(g, [[104, 92, 12], [160, 160, 14], [96, 160, 9]], '#a85a3c'); face(g, 130, 122, 60, { sleepy: false, color: '#4a2618' });
});
const ringTex = () => canvasTexture(256, (g) => { g.lineWidth = 16; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(128, 128, 112, 0, TAU); g.stroke(); });
const targetTex = () => canvasTexture(256, (g) => { g.fillStyle = 'rgba(255,226,122,0.28)'; g.beginPath(); g.arc(128, 128, 104, 0, TAU); g.fill(); g.setLineDash([34, 20]); g.lineWidth = 12; g.strokeStyle = '#ffe27a'; g.stroke(); });
const handsTex = () => canvasTexture(256, (g) => { g.font = '110px "Segoe UI Emoji", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🤲', 128, 138); });

class Moon {
  constructor(scene) {
    const g = this.root = new THREE.Group(); g.position.set(0, 3.25, -8.5); g.scale.setScalar(0.82); scene.add(g);
    const mat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, fog: false, ...extra });
    const R = 2.7; g.add(new THREE.Mesh(new THREE.SphereGeometry(R, 36, 24), mat('#ffeeb8', { emissive: '#8a6a3c' })));
    const on = (mesh, ax, ay, r = R) => { mesh.position.set(Math.sin(ax) * Math.cos(ay) * r, Math.sin(ay) * r, Math.cos(ax) * Math.cos(ay) * r); mesh.lookAt(mesh.position.clone().multiplyScalar(2)); g.add(mesh); return mesh; };
    for (const [x, y, r] of [[-0.95, 0.5, 0.34], [0.95, -0.55, 0.3], [0.75, 0.75, 0.2], [-0.5, -0.8, 0.24], [-1.1, -0.2, 0.18]]) on(new THREE.Mesh(new THREE.CircleGeometry(r, 20), mat('#f0d48e', { emissive: '#7a5a30' })), x, y, R + 0.03);
    const ink = new THREE.MeshBasicMaterial({ color: '#5a4480', fog: false }), pink = new THREE.MeshBasicMaterial({ color: '#ffab9e', transparent: true, opacity: 0.75, fog: false });
    this.closed = [-1, 1].map((d) => { const m = on(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 6, 16, Math.PI), ink), d * 0.34, 0.2, R + 0.03); m.rotateZ(Math.PI); return m; });
    this.open = [-1, 1].map((d) => on(new THREE.Mesh(new THREE.CircleGeometry(0.2, 20), ink), d * 0.34, 0.2, R + 0.04));
    for (const d of [-1, 1]) on(new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), pink), d * 0.56, 0.0, R + 0.02);
    this.mouth = on(new THREE.Mesh(new THREE.CircleGeometry(0.22, 20), ink), 0, -0.1, R + 0.04);
    // a night cap
    const cap = new THREE.Group(); cap.position.set(0.55, R * 0.86, 0.2); cap.rotation.z = -0.32; g.add(cap);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.35, 2.1, 20), mat('#7a6ae0', { emissive: '#2f2780' })); cone.position.y = 0.85; cap.add(cone);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.24, 8, 24).rotateX(Math.PI / 2), mat('#ffffff', { emissive: '#777799' })); rim.position.y = -0.15; cap.add(rim);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), mat('#ffffff', { emissive: '#777799' })); ball.position.y = 2.0; cap.add(ball);
    this.awake = 0; this.t = 0;
  }
  // awakeTo: 0 = asleep, 1 = woken up and yawning. happy: smiling in its sleep at the end
  update(dt, awakeTo, happy) {
    this.t += dt; this.awake += (awakeTo - this.awake) * ease(dt, 5);
    const on = this.awake > 0.5; for (const m of this.closed) m.visible = !on; for (const m of this.open) m.visible = on;
    const yawn = on ? 1.1 + 0.5 * Math.sin(this.t * 3) : 0.42 + 0.14 * Math.sin(this.t * 1.4);
    this.mouth.scale.set(happy ? 1.5 : 0.75 + yawn * 0.25, happy ? 0.35 : yawn, 1);
    this.root.rotation.z = Math.sin(this.t * 0.5) * 0.04 + this.awake * Math.sin(this.t * 14) * 0.015; this.root.position.y = 3.25 + Math.sin(this.t * 0.7) * 0.09;
  }
}

export class MoonWorld extends PlayWorld {
  constructor(runWorld) {
    super(runWorld); // views: 'stage' (menus) | 'play' | 'end'
    const scene = this.scene, lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
    scene.add(new THREE.HemisphereLight('#cfc6ff', '#8468ad', 1.9));
    const key = new THREE.DirectionalLight('#fff0d8', 1.5); key.position.set(0.5, 0.9, 1); scene.add(key);
    scene.fog = new THREE.Fog('#8a6cc0', 8, 45);
    scene.add(skyDome('#1d1a5c', '#b070c4'));
    this.sprite(glowTexture([[0, 'rgba(255,240,190,0.85)'], [0.45, 'rgba(255,220,170,0.4)'], [1, 'rgba(255,200,200,0)']]), 13, [0, 3.25, -11.5]).renderOrder = -2;
    const sp = []; for (let i = 0; i < 150; i++) { const a = rand(-1.4, 1.4), h = rand(0.05, 1.1); sp.push(Math.sin(a) * 180 * Math.cos(h), Math.sin(h) * 180, -Math.cos(a) * 180 * Math.cos(h)); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    const dots = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#fff8e0', size: 1.2, fog: false, transparent: true, opacity: 0.85, depthWrite: false })); dots.renderOrder = -2; scene.add(dots);
    const ball = new THREE.SphereGeometry(1, 12, 8);
    this.instanced(ball, lam('#c9b8ee', { emissive: '#2c2158' }), 26, (o, i, c) => { // the platform
      const a = i / 26 * TAU, r = i % 2 ? 1.9 : 1.25; o.position.set(Math.cos(a) * r * 1.15, -0.36 - (i % 3) * 0.05, Math.sin(a) * r * 0.62); o.scale.set(rand(0.6, 0.85), 0.4, rand(0.5, 0.65)); c.set(i % 3 ? '#fdf6ff' : '#f2dcff');
    });
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 1.9, 0.3, 36), lam('#c9b8ee', { emissive: '#2c2158' })); floor.scale.z = 0.62; floor.position.y = -0.155; scene.add(floor);
    this.instanced(ball, lam('#b9a3e4', { emissive: '#33245f' }), 90, (o, i, c) => { // a sea of clouds
      o.position.set(rand(-26, 26), rand(-2.7, -1.5), rand(-34, -1.5)); const s = rand(1.4, 3.2); o.scale.set(s * 1.4, s * 0.5, s); c.set(['#f3d5f5', '#d9c8fa', '#ffdce8'][i % 3]);
    });
    this.moon = new Moon(scene);

    this.tex = { bubble: BUBBLES.map(bubbleTex), grumpy: grumpyTex(), storm: ['#6d7bc9', '#7a68bf', '#5f8fc0'].map(stormTex), meteor: meteorTex(), ring: ringTex(), target: targetTex(), hands: handsTex(), glow: glowTexture([[0, 'rgba(255,250,210,1)'], [0.3, 'rgba(255,226,130,0.65)'], [1, 'rgba(255,200,120,0)']]) };
    this.shown = new Map(); // item → its sprites
    this.spare = [];
    // light on the hands, and the trail they leave
    this.trails = [0, 1, 2, 3].map(() => ({ at: [], glow: this.sprite(this.tex.glow, 0.42, [0, -9, 0], { blending: THREE.AdditiveBlending }) }));
    this.N = 14; const tg = new THREE.BufferGeometry(), count = this.N * 4;
    tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3)); tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    this.trail = new THREE.Points(tg, new THREE.PointsMaterial({ map: this.tex.glow, size: 0.3, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.trail.frustumCulled = false; this.trail.renderOrder = 5; scene.add(this.trail);
    // sparks
    this.sparks = Array.from({ length: 70 }, () => ({ p: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3(), life: 0 })); this.sparkAt = 0;
    const kg = new THREE.BufferGeometry(); kg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(70 * 3).fill(-9), 3));
    this.sparkDots = new THREE.Points(kg, new THREE.PointsMaterial({ map: this.tex.glow, size: 0.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.sparkDots.frustumCulled = false; this.sparkDots.renderOrder = 6; scene.add(this.sparkDots);
    this.wakeFor = 0; this.items = []; this.bodies = [null, null]; this._v = new THREE.Vector3();
  }

  reset() { this.items = []; this.wakeFor = 0; for (const [, s] of this.shown) this._hide(s); this.shown.clear(); this.bodies = [null, null]; this.at = null; }
  wake() { this.wakeFor = 1.8; }
  // Where each player stands and how far they reach, for the rules.
  homes() { return this.crew.map((p, i) => { const s = p.s, hip = s.thigh + s.shin + s.foot; return { x: this.pair ? (i ? -HOME : HOME) : 0, sh: hip + s.torso * 0.95, arm: s.upper + s.fore, hip }; }); }
  burst(x, y, n = 12, speed = 1.6) {
    for (let i = 0; i < n; i++) { const s = this.sparks[this.sparkAt = (this.sparkAt + 1) % this.sparks.length], a = rand(0, TAU), v = rand(0.4, 1) * speed; s.p.set(x, y, PLANE + 0.05); s.v.set(Math.cos(a) * v, Math.sin(a) * v + 0.5, rand(-0.3, 0.6)); s.life = rand(0.5, 0.9); }
  }

  _get(map, extra = {}) {
    const s = this.spare.pop() ?? this.sprite(map, 1); s.material.map = map; s.material.color.set('#ffffff'); s.material.rotation = 0; s.material.opacity = 1; s.material.blending = extra.add ? THREE.AdditiveBlending : THREE.NormalBlending; s.material.needsUpdate = true; s.center.set(0.5, 0.5); s.renderOrder = extra.order ?? 2; s.visible = true; return s;
  }
  _hide(list) { for (const s of Object.values(list)) { s.visible = false; this.spare.push(s); } }

  _items(dt) {
    const live = new Set(this.items), put = (s, x, y, size, z = PLANE) => { s.position.set(x, y, z); s.scale.set(size, size, 1); };
    for (const [o, s] of this.shown) if (!live.has(o)) { this._hide(s); this.shown.delete(o); }
    for (const o of this.items) {
      let s = this.shown.get(o);
      if (!s) {
        s = o.kind === 'meteor' ? { target: this._get(this.tex.target, { order: 1 }), ring: this._get(this.tex.ring, { order: 1 }), tail: this._get(this.tex.glow, { add: true }), tail2: this._get(this.tex.glow, { add: true }), main: this._get(this.tex.meteor, { order: 3 }) }
          : o.kind === 'storm' ? { main: this._get(this.tex.storm[o.look % 3]) } : { main: this._get(o.kind === 'grumpy' ? this.tex.grumpy : this.tex.bubble[o.look % 4]) };
        if (o.big) s.hands = this._get(this.tex.hands, { order: 2 });
        this.shown.set(o, s);
      }
      const pop = Math.min(1, o.age / 0.35), bob = Math.sin(this.t * 2 + o.id * 1.7) * 0.025, m = s.main.material, gone = o.over ? clamp01(o.end / 0.35) : 0;
      if (o.kind === 'meteor') {
        const R = o.r * 2.5, k = clamp01(o.age / o.flight), e = k * k * (3 - 2 * k) * 0.35 + k * 0.65, sx = o.x + o.from * 4.6, sy = o.y + 3.4;
        let x = sx + (o.x - sx) * e, y = sy + (o.y - sy) * e, z = PLANE + (1 - k) * -1.5, size = R * (0.65 + 0.35 * k);
        if (o.over === 'hit') { const u = o.end; x = o.x + o.from * 3.4 * u; y = o.y + 3.2 * u - 1.2 * u * u; size = R * Math.max(0, 1 - u * 0.75); m.rotation = u * 11; } // boing
        else if (o.over === 'through') { const u = clamp01(o.end / 0.8); x = o.x * (1 - u); y = o.y + (3.4 - o.y) * u; z = PLANE - 6 * u; size = R * (1 - u * 0.6); m.opacity = 1 - clamp01((u - 0.8) * 5); }
        else m.rotation = Math.sin(this.t * 5) * 0.12;
        put(s.main, x, y, size, z); const dx = x - (o.wasX ?? x), dy = y - (o.wasY ?? y), l = Math.hypot(dx, dy) || 1; o.wasX = x; o.wasY = y;
        put(s.tail, x - dx / l * size * 0.45, y - dy / l * size * 0.45, size * 1.2, z - 0.02); put(s.tail2, x - dx / l * size * 0.85, y - dy / l * size * 0.85, size * 0.85, z - 0.03); s.tail.material.opacity = s.tail2.material.opacity = o.over ? 0.3 * (1 - gone) : 0.75;
        // where it will arrive: the ring closes in on the circle
        const near = o.over ? 1 - gone : 1, T = (o.r + 0.16) * 2; put(s.target, o.x, o.y, T * (1 + 0.04 * Math.sin(this.t * 7))); put(s.ring, o.x, o.y, T * (1 + (1 - k) * (o.big ? 0.8 : 1.5)));
        s.target.material.opacity = near * pop; s.ring.material.opacity = near * pop * 0.9; s.target.material.rotation = this.t * 0.7; s.ring.material.color.set(k > 0.86 ? '#7dffb0' : '#ffffff');
        if (s.hands) { put(s.hands, o.x, o.y - 0.02, 0.5); s.hands.material.opacity = o.over ? 0 : 0.95 * (1 - clamp01((k - 0.75) * 5)); }
      } else if (o.kind === 'storm') {
        const size = o.r * 2.7;
        if (o.over === 'hit') { // cut in two: the same picture twice, each half falling to its side
          if (!s.other) { s.other = this._get(this.tex.storm[o.look % 3]); s.star = this._get(this.tex.glow, { add: true, order: 4 }); s.main.center.set(0.5, 0.5); }
          const u = o.end, f = 1 - clamp01(u / 0.8), sp = u * 1.3; put(s.main, o.x - Math.sin(o.cut) * sp * 0.7 - 0.06, o.y + Math.cos(o.cut) * sp * 0.4 - u * u, size * (0.75 * f + 0.1)); put(s.other, o.x + Math.sin(o.cut) * sp * 0.7 + 0.06, o.y - Math.cos(o.cut) * sp * 0.4 - u * u, size * (0.75 * f + 0.1));
          m.opacity = s.other.material.opacity = f; m.rotation = u * 3; s.other.material.rotation = -u * 3; put(s.star, o.x, o.y, 0.5 + u * 1.2); s.star.material.opacity = f;
        } else { put(s.main, o.x + (o.wobble > 0 ? Math.sin(this.t * 40) * 0.03 : 0), o.y + bob, size * pop * (o.over ? 1 - gone : 1)); m.opacity = 1 - gone; }
      } else {
        const size = o.r * 2.35, tired = o.kind === 'bubble' && !o.over ? clamp01((o.age - o.life + 1.4) / 1.4) : 0; // about to leave: it trembles
        const grow = o.over === 'hit' ? 1 + gone * 0.7 : o.over === 'woke' ? 1 + 0.15 * Math.sin(o.end * 30) : 1 - gone; put(s.main, o.x + tired * Math.sin(this.t * 25) * 0.012, o.y + bob + (o.over === 'woke' ? o.end : 0), size * pop * grow); m.opacity = o.over === 'woke' ? 1 - clamp01(o.end / 1.2) : 1 - gone;
      }
    }
  }

  // motions: one per player
  update(dt, motions) {
    this.t += dt; this.wakeFor = Math.max(0, this.wakeFor - dt);
    this.moon.update(dt, this.wakeFor > 0 ? 1 : 0, this.view === 'end');
    if (this.view === 'stage') { this.standStage(dt, motions); this.bodies = [null, null]; }
    else this._players(dt, motions);
    this._hands(dt); this._items(dt);
    const sp = this.sparkDots.geometry.attributes.position;
    this.sparks.forEach((s, i) => { if (s.life > 0) { s.life -= dt; s.v.y -= dt * 2.2; s.p.addScaledVector(s.v, dt); if (s.life <= 0) s.p.y = -9; } sp.setXYZ(i, s.p.x, s.p.y, s.p.z); }); sp.needsUpdate = true;
    const h = this.tallest, wide = this.pair ? 1 : 0;
    this.shoot(dt, this.view === 'end' ? [Math.sin(this.t * 0.2) * 0.4, 1.7, 5.6, 0, 2.0, -2, 46] : [0, h * 0.8 + 0.1, 1.75 + h * 1.3 + wide * 0.75, 0, h * 0.8, 0, 44]);
  }

  _players(dt, motions) {
    const end = this.view === 'end';
    this.bodies = this.crew.map((p, i) => {
      const m = motions[i], live = !!m?.body && !end, home = this.pair ? (i ? -HOME : HOME) : 0;
      const mid = this.pair ? (i ? 0.32 : 0.68) : 0.5, off = live ? Math.max(-0.75, Math.min(0.75, (m.body.hipX - mid) * (this.pair ? 1.6 : 2.2))) : 0;
      p.animate({ dt, speed: 0, arc: 0, jumpHeight: 0, crouch: 0, lane: 0, world: live ? m.world : null, lm: live ? m.lm : null, posing: true, kbPose: null, hit: 0, mood: end ? 'cheer' : 'mirror', boost: 0 });
      this.off ??= [0, 0]; this.off[i] += (off - this.off[i]) * ease(dt, 8);
      p.root.position.set(home + this.off[i], 0, 0); p.root.visible = true; p.root.updateMatrixWorld(true);
      if (!live) return null;
      const at = (b) => { this._v.setFromMatrixPosition(p.b[b].matrixWorld); return [this._v.x, this._v.y]; }, P = Object.fromEntries(['pelvis', 'chest', 'head', 'uaL', 'faL', 'haL', 'uaR', 'faR', 'haR', 'shL', 'ftL', 'shR', 'ftR'].map((b) => [b, at(b)]));
      const was = this.bodies[i]?.hands, hands = ['haL', 'haR'].map((b, k) => { // the palm is a little further than the wrist
        const el = P[k ? 'faR' : 'faL'], [x, y] = [P[b][0] + (P[b][0] - el[0]) * 0.3, P[b][1] + (P[b][1] - el[1]) * 0.3], o = was?.[k];
        const v = o ? Math.hypot(x - o.x, y - o.y) / Math.max(dt, 0.01) : 0; return { x, y, px: o?.x ?? x, py: o?.y ?? y, v: o ? Math.max(v, o.v * (1 - dt * 7)) : 0 }; // the speed of a swipe, steady between camera pictures
      });
      const limb = (a, b, r) => [...P[a], ...P[b], r], s = p.s;
      return { hands, parts: [limb('pelvis', 'head', s.waist), [P.head[0], P.head[1] + s.head, P.head[0], P.head[1] + s.head, s.head], limb('uaL', 'faL', 0.05), limb('faL', 'haL', 0.05), limb('uaR', 'faR', 0.05), limb('faR', 'haR', 0.05), limb('pelvis', 'shL', 0.06), limb('shL', 'ftL', 0.06), limb('pelvis', 'shR', 0.06), limb('shR', 'ftR', 0.06)] };
    });
    while (this.bodies.length < 2) this.bodies.push(null);
  }

  _hands() {
    const pos = this.trail.geometry.attributes.position, col = this.trail.geometry.attributes.color;
    this.trails.forEach((tr, i) => {
      const h = this.bodies[i >> 1]?.hands[i % 2];
      if (h) { tr.at.unshift([h.x, h.y, clamp01((h.v - 0.5) / 1.6)]); tr.at.length = Math.min(tr.at.length, this.N); } else tr.at.length = 0;
      tr.glow.visible = !!h; if (h) tr.glow.position.set(h.x, h.y, PLANE);
      for (let k = 0; k < this.N; k++) { const q = tr.at[k], j = i * this.N + k; if (!q) { pos.setXYZ(j, 0, -9, 0); continue; } const f = (1 - k / this.N) * q[2]; pos.setXYZ(j, q[0], q[1], PLANE + 0.02); col.setXYZ(j, f, f * 0.9, f * (i > 1 ? 0.5 : 1)); }
    });
    pos.needsUpdate = col.needsUpdate = true;
  }
}
