// The Sleeping Giant in 3D: a moonlit forest, a path, and an old giant of mossy stone.
// Like the garden it uses the platform's renderer and on-screen characters, with its own scene.
import * as THREE from '../../vendor/three/three.module.js';
import { STAGE_CENTER } from '../game.js';
import { Person } from '../human.js';
import { GIANT } from '../config.js';

const SIDE = 0.62;                       // two players: each stands this far from the middle, m
const GIANT_Z = -(GIANT.pathMeters + 3.4); // he sits a little behind the last fruit
const rand = (a, b) => a + Math.random() * (b - a);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (dt, speed) => 1 - Math.exp(-dt * speed);

function canvasTexture(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glowTexture = (stops) => canvasTexture(128, (g) => {
  const grd = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  for (const [at, col] of stops) grd.addColorStop(at, col);
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
});

// Many simple shapes in one mesh. parts = [[geometry, color, position, scale, rotation]]
function merged(parts, material) {
  const pos = [], col = [], o = new THREE.Object3D(), v = new THREE.Vector3(), c = new THREE.Color();
  for (const [geo, color, p, s = 1, r = [0, 0, 0]] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo, a = g.attributes.position;
    o.position.set(...p); Array.isArray(s) ? o.scale.set(...s) : o.scale.setScalar(s); o.rotation.set(...r); o.updateMatrix();
    for (let i = 0; i < a.count; i++) {
      if (i % 3 === 0) { c.set(color); c.offsetHSL(0, 0, rand(-0.025, 0.025)); } // every face a slightly different stone
      v.fromBufferAttribute(a, i).applyMatrix4(o.matrix); pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeVertexNormals();
  return new THREE.Mesh(out, material);
}

const ROCK = new THREE.IcosahedronGeometry(1, 1), CHIP = new THREE.IcosahedronGeometry(1, 0);
const STONE = '#a9aec4', STONE2 = '#959bb6', STONE3 = '#c0c4d4', MOSS = '#5fae6b', MOSS2 = '#7cc47a';

class Giant {
  constructor(scene) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const root = this.root = new THREE.Group(); root.position.z = GIANT_Z; scene.add(root);
    this.torso = new THREE.Group(); root.add(this.torso);
    this.torso.add(merged([
      [ROCK, STONE2, [0, 1.35, -0.1], [1.75, 1.5, 1.25]], [ROCK, STONE, [0, 2.45, -0.1], [1.65, 1.0, 1.05]],
      [CHIP, MOSS, [-1.35, 3.05, 0], [0.75, 0.32, 0.65]], [CHIP, MOSS2, [1.35, 3.05, -0.1], [0.7, 0.3, 0.6]], // moss on the shoulders
      [new THREE.CylinderGeometry(0.07, 0.1, 0.36, 6), '#f3ead8', [1.45, 3.42, 0.1]], [new THREE.SphereGeometry(0.27, 8, 4, 0, 6.3, 0, 1.6), '#ff7a6b', [1.45, 3.52, 0.1]],
      [new THREE.CylinderGeometry(0.05, 0.07, 0.24, 6), '#f3ead8', [1.1, 3.4, 0.35]], [new THREE.SphereGeometry(0.17, 8, 4, 0, 6.3, 0, 1.6), '#ffb14d', [1.1, 3.48, 0.35]],
    ], mat));
    root.add(merged([ // legs, stretched out to the sides
      [ROCK, STONE, [-1.45, 0.62, 0.9], [0.68, 0.62, 1.15], [0, -0.3, 0]], [ROCK, STONE, [1.45, 0.62, 0.9], [0.68, 0.62, 1.15], [0, 0.3, 0]],
      [ROCK, STONE3, [-1.85, 0.6, 2.1], [0.55, 0.72, 0.42]], [ROCK, STONE3, [1.85, 0.6, 2.1], [0.55, 0.72, 0.42]],
      [CHIP, MOSS, [-1.5, 1.15, 0.8], [0.42, 0.16, 0.5]], [CHIP, MOSS2, [1.6, 1.17, 1.0], [0.36, 0.14, 0.4]],
    ], mat));
    this.arms = [-1, 1].map((d) => { // the pivot is the shoulder
      const g = new THREE.Group(); g.position.set(d * 1.72, 2.7, 0.05); this.torso.add(g);
      g.add(merged([[ROCK, STONE3, [0, 0, 0], 0.62], [ROCK, STONE, [d * 0.18, -0.85, 0.2], [0.42, 0.72, 0.42], [-0.2, 0, 0]], [ROCK, STONE3, [d * 0.02, -1.7, 0.62], [0.5, 0.48, 0.55]]], mat));
      return g;
    });
    const head = this.head = new THREE.Group(); head.position.set(0, 3.15, 0.15); this.torso.add(head);
    head.add(merged([
      [ROCK, STONE, [0, 0.8, 0], [1.22, 1.08, 1.02]], [ROCK, STONE3, [0, 0.72, 1.1], [0.3, 0.36, 0.36]],
      [CHIP, STONE2, [-1.2, 0.8, 0], [0.25, 0.4, 0.3]], [CHIP, STONE2, [1.2, 0.8, 0], [0.25, 0.4, 0.3]],
      ...[[0, 1.85, 0, 0.62], [-0.6, 1.68, 0.1, 0.5], [0.6, 1.7, 0.05, 0.52], [-0.95, 1.35, -0.1, 0.4], [0.95, 1.35, -0.15, 0.42], [0.2, 1.75, 0.5, 0.36], [-0.28, 1.8, 0.48, 0.34]].map(([x, y, z, s], i) => [CHIP, i % 2 ? MOSS : MOSS2, [x, y, z], [s, s * 0.7, s], [0, i, 0]]),
      ...[[0, -0.28, 0.72, 0.42], [-0.42, -0.1, 0.68, 0.36], [0.42, -0.1, 0.68, 0.36], [-0.8, 0.15, 0.5, 0.3], [0.8, 0.15, 0.5, 0.3]].map(([x, y, z, s], i) => [CHIP, i % 2 ? MOSS2 : MOSS, [x, y, z], [s, s * 1.15, s * 0.7], [0, i, 0]]),
    ], mat));
    this.browMesh = [-1, 1].map((d) => { const m = merged([[CHIP, MOSS, [0, 0, 0], [0.44, 0.13, 0.2]]], mat); m.position.set(d * 0.48, 1.36, 0.93); head.add(m); return m; });
    const white = new THREE.MeshBasicMaterial({ color: '#fff7d6' }), dark = new THREE.MeshBasicMaterial({ color: '#2b2450' }), lidMat = new THREE.MeshLambertMaterial({ color: '#8188a6', flatShading: true });
    this.eyes = [-1, 1].map((d) => {
      const g = new THREE.Group(); g.position.set(d * 0.48, 0.98, 0.8); head.add(g);
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.33, 16, 12), white));
      const look = new THREE.Group(); g.add(look);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), dark); pupil.position.z = 0.24; pupil.scale.z = 0.75;
      const spark = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), white); spark.position.set(0.05, 0.06, 0.345); look.add(pupil, spark);
      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), lidMat); g.add(lid);
      return { look, lid };
    });
    this.mouth = new THREE.Mesh(new THREE.CircleGeometry(0.24, 18), new THREE.MeshBasicMaterial({ color: '#4a3560' })); this.mouth.position.set(0, 0.24, 1.0); head.add(this.mouth);
    this.smile = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 6, 18, Math.PI), dark); this.smile.rotation.z = Math.PI; this.smile.position.set(0, 0.36, 1.02); head.add(this.smile);
    this.open = 0; this.t = 0; this.lean = 0; this.mouthOpen = 0.2; this.wave = 0;
  }
  // mood: 'sleep' | 'stir' | 'look' | 'sneeze' | 'happy'; t = seconds in it
  update(dt, mood, t, blowAt) {
    this.t += dt;
    const b = Math.sin(this.t * 1.5), asleep = mood === 'sleep', k = ease(dt, mood === 'look' ? 14 : 6);
    const open = { sleep: 0, stir: 0.22 + 0.1 * Math.sin(t * 14), look: 1, sneeze: t < blowAt ? 0.5 : t < blowAt + 0.5 ? 0 : 0.3, happy: 1 }[mood];
    this.open += (open - this.open) * k;
    for (const e of this.eyes) e.lid.rotation.x = 1.75 - this.open * 2.1;
    const sweep = mood === 'look' ? Math.sin(t * 2.1) * 0.55 : 0;
    this.eyes.forEach((e) => { e.look.rotation.y += (sweep - e.look.rotation.y) * ease(dt, 8); e.look.rotation.x += ((mood === 'look' || mood === 'happy' ? 0.28 : 0) - e.look.rotation.x) * ease(dt, 6); });
    // the sneeze: back … back … and forward
    const lean = mood === 'sneeze' ? (t < blowAt ? -0.42 * clamp01(t / blowAt) - 0.05 * Math.sin(t * 22) : t < blowAt + 0.5 ? 0.42 : 0.1) : asleep ? 0.2 + 0.03 * b : mood === 'stir' ? 0.08 : 0.06;
    this.lean += (lean - this.lean) * ease(dt, mood === 'sneeze' && t >= blowAt ? 22 : 5);
    this.head.rotation.set(this.lean, sweep * 0.35, asleep ? 0.13 : mood === 'stir' ? 0.05 * Math.sin(t * 9) : mood === 'happy' ? 0.08 * Math.sin(this.t * 2.5) : 0);
    const mouth = mood === 'sneeze' ? (t < blowAt ? 0.5 : t < blowAt + 0.5 ? 1.6 : 0.3) : asleep ? 0.5 + 0.3 * b : mood === 'happy' ? 0 : 0.18;
    this.mouthOpen += (mouth - this.mouthOpen) * ease(dt, 12);
    this.mouth.visible = mood !== 'happy'; this.mouth.scale.set(0.8 + this.mouthOpen * 0.25, Math.max(0.05, this.mouthOpen), 1); this.smile.visible = mood === 'happy';
    this.browMesh.forEach((m, i) => { m.position.y = 1.33 + this.open * 0.12; m.rotation.z = (i ? -1 : 1) * (mood === 'look' ? -0.12 : 0.12); });
    const breath = asleep ? 0.025 : 0.01; this.torso.scale.set(1 + b * breath * 0.6, 1 + b * breath, 1 + b * breath);
    this.wave += ((mood === 'happy' ? 1 : 0) - this.wave) * ease(dt, 4);
    this.arms[1].rotation.z = this.wave * (2.5 + 0.28 * Math.sin(this.t * 6)); this.arms[0].rotation.z = 0;
  }
}

export class GiantWorld {
  constructor(runWorld) {
    this.run = runWorld; this.renderer = runWorld.renderer; this.people = [runWorld.runner]; this.pair = false;
    const scene = this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 300);
    this.view = 'stage'; // 'stage' (menus) | 'play' | 'end'
    this.t = 0; this.pos = 0; this.speed = 0; this.mood = 'sleep'; this.moodT = 0; this.hit = 0; this.moved = [0, 0];

    scene.add(new THREE.HemisphereLight('#c4ccff', '#4a6a5c', 2.3));
    const moonLight = new THREE.DirectionalLight('#fff3d6', 1.9); moonLight.position.set(0.7, 1, 0.9); scene.add(moonLight);
    scene.fog = new THREE.Fog('#4b5fa5', 12, 52);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 20, 12), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { top: { value: new THREE.Color('#1f2a6b') }, low: { value: new THREE.Color('#7f7fd0') } },
      vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 low; varying float h;
        void main(){ gl_FragColor = vec4(mix(low, top, pow(clamp(h * 1.8, 0.0, 1.0), 0.6)), 1.0);
        #include <colorspace_fragment>
        }`,
    }));
    sky.renderOrder = -3; scene.add(sky);
    const sprite = (map, size, p, extra = {}) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, ...extra })); s.scale.set(size, size, 1); s.position.set(...p); scene.add(s); return s; };
    sprite(glowTexture([[0, 'rgba(255,252,230,1)'], [0.3, 'rgba(255,248,214,1)'], [0.34, 'rgba(255,240,190,0.4)'], [1, 'rgba(255,240,190,0)']]), 46, [-44, 40, -110]).renderOrder = -2;
    const stars = new THREE.BufferGeometry(), sp = [];
    for (let i = 0; i < 130; i++) { const a = rand(-1.3, 1.3), h = rand(0.14, 1.1); sp.push(Math.sin(a) * 180 * Math.cos(h), Math.sin(h) * 180, -Math.cos(a) * 180 * Math.cos(h)); }
    stars.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    const starDots = new THREE.Points(stars, new THREE.PointsMaterial({ color: '#fffbe6', size: 1.1, fog: false, transparent: true, opacity: 0.85, depthWrite: false })); starDots.renderOrder = -2; scene.add(starDots);

    const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
    const instanced = (geo, mat, n, fn) => {
      const mesh = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D(), c = new THREE.Color();
      for (let i = 0; i < n; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); fn(o, i, c); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c); }
      mesh.frustumCulled = false; scene.add(mesh); return mesh;
    };
    scene.add(new THREE.Mesh(new THREE.CircleGeometry(90, 32).rotateX(-Math.PI / 2), lam('#4d8f63')));
    const path = new THREE.Mesh(new THREE.PlaneGeometry(2.7, GIANT.pathMeters + 7).rotateX(-Math.PI / 2), lam('#b9a57e')); path.position.set(0, 0.006, 3 - (GIANT.pathMeters + 7) / 2); scene.add(path);
    const round = new THREE.Mesh(new THREE.CircleGeometry(4.2, 32).rotateX(-Math.PI / 2), lam('#b9a57e')); round.position.set(0, 0.007, GIANT_Z + 1.4); scene.add(round);
    instanced(CHIP, lam('#ffffff', { flatShading: true }), 60, (o, i, c) => { // stones along the path: they show how fast we walk
      o.position.set((i % 2 ? 1 : -1) * rand(1.35, 1.6), 0.03, 4 - i * (GIANT.pathMeters + 5) / 60); o.scale.set(rand(0.1, 0.2), rand(0.07, 0.14), rand(0.1, 0.2)); o.rotation.y = rand(0, 3); c.set(['#8f97ae', '#a5abc0', '#7c849e'][i % 3]);
    });
    const spots = []; // trees: never on the path, and the giant stays free
    while (spots.length < 64) { const x = rand(-19, 19), z = rand(GIANT_Z - 12, 5), near = z > GIANT_Z - 2.5 ? 3.9 : 0; if (Math.abs(x) > near && spots.every(([a, b]) => Math.hypot(a - x, b - z) > 1.6)) spots.push([x, z, rand(0.85, 1.5)]); }
    instanced(new THREE.CylinderGeometry(0.16, 0.26, 1.6, 6).translate(0, 0.8, 0), lam('#7a5a4b', { flatShading: true }), spots.length, (o, i, c) => { const [x, z, s] = spots[i]; o.position.set(x, 0, z); o.scale.setScalar(s); c.set('#ffffff'); });
    instanced(new THREE.ConeGeometry(1.35, 2.1, 7).translate(0, 2.1, 0), lam('#ffffff', { flatShading: true }), spots.length * 2, (o, i, c) => {
      const [x, z, s] = spots[i >> 1], up = i % 2; o.position.set(x, up ? s * 1.35 : 0, z); o.scale.setScalar(s * (up ? 0.76 : 1)); o.rotation.y = i; c.set(['#3f8f78', '#4aa07a', '#37806f'][(i >> 1) % 3]).offsetHSL(0, 0, up ? 0.05 : 0);
    });
    instanced(new THREE.ConeGeometry(0.035, 0.22, 3).translate(0, 0.09, 0), lam('#ffffff', { flatShading: true }), 420, (o, i, c) => {
      o.position.set((i % 2 ? 1 : -1) * (1.5 + Math.pow(Math.random(), 1.6) * 8), 0, rand(GIANT_Z - 2, 5)); o.scale.setScalar(rand(0.8, 1.7)); o.rotation.set(rand(-0.3, 0.3), rand(0, 3), rand(-0.3, 0.3)); c.set(['#5fae6b', '#6fbf72', '#4f9f66'][i % 3]);
    });
    const caps = Array.from({ length: 26 }, (_, i) => [(i % 2 ? 1 : -1) * rand(1.8, 4.2), 4 - i * 0.82, rand(0.7, 1.5)]);
    instanced(new THREE.CylinderGeometry(0.04, 0.06, 0.2, 6).translate(0, 0.1, 0), lam('#f6ecd9'), caps.length, (o, i, c) => { const [x, z, s] = caps[i]; o.position.set(x, 0, z); o.scale.setScalar(s); c.set('#ffffff'); });
    instanced(new THREE.SphereGeometry(0.15, 9, 5, 0, 6.3, 0, 1.6).translate(0, 0.17, 0), lam('#ffffff', { emissive: '#3a5a7a' }), caps.length, (o, i, c) => { const [x, z, s] = caps[i]; o.position.set(x, 0, z); o.scale.setScalar(s); c.set(['#6fe0e6', '#ff9ecb', '#b9a0ff'][i % 3]); });

    this.giant = new Giant(scene);

    // the fruit: two on the way, and a big golden one at his feet
    const glow = glowTexture([[0, 'rgba(255,240,170,0.95)'], [0.35, 'rgba(255,214,110,0.45)'], [1, 'rgba(255,200,90,0)']]);
    this.fruits = GIANT.fruitAt.map((k, i) => {
      const big = i === GIANT.fruitAt.length - 1, g = new THREE.Group();
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), lam(['#ff6f7d', '#b983ff', '#ffc93d'][i % 3], { emissive: ['#a02c48', '#5a2fa0', '#b87800'][i % 3] })); ball.scale.y = 1.08;
      const leaf = new THREE.Mesh(CHIP, lam('#8be07a', { emissive: '#2f6a35', flatShading: true })); leaf.scale.set(0.11, 0.03, 0.055); leaf.position.set(0.08, 0.25, 0); leaf.rotation.z = 0.5;
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); halo.scale.set(1.5, 1.5, 1);
      g.add(halo, ball, leaf); g.position.set(0, 0, -k * GIANT.pathMeters - (big ? 0.5 : 0.1)); g.userData = { size: big ? 1.75 : 1.1, gone: 0, taken: false }; scene.add(g); return g;
    });

    // "z z z" while he sleeps, leaves in the wind of a sneeze, and fireflies
    const zed = canvasTexture(64, (g) => { g.font = '900 52px "Segoe UI", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 9; g.strokeStyle = '#2b3270'; g.strokeText('Z', 32, 34); g.fillStyle = '#ffffff'; g.fillText('Z', 32, 34); });
    this.zeds = [0, 1, 2].map(() => sprite(zed, 0.7, [0, 0, 0]));
    this.leaves = Array.from({ length: 70 }, () => ({ p: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3(), r: rand(0, 6), s: rand(0.6, 1.3) }));
    this.leafMesh = instanced(new THREE.PlaneGeometry(0.2, 0.12), lam('#ffffff', { side: THREE.DoubleSide, emissive: '#33442f' }), this.leaves.length, (o, i, c) => { o.position.y = -9; c.set(['#8be07a', '#ffd45e', '#ff9e6b', '#b7f0a0'][i % 4]); });
    this.leafMesh.visible = false; this.windT = 9;
    this.flies = Array.from({ length: 40 }, () => [rand(-6, 6), rand(0.3, 2.8), rand(GIANT_Z, 3), rand(0.4, 1.2), rand(0, 6)]);
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.flies.length * 3), 3));
    this.flyDots = new THREE.Points(fg, new THREE.PointsMaterial({ map: glow, size: 0.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.flyDots.frustumCulled = false; scene.add(this.flyDots);
    this._o = new THREE.Object3D();
  }

  // ---- the character lives in whichever world is on screen (the same interface as the garden)
  enter() { const r = this.people[0].root; if (r.parent !== this.scene) this.scene.add(r); }
  leave() { const r = this.people[0].root; if (r.parent === this.scene) { r.position.z = 0; this.run.scene.add(r); } }
  setPartner(look) {
    if (look && !this.people[1]) { this.people[1] = new Person(); this.scene.add(this.people[1].root); }
    if (look) this.people[1].setLook(look.color, look.who, look.number);
    if (this.pair !== !!look) this.at = null;
    this.pair = !!look;
    if (this.people[1]) this.people[1].root.visible = this.pair;
  }

  reset() { // behind the menus, and at the start of a game
    this.pos = this.speed = 0; this.hit = 0; this.setMood('sleep'); this.at = null;
    for (const f of this.fruits) { f.userData.taken = false; f.userData.gone = 0; f.visible = true; }
  }
  setMood(mood) { this.mood = mood; this.moodT = 0; }
  takeFruit(i) { this.fruits[i].userData.taken = true; }
  blow() { // the wind of the sneeze
    this.hit = 1; this.windT = 0; this.leafMesh.visible = true;
    for (const l of this.leaves) { l.p.set(rand(-1, 1), rand(2.4, 3.6), GIANT_Z + 1.8); l.v.set(rand(-3.2, 3.2), rand(-1.6, 1.4), rand(7, 15)); }
  }

  update(dt, motions) {
    this.t += dt; this.moodT += dt;
    const stage = this.view === 'stage', end = this.view === 'end';
    this.giant.update(dt, this.mood, this.moodT, GIANT.blowAtSec);
    this.hit = Math.max(0, this.hit - dt * 0.8);
    const crew = this.pair ? this.people : [this.people[0]], side = stage ? 0.36 : SIDE;
    crew.forEach((person, i) => {
      const m = motions[i], live = !!m?.body && !end, mood = stage ? 'mirror' : this.mood === 'happy' ? 'cheer' : 'run';
      // With a camera the character copies the real steps; without one it walks by itself.
      person.animate({ dt, speed: live || stage ? 0 : Math.max(0, this.speed) * 2.2, arc: 0, jumpHeight: 0, crouch: 0, lane: this.pair ? (i ? -side : side) : 0, world: live ? m.world : null, lm: live ? m.lm : null, posing: true, kbPose: null, hit: stage ? 0 : Math.min(1, this.hit * 1.3), mood, boost: 0 });
      if (this.pair && stage) person.root.position.x = i ? -side : side;
      person.root.position.z = stage ? 0 : -this.pos; person.root.visible = true;
    });

    this.fruits.forEach((f, i) => {
      const u = f.userData; if (u.taken) u.gone = Math.min(1, u.gone + dt * 1.6);
      f.visible = u.gone < 1; if (!f.visible) return;
      f.position.y = 0.62 * Math.sqrt(u.size) + Math.sin(this.t * 2 + i) * 0.06 + u.gone * 1.6; f.rotation.y += dt * (0.8 + u.gone * 14);
      f.scale.setScalar(u.size * (1 + u.gone * 0.5) * (u.gone > 0.7 ? (1 - u.gone) / 0.3 : 1));
    });
    this.zeds.forEach((z, i) => {
      const k = (this.t * 0.32 + i / 3) % 1; z.visible = this.mood === 'sleep';
      z.position.set(1.1 + k * 1.5 + Math.sin(k * 7 + i) * 0.16, 4.5 + k * 1.9, GIANT_Z + 1); z.scale.setScalar(0.35 + k * 0.65); z.material.opacity = Math.sin(k * Math.PI);
    });
    if (this.leafMesh.visible) {
      this.windT += dt; const o = this._o;
      this.leaves.forEach((l, i) => {
        l.p.addScaledVector(l.v, dt); l.v.multiplyScalar(1 - dt * 0.7); l.v.y -= dt * 0.9; l.r += dt * 9;
        o.position.copy(l.p); if (o.position.y < 0.05) o.position.y = 0.05; o.rotation.set(l.r, l.r * 0.7, i); o.scale.setScalar(l.s * clamp01(3 - this.windT)); o.updateMatrix(); this.leafMesh.setMatrixAt(i, o.matrix);
      });
      this.leafMesh.instanceMatrix.needsUpdate = true; if (this.windT > 3) this.leafMesh.visible = false;
    }
    const fp = this.flyDots.geometry.attributes.position;
    this.flies.forEach(([x, y, z, s, a], i) => fp.setXYZ(i, x + Math.sin(this.t * s + a) * 0.5, y + Math.sin(this.t * s * 1.3 + a) * 0.3, z));
    fp.needsUpdate = true;
    this._camera(dt);
  }

  _camera(dt) {
    const h = Math.max(...(this.pair ? this.people : [this.people[0]]).map((p) => p.height)), wide = this.pair ? 1 : 0, stage = this.view === 'stage', cam = this.camera, z = -this.pos, k = this.pos / GIANT.pathMeters;
    const to = stage ? [0, h * 0.62, (2.4 + h * 1.15) * (1 + 0.45 * wide), 0, h * 0.52, 0, 36]
      : this.view === 'end' ? [Math.sin(this.t * 0.2) * 0.5, 2.1, z + 7.6, 0, 2.75, z - 1.6, 49]
        : [0, 2.0 + h * 0.35, z + 3.6 + h * 0.75 + wide * 0.4 + k * k * 1.1, 0, 1.35 + k * 1.35, z - 4, 46];
    const cut = !this.at || this.key !== this.view; // a new view cuts; inside a view the camera glides
    if (cut) this.at = [...to];
    this.key = this.view;
    const e = ease(dt, 3.5); this.at = this.at.map((v, i) => v + (to[i] - v) * e);
    const [x, y, cz, lx, ly, lz, fov] = this.at, shake = this.hit > 0.4 ? (this.hit - 0.4) * 0.07 : 0;
    cam.position.set(x + Math.sin(this.t * 51) * shake, y + Math.sin(this.t * 43) * shake, cz); cam.lookAt(lx, ly, lz);
    const w = window.innerWidth, hgt = window.innerHeight, shift = stage ? STAGE_CENTER - 0.5 : this.view === 'play' ? -0.07 : 0; // room for the instructions on the right
    cam.fov = fov; cam.aspect = w / hgt;
    if (shift) cam.setViewOffset(w, hgt, -shift * w, 0, w, hgt); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }

  render() { this.renderer.render(this.scene, this.camera); }
}
