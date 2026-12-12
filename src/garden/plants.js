// The plants of the Magic Garden: trees, sunflowers and flower beds with butterflies.
// Every kind of part is one InstancedMesh, so a full garden costs about ten draw calls.
// A plant is { k: 'tree' | 'sun' | 'patch', g: growth 0..1, s: seed }. The newest plant of
// each kind stands closest to the child; the older ones move back, so the garden gets deeper.
import * as THREE from '../../vendor/three/three.module.js';

export const PER_KIND = 12; // how many of each kind are drawn (and kept)
const PLACES = {
  tree: [[-2.5, -1.5], [3.5, -3.0], [-4.7, -3.6], [5.6, -5.0], [-1.7, -5.6], [1.7, -6.8], [-6.8, -6.2], [7.6, -7.6], [-3.9, -8.8], [4.2, -9.8], [-8.8, -9.4], [0.2, -10.6]],
  sun: [[1.65, -0.9], [-3.9, -0.6], [3.9, -0.8], [-1.3, -3.2], [1.5, -3.6], [-5.6, -1.8], [5.4, -2.4], [-3.3, -5.2], [3.3, -5.6], [0, -5.0], [-6.6, -4.2], [6.9, -4.6]],
  patch: [[-1.45, 0.75], [1.5, 0.8], [-2.9, 0.5], [3.0, 0.4], [-0.9, -1.7], [1.0, -1.9], [-3.5, -2.2], [4.4, -1.6], [-0.2, -3.6], [2.6, -2.4], [-5.0, -0.4], [5.2, -0.6]],
};
const CROWNS = [['#4fbf67', '#ffb3d1'], ['#ff9ecb', '#fff0f6'], ['#3fbfa8', '#ffe27a'], ['#ffb04d', '#ff6f59'], ['#a98cf0', '#fdf3ff'], ['#8fd14f', '#ff8fa3']]; // leaves, blossoms
const SUNS = ['#ffc91f', '#ffa62b', '#ffe066', '#ff8c5a'];
const BEDS = [['#ff7eb3', '#ffffff'], ['#b980f0', '#ffd1ec'], ['#ff8c5a', '#ffe27a'], ['#6fb7ff', '#ffffff']];
const WINGS = ['#ffb13d', '#6fc3ff', '#ff86bd', '#b99bff', '#8ee08a'];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const part = (g, a, b) => { const t = clamp01((g - a) / (b - a)); return t <= 0 ? 0 : 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2); }; // grows with a soft overshoot
const random = (seed) => { let s = (seed * 9301 + 49297) % 233280 || 7; return () => (s = (s * 9301 + 49297) % 233280) / 233280; };
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();

function petalGeometry() { // a flat flower facing +z
  const shape = [], n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, w = 0.3, ring = [[0.2, 0], [0.62, -w], [1, 0], [0.62, w]].map(([r, t]) => [Math.cos(a + t) * r, Math.sin(a + t) * r, r * r * 0.14]);
    shape.push(...ring[0], ...ring[1], ...ring[2], ...ring[0], ...ring[2], ...ring[3]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(shape, 3)); g.computeVertexNormals();
  return g;
}
function wingGeometry() { // one side: a big upper and a small lower wing, hinged at x = 0
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.bezierCurveTo(0.2, 0.75, 1.05, 0.9, 1, 0.4); s.bezierCurveTo(0.97, 0.1, 0.5, 0.02, 0.45, 0);
  s.bezierCurveTo(0.85, -0.1, 0.75, -0.65, 0.45, -0.6); s.bezierCurveTo(0.2, -0.55, 0.05, -0.25, 0, 0);
  return new THREE.ShapeGeometry(s, 5);
}

export class Plants {
  constructor(scene, uniforms) {
    this.uniforms = uniforms; this.list = []; this.t = 0;
    const lam = (extra = {}) => this._breeze(new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true, ...extra }));
    const N = PER_KIND, add = (geo, mat, n) => {
      const mesh = new THREE.InstancedMesh(geo, mat, n);
      mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < n; i++) { mesh.setMatrixAt(i, HIDE); mesh.setColorAt(i, _c.set('#ffffff')); }
      scene.add(mesh); return mesh;
    };
    const side = { side: THREE.DoubleSide };
    this.parts = {
      trunk: add(new THREE.CylinderGeometry(0.07, 0.15, 1, 7).translate(0, 0.5, 0), lam(), N * 3),
      blob: add(new THREE.IcosahedronGeometry(1, 1), lam(), N * 6),
      bloom: add(petalGeometry(), lam({ ...side, emissive: '#554850' }), N * 18),
      stem: add(new THREE.CylinderGeometry(0.7, 1, 1, 5).translate(0, 0.5, 0), lam(), N * 12),
      leaf: add(new THREE.IcosahedronGeometry(1, 0), lam(), N * 6),
      petal: add(petalGeometry(), lam({ ...side, emissive: '#332a22' }), N * 12),
      eye: add(new THREE.IcosahedronGeometry(1, 1), lam(), N * 12),
    };
    this.butterflies = 12;
    this.wings = add(wingGeometry(), new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#4a4038', side: THREE.DoubleSide }), this.butterflies * 2);
  }

  // A light breeze: everything leans a little, more the taller it is (done on the GPU).
  _breeze(mat) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = this.uniforms.uTime;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 gp = instanceMatrix * vec4(transformed, 1.0);
        float sway = sin(uTime * 1.1 + gp.x * 0.45 + gp.z * 0.6) * 0.022 * max(0.0, gp.y);
        mvPosition.x += sway; gl_Position = projectionMatrix * mvPosition;`);
    };
    mat.customProgramCacheKey = () => 'garden-breeze';
    return mat;
  }

  setPlants(list) { this.list = list; this.refresh(); }

  refresh() {
    const count = { trunk: 0, blob: 0, bloom: 0, stem: 0, leaf: 0, petal: 0, eye: 0 };
    const put = (kind, x, y, z, sx, sy, sz, color, rx = 0, ry = 0, rz = 0) => {
      const mesh = this.parts[kind], i = count[kind];
      if (i >= mesh.count || sx <= 0.001) return;
      count[kind]++;
      _p.set(x, y, z); _s.set(sx, Math.max(0.001, sy), Math.max(0.001, sz)); _q.setFromEuler(_e.set(rx, ry, rz));
      mesh.setMatrixAt(i, _m.compose(_p, _q, _s)); mesh.setColorAt(i, _c.set(color));
    };
    this.beds = [];
    for (const kind of ['tree', 'sun', 'patch']) {
      this.list.filter((p) => p.k === kind).slice(-PER_KIND).reverse().forEach((p, place) => {
        const [x, z] = PLACES[kind][place];
        if (p.g > 0) this[`_${kind}`](p, x, z, put);
      });
    }
    for (const [k, mesh] of Object.entries(this.parts)) {
      for (let i = count[k]; i < (mesh.userData.used ?? mesh.count); i++) mesh.setMatrixAt(i, HIDE);
      mesh.userData.used = count[k];
      mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    }
  }

  _tree(p, x, z, put) {
    const r = random(p.s), [leaf, bloom] = CROWNS[p.s % CROWNS.length], g = p.g;
    const h = (1.15 + r() * 0.3) * part(g, 0, 0.35), w = 0.6 + 0.5 * part(g, 0, 0.4), lean = (r() - 0.5) * 0.12;
    put('trunk', x, 0, z, w, h * 1.25, w, '#9a6a45', 0, 0, lean);
    for (const d of [-1, 1]) { const k = part(g, 0.12, 0.4); put('trunk', x, h * 0.72, z, 0.5 * k, 0.62 * k, 0.5 * k, '#9a6a45', 0, 0, d * -0.75); }
    const balls = [[0, 1.95, 0, 0.62], [-0.5, 1.6, 0.06, 0.5], [0.52, 1.65, 0.02, 0.5], [0.05, 1.5, 0.36, 0.46], [-0.2, 2.35, -0.05, 0.42], [0.3, 2.2, -0.15, 0.44]];
    const c = new THREE.Color(leaf), dark = `#${c.clone().offsetHSL(0, 0, -0.055).getHexString()}`;
    balls.forEach(([bx, by, bz, br], i) => {
      const k = part(g, 0.16 + i * 0.045, 0.46 + i * 0.045);
      put('blob', x + bx * k, h * 0.35 + by * (0.55 + 0.45 * k) - 0.35, z + bz, br * k, br * k * 0.92, br * k, i % 2 ? dark : leaf, 0, r() * 6, 0);
    });
    for (let i = 0; i < 18; i++) { // blossoms: the second half of the growing
      const [bx, by, bz, br] = balls[i % 6], a = r() * 6.28, e = (r() - 0.25) * 1.3, k = part(g, 0.52 + (i / 18) * 0.34, 0.64 + (i / 18) * 0.34) * 0.15;
      put('bloom', x + bx + Math.cos(a) * Math.cos(e) * br * 0.97, h * 0.35 + by - 0.35 + Math.sin(e) * br * 0.9, z + bz + Math.abs(Math.sin(a)) * Math.cos(e) * br * 0.97, k, k, k, bloom, -e, Math.atan2(Math.cos(a), Math.abs(Math.sin(a))) * 0.8, a);
    }
  }

  _sun(p, x, z, put) { // three sunflowers together
    const r = random(p.s), color = SUNS[p.s % SUNS.length];
    [[0, 0, 1.45], [-0.42, 0.22, 1.05], [0.4, 0.28, 0.85]].forEach(([dx, dz, tall], i) => {
      const a = i * 0.14, h = tall * (0.92 + r() * 0.16) * part(p.g, a, a + 0.5), head = part(p.g, a + 0.3, a + 0.72) * (0.34 - i * 0.04), lean = (r() - 0.5) * 0.16;
      const X = x + dx, Z = z + dz, top = X - Math.sin(lean) * h;
      put('stem', X, 0, Z, 0.032 * (h > 0 ? 1 : 0), h, 0.032, '#4f9d4a', 0, 0, lean);
      for (const d of [-1, 1]) { const k = part(p.g, a + 0.15, a + 0.45); put('leaf', X + d * 0.13 * k, h * (d > 0 ? 0.42 : 0.3), Z, 0.15 * k, 0.03 * k, 0.07 * k, '#5fb457', 0, 0, d * 0.5); }
      put('petal', top, h, Z + 0.04, head, head, head, color, -0.12, 0, r() * 6);
      put('eye', top, h, Z + 0.055, head * 0.42, head * 0.42, head * 0.2, '#7a4a2b', -0.12);
    });
  }

  _patch(p, x, z, put) { // nine small flowers
    const r = random(p.s), colors = BEDS[p.s % BEDS.length];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, d = 0.14 * Math.sqrt(i) * 1.15, at = i * 0.06, h = (0.26 + r() * 0.2) * part(p.g, at, at + 0.3), k = part(p.g, at + 0.16, at + 0.45) * (0.1 + r() * 0.035);
      const X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d * 0.8;
      put('stem', X, 0, Z, h > 0 ? 0.013 : 0, h, 0.013, '#4f9d4a');
      put('petal', X, h, Z, k, k, k, colors[i % 2], -0.75, 0, r() * 6);
      put('eye', X, h + 0.012, Z + 0.01, k * 0.3, k * 0.3, k * 0.3, '#ffd84d');
    }
    this.beds.push({ x, z, s: p.s, n: p.g > 0.55 ? 2 : p.g > 0.35 ? 1 : 0 });
  }

  // Butterflies flutter over the flower beds.
  update(dt) {
    this.t += dt;
    let i = 0; const t = this.t;
    for (const bed of this.beds ?? []) for (let n = 0; n < bed.n && i < this.butterflies; n++, i++) {
      const q = bed.s * 1.7 + n * 2.6, a = t * 0.45 + q;
      const x = bed.x + Math.cos(a) * 0.55 + Math.sin(t * 0.9 + q) * 0.15, z = bed.z + Math.sin(a) * 0.4, y = 0.75 + n * 0.28 + Math.sin(t * 1.3 + q) * 0.16;
      const flap = 0.25 + Math.abs(Math.sin(t * 5.5 + q)) * 1.05, yaw = Math.sin(t * 0.5 + q) * 0.7;
      for (const d of [0, 1]) {
        _p.set(x, y, z); _q.setFromEuler(_e.set(-0.45, yaw + (d ? Math.PI - flap : flap), 0, 'YXZ')); _s.set(0.15, 0.15, 0.15);
        this.wings.setMatrixAt(i * 2 + d, _m.compose(_p, _q, _s)); this.wings.setColorAt(i * 2 + d, _c.set(WINGS[(bed.s + n) % WINGS.length]));
      }
    }
    for (let j = i * 2; j < (this.usedWings ?? this.wings.count); j++) this.wings.setMatrixAt(j, HIDE);
    this.usedWings = i * 2;
    this.wings.instanceMatrix.needsUpdate = true; this.wings.instanceColor.needsUpdate = true;
  }
}
