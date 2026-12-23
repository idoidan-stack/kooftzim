// The live camera picture as a whole screen, like a mirror (see mirror.js): what the games that show
// the real room share. Units: the picture is 1 high, x from its middle, + = right of the screen.
import * as THREE from '../../vendor/three/three.module.js';
import { PlayWorld, Sparks } from '../platform/play-world.js';
import { drawRoom } from './drawn.js';
import { Mirror } from './mirror.js';
import { places } from './rules.js';

const G = 0.22; // sparks are thrown in meters, the picture is one unit high
export const light = (to) => { to.add(new THREE.HemisphereLight('#ffffff', '#b79a94', 2.3)); const d = new THREE.DirectionalLight('#fff1da', 1.5); d.position.set(-0.4, 1, 1.2); to.add(d); };
export class LiveWorld extends PlayWorld {
  constructor(runWorld) {
    super(runWorld);
    const L = this.live = new THREE.Scene(); light(L); L.background = new THREE.Color('#1c1426'); this.flat = new THREE.OrthographicCamera(-0.9, 0.9, 1, 0, 0.1, 40); this.flat.position.z = 20;
    this.blank = Object.assign(document.createElement('canvas'), { width: 640, height: 360 }); this.pg = this.blank.getContext('2d', { alpha: false }); this.tex = new THREE.CanvasTexture(this.blank); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter;
    this.photo = new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false, fog: false }); this.back = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.photo); this.back.position.set(0, 0.5, -10); L.add(this.back);
    { const u = this.back.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); } // a mirror
    this.air = new THREE.Group(); this.air.scale.setScalar(G); this.air.position.z = 5; L.add(this.air); this.sparks = new Sparks(this.air, 160, 10); this.cam = this.camera;
    this.mirror = new Mirror(document.getElementById('video')); this.bodies = [null, null]; this.rect = { x0: -0.88, x1: 0.88, y0: 0, y1: 1 };
  }
  leave() { super.leave(); this.mirror.stop(); this.bodies = [null, null]; this.rules = null; this.wipe(); }
  wipe() { this.pg.fillStyle = '#1c1426'; this.pg.fillRect(0, 0, 640, 360); this.tex.image = this.blank; this.tex.needsUpdate = true; } // no picture of anybody stays
  burst(p, color = '#ffe27a', n = 16, v = 1.6) { this.sparks.burst(p.x / G, p.y / G, 0, n, v, color, 1.6); }
  _picture(image) { return image; } // a game can change the picture before it is shown

  // The picture to show now and the bodies in it. drawn = body points of pretend people (a drawn
  // room is shown then), or null for the camera.
  look(now, motions, drawn = null) {
    let img, a; if (drawn) { this.mirror.stop(); drawRoom(this.pg, 640, 360, drawn); img = this._picture(this.blank, now); a = 16 / 9; this.tex.image = img; this.tex.needsUpdate = true; this.bodies = drawn.map((lm) => places(lm, a)); }
    else {
      const M = this.mirror; M.start(); M.feed(motions, now); const q = M.look(now); if (q.image && q.fresh) q.image = this._picture(q.image, now); a = motions[0].aspect; if (q.image && q.fresh) { if (this.tex.image.width !== q.image.width || this.tex.image.height !== q.image.height) this.tex.dispose(); this.tex.image = q.image; this.tex.needsUpdate = true; } this.bodies = q.lms.map((lm) => places(lm, a));
    }
    // the picture fills the screen; what does not fit is cut at the sides, or mostly at the feet
    const A = innerWidth / innerHeight, w = Math.min(a, A), h = Math.min(1, a / A), y1 = 1 - (1 - h) * 0.25, C = this.flat; this.back.scale.set(a, 1, 1); this.aspect = a; this.rect = { x0: -w / 2, x1: w / 2, y0: y1 - h, y1 }; C.left = -w / 2; C.right = w / 2; C.top = y1; C.bottom = y1 - h; C.updateProjectionMatrix();
    return this.bodies;
  }
  // Everything of the game is prepared while its lobby is open, so that nothing stops when it begins:
  // first the effects, in the background, and then one picture with all the things, under the lobby.
  enter() { super.enter(); if (this.warm) return; this.warm = 'busy'; const ready = () => { this.warm = 'ready'; if (this.view === 'stage' && document.body.classList.contains('covered')) this._prepare(); }; this.renderer.compileAsync(this.live, this.flat).then(ready, ready); }
  _prepare() { this.warm = 'done'; const hidden = []; this.live.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } }); this.renderer.render(this.live, this.flat); for (const o of hidden) o.visible = false; }
  render() { const stage = this.view === 'stage'; if (stage && this.warm === 'ready') this._prepare(); this.renderer.render(stage ? this.scene : this.live, this.camera); }
}
