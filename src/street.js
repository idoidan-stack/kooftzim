// Low-poly endless city street. The camera moves toward -z; the world stays put.
// Segments that fall behind the camera are recycled to the front (object pooling),
// and every repeated thing (buildings, windows, palms...) is one InstancedMesh,
// so the whole street costs only a handful of draw calls.
import * as THREE from '../vendor/three/three.module.js';

export const SEG_LEN = 24;
export const SEG_COUNT = 7;
export const ROAD_HALF = 4;
export const WALK = 3;
const FACADE = ROAD_HALF + WALK + 0.5; // x of the building fronts
const MAX_B = 10, MAX_W = 150, MAX_P = 4, MAX_A = 10, DASHES = 4;
const MAX_BAL = 24, MAX_TANK = 8, MAX_LAMP = 4, MAX_PLANT = 8, MAX_SIGN = 3, STRIPES = 8;

const BUILDING_COLORS = ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#ff9f43', '#b980f0',
  '#ff7eb3', '#3ec1d3', '#f9844a', '#90be6d', '#f15bb5', '#00bbf9'];
const AWNING_COLORS = ['#e63946', '#ffffff', '#2a9d8f', '#f4a261', '#3a86ff', '#ffbe0b'];
const LEAF_COLORS = ['#2fbf71', '#27ae60', '#3ddc84', '#1e9e5a'];
const GLASS_COLORS = ['#d6f3ff', '#bde7ff', '#a8dcff', '#e9fbff'];
const DOOR_COLORS = ['#3d405b', '#6d4c3d', '#264653', '#5e548e'];
const BUSH_COLORS = ['#3fbf5f', '#2fa34f', '#ff7eb3', '#ffd93d', '#b980f0'];
const BALCONY_COLORS = ['#ffffff', '#f4f1ea', '#e8eef5'];

// Shop signs: original little icons drawn on canvas (no logos, no brands).
const SIGN_ICONS = [
  { bg: '#ff7eb3', draw(g) { // ice cream
    g.fillStyle = '#f2c27b'; g.beginPath(); g.moveTo(44, 62); g.lineTo(84, 62); g.lineTo(64, 108); g.fill();
    g.fillStyle = '#fff3f8'; g.beginPath(); g.arc(54, 56, 15, 0, 7); g.fill();
    g.fillStyle = '#9be7c4'; g.beginPath(); g.arc(75, 56, 15, 0, 7); g.fill();
    g.fillStyle = '#ffd0e4'; g.beginPath(); g.arc(64, 40, 15, 0, 7); g.fill(); } },
  { bg: '#f9844a', draw(g) { // bread
    g.fillStyle = '#e9b46b'; g.beginPath(); g.ellipse(64, 66, 34, 22, 0, 0, 7); g.fill();
    g.strokeStyle = '#b97a32'; g.lineWidth = 5; g.lineCap = 'round';
    for (const x of [48, 64, 80]) { g.beginPath(); g.moveTo(x - 6, 56); g.lineTo(x + 6, 74); g.stroke(); } } },
  { bg: '#6bcb77', draw(g) { // flower
    g.fillStyle = '#fff'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(64 + 18 * Math.cos(k), 60 + 18 * Math.sin(k), 12, 0, 7); g.fill(); }
    g.fillStyle = '#ffd93d'; g.beginPath(); g.arc(64, 60, 11, 0, 7); g.fill(); } },
  { bg: '#4d96ff', draw(g) { // fish
    g.fillStyle = '#ffd93d'; g.beginPath(); g.ellipse(58, 64, 28, 17, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(82, 64); g.lineTo(102, 48); g.lineTo(102, 80); g.fill();
    g.fillStyle = '#1b1b2f'; g.beginPath(); g.arc(44, 60, 4, 0, 7); g.fill(); } },
  { bg: '#b980f0', draw(g) { // book
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(64, 48); g.lineTo(32, 42); g.lineTo(32, 84); g.lineTo(64, 90); g.lineTo(96, 84); g.lineTo(96, 42); g.closePath(); g.fill();
    g.strokeStyle = '#7a4fc0'; g.lineWidth = 4; g.beginPath(); g.moveTo(64, 48); g.lineTo(64, 90); g.stroke(); } },
  { bg: '#ffd93d', draw(g) { // beach ball
    const cols = ['#ff6b6b', '#ffffff', '#4d96ff', '#ffffff', '#6bcb77', '#ffffff'];
    for (let k = 0; k < 6; k++) { g.fillStyle = cols[k]; g.beginPath(); g.moveTo(64, 64); g.arc(64, 64, 30, k * Math.PI / 3, (k + 1) * Math.PI / 3); g.fill(); } } },
];

function signMaterial(icon) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
  g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.fillStyle = icon.bg; g.fill();
  icon.draw(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, transparent: false, side: THREE.DoubleSide });
}

function sunSprite() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 6, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,240,1)'); grd.addColorStop(0.28, 'rgba(255,246,190,1)');
  grd.addColorStop(0.36, 'rgba(255,236,150,0.55)'); grd.addColorStop(1, 'rgba(255,236,150,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, fog: false, depthWrite: false, transparent: true }));
  s.scale.set(110, 110, 1);
  return s;
}

export const SKY_TOP = '#2f8fe8';
export const SKY_HORIZON = '#cdeeff';

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3();
const _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();

function instanced(geo, mat, count) {
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false; // instances are spread along the whole street
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < count; i++) {
    mesh.setMatrixAt(i, HIDE);
    mesh.setColorAt(i, _c.set('#ffffff'));
  }
  return mesh;
}

function setInst(mesh, i, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
  _p.set(x, y, z); _s.set(sx, sy, sz); _q.setFromEuler(_e.set(rx, ry, rz));
  mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
}

// A palm crown: 7 drooping V-shaped leaves, flat shaded.
function palmCrownGeometry() {
  const pos = [];
  const leaves = 7, segs = 4, L = 2.6;
  for (let k = 0; k < leaves; k++) {
    const a = (k / leaves) * Math.PI * 2 + rand(-0.15, 0.15);
    const ca = Math.cos(a), sa = Math.sin(a);
    const rows = [];
    for (let j = 0; j <= segs; j++) {
      const t = j / segs, r = t * L;
      const y = 0.55 * t - 1.5 * t * t;
      const w = 0.42 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.04));
      const cx = ca * r, cz = sa * r, px = -sa * w, pz = ca * w;
      rows.push({ l: [cx + px, y, cz + pz], c: [cx, y + 0.12, cz], r: [cx - px, y, cz - pz] });
    }
    for (let j = 0; j < segs; j++) {
      const A = rows[j], B = rows[j + 1];
      pos.push(...A.l, ...A.c, ...B.c, ...A.l, ...B.c, ...B.l);
      pos.push(...A.c, ...A.r, ...B.r, ...A.c, ...B.r, ...B.c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function skyDome() {
  const geo = new THREE.SphereGeometry(450, 24, 12);
  const top = new THREE.Color(SKY_TOP), hor = new THREE.Color(SKY_HORIZON);
  const p = geo.attributes.position, cols = [];
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, p.getY(i) / 450);
    _c.copy(hor).lerp(top, Math.pow(t, 0.55));
    cols.push(_c.r, _c.g, _c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
  const sky = new THREE.Mesh(geo, mat);
  sky.renderOrder = -1;
  return sky;
}

export class Street {
  constructor(scene) {
    this.scene = scene;
    this.distance = 0;
    const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

    // Things that travel with the camera (uniform, so the motion can't be seen).
    this.followers = new THREE.Group();
    scene.add(this.followers);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, 400).rotateX(-Math.PI / 2), lam('#5b6573'));
    road.position.set(0, 0, -190);
    const walkGeo = new THREE.BoxGeometry(WALK, 0.15, 400);
    const walkMat = lam('#f0dcb4');
    const curbGeo = new THREE.BoxGeometry(0.25, 0.17, 400);
    const curbMat = lam('#e2e2e2');
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(walkGeo, walkMat);
      w.position.set(s * (ROAD_HALF + WALK / 2), 0.075, -190);
      const c = new THREE.Mesh(curbGeo, curbMat);
      c.position.set(s * (ROAD_HALF + 0.125), 0.085, -190);
      this.followers.add(w, c);
    }
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800).rotateX(-Math.PI / 2), lam('#e9cf98'));
    ground.position.set(0, -0.02, -300);
    this.followers.add(road, ground, skyDome());
    const edgeGeo = new THREE.PlaneGeometry(0.14, 400).rotateX(-Math.PI / 2);
    const edgeMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(edgeGeo, edgeMat);
      e.position.set(s * (ROAD_HALF - 0.35), 0.011, -190);
      this.followers.add(e);
    }
    const sun = sunSprite();
    sun.position.set(-110, 150, -390);
    this.followers.add(sun);
    // Far hills on the horizon, tinted toward the sky color (aerial perspective).
    const hills = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 6, 1).translate(0, 0.5, 0),
      new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), 14);
    hills.frustumCulled = false;
    for (let i = 0; i < 14; i++) {
      const x = -330 + i * 50 + rand(-15, 15), hgt = rand(28, 70), r = rand(45, 85);
      setInst(hills, i, x, -2, rand(-380, -430), r, hgt, r * 0.6, 0, rand(0, 3), 0);
      hills.setColorAt(i, _c.set(pick(['#a9d8c4', '#b6dfcd', '#9fd0c6', '#bfe3d3'])));
    }
    hills.renderOrder = -0.5;
    this.followers.add(hills);

    // Clouds: a few puffy low-poly clusters, far away, drifting slowly.
    const puffs = 10 * 5;
    this.clouds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true, fog: false, emissive: '#9fb7c9' }), puffs);
    this.clouds.frustumCulled = false;
    for (let c = 0, i = 0; c < 10; c++) {
      const cx = rand(-260, 260), cy = rand(55, 95), cz = rand(-260, -400), size = rand(7, 13);
      for (let k = 0; k < 5; k++, i++) {
        const r = size * rand(0.55, 1);
        setInst(this.clouds, i, cx + (k - 2) * size * 0.75, cy + rand(-1, 2), cz + rand(-3, 3), r * 1.3, r * 0.8, r, 0, rand(0, 3), 0);
      }
    }
    this.followers.add(this.clouds);

    // Pooled, instanced street furniture.
    const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    this.buildings = instanced(box, lam('#ffffff'), MAX_B * SEG_COUNT);
    this.windows = instanced(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), MAX_W * SEG_COUNT);
    this.awnings = instanced(new THREE.BoxGeometry(1, 1, 1), lam('#ffffff'), MAX_A * SEG_COUNT);
    this.trunks = instanced(new THREE.CylinderGeometry(0.11, 0.2, 1, 6, 1).translate(0, 0.5, 0), lam('#a47148', { flatShading: true }), MAX_P * SEG_COUNT);
    this.crowns = instanced(palmCrownGeometry(), lam('#ffffff', { side: THREE.DoubleSide }), MAX_P * SEG_COUNT);
    this.dashes = instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff' }), DASHES * SEG_COUNT);
    this.balconies = instanced(new THREE.BoxGeometry(1, 1, 1), lam('#ffffff'), MAX_BAL * SEG_COUNT);
    this.tanks = instanced(new THREE.CylinderGeometry(0.55, 0.55, 1.1, 8).translate(0, 0.55, 0), lam('#dfe6ee', { flatShading: true }), MAX_TANK * SEG_COUNT);
    this.lampPoles = instanced(new THREE.CylinderGeometry(0.07, 0.09, 1, 6).translate(0, 0.5, 0), lam('#4a5563'), MAX_LAMP * SEG_COUNT);
    this.lampHeads = instanced(new THREE.BoxGeometry(1, 1, 1), lam('#fff6cf'), MAX_LAMP * SEG_COUNT);
    this.pots = instanced(new THREE.CylinderGeometry(0.42, 0.32, 0.5, 8).translate(0, 0.25, 0), lam('#d9774b', { flatShading: true }), MAX_PLANT * SEG_COUNT);
    this.bushes = instanced(new THREE.IcosahedronGeometry(0.55, 0), lam('#ffffff', { flatShading: true }), MAX_PLANT * SEG_COUNT);
    this.stripes = instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff' }), STRIPES * SEG_COUNT);
    this.signs = SIGN_ICONS.map((icon) => instanced(new THREE.PlaneGeometry(1, 1), signMaterial(icon), MAX_SIGN * SEG_COUNT));
    this.pooled = [this.buildings, this.windows, this.awnings, this.trunks, this.crowns, this.dashes,
      this.balconies, this.tanks, this.lampPoles, this.lampHeads, this.pots, this.bushes, this.stripes, ...this.signs];
    this.root = new THREE.Group();
    this.root.add(...this.pooled);
    scene.add(this.root);

    this.reset();
  }

  reset() {
    this.distance = 0;
    this.segZ = [];
    this.nextZ = 4;
    for (let i = 0; i < SEG_COUNT; i++) {
      this.segZ[i] = this.nextZ;
      this._build(i, this.nextZ);
      this.nextZ -= SEG_LEN;
    }
    this._flush();
  }

  // Fill segment slot i with fresh random content covering z in [z0 - SEG_LEN, z0].
  _build(i, z0) {
    const zEnd = z0 - SEG_LEN;
    let bi = i * MAX_B, wi = i * MAX_W, ai = i * MAX_A, pi = i * MAX_P, di = i * DASHES;
    const bMax = bi + MAX_B, wMax = wi + MAX_W, aMax = ai + MAX_A;
    let bal = i * MAX_BAL, tk = i * MAX_TANK, pl = i * MAX_PLANT;
    const balMax = bal + MAX_BAL, tkMax = tk + MAX_TANK, plMax = pl + MAX_PLANT;
    const signUsed = SIGN_ICONS.map(() => 0);
    let prevColor = null;

    for (const s of [-1, 1]) {
      const rotY = -s * Math.PI / 2; // facade quads face the road
      let z = z0 - rand(0, 1.5);
      while (bi < bMax) {
        let w = rand(4.5, 8);
        w = Math.min(w, z - zEnd);
        if (w < 3) break;
        const h = Math.random() < 0.25 ? rand(13, 19) : rand(5.5, 12);
        const d = rand(6, 10);
        const cz = z - w / 2;
        setInst(this.buildings, bi, s * (FACADE + d / 2), 0, cz, d, h, w);
        let col; do { col = pick(BUILDING_COLORS); } while (col === prevColor);
        prevColor = col;
        this.buildings.setColorAt(bi++, _c.set(col));

        // Ground floor: a door / shop window, sometimes an awning above it.
        if (wi < wMax) {
          setInst(this.windows, wi, s * (FACADE - 0.02), 1.15, cz, w * 0.55, 2.1, 1, 0, rotY, 0);
          this.windows.setColorAt(wi++, _c.set(pick(DOOR_COLORS)));
        }
        if (ai < aMax && Math.random() < 0.6) {
          setInst(this.awnings, ai, s * (FACADE - 0.45), 2.45, cz, 0.9, 0.14, w * 0.66, 0, 0, s * 0.35);
          this.awnings.setColorAt(ai++, _c.set(pick(AWNING_COLORS)));
        }
        // A round shop sign sticking out over the sidewalk (faces the runner).
        if (Math.random() < 0.55) {
          const k = (Math.random() * SIGN_ICONS.length) | 0;
          if (signUsed[k] < MAX_SIGN) {
            setInst(this.signs[k], i * MAX_SIGN + signUsed[k]++, s * (FACADE - 0.6), rand(3.0, 3.3), cz + rand(-w / 5, w / 5), 0.95, 0.95, 1);
          }
        }
        // Flower pots beside the door.
        if (pl < plMax && Math.random() < 0.45) {
          const pz = cz + (Math.random() < 0.5 ? 1 : -1) * (w * 0.28 + 0.55);
          setInst(this.pots, pl, s * (FACADE - 0.55), 0.15, pz, 1, 1, 1);
          setInst(this.bushes, pl, s * (FACADE - 0.55), 0.95, pz, 1, rand(0.8, 1.1), 1, 0, rand(0, 3), 0);
          this.bushes.setColorAt(pl++, _c.set(pick(BUSH_COLORS)));
        }
        // Water tank on the roof.
        if (tk < tkMax && Math.random() < 0.45) {
          setInst(this.tanks, tk++, s * (FACADE + d * rand(0.3, 0.6)), h, cz + rand(-w / 4, w / 4), 1, rand(0.9, 1.3), 1);
        }
        // Upper floor windows.
        const cols = Math.max(1, Math.floor((w - 0.8) / 2));
        const glass = pick(GLASS_COLORS);
        const withBalconies = h > 8 && Math.random() < 0.5;
        const balColor = pick(BALCONY_COLORS);
        for (let y = 3.7; y < h - 1.1 && wi < wMax; y += 2.8) {
          for (let c = 0; c < cols && wi < wMax; c++) {
            const wz = z - (c + 0.5) * (w / cols);
            setInst(this.windows, wi, s * (FACADE - 0.02), y, wz, 0.95, 1.3, 1, 0, rotY, 0);
            this.windows.setColorAt(wi++, _c.set(glass));
            if (withBalconies && bal < balMax && c % 2 === 0) { // small balcony under the window
              setInst(this.balconies, bal, s * (FACADE - 0.35), y - 0.95, wz, 0.7, 0.5, 1.5);
              this.balconies.setColorAt(bal++, _c.set(balColor));
            }
          }
        }
        z -= w + rand(0.2, 1.4);
      }
    }

    // Palms on the sidewalks, leaning a little toward the road.
    for (let k = 0; k < MAX_P; k++) {
      const s = k % 2 ? 1 : -1;
      const z = z0 - (k + 0.5) * (SEG_LEN / MAX_P) + rand(-1.5, 1.5);
      const x = s * (ROAD_HALF + WALK * 0.62);
      const h = rand(4.6, 6.6), lean = s * rand(0.04, 0.14);
      setInst(this.trunks, pi, x, 0.1, z, 1, h, 1, 0, 0, lean);
      setInst(this.crowns, pi, x - Math.sin(lean) * h, 0.1 + Math.cos(lean) * h, z, 1, 1, 1, 0, rand(0, 6.3), 0);
      this.crowns.setColorAt(pi++, _c.set(pick(LEAF_COLORS)));
    }

    // Street lamps near the curb, bending over the road.
    for (let k = 0; k < MAX_LAMP; k++) {
      const s = k % 2 ? -1 : 1;
      const x = s * (ROAD_HALF + 0.45), z = z0 - (k + 0.15) * (SEG_LEN / MAX_LAMP);
      setInst(this.lampPoles, i * MAX_LAMP + k, x, 0.1, z, 1, 4.7, 1);
      setInst(this.lampHeads, i * MAX_LAMP + k, x - s * 0.45, 4.75, z, 1.0, 0.18, 0.36);
    }

    // Lane dashes, and sometimes a zebra crossing instead of them.
    const crossing = Math.random() < 0.3;
    for (let k = 0; k < DASHES; k++) {
      const dz = z0 - 1.5 - k * (SEG_LEN / DASHES);
      if (crossing && k === 2) { this.dashes.setMatrixAt(di++, HIDE); continue; }
      setInst(this.dashes, di++, 0, 0.01, dz, 0.18, 1, 3);
    }
    for (let k = 0; k < STRIPES; k++) {
      const si = i * STRIPES + k;
      if (crossing) setInst(this.stripes, si, -3.15 + k * 0.9, 0.012, z0 - SEG_LEN / 2 - 1.5, 0.5, 1, 3.2);
      else this.stripes.setMatrixAt(si, HIDE);
    }
    for (let k = 0; k < SIGN_ICONS.length; k++) {
      for (let n = signUsed[k]; n < MAX_SIGN; n++) this.signs[k].setMatrixAt(i * MAX_SIGN + n, HIDE);
    }
    for (; bal < balMax; bal++) this.balconies.setMatrixAt(bal, HIDE);
    for (; tk < tkMax; tk++) this.tanks.setMatrixAt(tk, HIDE);
    for (; pl < plMax; pl++) { this.pots.setMatrixAt(pl, HIDE); this.bushes.setMatrixAt(pl, HIDE); }

    // Hide the slots this segment did not use.
    for (; bi < bMax; bi++) this.buildings.setMatrixAt(bi, HIDE);
    for (; wi < wMax; wi++) this.windows.setMatrixAt(wi, HIDE);
    for (; ai < aMax; ai++) this.awnings.setMatrixAt(ai, HIDE);
  }

  _flush() {
    for (const m of this.pooled) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  // Advance by speed (m/s). Returns the camera z to use.
  update(dt, speed) {
    this.distance += speed * dt;
    const camZ = -this.distance;
    this.followers.position.z = camZ;
    this.clouds.position.x = (this.clouds.position.x + dt * 1.2) % 200;
    let dirty = false;
    for (let i = 0; i < SEG_COUNT; i++) {
      if (this.segZ[i] - SEG_LEN > camZ + 6) { // fully behind the camera: recycle
        this.segZ[i] = this.nextZ;
        this._build(i, this.nextZ);
        this.nextZ -= SEG_LEN;
        dirty = true;
      }
    }
    if (dirty) this._flush();
    return camZ;
  }
}

export function addSunlight(scene) {
  scene.add(new THREE.HemisphereLight('#ffffff', '#c9b48a', 1.9));
  const sun = new THREE.DirectionalLight('#fff1d6', 2.3);
  sun.position.set(-0.55, 1, 0.45);
  scene.add(sun);
  scene.background = new THREE.Color(SKY_HORIZON);
  scene.fog = new THREE.Fog(SKY_HORIZON, 55, 165);
}
