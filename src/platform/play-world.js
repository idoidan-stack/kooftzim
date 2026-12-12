// What every game world with its own 3D scene shares: the platform's on-screen character moves
// in when the world is on screen, a second player can join, and the camera glides.
import * as THREE from '../../vendor/three/three.module.js';
import { STAGE_CENTER } from '../game.js';
import { Person } from '../human.js';

export const rand = (a, b) => a + Math.random() * (b - a);
export const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const ease = (dt, speed) => 1 - Math.exp(-dt * speed);

export function canvasTexture(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export const glowTexture = (stops) => canvasTexture(128, (g) => {
  const grd = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  for (const [at, col] of stops) grd.addColorStop(at, col);
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
});
export const skyDome = (top, low) => {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 20, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { top: { value: new THREE.Color(top) }, low: { value: new THREE.Color(low) } },
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 low; varying float h;
      void main(){ gl_FragColor = vec4(mix(low, top, pow(clamp(h * 1.8, 0.0, 1.0), 0.6)), 1.0);
      #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -3; return sky;
};

// Many simple shapes in one mesh. parts = [[geometry, color, position, scale, rotation]]
export function merged(parts, material) {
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

export class PlayWorld {
  constructor(runWorld) {
    this.run = runWorld; this.renderer = runWorld.renderer; this.people = [runWorld.runner]; this.pair = false;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 400);
    this.view = 'stage'; this.t = 0; // 'stage' = behind the menus
  }
  get crew() { return this.pair ? this.people : [this.people[0]]; }

  // The first player's character is shared by all the worlds; it lives in the one on screen.
  enter() { const r = this.people[0].root; if (r.parent !== this.scene) this.scene.add(r); }
  leave() {
    const r = this.people[0].root; if (r.parent === this.scene) this.run.scene.add(r);
    r.position.set(0, 0, 0); r.rotation.set(0, 0, 0); this.people[0].shadow.visible = true; // standing again, whatever this game did
  }
  // A second player's look { color, who, number }, or null for one player. The first player
  // stands on the right, like a mirror.
  setPartner(look) {
    if (look && !this.people[1]) { this.people[1] = new Person(); this.scene.add(this.people[1].root); }
    if (look) this.people[1].setLook(look.color, look.who, look.number);
    if (this.pair !== !!look) this.at = null; // the camera cuts to the new framing
    this.pair = !!look;
    if (this.people[1]) this.people[1].root.visible = this.pair;
  }
  reset() {}

  instanced(geo, mat, n, fn) {
    const mesh = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D(), c = new THREE.Color();
    for (let i = 0; i < n; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); c.set('#ffffff'); fn(o, i, c); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c); }
    mesh.frustumCulled = false; this.scene.add(mesh); return mesh;
  }
  sprite(map, size, p = [0, 0, 0], extra = {}) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, ...extra }));
    s.scale.set(size, size, 1); s.position.set(...p); this.scene.add(s); return s;
  }

  // Standing on the stage behind the menus, copying the players.
  standStage(dt, motions) {
    this.crew.forEach((p, i) => {
      const m = motions[i], live = !!m?.body, side = this.pair ? (i ? -0.36 : 0.36) : 0;
      p.animate({ dt, speed: 0, arc: 0, jumpHeight: 0, crouch: 0, lane: side, world: live ? m.world : null, lm: live ? m.lm : null, posing: true, kbPose: null, hit: 0, mood: 'mirror', boost: 0 });
      if (this.pair) p.root.position.x = side;
      p.root.position.y = p.root.position.z = 0; p.root.rotation.set(0, 0, 0); p.root.visible = p.shadow.visible = true;
    });
  }
  get tallest() { return Math.max(...this.crew.map((p) => p.height)); }
  // to = [camera x, y, z, look at x, y, z, field of view]. A new view cuts, the rest glides.
  shoot(dt, to, speed = 3.5) {
    const stage = this.view === 'stage', h = this.tallest, cam = this.camera;
    if (stage) to = [0, h * 0.62, (2.4 + h * 1.15) * (this.pair ? 1.45 : 1), 0, h * 0.52, 0, 36];
    if (!this.at || this.key !== this.view) this.at = [...to];
    this.key = this.view;
    const e = ease(dt, speed); this.at = this.at.map((v, i) => v + (to[i] - v) * e);
    const [x, y, z, lx, ly, lz, fov] = this.at, w = window.innerWidth, hgt = window.innerHeight;
    cam.position.set(x, y, z); cam.lookAt(lx, ly, lz); cam.fov = fov; cam.aspect = w / hgt;
    if (stage) cam.setViewOffset(w, hgt, -(STAGE_CENTER - 0.5) * w, 0, w, hgt); else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }
  render() { this.renderer.render(this.scene, this.camera); }
}
