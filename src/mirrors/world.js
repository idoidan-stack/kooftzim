// The crazy mirrors: the picture. The live camera picture is a cloth of small squares that can be
// pulled (tall, small, jelly, swirl); arms and heads are cut out of the very same picture and drawn
// again, longer or bigger, over the real ones. In liquid time every line of the picture is older.
import * as THREE from '../../vendor/three/three.module.js';
import { LiveWorld, light } from '../guest/live.js';
import { makeFruits } from '../guest/poof.js';
import { clamp01, ease, emojiTexture, merged } from '../platform/play-world.js';
import { arm, balloon } from './rules.js';

const s = Math.sin, c = Math.cos, exp = Math.exp, COLS = 56, ROWS = 32, HUES = ['#ff8fc4', '#7fd4ff', '#ffe07a', '#a6f0a0'], soft = (v, a, b) => { const k = clamp01((v - a) / (b - a)); return k * k * (3 - 2 * k); };
export class MirrorsWorld extends LiveWorld {
  constructor(runWorld) {
    super(runWorld); const room = this.scene, V = new THREE.MeshLambertMaterial({ vertexColors: true }), box = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.SphereGeometry(1, 20, 14), ring = new THREE.TorusGeometry(1, 0.09, 8, 40), disc = new THREE.CircleGeometry(1, 40);
    room.background = new THREE.Color('#40205f'); light(room); // behind the menus: a hall of mirrors
    const hall = [[box, '#7a3f8f', [0, -0.06, -1], [14, 0.12, 8]], [box, '#4b2670', [0, 2.4, -3.2], [14, 5, 0.2]]]; for (let i = -4; i <= 4; i++) hall.push([box, i % 2 ? '#5b2f86' : '#4b2670', [i * 1.3, 2.4, -3.08], [0.65, 5, 0.05]]);
    for (const [x, y, w, h] of [[-2.6, 1.6, 0.75, 1.3], [0.4, 1.75, 0.95, 1.05], [3, 1.6, 0.7, 1.4]]) hall.push([ring, '#ffc93c', [x, y, -2.9], [w, h, 1]], [disc, '#bfe6ff', [x, y, -2.92], [w, h, 1]], [disc, '#e6f6ff', [x - w * 0.25, y + h * 0.3, -2.91], [w * 0.4, h * 0.22, 1], [0, 0, 0.7]]);
    room.add(merged(hall, V, true));
    const L = this.live; this.back.geometry.dispose(); const cloth = this.cloth = this.back.geometry = new THREE.PlaneGeometry(1, 1, COLS, ROWS), u = cloth.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); this.back.frustumCulled = false; this.flatCloth = Float32Array.from(cloth.attributes.position.array); this.pulled = false;
    const n = 6000, geo = this.cutGeo = new THREE.BufferGeometry(); for (const [k, q] of [['position', 3], ['uv', 2], ['color', 4]]) geo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * q), q)); geo.setDrawRange(0, 0);
    this.cut = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false, transparent: true, vertexColors: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); this.cut.frustumCulled = false; this.cut.renderOrder = 1; L.add(this.cut);
    // the things in the rooms
    const pts = Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.45 : 1; return new THREE.Vector2(c(a) * r, s(a) * r); }), star = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.25, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 3 }), gold = new THREE.MeshLambertMaterial({ color: '#ffcf2e', emissive: '#c98500', emissiveIntensity: 0.45 });
    const coin = merged([[new THREE.CylinderGeometry(1, 1, 0.22, 28), '#ffc62e', [0, 0, 0], [1, 1, 1], [Math.PI / 2, 0, 0]], [new THREE.CylinderGeometry(0.74, 0.74, 0.26, 28), '#ffe07a', [0, 0, 0], [1, 1, 1], [Math.PI / 2, 0, 0]]], V, true), pool = (count, make) => Array.from({ length: count }, (_, i) => { const m = make(i); m.visible = false; m.renderOrder = 4; L.add(m); return m; });
    this.stars = pool(4, () => new THREE.Mesh(star, gold)); this.coins = pool(16, () => coin.clone()); const berry = makeFruits().berry; this.berries = pool(2, () => berry.clone());
    this.bubbles = pool(4, () => { const g = new THREE.Group(); g.add(new THREE.Mesh(ball, new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.55, depthWrite: false })), new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color: '#ffffff' }))); g.children[1].position.set(-0.38, 0.42, 0.75); g.children[1].scale.set(0.2, 0.15, 0.1); g.children.forEach((m) => { m.renderOrder = 4; }); return g; });
    const duck = emojiTexture('🦆'); duck.wrapS = THREE.RepeatWrapping; duck.repeat.x = -1; this.ducks = pool(3, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: duck, transparent: true, depthWrite: false })));
    // the mirror's golden frame with running lights
    this.frame = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(box, new THREE.MeshLambertMaterial({ color: '#f0b429', emissive: '#7a4a00', emissiveIntensity: 0.5 })); m.renderOrder = 5; L.add(m); return m; });
    const N = this.bulbs = 56, bg = this.bulbGeo = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); bg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); this.bulbDots = new THREE.Points(bg, new THREE.PointsMaterial({ map: this.sparks.dots.material.map, size: 20, vertexColors: true, transparent: true, depthWrite: false })); this.bulbDots.frustumCulled = false; this.bulbDots.renderOrder = 6; L.add(this.bulbDots);
    this.mix = Object.assign(document.createElement('canvas'), { width: 640, height: 360 }); this.mg = this.mix.getContext('2d', { alpha: false }); this.reset();
  }
  reset() { this.rules = null; this.aspect ??= 16 / 9; this.flow = 0; this.wob = 0; this.hit = -9; this.framed = ''; }
  leave() { super.leave(); this.people[0].root.scale.setScalar(1); this.mirror.on = true; this.mirror.stop(); this.mirror.keep = 14; this.mg.fillRect(0, 0, 640, 360); }

  // Liquid time: every line shows a slightly older moment. flow 0..1 = how much.
  _picture(image, now) {
    const M = this.mirror, own = image === this.blank, R = this.rules, on = R?.room === 'time' && this.view === 'play'; M.keep = on ? 36 : 14; if (!on || this.flow < 0.02) return image;
    if (own && now - (this.grabbed ?? 0) > 30) { this.grabbed = now; M.grab(now, image, 640, 360); } const ring = M.ring; if (ring.length < 3) return image;
    const t = own ? now : M.shownT, W = image.width, H = image.height, g = this.mg; if (this.mix.width !== W || this.mix.height !== H) { this.mix.width = W; this.mix.height = H; } g.drawImage(image, 0, 0);
    const at = (ago) => { let f = ring[0]; for (const q of ring) if (q.t <= t - ago) f = q; else break; return f.c; }, span = this.flow * 780;
    if (R.dance === 'octopus') { const n = 64, w = W / n, two = this.pair; for (let i = 0; i < n; i++) { const x = (i + 0.5) / n, d = two ? Math.min(Math.abs(x - 0.32), Math.abs(x - 0.68)) * 3.2 : Math.abs(x - 0.5) * 2, x0 = Math.floor(i * w), x1 = Math.floor((i + 1) * w); g.drawImage(at(span * Math.min(1, d * 1.5)), x0, 0, x1 - x0, H, x0, 0, x1 - x0, H); } }
    else { const n = 60, h = H / n; for (let i = 1; i < n; i++) { const y0 = Math.floor(i * h), y1 = Math.floor((i + 1) * h); g.drawImage(at(span * i / n), 0, y0, W, y1 - y0, 0, y0, W, y1 - y0); } }
    return this.mix;
  }
  // Pulls the cloth: every point of the picture to its place in the crazy mirror.
  _pull(R, dt) {
    const t = this.t, room = R.room, S = R.swirl, a = this.aspect, V = this.rect, end = this.view === 'end'; this.wob += ((room === 'jelly' && R.stage === 'do' && !end ? 0.14 + 0.86 * clamp01((R.shaking ?? 0) / 1.2) : 0) - this.wob) * ease(dt, 5); const J = this.wob * 0.026;
    const L = R.lanes.map((q, i) => { const b = this.bodies[i]; if (!b || Math.abs(q.tall - 1) < 0.01) return null; const top = b.top.y + b.T * 0.08, k = q.tall > 1 ? Math.max(1, Math.min(q.tall, (V.y1 - 0.04 - V.y0) / (top - V.y0))) : q.tall; return { x: b.neck.x, T: b.T, top, to: V.y0 + (top - V.y0) * k, k, w: q.tall < 1 ? (1 - q.tall) * 1.3 : -(q.tall - 1) * 0.45 }; }).filter(Boolean);
    const live = S > 0.001 || J > 0.0004 || L.length; if (!live && !this.pulled) return; this.pulled = live; const P = this.cloth.attributes.position, F = this.flatCloth;
    for (let i = 0; i < P.count; i++) {
      const X = F[i * 3] * a, Y = F[i * 3 + 1] + 0.5; let x = X, y = Y; const pin = clamp01(Math.min(a / 2 - Math.abs(X), Y, 1 - Y) * 9);
      for (const q of L) { const d = X - q.x, w = 1 - soft(Math.abs(d), q.T * 1.1, q.T * 2.6), to = Y < q.top ? V.y0 + (Y - V.y0) * q.k : q.to + (Y - q.top) * (1 - q.to) / Math.max(0.02, 1 - q.top); if (Y > V.y0) y += (to - Y) * w; x += d * q.w * exp(-((d / (q.T * 1.25)) ** 2)) * (Y < q.top + q.T * 0.3 ? 1 : 0.3); }
      if (J > 0.0004) { x += J * s(Y * 21 - t * 15) * pin; y += J * 0.7 * s(X * 17 + t * 13) * pin; }
      if (S > 0.001) { const dx = x, dy = y - 0.5, r2 = dx * dx + dy * dy, g = S * S * 3.4 * exp(-r2 * 4.5) * pin, C = c(g), Q = s(g); x = dx * C - dy * Q + S * 0.02 * s(Y * 16 + t * 9) * pin; y = 0.5 + dx * Q + dy * C; }
      P.setXY(i, x / a, y - 0.5);
    }
    P.needsUpdate = true;
  }
  // Long arms and balloon heads, out of the same picture
  _pieces(R) {
    const g = this.cutGeo, P = g.attributes.position, U = g.attributes.uv, K = g.attributes.color, a = this.aspect; let n = 0; const v = (q) => { P.setXYZ(n, q[0], q[1], 0); U.setXY(n, 0.5 - q[2] / a, q[3]); K.setXYZW(n, 1, 1, 1, q[4]); n++; }, quad = (p, q, r, w) => { v(p); v(q); v(r); v(p); v(r); v(w); }; // q = [x, y, from x, from y, how solid]
    R.lanes.forEach((q, i) => {
      const b = this.bodies[i]; if (!b) return; const T = b.T;
      q.arms.forEach((A, h) => {
        if (A.ext < T * 0.04 || !b.seen[h]) return; const m = arm(b, h, A), start = -T * 0.02, wrist = m.l - T * 0.12, tip = m.l + T * 0.3, N = 14, rows = [];
        for (let k = 0; k <= N + 3; k++) { // up to the wrist the arm is stretched, the hand itself is not
          const f = k <= N ? start + (wrist - start) * k / N : wrist + (tip - wrist) * (k - N) / 3, d = k <= N ? start + (wrist + A.ext - start) * k / N : f + A.ext, p = m.at(d), p2 = m.at(d + 0.01), tx = p2.x - p.x, ty = p2.y - p.y, l = Math.hypot(tx, ty) || 1, nx = -ty / l, ny = tx / l, hand = k > N, half = T * (hand ? 0.19 : 0.105 + 0.03 * (k > N - 2)), wave = Math.min(1, A.ext / T) * T * 0.035 * s(this.t * 9 - k * 0.8) * s(k / (N + 3) * Math.PI), F = [m.E.x + m.dx * f, m.E.y + m.dy * f], end = k === 0 || k === N + 3 ? 0 : 1;
          rows.push([-1.35, -1, 1, 1.35].map((e) => [p.x + nx * (e * half + wave), p.y + ny * (e * half + wave), F[0] - m.dy * e * half, F[1] + m.dx * e * half, Math.abs(e) > 1 ? 0 : end]));
        }
        for (let k = 1; k < rows.length; k++) for (let e = 0; e < 3; e++) quad(rows[k - 1][e], rows[k - 1][e + 1], rows[k][e + 1], rows[k][e]);
      });
      if (q.head > 1.03) { const m = balloon(b, q.head, this.rect), w = 0.03 * s(this.t * 4 + i), at = (A, e) => { const x = c(A) * m.rx * e, y = s(A) * m.ry * e; return [m.c.x + x * m.k * (1 + w), m.c.y + y * m.k * (1 - w), m.from.x + x, m.from.y + y]; }, mid = [m.c.x, m.c.y, m.from.x, m.from.y, 1]; for (let k = 0; k < 30; k++) { const A = k / 15 * Math.PI, B = (k + 1) / 15 * Math.PI, p = [...at(A, 0.86), 1], r = [...at(B, 0.86), 1]; v(mid); v(p); v(r); quad(p, [...at(A, 1.06), 0], [...at(B, 1.06), 0], r); } }
    });
    P.needsUpdate = U.needsUpdate = K.needsUpdate = true; g.setDrawRange(0, n); this.cut.visible = n > 0;
  }
  _frame() { // gold and lights around the mirror
    const V = this.rect, w = V.x1 - V.x0, h = V.y1 - V.y0, e = h * 0.022, cx = (V.x0 + V.x1) / 2, cy = (V.y0 + V.y1) / 2, key = `${w.toFixed(3)}|${h.toFixed(3)}|${cy.toFixed(3)}`, P = this.bulbGeo.attributes.position, K = this.bulbGeo.attributes.color, N = this.bulbs;
    if (key !== this.framed) { this.framed = key; [[cx, V.y1 - e / 2, w, e], [cx, V.y0 + e / 2, w, e], [V.x0 + e / 2, cy, e, h], [V.x1 - e / 2, cy, e, h]].forEach(([x, y, a, b], i) => { this.frame[i].position.set(x, y, 6); this.frame[i].scale.set(a, b, 0.02); }); for (let i = 0; i < N; i++) { let d = i / N * 2 * (w + h), x, y; const q = e / 2; if (d < w) { x = V.x0 + d; y = V.y1 - q; } else if ((d -= w) < h) { x = V.x1 - q; y = V.y1 - d; } else if ((d -= h) < w) { x = V.x1 - d; y = V.y0 + q; } else { x = V.x0 + q; y = V.y0 + d - w; } P.setXYZ(i, x, y, 6.5); } P.needsUpdate = true; }
    const run = Math.floor(this.t * 5), hot = this.rules?.stage === 'cheer'; for (let i = 0; i < N; i++) { const on = hot ? (run + i) % 2 : (i - run % 4 + 4) % 4 < 2; K.setXYZ(i, on ? 1 : 0.75, on ? 0.95 : 0.35, on ? 0.7 : 0.15); } K.needsUpdate = true; this.bulbDots.material.size = innerHeight * 0.03;
  }
  update(dt, motions) {
    this.t += dt; const t = this.t, stage = this.view === 'stage', R = this.rules;
    if (stage) { this.mirror.stop(); this.camera = this.cam; this.standStage(dt, motions); this.crew.forEach((p, i) => { const k = 1 + 0.2 * s(t * 1.5 + i * 2); p.root.scale.set(1 / Math.sqrt(k), k, 1); }); this.shoot(dt, []); return; }
    this.camera = this.flat; if (!R) return; if (this.view === 'end') R.rest(dt, this.look(performance.now(), motions, this.puppets?.(dt) ?? null), this.rect);
    this.sparks.dots.material.size = innerHeight * 0.022; this.sparks.update(dt); this.flow += ((R.room === 'time' && R.stage === 'do' ? 1 : 0) - this.flow) * ease(dt, 2.5); this._pull(R, dt); this._pieces(R); this._frame();
    const list = this.view === 'play' ? R.things : [], T = this.bodies.find(Boolean)?.T ?? 0.2, V = this.rect, room = R.room, each = (pool, on, fn) => pool.forEach((m, i) => { const q = on ? list[i] : null; m.visible = !!q; if (q) fn(m, q, i); });
    each(this.stars, room === 'arms', (m, q) => { const k = clamp01(q.t * 3) * (1 + 0.1 * s(t * 5 + q.id)); m.position.set(q.x, q.y, 3); m.scale.setScalar(0.042 * k); m.rotation.set(0, s(t * 2 + q.id) * 0.6, s(t * 1.6 + q.id) * 0.2); });
    each(this.bubbles, room === 'head', (m, q) => { m.position.set(q.x + 0.012 * s(t * 3 + q.id), q.y, 3); m.scale.set(q.r * (1 + 0.06 * s(t * 6 + q.id)), q.r * (1 - 0.06 * s(t * 6 + q.id)), q.r); m.children[0].material.color.set(HUES[q.hue]); });
    each(this.coins, room === 'jelly', (m, q) => { if (q.fall) { q.v += dt * 2.4; q.y -= q.v * dt; q.x += s(q.id * 5) * dt * 0.1; } m.visible = q.y > V.y0 - 0.1; const j = q.fall ? 0 : this.wob * 0.012; m.position.set(q.x + j * s(t * 31 + q.id), q.y + j * s(t * 27 + q.id * 2), 3); m.scale.setScalar(0.04); m.rotation.set(0, q.fall ? t * 9 : s(t * 1.5 + q.id) * 0.5, 0); });
    const it = room === 'tall' ? list[0] : null; this.berries.forEach((m, i) => { const b = this.bodies[i], on = it?.kind === 'apple' && b && i < R.n && !it.got.includes(i); m.visible = !!on; if (on) { const y = Math.min(V.y0 + (b.top.y - V.y0) * 1.38, V.y1 - 0.09); m.position.set(b.neck.x, y + (1 - clamp01(it.t * 2.5)) * 0.4 + 0.008 * s(t * 3), 3); m.scale.setScalar(T * 0.75); m.rotation.y = s(t * 2) * 0.5; } });
    this.ducks.forEach((m, i) => { const on = it?.kind === 'duck' && it.t > 0.2; m.visible = !!on; if (!on) return; const y = Math.max(...R.lanes.map((q, k) => (this.bodies[k] && q.base != null ? q.base + this.bodies[k].T * 0.55 : 0))), w = R.d.warn, near = it.t < w ? clamp01(it.t / 0.6) * 0.33 : 0.33; m.position.set((it.t < w ? V.x0 - 0.25 + near : Math.max(V.x0 + 0.08, it.x)) - i * T * 0.75, Math.min(V.y1 - T * 0.3, y) + 0.02 * s(t * 9 + i * 1.7), 3); m.scale.setScalar(T * 0.95); m.material.rotation = 0.12 * s(t * 12 + i) + (t - this.hit < 0.5 ? s((t - this.hit) * 30) * 0.5 : 0); });
  }
}
