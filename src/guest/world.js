// A guest in the living room: the picture. While playing it is the live camera picture, like a
// mirror (see mirror.js), with Poof on it; behind the menus, a small drawn room in 3D.
import * as THREE from '../../vendor/three/three.module.js';
import { PlayWorld, Sparks, clamp01, ease, emojiTexture, glowTexture, merged } from '../platform/play-world.js';
import { drawRoom } from './drawn.js';
import { Mirror } from './mirror.js';
import { Poof, makeEgg, makeFruits, makeGift } from './poof.js';
import { SIZE, places } from './rules.js';

const s = Math.sin, G = 0.22; // G: sparks are thrown in meters, the picture is one unit high
export class GuestWorld extends PlayWorld {
  constructor(runWorld) {
    super(runWorld); // views: 'stage' (menus) | 'play' | 'end'
    const room = this.scene, V = new THREE.MeshLambertMaterial({ vertexColors: true }), box = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.SphereGeometry(1, 18, 12), tube = new THREE.CylinderGeometry(1, 1, 1, 24);
    room.background = new THREE.Color('#e9d2ba'); const light = (to) => { to.add(new THREE.HemisphereLight('#ffffff', '#b79a94', 2.3)); const d = new THREE.DirectionalLight('#fff1da', 1.5); d.position.set(-0.4, 1, 1.2); to.add(d); }; light(room);
    room.add(merged([[box, '#bb8c64', [0, -0.06, -1], [14, 0.12, 8]], [box, '#ecd8c2', [0, 2.4, -3.2], [14, 5, 0.2]], [box, '#fff8ec', [0, 0.1, -3.05], [14, 0.2, 0.1]], [tube, '#e0705f', [0, 0.01, 0], [1.7, 0.03, 1.2]], [tube, '#f6b9a2', [0, 0.02, 0], [1.35, 0.03, 0.92]], [box, '#5f93a8', [0.2, 0.75, -2.5], [3.4, 1.1, 0.5]], [box, '#6fa6bb', [0.2, 0.45, -2.1], [3.2, 0.5, 0.9]], [box, '#53808f', [-1.6, 0.6, -2.1], [0.4, 0.85, 0.95]], [box, '#53808f', [2, 0.6, -2.1], [0.4, 0.85, 0.95]], [box, '#f3c25b', [1.3, 0.92, -2.05], [0.55, 0.5, 0.2], [0, 0, 0.15]],
      [box, '#fff8ec', [-3, 2, -3.05], [1.8, 1.7, 0.1]], [box, '#a9dcf2', [-3.42, 2, -3], [0.74, 1.45, 0.08]], [box, '#a9dcf2', [-2.58, 2, -3], [0.74, 1.45, 0.08]], [box, '#d8b48c', [1.2, 2.3, -3.05], [1.2, 0.9, 0.08]], [ball, '#ef8f6b', [1.2, 2.25, -2.99], [0.28, 0.28, 0.05]], [tube, '#7b5a45', [3.2, 0.9, -2.3], [0.04, 1.8, 0.04]], [new THREE.CylinderGeometry(0.6, 1, 1, 20), '#ffdf96', [3.2, 2, -2.3], [0.42, 0.55, 0.42]]], V, true));
    // the live picture and everything on it
    const L = this.live = new THREE.Scene(); light(L); L.background = new THREE.Color('#1c1426'); this.flat = new THREE.OrthographicCamera(-0.9, 0.9, 1, 0, 0.1, 40); this.flat.position.z = 20;
    this.blank = Object.assign(document.createElement('canvas'), { width: 640, height: 360 }); this.pg = this.blank.getContext('2d', { alpha: false }); this.tex = new THREE.CanvasTexture(this.blank); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter;
    this.photo = new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false, fog: false }); this.back = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.photo); this.back.position.set(0, 0.5, -10); L.add(this.back);
    { const u = this.back.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); } // a mirror
    // pieces of the same picture (head, body, arms) drawn again in front of him while he hides behind the player
    const n = 7 * 26 * 9, geo = this.cutGeo = new THREE.BufferGeometry(); for (const [k, c] of [['position', 3], ['uv', 2], ['color', 4]]) geo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * c), c)); geo.setDrawRange(0, 0);
    this.cut = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false, transparent: true, vertexColors: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); this.cut.frustumCulled = false; this.cut.renderOrder = 3; L.add(this.cut);
    const put = (map, extra) => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, ...extra })); q.visible = false; L.add(q); return q; };
    this.shade = put(glowTexture([[0, 'rgba(40,15,60,0.55)'], [0.6, 'rgba(40,15,60,0.22)'], [1, 'rgba(40,15,60,0)']])); this.halo = put(glowTexture([[0, 'rgba(255,240,170,0.85)'], [0.5, 'rgba(255,215,120,0.3)'], [1, 'rgba(255,200,90,0)']]), { blending: THREE.AdditiveBlending }); this.shade.position.z = -5; this.halo.position.z = -6;
    this.poof = new Poof(); this.egg = makeEgg(); this.gift = makeGift(); this.fruits = makeFruits(); L.add(this.egg, this.gift, ...Object.values(this.fruits)); this.egg.visible = this.gift.visible = false; for (const f of Object.values(this.fruits)) f.visible = false;
    this.hearts = Array.from({ length: 6 }, () => put(emojiTexture('❤️'))); this.zs = Array.from({ length: 3 }, () => put(emojiTexture('💤')));
    this.air = new THREE.Group(); this.air.scale.setScalar(G); this.air.position.z = 5; L.add(this.air); this.sparks = new Sparks(this.air, 160, 10); this.cam = this.camera;
    this.mirror = new Mirror(document.getElementById('video')); this.bodies = [null, null]; this.drawn = null; this.rect = { x0: -0.88, x1: 0.88, y0: 0, y1: 1 }; this.reset();
  }
  reset() { this.rules = null; this.heartT = -9; this.eatT = this.joyT = this.bumpT = -9; this.crack = 0; this.turn = 0; this.size = 0.16; this.was = null; }
  enter() { super.enter(); }
  leave() { super.leave(); this.mirror.stop(); this.drawn = null; this.bodies = [null, null]; this.rules = null; this.wipe(); }
  wipe() { this.pg.fillStyle = '#1c1426'; this.pg.fillRect(0, 0, 640, 360); this.tex.image = this.blank; this.tex.needsUpdate = true; } // no picture of anybody stays
  burst(p, color = '#ffe27a', n = 16, v = 1.6) { this.sparks.burst(p.x / G, p.y / G, 0, n, v, color, 1.6); }
  love() { this.heartT = this.t; }

  // The picture to show now and the bodies in it. drawn = body points of pretend people (a drawn
  // room is shown then), or null for the camera.
  look(now, motions, drawn = null) {
    let img, a; if (drawn) { this.mirror.stop(); drawRoom(this.pg, 640, 360, drawn); img = this.blank; a = 16 / 9; this.tex.image = img; this.tex.needsUpdate = true; this.bodies = drawn.map((lm) => places(lm, a)); }
    else {
      const M = this.mirror; M.start(); M.feed(motions, now); const q = M.look(now); a = motions[0].aspect; if (q.image && q.fresh) { if (this.tex.image.width !== q.image.width || this.tex.image.height !== q.image.height) this.tex.dispose(); this.tex.image = q.image; this.tex.needsUpdate = true; } this.bodies = q.lms.map((lm) => places(lm, a));
    }
    // the picture fills the screen; what does not fit is cut at the sides, or mostly at the feet
    const A = innerWidth / innerHeight, w = Math.min(a, A), h = Math.min(1, a / A), y1 = 1 - (1 - h) * 0.25, C = this.flat; this.back.scale.set(a, 1, 1); this.aspect = a; this.rect = { x0: -w / 2, x1: w / 2, y0: y1 - h, y1 }; C.left = -w / 2; C.right = w / 2; C.top = y1; C.bottom = y1 - h; C.updateProjectionMatrix();
    return this.bodies;
  }
  // head, body and arms of a player as soft-edged pieces of the picture
  _cutOut(b) {
    const g = this.cutGeo, P = g.attributes.position, U = g.attributes.uv, K = g.attributes.color, a = this.aspect, T = b.T; let n = 0; const v = (x, y, alpha) => { P.setXYZ(n, x, y, 0); U.setXY(n, 0.5 - x / a, y); K.setXYZW(n, 1, 1, 1, alpha); n++; };
    const piece = (pts, edge) => { const c = pts.reduce((q, p) => [q[0] + p[0] / pts.length, q[1] + p[1] / pts.length], [0, 0]), out = pts.map(([x, y]) => { const l = Math.hypot(x - c[0], y - c[1]) || 1; return [x + (x - c[0]) / l * edge, y + (y - c[1]) / l * edge]; }); pts.forEach((p, i) => { const j = (i + 1) % pts.length, q = pts[j]; v(...c, 1); v(...p, 1); v(...q, 1); v(...p, 1); v(...out[i], 0); v(...out[j], 0); v(...p, 1); v(...out[j], 0); v(...q, 1); }); };
    const oval = (x, y, rx, ry) => piece(Array.from({ length: 22 }, (_, i) => [x + Math.cos(i / 11 * Math.PI) * rx, y + s(i / 11 * Math.PI) * ry]), T * 0.035), limb = (p, q, r) => { const dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l * r, ny = dx / l * r; piece([[p.x + nx, p.y + ny], [q.x + nx, q.y + ny], [q.x - nx, q.y - ny], [p.x - nx, p.y - ny]], T * 0.03); };
    oval(b.nose.x, b.nose.y + T * 0.04, b.headR, b.headR * 1.35); const [l, r] = b.sh, [hl, hr] = b.hip, e = T * 0.07; piece([[l.x - e, l.y + e * 0.4], [r.x + e, r.y + e * 0.4], [hr.x + e, hr.y - T * 0.25], [hl.x - e, hl.y - T * 0.25]], T * 0.04); for (const i of [0, 1]) { limb(b.sh[i], b.elbow[i], T * 0.085); limb(b.elbow[i], b.hand[i], T * 0.065); }
    P.needsUpdate = U.needsUpdate = K.needsUpdate = true; g.setDrawRange(0, n);
  }
  _mood(R) {
    const t = this.t, p = R.phase, end = this.view === 'end'; if (t - this.eatT < 1.1) return { open: 0.5 + 0.5 * s(t * 18), joy: 1, blush: 1 }; if (t - this.joyT < 1.6 || end) return { joy: 1, flap: 0.5, blush: 0.8, squash: Math.max(0, s(t * 9)) * 0.5 };
    if (R.asleep || p === 'gift') return { shut: 1, joy: 0.5, blush: 0.7, squash: 0.35 }; if (R.away > 0) return { wide: 1, joy: 0, tremble: 1, flap: 0.7, blush: 0 };
    if (R.loop > 0 || R.fly > 0) return { flap: 1, joy: 0.9, open: 0.6 }; if (p === 'walk') return R.sliding ? { wide: 1, joy: 0, flap: 0.8, lean: 0.25, open: 0.4 } : { joy: 0.6, look: R.side ? -0.7 : 0.7 };
    if (p === 'food') return R.hungry ? { open: 1, wide: 0.6, joy: 1 } : { wide: R.fruit ? 0.5 : 0, joy: 0.6, look: R.fruit ? Math.max(-1, Math.min(1, (R.fruit.x - R.pos.x) * 4)) : 0 };
    if (p === 'pet') return R.petting ? { joy: 1, blush: 1, squash: 0.45, lean: s(t * 3) * 0.14 } : { joy: 0.4, look: s(t) * 0.5 }; if (p === 'hide') return { joy: 0.7, wide: 0.6, look: R.seat.spot?.endsWith('0') ? -0.6 : 0.6 };
    if (p === 'sleep') return { shut: clamp01(R.part * 1.5), joy: 0.35, squash: 0.3, open: R.part < 0.5 && t % 4 < 0.9 ? 1 : 0 }; if (p === 'trick') return { joy: 0.8, wide: 0.3, squash: Math.max(0, s(t * 5)) * 0.4 }; return { joy: 0.6 };
  }
  update(dt, motions) {
    this.t += dt; const t = this.t, P = this.poof, stage = this.view === 'stage', R = this.rules;
    if (stage) { // behind the menus: beside the player's character
      this.mirror.stop(); this.camera = this.cam; if (P.root.parent !== this.scene) this.scene.add(P.root); this.standStage(dt, motions); const h = this.tallest; P.show({ joy: 0.9, flap: 0.6 }); P.update(dt); P.root.rotation.set(0, 0, 0); P.root.scale.setScalar(h * 0.24); P.root.position.set(this.pair ? 0 : h * 0.27, h * 0.3 + s(t * 2) * 0.03, 0.4); P.root.visible = true; this.shoot(dt, []); return;
    }
    this.camera = this.flat; if (P.root.parent !== this.live) this.live.add(P.root); if (!R) return; if (this.view === 'end') R.rest(dt, this.look(performance.now(), motions, this.puppets?.(dt) ?? null));
    this.sparks.dots.material.size = innerHeight * 0.022; this.sparks.update(dt); const S = R.T * SIZE, p = R.pos, egg = !this.was && (R.phase === 'arrive' || R.phase === 'egg'); this.size += (S * (R.seat.on === 'hide' ? 0.8 : 1) - this.size) * ease(dt, 6);
    P.walking = R.phase === 'walk' && !R.sliding && !R.fly; P.show(this._mood(R)); P.update(dt); P.root.visible = !egg; P.root.position.set(p.x, p.y, 0); P.root.scale.setScalar(this.size); this.turn = R.loop > 0 ? this.turn + dt * 7 : this.turn * (1 - ease(dt, 10)); P.root.rotation.z = R.loop > 0 ? s(this.turn) * 0.5 : 0;
    this.egg.visible = egg; if (egg) { const j = t - this.bumpT; this.egg.position.set(p.x, p.y, 0); this.egg.scale.setScalar(this.size * 1.05); this.egg.rotation.set(0, t * 0.4 * (R.phase === 'arrive' ? 1 : 0), j < 0.6 ? s(j * 34) * 0.22 * (1 - j / 0.6) : s(t * 2) * 0.05); this.egg.cracks.forEach((c, i) => { c.visible = this.crack > i; }); }
    this.halo.visible = egg || R.phase === 'gift'; this.halo.position.set(p.x, p.y, -6); this.halo.scale.setScalar(this.size * (2 + 0.2 * s(t * 3) + (R.warm ? 0.7 : 0))); const seated = R.seat.on !== 'free' && R.seat.on !== 'hide'; this.shade.visible = seated && !(R.fly > 0); this.shade.position.set(p.x, p.y - this.size * 0.42, -5); this.shade.scale.set(this.size * 1.05, this.size * 0.42, 1);
    const f = R.phase === 'food' ? R.fruit : null; for (const [k, m] of Object.entries(this.fruits)) { m.visible = f?.kind === k; if (m.visible) { m.position.set(f.x, f.y + (f.held ? 0 : s(t * 3) * R.T * 0.04), 2); m.scale.setScalar(R.T * 0.62); m.rotation.set(0, s(t * 1.5) * 0.5, s(t * 2) * 0.12); } }
    const hide = R.phase === 'hide' && R.seat.on === 'hide' && R.body; this.cut.visible = !!hide; if (hide) this._cutOut(R.body);
    const g = R.phase === 'gift' || this.view === 'end'; this.gift.visible = R.phase === 'gift'; if (g) { const k = clamp01(R.t / 0.9), x = p.x + (p.x > 0 ? -1 : 1) * R.T * 1.25; this.gift.position.set(x, p.y + (1 - k) * 0.6 + Math.abs(s(t * 2.4)) * 0.02, 1); this.gift.scale.setScalar(R.T * 0.75); this.gift.rotation.set(0.15, s(t) * 0.4, 0); }
    const h = t - this.heartT, loving = R.petting || h < 2.4; this.hearts.forEach((q, i) => { const k = (t * 0.55 + i / 6) % 1; q.visible = loving; q.position.set(p.x + s(i * 2.4 + t) * this.size * 0.6, p.y + this.size * (0.3 + k * 1.1), 3); q.scale.setScalar(this.size * 0.26 * s(k * Math.PI)); });
    const z = R.asleep && this.view !== 'end'; this.zs.forEach((q, i) => { const k = (t * 0.3 + i / 3) % 1; q.visible = z; q.position.set(p.x + this.size * (0.4 + k * 0.5), p.y + this.size * (0.3 + k * 0.9), 3); q.scale.setScalar(this.size * 0.36 * s(k * Math.PI)); });
  }
  render() { this.renderer.render(this.view === 'stage' ? this.scene : this.live, this.camera); }
}
