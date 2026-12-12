// The picture of the climb: a giant beanstalk from a meadow, through the clouds, up to a castle.
import * as THREE from '../../vendor/three/three.module.js';
import { CLIMB } from '../config.js';
import { PlayWorld, Sparks, canvasTexture, clamp01, ease, emojiTexture, glowTexture, merged, rand } from '../platform/play-world.js';

const TAU = Math.PI * 2, s = Math.sin, H = CLIMB.height, HOME = 1.05, ZC = 0.42; // ZC: the climbers, in front of their stalk
const SKY = [[0, '#8fd3ff', '#d9f3ff'], [0.35, '#5fb4f5', '#ffe9d2'], [0.65, '#7a6fd6', '#ffc3b0'], [1, '#2b2468', '#9a6fc9']]; // by height: top and low color
const bend = (y) => [s(y * 0.55) * 0.07, Math.cos(y * 0.43) * 0.05]; // the stalk is a little crooked

class Bird {
  constructor(scene) {
    const V = new THREE.MeshLambertMaterial({ vertexColors: true }), ball = new THREE.SphereGeometry(1, 14, 10), cone = new THREE.ConeGeometry(1, 1, 10), root = this.root = new THREE.Group(); scene.add(root); root.visible = false;
    root.add(merged([[ball, '#ff8f5c', [0, 0, 0], [0.34, 0.26, 0.26]], [ball, '#fff0d6', [0.06, -0.08, 0.03], [0.25, 0.18, 0.23]], [ball, '#ff8f5c', [0.3, 0.17, 0], 0.18], [cone, '#ffc93c', [0.52, 0.14, 0], [0.06, 0.18, 0.06], [0, 0, -Math.PI / 2]],
      ...[-1, 1].flatMap((d) => [[ball, '#ffffff', [0.37, 0.22, d * 0.12], 0.055], [ball, '#2a2140', [0.4, 0.22, d * 0.15], 0.032]]), ...[-1, 0, 1].map((k) => [ball, ['#e8604c', '#ffc93c', '#e8604c'][k + 1], [-0.42, 0.05 + k * 0.05, k * 0.07], [0.2, 0.05, 0.07], [0, 0, -0.2 * k]])], V, true));
    this.wings = [-1, 1].map((d) => { const g = new THREE.Group(); g.position.set(0, 0.08, d * 0.18); g.add(merged([[ball, '#e8604c', [-0.04, 0, d * 0.24], [0.2, 0.04, 0.3]]], V, true)); root.add(g); return g; });
  }
  fly(t, x, y, z, dir) { this.root.visible = true; this.root.position.set(x, y + s(t * 6) * 0.05, z); this.root.rotation.y = dir > 0 ? 0 : Math.PI; this.root.scale.setScalar(0.72); this.wings.forEach((w, i) => { w.rotation.x = (i ? 1 : -1) * s(t * 13) * 0.75; }); }
}

export class ClimbWorld extends PlayWorld {
  constructor(runWorld) {
    super(runWorld); // views: 'stage' (menus) | 'play' | 'end'
    const scene = this.scene, lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra }), V = this.V = new THREE.MeshLambertMaterial({ vertexColors: true }), ball = this.ball = new THREE.SphereGeometry(1, 14, 10);
    this.hemi = new THREE.HemisphereLight('#ffffff', '#9fd08a', 2.1); this.sun = new THREE.DirectionalLight('#fff3d6', 1.6); this.sun.position.set(0.5, 1, 1); scene.add(this.hemi, this.sun);
    const sky = this.sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } },
      vertexShader: 'varying float h; void main(){ h = uv.y; gl_Position = vec4(position.xy, 1.0, 1.0); }', fragmentShader: 'uniform vec3 top; uniform vec3 low; varying float h; void main(){ gl_FragColor = vec4(mix(low, top, smoothstep(0.0, 1.0, h)), 1.0);\n#include <colorspace_fragment>\n}' }));
    sky.frustumCulled = false; sky.renderOrder = -5; scene.add(sky); this.A = new THREE.Color(); this.B = new THREE.Color();
    this._ground(lam, V, ball); this._stalks(lam); this._up(lam, V, ball);
    // a big leaf in the way: a soft leaf with a sleepy face, a few of them are enough
    const leafTex = canvasTexture(256, (g) => {
      const k = g.createLinearGradient(0, 0, 256, 0); k.addColorStop(0, '#3f9e46'); k.addColorStop(1, '#8fdc6a'); g.fillStyle = k; g.beginPath(); g.moveTo(2, 128); g.bezierCurveTo(60, 10, 190, 14, 254, 128); g.bezierCurveTo(190, 242, 60, 246, 2, 128); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 5; g.beginPath(); g.moveTo(6, 128); g.lineTo(236, 128); for (const x of [60, 100, 140, 180]) { g.moveTo(x, 128); g.lineTo(x + 32, 70); g.moveTo(x, 128); g.lineTo(x + 32, 186); } g.stroke();
    });
    this.big = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.9, 10, 4).translate(0.5, 0, 0), lam('#ffffff', { map: leafTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide })); const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.22 * s(clamp01(p.getX(i)) * Math.PI) - p.getY(i) ** 2 * 0.35); m.geometry.computeVertexNormals(); m.visible = false; m.renderOrder = 3; scene.add(m); return m; });
    this.tex = { fruit: ['🍓', '🍇', '🍒', '🍎'].map(emojiTexture), star: emojiTexture('⭐'), arrow: canvasTexture(128, (g) => { g.fillStyle = '#ffffff'; g.strokeStyle = '#ff7a00'; g.lineWidth = 9; g.lineJoin = 'round'; g.beginPath(); for (const [x, y] of [[8, 44], [66, 44], [66, 12], [120, 64], [66, 116], [66, 84], [8, 84]]) g.lineTo(x, y); g.closePath(); g.fill(); g.stroke(); }) };
    this.bits = Array.from({ length: 22 }, () => { const q = this.sprite(this.tex.star, 0.36, [0, -99, 0]); q.renderOrder = 4; return q; });
    this.arrows = [0, 1].map(() => { const q = this.sprite(this.tex.arrow, 0.5, [0, -99, 0], { depthTest: false }); q.renderOrder = 8; return q; });
    this.bird = new Bird(scene); this.sparks = new Sparks(scene, 90); this.y = 0; this.grab = [0, 0]; this.reset();
  }
  _ground(lam, V, ball) {
    const scene = this.scene, hill = (x, z, r, h, c) => [ball, c, [x, -h * 0.25, z], [r, h, r * 0.8]];
    scene.add(merged([hill(0, -13, 11, 2.6, '#7cc95e'), hill(-13, -13, 12, 4.5, '#68b958'), hill(12, -15, 13, 5.2, '#5fae5a'), hill(0, -26, 20, 6.5, '#7bbd74'), [new THREE.CylinderGeometry(1, 1, 0.5, 40), '#8ad46a', [0, -0.25, 1.5], [9, 1, 6]]], V, true));
    this.instanced(ball, lam('#ffffff'), 44, (o, i, c) => { const a = i * 2.4, r = 4 + (i % 11) * 1.1; o.position.set(Math.cos(a) * r, 0.1 + (i % 3) * 0.1, -2.5 - Math.abs(s(a)) * r); const k = 0.25 + (i % 5) * 0.12; o.scale.set(k * 1.3, k, k); c.set(['#4fa64a', '#6cc04f', '#3f9150', '#86cf5f'][i % 4]); });
    this.instanced(ball, lam('#ffffff'), 46, (o, i, c) => { o.position.set(rand(-4.5, 4.5), 0.06, rand(-1, 3)); o.scale.setScalar(rand(0.035, 0.07)); c.set(['#ffffff', '#ffd23f', '#ff8fb0', '#b79bff'][i % 4]); });
    const roof = new THREE.ConeGeometry(1, 1, 4), box = new THREE.BoxGeometry(1, 1, 1); // a small house far below
    scene.add(merged([[box, '#fff0d8', [-4.2, 1.1, -6], [1.5, 1.2, 1.3]], [roof, '#e8604c', [-4.2, 2.15, -6], [1.35, 1, 1.25], [0, Math.PI / 4, 0]], [box, '#8a5a34', [-4.0, 0.9, -5.3], [0.35, 0.7, 0.06]], [box, '#9adcff', [-4.55, 1.2, -5.3], [0.3, 0.3, 0.06]]], V));
  }
  _stalks(lam) {
    const along = (r, f, k) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 150 }, (_, i) => { const y = -0.5 + i * (H + 1.2) / 149, [x, z] = bend(y); return new THREE.Vector3(x + Math.cos(y * 1.5 + f) * k, y, z + s(y * 1.5 + f) * k); })), 260, r, 7);
    const main = along(0.13, 0, 0.03), vine = along(0.05, 2, 0.16), vine2 = along(0.035, 4.4, 0.15), a = lam('#4fa83d', { emissive: '#12300c' }), b = lam('#86cf4e', { emissive: '#1c3808' });
    const leaf = new THREE.SphereGeometry(1, 8, 5).translate(1, 0, 0);
    this.stalks = [0, 1].map(() => {
      const g = new THREE.Group(); g.add(new THREE.Mesh(main, a), new THREE.Mesh(vine, b), new THREE.Mesh(vine2, b));
      const m = new THREE.InstancedMesh(leaf, lam('#ffffff'), 150), o = new THREE.Object3D(), c = new THREE.Color(); for (let i = 0; i < 150; i++) { const y = 0.4 + i * (H - 0.8) / 150, [x, z] = bend(y); o.position.set(x, y, z); o.rotation.set(0, i * 2.4, 0.45 + (i % 3) * 0.12); o.scale.set(0.13 + (i % 4) * 0.025, 0.02, 0.08); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(['#6fc24a', '#57ad3f', '#92d65a'][i % 3])); } m.frustumCulled = false;
      g.add(m); this.scene.add(g); return g;
    });
  }
  _up(lam, V, ball) {
    const scene = this.scene, cloud = lam('#ffffff', { emissive: '#5b6a8c' }); let n = 0, cx = 0, cy = 0, cz = 0, cs = 1;
    this.instanced(ball, cloud, 190, (o, i) => { if (i % 5 === 0) { n++; const side = n % 2 ? 1 : -1; cy = 9 + n * (H - 6) / 38; cx = side * rand(2.6, 9); cz = rand(-11, -2.6); cs = rand(0.6, 1.25) * (1 - cz * 0.06); } const k = i % 5; o.position.set(cx + (k - 2) * 0.62 * cs, cy + (k % 2 ? 0.18 : 0) * cs, cz + (k % 3) * 0.2); const r = (k === 2 ? 0.62 : 0.45) * cs; o.scale.set(r * 1.15, r * 0.72, r * 0.7); });
    this.stands = CLIMB.stations.map((k) => { // resting places: a wide cloud with a flag
      const y = Math.round(k * H), g = new THREE.Group(); g.position.set(0, y, 0);
      g.add(merged([...[-3, -2, -1, 0, 1, 2, 3].map((i) => [ball, '#ffffff', [i * 0.62, -0.28 - Math.abs(i) * 0.03, -0.42], [0.55, 0.26, 0.4]]), [new THREE.CylinderGeometry(0.025, 0.025, 1.1, 8), '#b9784a', [2.15, 0.45, -0.4]], [new THREE.ConeGeometry(1, 1, 3), '#ff7a5c', [2.38, 0.85, -0.4], [0.18, 0.42, 0.03], [0, 0, -Math.PI / 2]]], new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#3c4464' }), true)); scene.add(g); return g;
    });
    for (const [x, y, z, c, c2] of [[-5.5, 20, -9, '#ff7a5c', '#ffe08a'], [6, 37, -11, '#5fb8e8', '#ffffff'], [-6.5, 52, -10, '#b48af0', '#ffd1ec']]) // balloons drift by
      scene.add(merged([[ball, c, [x, y, z], [1.1, 1.25, 1.1]], [ball, c2, [x, y, z + 0.02], [0.55, 1.26, 1.12]], [new THREE.BoxGeometry(0.45, 0.32, 0.45), '#a8683a', [x, y - 1.75, z]], ...[-1, 1].map((d) => [new THREE.CylinderGeometry(0.015, 0.015, 0.75, 5), '#7a5030', [x + d * 0.25, y - 1.3, z], 1, [0, 0, d * 0.25]])], V, true));
    const sp = []; for (let i = 0; i < 130; i++) sp.push(rand(-22, 22), rand(H * 0.6, H + 14), rand(-24, -14)); const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#fff6d8', size: 0.16, transparent: true, opacity: 0.9, depthWrite: false })));
    // the castle in the clouds
    const C = [], tower = (x, z, r, h, c) => C.push([new THREE.CylinderGeometry(1, 1.06, 1, 18), '#fff2e0', [x, h / 2, z], [r, h, r]], [new THREE.ConeGeometry(1, 1, 18), c, [x, h + r * 0.95, z], [r * 1.3, r * 2, r * 1.3]], [ball, '#ffe27a', [x, h + r * 2, z], r * 0.16], [new THREE.BoxGeometry(1, 1, 1), '#7a6fd6', [x, h * 0.72, z + r], [r * 0.4, r * 0.65, 0.05]]);
    for (let i = 0; i < 15; i++) C.push([ball, i % 3 ? '#ffffff' : '#ffe3f0', [(i - 7) * 0.95, -0.5 - (i % 2) * 0.12, -1.6 + (i % 3) * 0.5], [0.95, 0.5, 0.8]], [ball, '#ffffff', [(i - 7) * 1.5, -0.75, -4], [1.4, 0.7, 1]]);
    C.push([new THREE.BoxGeometry(3.2, 1.7, 1.2), '#fff2e0', [0, 0.75, -4]], [new THREE.CylinderGeometry(0.5, 0.5, 0.1, 20, 1, false, 0, Math.PI), '#a8683a', [0, 0.55, -3.38], [1, 1, 1], [Math.PI / 2, -Math.PI / 2, 0]], [new THREE.BoxGeometry(1, 0.65, 0.1), '#a8683a', [0, 0.25, -3.38]]);
    for (const x of [-1.2, -0.4, 0.4, 1.2]) C.push([new THREE.BoxGeometry(0.4, 0.3, 1.2), '#ffe1c4', [x, 1.72, -4]]); tower(-1.9, -3.8, 0.55, 2.6, '#e8604c'); tower(1.9, -3.8, 0.55, 2.6, '#4fa3e0'); tower(0, -4.6, 0.7, 3.7, '#b06ae0');
    const castle = merged(C, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#2c2850' }), true); castle.position.y = H + 0.2; scene.add(castle);
    const glow = this.sprite(glowTexture([[0, 'rgba(255,240,190,0.8)'], [0.5, 'rgba(255,200,170,0.3)'], [1, 'rgba(255,180,200,0)']]), 14, [0, H + 2.5, -8]); glow.renderOrder = -2;
  }

  reset() { this.rules = null; this.grab = [0, 0]; this.pose = [0, 0]; this.at = null; this.put = [0, 0]; this.y = 0; this.bird.root.visible = false; for (const l of this.big) l.visible = false; for (const q of [...this.bits, ...this.arrows]) q.visible = false; }
  pull(i) { this.grab[i]++; this.pose[i] = 1; }

  update(dt, motions) {
    this.t += dt; const R = this.rules, play = this.view === 'play' && R, end = this.view === 'end', n = this.crew.length; this.sparks.update(dt);
    if (this.view === 'stage') { this.standStage(dt, motions); this.y = 0; }
    else if (end) this.mirrorPlayers(dt, motions, { home: 0.6, cheer: true, z: -0.6 });
    else if (play) this._climbers(dt, motions);
    if (end) for (const p of this.crew) p.root.position.y = H + 0.2;
    this.stalks.forEach((g, i) => { g.visible = i < Math.max(1, n) && !(this.view === 'stage'); g.position.x = this.pair ? (i ? -HOME : HOME) : 0; g.position.set(g.position.x, end ? -1.9 : 0, -0.02); }); if (this.view === 'stage') { this.stalks[0].visible = true; this.stalks[0].position.set(-1.1, 0, -1.4); }
    if (play) this._things(R); else { this.bird.root.visible = false; for (const q of [...this.bits, ...this.arrows, ...this.big]) q.visible = false; }
    const ys = play ? R.climbers.map((c) => c.y) : [end ? H : 0], mid = ys.reduce((a, b) => a + b, 0) / ys.length, gap = Math.max(...ys) - Math.min(...ys); this.y += (mid - this.y) * ease(dt, this.view === 'play' ? 3 : 20);
    this._sky(clamp01(this.y / H)); const h = this.tallest, y = this.y;
    this.shoot(dt, end ? [s(this.t * 0.25) * 0.5, H + 1.75, 5.2, 0, H + 1.45, -1, 46] : [0, y + h * 1.22, 3.1 + h * 1.15 + (this.pair ? 0.9 : 0) + gap * 0.75, 0, y + h * 1.25, 0, 46], this.view === 'play' ? 5 : 3.5);
  }
  _climbers(dt, motions) {
    const R = this.rules; this.crew.forEach((p, i) => {
      const m = motions[i], c = R.climbers[i], live = !!m?.body, home = this.pair ? (i ? -HOME : HOME) : 0; this.pose[i] = Math.max(0, this.pose[i] - dt * 2);
      // the character climbs with its back to the screen and copies the arms
      p.animate({ dt, speed: 0, arc: 0, jumpHeight: 0, crouch: R.bird && !live && Math.abs(R.bird.left) < 0.5 ? 0.6 : 0, lane: 0, world: live ? m.world : null, lm: live ? m.lm : null, posing: true, kbPose: live ? null : this.grab[i] % 2 ? 'climbL' : 'climbR', hit: c.slide > 0 ? 0.5 : 0, mood: 'run', boost: 0 });
      const [bx, bz] = bend(c.y + 1); p.root.position.set(home + bx + c.x * 0.75, c.y + (c.blocked ? s(this.t * 22) * 0.012 : 0), bz + ZC); p.root.visible = true; p.shadow.visible = c.y < 0.3; p.root.rotation.z = -c.x * 0.28;
    });
  }
  _things(R) {
    const y = this.y, near = (o) => Math.abs(o.at - y) < 7, home = (who) => (this.pair ? (who ? -HOME : HOME) : 0), t = this.t;
    const leaves = R.leaves.filter(near), bits = R.fruit.filter((f) => near(f) && (!f.got || R.t - f.got < 0.35));
    this.big.forEach((m, k) => { const l = leaves[k]; m.visible = !!l; if (!l) return; const [bx] = bend(l.at), curl = l.gone ? clamp01((R.t - l.gone) / 0.5) : 0, push = l.passed ? 0.25 : 0; m.position.set(home(l.who) + bx - l.side * 0.1, l.at + 0.35, 0.5); m.rotation.set(0, l.side > 0 ? 0 : Math.PI, 0); m.rotation.z = -0.16 + s(t * 1.6 + l.at) * 0.05 - curl * 1.3 - push; m.scale.setScalar(1 - curl * 0.25); if (l.side < 0) m.position.z = 0.5; });
    this.bits.forEach((q, k) => { const f = bits[k]; q.visible = !!f; if (!f) return; const [bx] = bend(f.at), got = f.got ? (R.t - f.got) / 0.35 : 0, map = f.look < 0 ? this.tex.star : this.tex.fruit[f.look]; if (q.material.map !== map) { q.material.map = map; q.material.needsUpdate = true; } q.position.set(home(f.who) + bx + f.side * 0.56, f.at + 0.75 + s(t * 2.5 + f.at) * 0.04 + got * 0.4, f.side ? 0.5 : 0.62); q.scale.setScalar((f.side ? 0.36 : 0.26) * (1 + got * 0.8)); q.material.opacity = 1 - got; });
    this.arrows.forEach((q, i) => { const c = R.climbers[i], l = c?.blocked; q.visible = !!l; if (!l) return; q.position.set(home(i) - l.side * (0.62 + 0.08 * s(t * 9)), c.y + this.crew[i].height * 0.95, 1); q.material.rotation = l.side > 0 ? Math.PI : 0; });
    const b = R.bird; if (b) { const k = b.left / b.total, span = this.pair ? 5.4 : 4.4, yb = Math.max(...R.climbers.map((c) => c.y)) * 0.5 + Math.min(...R.climbers.map((c) => c.y)) * 0.5 + this.tallest * 0.98; this.bird.fly(t, b.from * span * k, yb, 0.75, -b.from); } else this.bird.root.visible = false;
  }
  _sky(k) {
    let i = 1; while (i < SKY.length - 1 && k > SKY[i][0]) i++; const a = SKY[i - 1], b = SKY[i], u = clamp01((k - a[0]) / (b[0] - a[0])), m = this.sky.material.uniforms;
    m.top.value.set(a[1]).lerp(this.A.set(b[1]), u); m.low.value.set(a[2]).lerp(this.B.set(b[2]), u); this.hemi.groundColor.set('#9fd08a').lerp(this.A.set('#b9a0e0'), clamp01(k * 1.6)); this.hemi.intensity = 2.1 - k * 0.25;
  }
}
