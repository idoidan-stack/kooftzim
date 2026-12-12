// The Magic Garden in 3D: a quiet meadow at sunrise. Uses the platform's renderer and the
// platform's on-screen character, with its own scene, light and camera.
import * as THREE from '../../vendor/three/three.module.js';
import { STAGE_CENTER } from '../game.js';
import { Person } from '../human.js';
import { Plants } from './plants.js';

const SIDE = 0.62; // two players: each stands this far from the middle, m

const DAWN = { top: '#5a559c', low: '#f6b7a4', sky: '#b9a5d8', ground: '#8f7f86', sun: '#ffb98a', hemi: 1.5, dir: 1.0 };
const DAY = { top: '#4ba3e8', low: '#fff0cf', sky: '#ffffff', ground: '#b9c98a', sun: '#fff0cf', hemi: 1.9, dir: 2.3 };
const rand = (a, b) => a + Math.random() * (b - a);
const ease = (dt, speed) => 1 - Math.exp(-dt * speed);

function glowTexture(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), grd = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  for (const [at, col] of stops) grd.addColorStop(at, col);
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class GardenWorld {
  constructor(runWorld) {
    this.run = runWorld; this.renderer = runWorld.renderer; this.people = [runWorld.runner]; this.pair = false;
    const scene = this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 300);
    this.uniforms = { uTime: { value: 0 }, top: { value: new THREE.Color() }, low: { value: new THREE.Color() } };
    this.view = 'stage';       // 'stage' (menus) | 'play' | 'wide' (looking at the whole garden)
    this.day = this.dayTo = 0.2; // 0 = before sunrise … 1 = a sunny morning
    this.glow = [0, 0]; this.glowTo = [0, 0]; // light around each player while a pose is held
    this.t = 0;

    this.hemi = new THREE.HemisphereLight('#ffffff', '#b9c98a', 1.9);
    this.dir = new THREE.DirectionalLight('#fff0cf', 2); this.dir.position.set(-0.6, 1, 0.7);
    scene.add(this.hemi, this.dir);
    scene.fog = new THREE.Fog('#ffffff', 14, 62);

    const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 20, 12), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: this.uniforms,
      vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 low; varying float h;
        void main(){ gl_FragColor = vec4(mix(low, top, pow(clamp(h * 1.9, 0.0, 1.0), 0.7)), 1.0);
        #include <colorspace_fragment>
        }`,
    }));
    sky.renderOrder = -3; scene.add(sky);
    this.sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture([[0, 'rgba(255,255,240,1)'], [0.26, 'rgba(255,244,190,1)'], [0.34, 'rgba(255,226,150,0.5)'], [1, 'rgba(255,220,150,0)']]), transparent: true, depthWrite: false, fog: false }));
    this.sun.scale.set(62, 62, 1); this.sun.renderOrder = -2; scene.add(this.sun);

    const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
    const instanced = (geo, mat, n, fn) => {
      const mesh = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D(), c = new THREE.Color();
      for (let i = 0; i < n; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); fn(o, i, c); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c); }
      mesh.frustumCulled = false; scene.add(mesh); return mesh;
    };
    scene.add(new THREE.Mesh(new THREE.CircleGeometry(120, 40).rotateX(-Math.PI / 2), lam('#86c667')));
    const clearing = new THREE.Mesh(new THREE.CircleGeometry(1.15, 36).rotateX(-Math.PI / 2), lam('#b5df87')); clearing.position.y = 0.008; this.clearing = clearing;
    scene.add(clearing);
    instanced(new THREE.SphereGeometry(1, 14, 8), lam('#ffffff'), 9, (o, i, c) => { // rolling hills
      o.position.set(-52 + i * 13 + rand(-3, 3), -2, i % 2 ? -38 : -50); o.scale.set(rand(13, 19), rand(6, 10) + (i % 2 ? 0 : 5), 9); c.set(['#7cbf72', '#8fcb7a', '#6fb585'][i % 3]);
    });
    instanced(new THREE.IcosahedronGeometry(1, 0), lam('#ffffff', { flatShading: true, fog: false, emissive: '#6d6a80' }), 30, (o, i, c) => { // clouds
      const k = Math.floor(i / 5), r = 2 + (k % 3) * 0.6;
      o.position.set(-46 + k * 19 + (i % 5 - 2) * r * 0.85, 21 + (k % 2) * 6 + rand(-0.4, 0.6), -72); o.scale.set(r * 1.4, r * rand(0.55, 0.85), r); o.rotation.y = rand(0, 3); c.set('#ffffff');
    });
    instanced(new THREE.ConeGeometry(0.035, 0.2, 3).translate(0, 0.08, 0), lam('#ffffff', { flatShading: true }), 420, (o, i, c) => { // grass
      do { const a = rand(0, 6.28), d = Math.sqrt(Math.random()) * 12; o.position.set(Math.cos(a) * d, 0, Math.sin(a) * d - 4); } while (o.position.length() < 1.3); o.scale.setScalar(rand(0.7, 1.5)); o.rotation.set(rand(-0.3, 0.3), rand(0, 3), rand(-0.3, 0.3)); c.set(['#6fb552', '#7cc45d', '#93d16b'][i % 3]);
    });
    this.plants = new Plants(scene, this.uniforms);

    // Fireflies: a few drift over the meadow, and gather around the child during a good hold.
    this.flies = Array.from({ length: 44 }, () => ({ a: rand(0, 6.28), r: rand(0.55, 1.5), y: rand(0.1, 2.1), v: rand(0.15, 0.5), far: [rand(-6, 6), rand(0.3, 2.4), rand(-7, 1)] }));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.flies.length * 3), 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTexture([[0, 'rgba(255,255,235,1)'], [0.25, 'rgba(255,236,140,0.9)'], [1, 'rgba(255,220,120,0)']]), size: 0.16, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.points.frustumCulled = false; scene.add(this.points);
    this.halos = [0, 1].map(() => new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTexture([[0, 'rgba(255,246,180,0.95)'], [0.5, 'rgba(255,236,150,0.45)'], [1, 'rgba(255,230,140,0)']]), transparent: true, depthWrite: false, opacity: 0 })));
    this.halos.forEach((h, i) => { h.position.y = 0.015 + i * 0.002; scene.add(h); });
    this._c = { a: new THREE.Color(), b: new THREE.Color() };
  }

  // The character lives in whichever world is on screen.
  enter() { const r = this.people[0].root; if (r.parent !== this.scene) this.scene.add(r); }
  leave() { const r = this.people[0].root; if (r.parent !== this.run.scene) this.run.scene.add(r); }
  // A second player's look { color, who, number }, or null for one player. (The first one's
  // look is set by the platform.) The first player stands on the right, like a mirror.
  setPartner(look) {
    if (look && !this.people[1]) { this.people[1] = new Person(); this.scene.add(this.people[1].root); }
    if (look) this.people[1].setLook(look.color, look.who, look.number);
    if (this.pair !== !!look) this.at = null; // the camera cuts to the new framing
    this.pair = !!look;
    if (this.people[1]) this.people[1].root.visible = this.pair;
  }
  setGlow(a, b = a) { this.glowTo[0] = a; this.glowTo[1] = b; }

  // motions: one per player
  update(dt, motions) {
    this.t += dt; this.uniforms.uTime.value = this.t;
    this.day += (this.dayTo - this.day) * ease(dt, 0.9);
    for (const i of [0, 1]) this.glow[i] += ((this.pair || !i ? this.glowTo[i] : 0) - this.glow[i]) * ease(dt, 2.5);
    const k = this.day, { a, b } = this._c, mix = (out, x, y) => out.copy(a.set(x)).lerp(b.set(y), k);
    mix(this.uniforms.top.value, DAWN.top, DAY.top); mix(this.uniforms.low.value, DAWN.low, DAY.low); mix(this.scene.fog.color, DAWN.low, DAY.low);
    mix(this.hemi.color, DAWN.sky, DAY.sky); mix(this.hemi.groundColor, DAWN.ground, DAY.ground); mix(this.dir.color, DAWN.sun, DAY.sun);
    this.hemi.intensity = DAWN.hemi + (DAY.hemi - DAWN.hemi) * k; this.dir.intensity = DAWN.dir + (DAY.dir - DAWN.dir) * k;
    this.sun.position.set(-30 + 12 * k, -4 + 38 * k, -100);

    const side = this.view === 'stage' ? 0.36 : SIDE, crew = this.pair ? this.people : [this.people[0]];
    crew.forEach((person, i) => {
      const m = motions[i], body = m?.body;
      person.animate({ dt, speed: 0, arc: 0, jumpHeight: 0, crouch: 0, lane: this.pair ? (i ? -side : side) : 0, world: body ? m.world : null, lm: body ? m.lm : null, posing: true, kbPose: null, hit: 0, mood: 'mirror', boost: 0 });
      if (this.pair && this.view === 'stage') person.root.position.x = i ? -side : side;
      person.root.position.z = 0; person.root.visible = true;
    });
    this.clearing.scale.x = this.pair ? 1.6 : 1;

    const pos = this.points.geometry.attributes.position;
    this.flies.forEach((f, i) => {
      const w = this.pair ? i % 2 : 0, G = this.glow[w], X = this.people[w].root.position.x;
      f.a += dt * f.v; if (G > 0.05) f.y += dt * 0.25 * G; if (f.y > 2.3) f.y = 0.1;
      const wob = Math.sin(this.t * f.v * 2 + i) * 0.25;
      const near = [X + Math.cos(f.a) * f.r, f.y, Math.sin(f.a) * f.r], far = [f.far[0] + wob, f.far[1] + wob * 0.5, f.far[2]];
      const g = Math.min(1, G * 1.4); pos.setXYZ(i, far[0] + (near[0] - far[0]) * g, far[1] + (near[1] - far[1]) * g, far[2] + (near[2] - far[2]) * g);
    });
    pos.needsUpdate = true;
    this.points.material.opacity = 0.55 + 0.4 * Math.max(...this.glow);
    this.halos.forEach((h, i) => {
      const G = this.glow[i];
      h.visible = G > 0.01; h.material.opacity = G * 0.75; h.scale.setScalar((this.pair ? 0.6 : 0.8) + 0.25 * G + Math.sin(this.t * 1.6) * 0.04);
      if (this.people[i]) h.position.x = this.people[i].root.position.x;
    });
    this.plants.update(dt);
    this._camera(dt);
  }

  _camera(dt) {
    const h = Math.max(...(this.pair ? this.people : [this.people[0]]).map((p) => p.height)), wide = this.pair ? 1 : 0, stage = this.view === 'stage', cam = this.camera;
    const to = stage ? [0, h * 0.62, (2.4 + h * 1.15) * (1 + 0.45 * wide), 0, h * 0.52, 0, 36]
      : this.view === 'wide' ? [Math.sin(this.t * 0.12) * 1.8, 2.5, 8.2, 0, 1.0, -1.5, 42]
        : [0, h * 0.5 + 0.85, 3.3 + h * 1.4 + 0.5 * wide, 0, h * 0.5 + 0.28, 0, 40];
    const key = `${this.view}`;
    if (!this.at || (stage && this.key !== key)) this.at = to; // menus cut, the rest glides
    this.key = key;
    const e = ease(dt, 1.6); this.at = this.at.map((v, i) => v + (to[i] - v) * e);
    const [x, y, z, lx, ly, lz, fov] = this.at;
    cam.position.set(x, y, z); cam.lookAt(lx, ly, lz);
    const w = window.innerWidth, hgt = window.innerHeight, shift = stage ? STAGE_CENTER - 0.5 : this.view === 'play' ? -0.07 : 0; // room for the instructions on the right
    cam.fov = fov; cam.aspect = w / hgt;
    if (shift) cam.setViewOffset(w, hgt, -shift * w, 0, w, hgt); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }

  render() { this.renderer.render(this.scene, this.camera); }
}
