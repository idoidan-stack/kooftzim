// The on-screen player: eight original cartoon people (how they look: human-look.js).
//
// Each one is a single skinned body: smooth limbs bend at the shoulders, elbows, hips and
// knees, driven by a skeleton. Every bone is aimed at the direction of the matching body
// part that MediaPipe measured in 3D, so the character moves like the player, not just
// "does a jump animation". The feet are kept on the ground, so a squat, a lunge or a
// raised knee looks right by itself.
//
// Cost: 5 draw calls (body, outline, face, shirt pictures, shadow).
import * as THREE from '../vendor/three/three.module.js';
import { PEOPLE, B, faceAt, buildPerson, outlineOf, skinMaterial, faceGeometry, faceTexture, badgeGeometry, badgeTexture } from './human-look.js';
export { PEOPLE };

const DOWN = new THREE.Vector3(0, -1, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---- reading the player's body ---------------------------------------------------------
// MediaPipe "world" landmarks (meters) → directions in the character's space, where the
// character faces -z, its left is -x and up is +y.
const SWAP = { 0: 0, 7: 8, 8: 7, 11: 12, 12: 11, 13: 14, 14: 13, 15: 16, 16: 15, 23: 24, 24: 23, 25: 26, 26: 25, 27: 28, 28: 27 };
const LIMBS = ['uaL', 'faL', 'uaR', 'faR', 'thL', 'shL', 'thR', 'shR'];
const ENDS = { uaL: [11, 13], faL: [13, 15], uaR: [12, 14], faR: [14, 16], thL: [23, 25], shL: [25, 27], thR: [24, 26], shR: [26, 28] };

// mirror: true when the character faces the player, like a mirror. tilt: camera tilt (rad).
export function readBody3D(world, lm, { mirror = false, tilt = 0 } = {}) {
  if (!world || !lm) return null;
  const id = (i) => (mirror ? SWAP[i] : i);
  const vis = (i) => lm[id(i) * 4 + 3];
  if (vis(11) < 0.5 || vis(12) < 0.5 || vis(23) < 0.4 || vis(24) < 0.4) return null;
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  const P = (i) => {
    const k = id(i) * 3, x = world[k] * (mirror ? 1 : -1), y = -world[k + 1], z = world[k + 2];
    return new THREE.Vector3(x, y * ct - z * st, y * st + z * ct);
  };
  const out = { dirs: {} };
  const sL = P(11), sR = P(12), hL = P(23), hR = P(24);
  const up = sL.clone().add(sR).sub(hL).sub(hR); up.z *= 0.85; up.normalize();
  const chestX = sR.clone().sub(sL); chestX.z *= 0.6; chestX.normalize();
  const hipX = hR.clone().sub(hL); hipX.z *= 0.5; hipX.normalize();
  out.up = up; out.chestX = chestX; out.hipX = hipX;
  for (const b of LIMBS) {
    const [i, j] = ENDS[b], leg = b.startsWith('th') || b.startsWith('sh');
    if (vis(i) < 0.35 || vis(j) < (leg ? 0.4 : 0.35)) continue;
    const d = P(j).sub(P(i)); d.z *= leg ? 0.9 : 0.85; // depth is the noisiest axis
    if (d.lengthSq() > 1e-5) out.dirs[b] = d.normalize();
  }
  if (vis(0) > 0.5 && vis(7) > 0.3 && vis(8) > 0.3) {
    const e1 = P(7), e2 = P(8), nose = P(0).sub(e1.clone().add(e2).multiplyScalar(0.5)), across = e2.clone().sub(e1);
    out.headYaw = clamp(Math.atan2(-nose.x, -nose.z) * 0.8, -0.8, 0.8);
    out.headRoll = clamp(Math.atan2(across.y, Math.max(0.02, Math.abs(across.x))), -0.5, 0.5);
  }
  return out;
}

const basis = (x, y) => { // orthonormal frame: x = right, y = up, z = back
  const yy = y.clone().normalize(), z = new THREE.Vector3().crossVectors(x, yy).normalize();
  const xx = new THREE.Vector3().crossVectors(yy, z);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, yy, z));
};
// A limb direction from angles: fwd = swing forward, out = outward (dir: -1 left, +1 right).
const dirOf = (fwd, out, dir) => new THREE.Vector3(Math.sin(out) * dir, -Math.cos(fwd) * Math.cos(out), -Math.sin(fwd) * Math.cos(out)).normalize();

// Keyboard poses (testing without a camera).
const KB = {
  climbL: { arms: [2.85, 1.75] }, climbR: { arms: [1.75, 2.85] },
  rest: { arms: [0.16, 0.16] }, hug: { arms: [0.62, 0.62] }, wave: { arms: [0.2, 2.7] },
  handsUp: { arms: [2.95, 2.95] }, star: { arms: [1.85, 1.85], legs: 0.38 },
  oneHandUp: { arms: [0.2, 2.95] }, tee: { arms: [1.6, 1.6] }, bendForward: { arms: [0.15, 0.15], bend: 1.15 },
};

export class Person {
  constructor() {
    this.root = new THREE.Group();  // place on the road
    this.turn = new THREE.Group();  // faces the road, or turns to face the players
    this.body = new THREE.Group();  // jumps
    this.root.add(this.turn); this.turn.add(this.body);
    this.mat = skinMaterial();
    this.inkMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
    this.numMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
    this.faceMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.blink = 2; this.joy = 0; this.wow = 0; this.glow = 4; // glow: seconds until a small smile of its own
    this.at = null; this.vy = 0; this.vx = 0;   // how it moves, for hair that swings and a soft landing
    this.wag = [0, 0]; this.wagV = [0, 0]; this.squash = 0; this.squashV = 0;

    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 4, 32, 32, 31);
    grd.addColorStop(0, 'rgba(0,0,0,0.42)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.8).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    this.shadow.position.y = 0.02;
    this.root.add(this.shadow);

    this.facing = 0; this.phase = 0; this.t = 0; this.legLive = 0;
    this.seen = null;       // smoothed copy of the player's body
    this.lastWorld = null;  // last detection that was read
    this.tilt = null;       // how much the camera looks up / down
    this.hipBase = null; this.hop = 0; this.sway = 0;
    this.q = {};            // current bone rotations
    this.setLook('#ff7a00', 'boy', 1);
  }

  // Become one of PEOPLE, with a shirt in the player's color and their number on the back.
  setLook(color, who, number = 1) {
    const P = PEOPLE[who] || PEOPLE.boy, key = `${who}|${color}|${number}`;
    if (this.lookKey === key) return;
    this.lookKey = key; this.P = P; this.s = P.body;
    const s = P.body, hipY = s.thigh + s.shin + s.foot;
    if (this.mesh) { this.body.remove(this.mesh, this.ink); this.mesh.geometry.dispose(); this.ink.geometry.dispose(); this.face.geometry.dispose(); this.badge.geometry.dispose(); this.skeleton.dispose(); }
    const bone = (x, y, z) => { const b = new THREE.Bone(); b.position.set(x, y, z); return b; };
    const b = this.b = {
      pelvis: bone(0, hipY, 0), chest: bone(0, s.torso * 0.22, 0), head: bone(0, s.torso * 0.78 + s.neck * 0.6, 0),
      uaL: bone(-s.sh, s.torso * 0.78, 0), faL: bone(0, -s.upper, 0), haL: bone(0, -s.fore, 0),
      uaR: bone(s.sh, s.torso * 0.78, 0), faR: bone(0, -s.upper, 0), haR: bone(0, -s.fore, 0),
      thL: bone(-s.hip, 0, 0), shL: bone(0, -s.thigh, 0), ftL: bone(0, -s.shin, 0),
      thR: bone(s.hip, 0, 0), shR: bone(0, -s.thigh, 0), ftR: bone(0, -s.shin, 0),
      tail: bone(0, 0, 0),
    };
    const headUp = hipY + s.torso + s.neck + s.head * 0.9 - (hipY + s.torso + s.neck * 0.6); // the middle of the head above its bone
    b.tail.position.set(...({ girl: [0, headUp + s.head * 0.34, s.head * 0.2], pony: [0, headUp + s.head * 0.72, s.head * 0.82] }[P.style] ?? [0, headUp - s.head * 0.2, s.head * 0.9]));
    b.pelvis.add(b.chest, b.thL, b.thR); b.chest.add(b.head, b.uaL, b.uaR); b.head.add(b.tail);
    for (const d of ['L', 'R']) { b[`ua${d}`].add(b[`fa${d}`]); b[`fa${d}`].add(b[`ha${d}`]); b[`th${d}`].add(b[`sh${d}`]); b[`sh${d}`].add(b[`ft${d}`]); }
    const geo = buildPerson(P, color);
    this.mesh = new THREE.SkinnedMesh(geo, this.mat);
    this.ink = new THREE.SkinnedMesh(outlineOf(geo, P.long ? 0.0078 : 0.007), this.inkMat);
    this.mesh.frustumCulled = this.ink.frustumCulled = false;
    this.mesh.add(b.pelvis);
    this.body.add(this.mesh, this.ink);
    this.mesh.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(Object.keys(B).map((k) => b[k]));
    // bind in the body's own space, so building a look never depends on where the runner stands
    const inv = new THREE.Matrix4().copy(this.mesh.matrixWorld).invert();
    this.skeleton.bones.forEach((bn, i) => this.skeleton.boneInverses[i].copy(new THREE.Matrix4().multiplyMatrices(inv, bn.matrixWorld)).invert());
    this.mesh.bind(this.skeleton, new THREE.Matrix4());
    this.ink.bind(this.skeleton, new THREE.Matrix4());

    // the painted face, the picture on the chest and the number on the back
    this.faceMat.map?.dispose(); this.faceMat.map = faceTexture(P); this.faceMat.needsUpdate = true;
    this.face = new THREE.Mesh(faceGeometry(P, headUp), this.faceMat); b.head.add(this.face); this.faceIs = null; this._show('calm');
    this.numMat.map?.dispose(); this.numMat.map = badgeTexture(P, number); this.numMat.needsUpdate = true;
    this.badge = new THREE.Mesh(badgeGeometry(P, hipY + s.torso * 0.22), this.numMat); b.chest.add(this.badge);
    this.q = {}; this.height = hipY + s.torso + s.neck + s.head * 2;
  }

  _show(mood) {
    if (this.faceIs === mood) return; this.faceIs = mood;
    this.faceMat.map.offset.set(...faceAt(mood));
  }
  // Smile for a moment (a success in the game).
  smile(sec = 1.6) { this.joy = Math.max(this.joy, sec); }
  gasp(sec = 0.9) { this.wow = Math.max(this.wow, sec); } // "oh!" – surprised, never sad

  // Hair, ribbons and pigtails lag behind the body and swing back; a landing presses the body down a little.
  _loose(dt) {
    const x = this.root.position.x + this.body.position.x, y = this.root.position.y + this.body.position.y + this.b.pelvis.position.y, d = Math.max(0.008, dt), old = this.at; this.at = [x, y];
    if (!old || Math.abs(x - old[0]) > 0.6 || Math.abs(y - old[1]) > 0.6) { this.vx = this.vy = 0; return; } // put somewhere else
    const vx = clamp((x - old[0]) / d, -4, 4), vy = clamp((y - old[1]) / d, -4, 4), ax = vx - this.vx, ay = vy - this.vy; this.vx = vx; this.vy = vy;
    const n = Math.ceil(dt / 0.017), h = dt / n; this.wagV[0] += clamp(-ax, -2, 2) * 2.8 * this.side(); this.wagV[1] += clamp(ay, -2, 2) * 1.8; this.squashV += clamp(ay, 0, 2.5) * -0.5;
    for (let i = 0; i < n; i++) {
      for (const k of [0, 1]) { this.wagV[k] += (-90 * this.wag[k] - 7 * this.wagV[k]) * h; this.wag[k] = clamp(this.wag[k] + this.wagV[k] * h, -0.55, 0.55); }
      this.squashV += (-260 * this.squash - 20 * this.squashV) * h; this.squash = clamp(this.squash + this.squashV * h, -0.07, 0.05);
    }
    this.body.scale.set(1 - this.squash * 0.5, 1 + this.squash, 1 - this.squash * 0.5);
  }
  side() { return Math.cos(this.facing) < 0 ? -1 : 1; }

  // Take in a new detection: smooth it (calm when still, quick when moving).
  _listen(s) {
    if (!s.world || !s.lm) { this.seen = null; this.lastWorld = null; return; }
    if (s.world === this.lastWorld && this.seenMirror === s.mirror) return;
    const raw = readBody3D(s.world, s.lm, { mirror: s.mirror, tilt: this.tilt ?? 0 });
    const fresh = !this.lastWorld || this.seenMirror !== s.mirror;
    this.lastWorld = s.world; this.seenMirror = s.mirror;
    if (!raw) { this.seen = null; return; }
    // A camera that looks up or down makes everyone seem to lean: learn that tilt slowly
    // while the player stands upright, and take it out.
    const pitch = Math.atan2(raw.up.z, raw.up.y); // >0 = leaning back
    if (this.tilt == null) this.tilt = clamp(-pitch, -0.35, 0.35);
    else if (Math.abs(pitch) < 0.3) this.tilt = clamp(this.tilt - pitch * 0.03, -0.45, 0.45);
    if (fresh || !this.seen) { this.seen = raw; return; }
    const S = this.seen;
    const mix = (a, b) => { const ang = a.angleTo(b); return a.lerp(b, clamp(0.35 + ang * 1.6, 0.35, 0.95)).normalize(); };
    for (const k of ['up', 'chestX', 'hipX']) mix(S[k], raw[k]);
    for (const k of LIMBS) {
      if (!raw.dirs[k]) delete S.dirs[k];
      else if (S.dirs[k]) mix(S.dirs[k], raw.dirs[k]);
      else S.dirs[k] = raw.dirs[k];
    }
    S.headYaw = lerp(S.headYaw ?? 0, raw.headYaw ?? 0, 0.4); S.headRoll = lerp(S.headRoll ?? 0, raw.headRoll ?? 0, 0.4);
  }

  // s = { dt, speed, boost (0..1), arc (0..1 jump), jumpHeight, crouch (0..1), lane,
  //       world, lm, mirror, posing (copy the legs too), kbPose, hit, mood }
  // mood: 'run' | 'mirror' (stand facing the players and copy them) | 'cheer'
  animate(s) {
    const dt = s.dt, mood = s.mood || 'run', b = this.b, body = this.s;
    const t = (this.t += dt), run = mood === 'run' ? clamp(s.speed / 3.5, 0, 1) : 0, boost = run ? (s.boost ?? 0) : 0;
    const face = mood === 'run' ? 0 : Math.PI;
    this.facing += (face - this.facing) * Math.min(1, dt * 6);
    this.turn.rotation.y = this.facing;
    this._listen({ ...s, mirror: mood !== 'run', world: mood === 'cheer' ? null : s.world });
    const live = this.seen, kb = s.kbPose ? KB[s.kbPose] : null;
    this.phase += dt * (4.5 + s.speed * 0.95 + boost * 7);
    const ph = this.phase;

    // ---- target directions: a natural animation first, then the player's real body over it
    const D = {}, idle = Math.sin(t * 2.2) * 0.04;
    const tuck = s.arc * 0.9, cr = s.crouch;
    for (const [i, d] of [[0, 'L'], [1, 'R']]) {
      const side = i ? 1 : -1, p = ph + (i ? Math.PI : 0);
      // legs: a real running cycle (the knee folds while the leg swings forward)
      const amp = (0.6 + 0.25 * boost) * run, sw = Math.max(0, Math.cos(p + 0.3));
      let th = amp * Math.sin(p) + 0.16 * run, kn = run * (0.22 + (1.15 + 0.5 * boost) * sw * sw), out = 0.05;
      if (mood === 'cheer') { const j = Math.abs(Math.sin(t * 5)); th = 0.35 * (1 - j); kn = 0.7 * (1 - j); out = 0.14; }
      th = lerp(th, 0.95, tuck); kn = lerp(kn, 1.6, tuck);
      th = lerp(th, 1.35, cr); kn = lerp(kn, 2.25, cr); out = lerp(out, 0.2, cr);
      if (kb?.legs) out = kb.legs;
      D[`th${d}`] = dirOf(th, out, side); D[`sh${d}`] = dirOf(th - kn, out, side);
      // arms: swing against the legs; up in a jump
      let aF = -amp * 1.1 * Math.sin(p) + 0.05, aO = 0.2 + idle * 0.5, eF = aF + lerp(0.38, 1.35, run), eO = aO * 0.2;
      if (s.arc > 0) { aO = lerp(aO, 2.3, s.arc); eO = lerp(eO, 2.6, s.arc); aF *= 1 - s.arc; eF *= 1 - s.arc; }
      if (mood === 'cheer') { aF = 0; aO = 2.65 + Math.sin(t * 9 + i * 2) * 0.2; eF = 0; eO = 2.95 + Math.sin(t * 9 + i * 2) * 0.35; }
      if (mood === 'mirror' && !live && i === 1) { aF = 0.1; aO = 2.1; eF = 0.1; eO = 2.8 + Math.sin(t * 7) * 0.45; } // wave hello
      if (kb) { aF = eF = 0; aO = eO = kb.arms[i]; if (kb === KB.rest) { aO = 0.24 + idle * 0.6; eO = 0.02 + idle; aF = 0.04; eF = 0.42 + idle; } } // at rest: loose arms, soft elbows
      aO += s.hit * 1.1; eO += s.hit * 1.3;
      const raised = (f, o) => new THREE.Vector3(Math.sin(o) * side, -Math.cos(o) * Math.cos(f), -Math.sin(f) * Math.max(0.2, Math.abs(Math.cos(o)))).normalize();
      D[`ua${d}`] = raised(aF, aO); D[`fa${d}`] = raised(eF, eO);
    }
    // Legs copy the player when standing, posing or ducking; while running along the road the
    // running cycle takes over (its pace follows how fast the player runs in place).
    const wantLegs = live && !kb && (mood === 'mirror' || s.posing || run < 0.25 || cr > 0.25) ? 1 : 0;
    this.legLive += (wantLegs - this.legLive) * Math.min(1, dt * 7);
    if (live && !kb) {
      for (const k of LIMBS) {
        const leg = k.startsWith('th') || k.startsWith('sh');
        if (!live.dirs[k]) continue;
        // in a duck keep part of the squat animation: seen from the front a squat looks flat
        const w = leg ? this.legLive * (1 - tuck) * (1 - 0.45 * cr) : 1 - 0.6 * s.hit;
        D[k].lerp(live.dirs[k], w).normalize();
      }
    }

    // An arm that only hangs is never a stick: a little away from the body, the elbow soft.
    if (live && !kb) for (const [d, side] of [['L', -1], ['R', 1]]) {
      const hang = clamp((-D[`ua${d}`].y - 0.86) / 0.12, 0, 1) * clamp((-D[`fa${d}`].y - 0.8) / 0.15, 0, 1); if (!hang) continue;
      D[`ua${d}`].x += side * 0.1 * hang; D[`ua${d}`].normalize(); D[`fa${d}`].x -= side * 0.05 * hang; D[`fa${d}`].z -= 0.32 * hang; D[`fa${d}`].normalize();
    }

    // ---- torso and pelvis
    let up, chestX, hipX;
    if (live && !kb) {
      up = live.up.clone(); chestX = live.chestX; hipX = live.hipX;
    } else {
      const lean = (kb?.bend ?? 0) + 0.4 * cr, roll = mood === 'mirror' ? Math.sin(t * 1.3) * 0.05 : Math.sin(ph) * 0.03 * run;
      up = new THREE.Vector3(Math.sin(roll), Math.cos(lean), -Math.sin(lean));
      const twist = Math.sin(ph) * 0.16 * run;
      chestX = new THREE.Vector3(Math.cos(twist), 0, Math.sin(twist)); hipX = new THREE.Vector3(Math.cos(twist), 0, -Math.sin(twist) * 0.6);
    }
    up.z -= 0.1 * run + 0.16 * boost + 0.5 * s.hit; up.normalize();
    const pelvisUp = new THREE.Vector3(up.x * 0.35, 1, up.z * 0.3).normalize();
    const qPelvis = basis(hipX, pelvisUp), qChest = basis(chestX, up);

    // ---- aim the bones (rotations are relative to the parent bone)
    const k = 1 - Math.exp(-dt * (live ? 20 : 16));
    const set = (name, q) => {
      const cur = this.q[name] ?? (this.q[name] = q.clone());
      cur.slerp(q, k); b[name].quaternion.copy(cur);
    };
    const aim = (parentQ, dir) => new THREE.Quaternion().setFromUnitVectors(DOWN, dir.clone().applyQuaternion(parentQ.clone().invert()).normalize());
    set('pelvis', qPelvis);
    set('chest', qPelvis.clone().invert().multiply(qChest));
    for (const d of ['L', 'R']) {
      const u = aim(qChest, D[`ua${d}`]); set(`ua${d}`, u);
      const uW = qChest.clone().multiply(u), f = aim(uW, D[`fa${d}`]); set(`fa${d}`, f);
      const h = aim(qPelvis, D[`th${d}`]); set(`th${d}`, h);
      const hW = qPelvis.clone().multiply(h), sh = aim(hW, D[`sh${d}`]); set(`sh${d}`, sh);
      // feet stay level on the ground and point down when lifted behind
      const back = clamp(D[`sh${d}`].z, 0, 1), flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -back * 1.1 - 0.35 * s.arc);
      set(`ft${d}`, hW.multiply(sh).invert().multiply(flat));
    }
    const hy = live ? live.headYaw ?? 0 : mood === 'mirror' ? Math.sin(t * 0.9) * 0.15 : 0, hr = live ? live.headRoll ?? 0 : mood === 'mirror' ? Math.sin(t * 0.7 + 1) * 0.07 : 0;
    const level = qChest.clone().invert().slerp(new THREE.Quaternion(), 0.45); // the head stays more upright than the torso
    set('head', level.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, hy, hr))));
    b.chest.position.y = body.torso * 0.22 + Math.sin(t * 2.2) * 0.0035 * (1 - run); // breathing
    const wag = Math.sin(ph) * 0.28 * run + Math.sin(t * 2) * 0.03;
    const loose = { girl: 0.5, pony: 0.8 }[this.P.style] ?? 0.35; // pigtails swing around the head, long hair stays near the back
    b.tail.rotation.set((0.35 * run + 0.5 * boost + 0.5 * s.arc) * loose + this.wag[1], 0, wag * loose + this.wag[0]);

    // ---- the face: blinks, smiles when cheering or after a success, "wow" in the air
    this.joy = Math.max(0, this.joy - dt); this.wow = Math.max(0, this.wow - dt); this.blink -= dt; if (this.blink < -0.13) this.blink = 1.8 + Math.random() * 3.2;
    this.glow -= dt; if (this.glow < -1.3) this.glow = 4 + Math.random() * 5;
    const high = live && !kb && ['uaL', 'uaR'].every((k) => live.dirs[k]?.y > 0.5), glad = mood === 'cheer' || this.joy > 0 || high, big = this.joy > 0.9 || (mood === 'cheer' && Math.sin(t * 1.9) > 0);
    this._show(s.hit > 0.3 ? 'oops' : big ? 'laugh' : s.arc > 0.35 || this.hop > 0.12 || this.wow > 0 ? 'wow' : this.blink < 0 && !glad ? 'blink' : glad || boost > 0.4 || this.glow < 0 ? 'happy' : 'calm');

    // ---- keep the lower foot on the ground
    const reach = (d) => {
      const a = b[`th${d}`].quaternion, v = DOWN.clone().applyQuaternion(a).applyQuaternion(b.pelvis.quaternion).multiplyScalar(body.thigh);
      const w = DOWN.clone().applyQuaternion(b[`sh${d}`].quaternion).applyQuaternion(a).applyQuaternion(b.pelvis.quaternion).multiplyScalar(body.shin);
      return -(v.y + w.y) + body.foot;
    };
    const flight = run * Math.abs(Math.sin(ph)) * (0.025 + 0.04 * boost);
    b.pelvis.position.y = Math.max(reach('L'), reach('R')) + (s.arc > 0 ? 0 : flight);

    // ---- in the menu: hop and sway with the player
    let hop = 0, sway = 0;
    if (mood === 'mirror' && live) {
      const hipY = (s.lm[23 * 4 + 1] + s.lm[24 * 4 + 1]) / 2, shY = (s.lm[11 * 4 + 1] + s.lm[12 * 4 + 1]) / 2, torso = Math.max(0.04, hipY - shY);
      this.hipBase = this.hipBase == null ? hipY : this.hipBase + (hipY - this.hipBase) * Math.min(1, dt / 1.2);
      const lift = (this.hipBase - hipY) / torso;
      hop = lift > 0.1 ? Math.min(0.5, (lift - 0.05) * body.torso * 1.4) : 0;
      sway = clamp((0.5 - (s.lm[23 * 4] + s.lm[24 * 4]) / 2) * 1.1, -0.28, 0.28);
    } else this.hipBase = null;
    this.hop += (hop - this.hop) * Math.min(1, dt * 18); this.sway += (sway - this.sway) * Math.min(1, dt * 8);
    const cheer = mood === 'cheer' ? Math.abs(Math.sin(t * 5)) * 0.2 : 0;
    this.body.position.y = s.jumpHeight * s.arc + this.hop + cheer;
    this.root.position.x = s.lane + this.sway;
    this._loose(dt);
    this.shadow.scale.setScalar((this.P.long ? 1.1 : 0.9) * (1 - 0.45 * Math.max(s.arc, this.hop * 1.5, cheer)));
  }
}
