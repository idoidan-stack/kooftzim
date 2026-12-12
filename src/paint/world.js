// The picture of the light painters: a quiet night lake with a big board of air above it.
// Hands leave light behind; a finished picture opens its eyes and joins the sky.
import * as THREE from '../../vendor/three/three.module.js';
import { PlayWorld, Sparks, canvasTexture, clamp01, ease, glowTexture, merged, rand, skyDome } from '../platform/play-world.js';
import { PICTURES } from './rules.js';

const TAU = Math.PI * 2, s = Math.sin, c = Math.cos, W = 768, H = 512, SX = 1.75, SY = 1.1667; // the board: canvas size, and its half width / height in board units
export const BOARD = { y: 1.98, z: -1.6, k: 1.4 }; // where it hangs (m); k = meters for one board unit
export const HUES = [[28, 330], [150, 200]]; // the two hands of each player
const px = (x, y) => [(x / SX * 0.5 + 0.5) * W, (0.5 - y / SY * 0.5) * H], SEAT = 2.15;
const canvas = () => { const el = document.createElement('canvas'); el.width = W; el.height = H; return el; };

function eyes(g, x, y, r) { // a happy face in canvas pixels
  for (const d of [-1, 1]) { g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x + d * r * 1.15, y, r, r * 1.15, 0, 0, 7); g.fill(); g.fillStyle = '#2a1c55'; g.beginPath(); g.arc(x + d * r * 1.05, y + r * 0.1, r * 0.56, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + d * r * 1.05 + r * 0.2, y - r * 0.15, r * 0.2, 0, 7); g.fill(); g.fillStyle = 'rgba(255,130,160,0.75)'; g.beginPath(); g.ellipse(x + d * r * 2.1, y + r * 1.35, r * 0.45, r * 0.28, 0, 0, 7); g.fill(); }
  g.strokeStyle = '#2a1c55'; g.fillStyle = '#ff6f8f'; g.lineWidth = r * 0.22; g.lineCap = 'round'; g.beginPath(); g.arc(x, y + r * 1.2, r * 0.75, 0.15, Math.PI - 0.15); g.closePath(); g.fill(); g.stroke();
}
function finished(kind) { // the traced picture in full color
  const el = canvas(), g = el.getContext('2d'), P = PICTURES[kind], way = (k = 1) => { g.beginPath(); for (let i = 0; i <= 160; i++) { const [x, y] = P.way(Math.min(0.9999, i / 160)), q = px(x * k, y * k); i ? g.lineTo(...q) : g.moveTo(...q); } if (P.closed) g.closePath(); }; g.lineJoin = g.lineCap = 'round';
  const col = new THREE.Color(P.color), hsl = col.getHSL({}), tone = (dl, dh = 0) => `hsl(${(hsl.h * 360 + dh + 360) % 360} 95% ${Math.round(Math.min(0.92, hsl.l + dl) * 100)}%)`;
  if (kind === 'rainbow') { const [cx, cy] = px(0, -0.55); ['#ff5f6d', '#ff9a3d', '#ffd93d', '#5fd86b', '#45b8ff', '#8a6bff'].forEach((q, i) => { g.strokeStyle = q; g.lineWidth = 23; g.beginPath(); g.ellipse(cx, cy, 1.15 / SX * W / 2 + 34 - i * 22, 1.3 / SY * H / 2 + 34 - i * 22, 0, Math.PI, 0); g.stroke(); }); for (const d of [-1, 1]) for (const [a, b, r] of [[0, 0, 42], [-38, 12, 30], [38, 12, 30]]) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx + d * 1.0 / SX * W / 2 + a, cy + b, r, 0, 7); g.fill(); } }
  else {
    if (kind === 'sun') { g.strokeStyle = '#ffd23f'; g.lineWidth = 20; for (let i = 0; i < 12; i++) { const a = i * TAU / 12, [x1, y1] = px(0.93 * s(a), 0.93 * c(a)), [x2, y2] = px(1.1 * s(a), 1.1 * c(a)); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); } }
    way(); const gr = g.createRadialGradient(W / 2, H * 0.4, 20, W / 2, H / 2, 240); gr.addColorStop(0, tone(0.16)); gr.addColorStop(1, tone(-0.03, -12)); g.shadowColor = P.color; g.shadowBlur = 24; g.fillStyle = gr; g.fill(); g.shadowBlur = 0; g.strokeStyle = '#ffffff'; g.lineWidth = 13; g.stroke(); g.strokeStyle = tone(-0.12); g.lineWidth = 5; way(0.97); g.stroke();
    g.save(); way(0.93); g.clip();
    if (kind === 'flower') { const [x, y] = px(0, 0); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(x, y, 80, 0, 7); g.fill(); }
    else if (kind === 'fish') { g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 7; for (let i = 0; i < 4; i++) { const [x, y] = px(0.12 - i * 0.2, 0); g.beginPath(); g.arc(x - 20, y, 55 - i * 8, -0.9, 0.9); g.stroke(); } }
    else if (kind === 'butterfly') { for (const d of [-1, 1]) for (const [x, y, r, q] of [[0.55, 0.45, 40, '#ffd1f3'], [0.5, -0.4, 30, '#8fe6ff']]) { const [a, b] = px(d * x, y); g.fillStyle = q; g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); } g.fillStyle = '#4a3590'; const [x, y] = px(0, 0); g.beginPath(); g.ellipse(x, y, 34, 100, 0, 0, 7); g.fill(); }
    g.restore();
  }
  const [fx, fy] = px(...P.face); eyes(g, fx, fy, kind === 'fish' ? 18 : kind === 'butterfly' ? 13 : 24); return el;
}

export class PaintWorld extends PlayWorld {
  constructor(runWorld) {
    super(runWorld); // views: 'stage' (menus) | 'play' | 'end'
    const scene = this.scene, V = new THREE.MeshLambertMaterial({ vertexColors: true }), ball = new THREE.SphereGeometry(1, 18, 12), tube = new THREE.CylinderGeometry(1, 1, 1, 24);
    scene.fog = new THREE.Fog('#2a2a6e', 12, 70); scene.add(skyDome('#0d0f3a', '#5b3f9e')); scene.add(new THREE.HemisphereLight('#dfe0ff', '#4d4a9a', 1.9)); const key = new THREE.DirectionalLight('#ffe9d0', 1.35); key.position.set(0.3, 0.8, 1.2); scene.add(key);
    const P = [[tube, '#2b3f8f', [0, -0.35, -14], [34, 0.1, 30]], [tube, '#4c8f7f', [0, -0.16, 0.6], [4.2, 0.32, 2.0]], [tube, '#63b08f', [0, 0.005, 0.6], [4.05, 0.02, 1.9]]]; for (const [x, z, r, h, q] of [[-15, -26, 12, 5, '#33347f'], [13, -30, 15, 7, '#2d2d74'], [0, -36, 22, 6, '#272a6b'], [26, -24, 12, 6, '#363a86'], [-28, -30, 14, 8, '#2b2c70']]) P.push([ball, q, [x, -0.6, z], [r, h, r * 0.6]]);
    for (let i = 0; i < 30; i++) { const a = i * 2.4, d = i % 2 ? 1 : -1; P.push([ball, ['#3f8f6b', '#57ab78', '#347a66'][i % 3], [d * (2.9 + (i % 5) * 0.22), 0.1 + (i % 3) * 0.09, -0.6 + s(a) * 1.0], [0.28, 0.24 + (i % 4) * 0.06, 0.25]]); } scene.add(merged(P, V, true));
    const sp = []; for (let i = 0; i < 220; i++) { const a = rand(-1.5, 1.5), h = rand(0.02, 1.2); sp.push(s(a) * 170 * c(h), s(h) * 170, -c(a) * 170 * c(h)); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#fff4d8', size: 1.25, fog: false, transparent: true, opacity: 0.8, depthWrite: false })); this.stars.renderOrder = -2; scene.add(this.stars);
    this.sprite(glowTexture([[0, 'rgba(160,130,255,0.5)'], [1, 'rgba(90,60,200,0)']]), 10, [0, BOARD.y, -3.2]).renderOrder = -1;
    const dots = glowTexture([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,0.9)'], [0.5, 'rgba(255,255,255,0.3)'], [1, 'rgba(255,255,255,0)']]); this.flies = Array.from({ length: 14 }, () => { const q = this.sprite(dots, 0.09, [rand(-4, 4), rand(0.3, 3.2), rand(-3, 0)], { color: '#ffe9a0' }); q.seed = rand(0, 99); return q; });
    // the board: a canvas that the light is painted on
    this.ink = canvas(); this.g = this.ink.getContext('2d'); const tex = this.tex = new THREE.CanvasTexture(this.ink); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
    const plane = () => new THREE.PlaneGeometry(SX * 2 * BOARD.k, SY * 2 * BOARD.k, 12, 6), show = (map) => { const m = new THREE.Mesh(plane(), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.position.set(0, BOARD.y, BOARD.z); m.renderOrder = 2; scene.add(m); return m; };
    this.board = show(tex); const frame = canvasTexture(512, (g) => { g.strokeStyle = 'rgba(200,190,255,0.5)'; g.lineWidth = 5; g.setLineDash([2, 16]); g.lineCap = 'round'; g.beginPath(); g.roundRect ? g.roundRect(12, 12, 488, 488, 50) : g.rect(12, 12, 488, 488); g.stroke(); g.fillStyle = 'rgba(30,24,90,0.28)'; g.fill(); }); this.frame = show(frame); this.frame.renderOrder = 1;
    this.made = Array.from({ length: 4 }, () => { const el = canvas(), t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; const m = show(t); m.visible = false; m.renderOrder = 3; m.el = el; m.tex = t; m.flat = m.geometry.attributes.position.array.slice(); return m; });
    this.dots = Array.from({ length: 28 }, () => { const q = this.sprite(dots, 0.2, [0, -9, 0], { depthTest: false }); q.renderOrder = 4; return q; }); this.pens = Array.from({ length: 4 }, () => { const q = this.sprite(dots, 0.34, [0, -9, 0], { depthTest: false }); q.renderOrder = 6; return q; });
    this.sparks = new Sparks(scene, 160, 0.16); this.reset();
  }
  reset() { this.rules = null; this.at = null; this.last = [null, null, null, null]; this.box = null; this.count = 0; this.now = null; this.hands = []; this.clean(); for (const m of this.made) { m.visible = false; m.born = 0; } for (const q of [...this.dots, ...this.pens]) q.visible = false; }
  clean() { this.g.clearRect(0, 0, W, H); this.tex.needsUpdate = true; this.box = null; this.last = [null, null, null, null]; }
  spark(x, y, n, color) { this.sparks.burst(x * BOARD.k, BOARD.y + y * BOARD.k, BOARD.z + 0.1, n, 1.3, color, 1.2); }

  // hands: [{ x, y, down, who, side }] on the board. mirror = every line is also painted on the other side
  paint(hands, mirror) {
    const g = this.g, t = this.t; let wet = false; this.hands = hands; g.lineCap = g.lineJoin = 'round';
    hands.forEach((p, k) => {
      const was = this.last[k]; this.last[k] = p?.down ? { x: p.x, y: p.y } : null; if (!p?.down || !was) return; const l = Math.hypot(p.x - was.x, p.y - was.y); if (l < 0.004 || l > 1.4) return; wet = true;
      const hue = (HUES[p.who][p.side] + t * (mirror ? 26 : 6)) % 360, wide = Math.max(10, 26 - l * 60);
      for (const m of mirror ? [1, -1] : [1]) { const a = px(was.x * m, was.y), b = px(p.x * m, p.y); for (const [w, q] of [[wide * 2.1, `hsla(${hue},100%,60%,0.16)`], [wide, `hsla(${hue},100%,64%,0.9)`], [wide * 0.36, `hsla(${hue},100%,90%,0.95)`]]) { g.strokeStyle = q; g.lineWidth = w; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } }
      const [x, y] = px(p.x, p.y), B = (this.box ??= { top: H, low: 0, wide: 0, n: 0 }); B.top = Math.min(B.top, y); B.low = Math.max(B.low, y); B.wide = Math.max(B.wide, Math.abs(x - W / 2)); B.n++;
    });
    if (mirror && wet && t - (this.faded ?? 0) > 0.5) { this.faded = t; g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,0.045)'; g.fillRect(0, 0, W, H); g.restore(); } // old light slowly fades, so there is always room for more
    if (wet) this.tex.needsUpdate = true;
  }
  wake(kind) { // the picture opens its eyes
    const m = this.made[this.count++ % 4], g = m.el.getContext('2d'); g.clearRect(0, 0, W, H);
    if (kind) g.drawImage(finished(kind), 0, 0); else { g.shadowColor = '#ffffff'; g.shadowBlur = 10; g.drawImage(this.ink, 0, 0); g.shadowBlur = 0; const B = this.box ?? { top: H * 0.3, low: H * 0.7, n: 0 }; if (!B.n) { g.fillStyle = '#b78bff'; g.beginPath(); g.arc(W / 2, H / 2, 110, 0, 7); g.fill(); } const r = Math.max(22, Math.min(40, (B.low - B.top) * 0.1)); eyes(g, W / 2, B.top + (B.low - B.top) * 0.38, r); }
    m.tex.needsUpdate = true; m.visible = true; m.go = kind ? PICTURES[kind].go : 'dance'; m.born = this.t; m.kind = kind; this.now = m; this.clean(); this.spark(0, 0, 40, '#fff0b0'); return m;
  }
  rest() { this.now = null; }

  update(dt, motions) {
    this.t += dt; const R = this.rules, play = this.view === 'play' && R, end = this.view === 'end', stage = this.view === 'stage', t = this.t; this.sparks.update(dt); this.stars.material.opacity = 0.7 + 0.15 * s(t * 1.3);
    this.flies.forEach((q) => { q.position.x += c(t * 0.5 + q.seed) * dt * 0.2; q.position.y += s(t * 0.8 + q.seed * 2) * dt * 0.15; q.material.opacity = 0.35 + 0.5 * Math.max(0, s(t * 1.6 + q.seed)); });
    if (stage) this.standStage(dt, motions); else if (end) this.mirrorPlayers(dt, motions, { home: 0.8, cheer: true, z: 0.3 });
    else { this.mirrorPlayers(dt, motions, { home: SEAT, reach: 0.15, gain: 0.4, z: 0.2 }); if (!this.pair) this.crew[0].root.position.x += SEAT; }
    this.board.visible = !!play; this.frame.visible = !!play; this.frame.material.opacity = 0.85 + 0.1 * s(t * 1.5); const trace = play && R.name === 'trace';
    this.dots.forEach((q, k) => { const o = trace ? R.dots[k] : null; q.visible = !!o; if (!o) return; const fresh = o.on ? clamp01(1 - (R.time - o.on) * 2.5) : 0, next = !o.on; q.position.set(o.x * BOARD.k, BOARD.y + o.y * BOARD.k, BOARD.z + 0.05); q.scale.setScalar(o.on ? 0.25 + fresh * 0.35 : 0.2 + 0.05 * s(t * 4 - k * 0.5)); q.material.color.set(next ? '#cfc8ff' : o.who === 1 ? '#7dffb0' : PICTURES[R.kind].color); });
    this.pens.forEach((q, k) => { const p = play ? this.hands[k] : null; q.visible = !!p; if (!p) return; q.position.set(p.x * BOARD.k, BOARD.y + p.y * BOARD.k, BOARD.z + 0.08); q.material.color.setHSL(((HUES[p.who][p.side] + t * (R.name === 'free' ? 26 : 6)) % 360) / 360, 1, p.down ? 0.72 : 0.6); q.material.opacity = p.down ? 1 : 0.35; q.scale.setScalar(p.down ? 0.42 + 0.05 * s(t * 12) : 0.26); });
    this._creatures(dt, end); const h = this.tallest; this.shoot(dt, end ? [s(t * 0.25) * 0.4, 1.75, 6.0, 0, 1.85, -1, 46] : [0, 1.75, 5.1 + Math.max(0, h - 1.3) * 0.4, 0, 1.85, -1, 46]);
  }
  _creatures(dt, end) { // the newest one dances on the board, the others float in the sky around it
    const list = this.made.filter((m) => m.visible), t = this.t;
    list.forEach((m, k) => {
      const age = t - m.born, big = m === this.now && !end, pop = Math.min(1, age / 0.5), slot = list.length === 1 ? 0 : k, side = slot % 2 || (slot === 2 && !this.pair) ? -1 : 1, x = big ? 0 : end && !m.kind ? 0 : side * (end ? 2.35 : slot > 1 ? 3.9 : 3.5), y = big ? BOARD.y : end && !m.kind ? 2.75 : (slot > 1 ? (end ? 1.35 : 1.85) : 2.95) + (end ? 0.2 : 0.2), z = big ? BOARD.z + 0.1 : -2.6 - slot * 0.1, e = ease(dt, 2.6), size = big ? 1 : end && !m.kind ? 0.58 : 0.37;
      if (age < 0.05) { m.position.set(0, BOARD.y, BOARD.z + 0.1); m.k = 0.9; } m.position.x += (x - m.position.x) * e; m.position.y += (y + s(t * 1.3 + k * 2) * 0.08 - m.position.y) * e; m.position.z += (z - m.position.z) * e; m.k += (size - m.k) * e; m.material.opacity = 1;
      let sx = 1, sy = 1, rz = 0; const go = m.go, b = age * TAU; if (go === 'beat') sx = sy = 1 + 0.07 * Math.max(0, s(b * 1.2)) + 0.04 * Math.max(0, s(b * 1.2 + 1)); else if (go === 'spin') rz = s(t * 1.7) * 0.28; else if (go === 'sway') rz = s(t * 1.5) * 0.08; else if (go === 'flap') sx = 0.62 + 0.38 * Math.abs(c(age * 5)); else if (go === 'swim') rz = s(t * 2) * 0.08; else { sy = 1 + 0.08 * s(t * 6); sx = 1 - 0.06 * s(t * 6); rz = s(t * 3) * 0.12; }
      m.scale.set(m.k * sx * (0.8 + 0.2 * pop), m.k * sy * (0.8 + 0.2 * pop), 1); m.rotation.z = rz;
      const p = m.geometry.attributes.position, f = m.flat, wob = go === 'swim' ? 0.16 : go === 'dance' ? 0.08 : go === 'sway' ? 0.05 : 0.02; for (let i = 0; i < p.count; i++) p.setY(i, f[i * 3 + 1] + s(t * 5 - f[i * 3] * 2.2) * wob); p.needsUpdate = true;
    });
  }
}
