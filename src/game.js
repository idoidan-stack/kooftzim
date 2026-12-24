// The running world: street, obstacles, speed, the jump/duck/side rules and the camera.
import * as THREE from '../vendor/three/three.module.js';
import { Street, addSunlight, ROAD_HALF } from './street.js';
import { makeBarrier, makeCreature, makeSideBlock, makeWall, animateCreature, placeSideBlock } from './obstacles.js';
import { POSE_KEYS, checkPose } from './pose-match.js';
import { EYE_HEIGHT, HIT_SLOWDOWN, IMPLEMENTED_KINDS, CUE_LEAD, LANE_WIDTH, SIDE, JUMP_FEEL as JUMP, PAUSE,
  RUN_BOOST, THIRD_PERSON, NOW_LEAD, SAY_BEFORE_NOW } from './config.js';
import { Person } from './human.js';

const SPAWN_AHEAD = 110; // meters ahead where new obstacles appear
// The on-screen jump is a bigger, longer "game jump" than the child's real hop, so it
// is clearly felt (see JUMP_FEEL in config.js).
export const STAGE_CENTER = 0.87; // where the character stands in menus (0 = left edge, 1 = right edge)
const POOL = { jump: 5, duck: 3, side: 3 }; // + one wall per pose

export class RunWorld {
  constructor(canvas, { smooth = true } = {}) { // smooth: soft edges (cannot be changed later)
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: smooth, powerPreference: 'high-performance', stencil: false });
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(66, 16 / 9, 0.1, 600);
    this.camera.rotation.x = -0.06;
    addSunlight(this.scene);
    this.street = new Street(this.scene);

    const makers = { jump: () => makeBarrier(ROAD_HALF * 2 - 0.4), duck: makeCreature, side: makeSideBlock };
    this.pools = {};
    for (const [kind, n] of Object.entries(POOL)) {
      this.pools[kind] = [];
      for (let i = 0; i < n; i++) {
        const o = makers[kind]();
        o.visible = false;
        this.scene.add(o);
        this.pools[kind].push(o);
      }
    }
    this.pools.pose = POSE_KEYS.map((key) => {
      const w = makeWall(key);
      w.visible = false;
      this.scene.add(w);
      return w;
    });
    this.poseUi = null; // { pose, score, timeFrac, matched } while a wall is approaching
    this.marker = null; // { kind, go, frac, now } the next move to make (for the on-screen marker)
    this.runner = new Person();
    this.scene.add(this.runner.root);
    this.view = 'third';
    this.mood = 'mirror';       // the runner: 'mirror' (menus: faces and copies you), 'run', 'cheer'
    this.stage = false;         // menus: close-up, with the character on the right side of the screen
    this.voiceDelay = 0;        // seconds the voice needs to start (internet voices)
    this.displayLatency = 0;    // seconds the TV picture lags behind (wireless display)
    this.runFactor = 1; // × speed from running in place
    this.active = [];        // { kind, obj, pos, resolved, cued, crossT, side }
    this.mode = 'idle';      // idle | run | stopping
    this.diff = null;
    this.speed = 2;
    this.targetSpeed = 2;
    this.hitT = -1e9;
    this.shakeT = -1e9;
    this.camLift = 0;
    this.camX = 0;
    this.jumpStart = null;
    this.landT = -1e9;
    this.lastJumpCount = 0;
    this.t = 0;
    this.turnStart = 0;
    this.nextSpawnPos = 0;
    this.recentKinds = [];
    this.stats = { cleared: 0, hits: 0 };
  }

  setRenderScale(scale) { this.scale = scale; this.resize(); }
  setEase(k) { this.ease = k; this.resize(); } // see platform/ease.js
  setView(view) { this.view = view; }
  setRunnerLook(color, who, number) { this.runner.setLook(color, who, number); }
  setStage(on) { this.stage = on; }
  get effectiveSpeed() { return this._effSpeed ?? this.speed; }
  resize() {
    // Phones have very dense screens: never draw more than ~1080p × scale, whatever the device.
    const scale = (this.scale ?? 0.75) * (this.ease ?? 1);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio * scale, (1080 * scale) / Math.max(1, window.innerHeight)));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  }

  get turnDistance() { return Math.max(0, this.street.distance - this.turnStart); }

  clearObstacles() {
    for (const o of this.active) o.obj.visible = false;
    this.active = [];
    this.poseUi = null;
  }

  // Clear the road and start from distance 0 (called while a screen covers the view).
  resetWorld() {
    this.clearObstacles();
    this.street.reset();
    this.turnStart = 0;
  }

  setIdle() { this.mode = 'idle'; this.targetSpeed = 0; this.mood = 'mirror'; }
  setDisplayLatency(ms) { this.displayLatency = ms / 1000; }

  startTurn(diff) {
    // Wireless display: the child sees everything a bit late, so accept moves a bit later.
    this.diff = { ...diff, graceAfter: diff.graceAfter + this.displayLatency };
    this.kinds = diff.kinds.filter((k) => IMPLEMENTED_KINDS.includes(k));
    this.mode = 'run';
    this.mood = 'run';
    this.turnStart = this.street.distance;
    this.speed = 0;
    this.targetSpeed = diff.speed;
    this.hitT = -1e9;
    this.recentKinds = [];
    this.stats = { cleared: 0, hits: 0 };
    this.nextSpawnPos = this.street.distance + Math.max(30, diff.speed * 4.5); // first obstacle after ~4.5 s
  }

  startPractice(diff) {
    this.clearObstacles();
    this.diff = { ...diff };
    this.mode = 'practice'; this.mood = 'run';
    this.speed = 0; this.targetSpeed = 0; this.hitT = -1e9;
  }

  stopTurn() { this.mode = 'stopping'; this.targetSpeed = 0; this.mood = 'cheer'; }

  // After a pause: give the child a fair restart — remove obstacles that are about to
  // arrive (less than ~2.5 s away) and forget any jump that happened while paused.
  onResume(motion) {
    const near = this.street.distance + Math.max(8, this.speed * PAUSE.clearAheadSec);
    for (let i = this.active.length - 1; i >= 0; i--) {
      const o = this.active[i];
      if (!o.resolved && o.pos < near) { o.obj.visible = false; this.active.splice(i, 1); }
    }
    this.hitT = -1e9; this.shakeT = -1e9; this.jumpStart = null;
    this.lastJumpCount = motion.jumpCount;
  }

  // Pick the next obstacle kind: the first one is always a jump; never 3 of a kind in a row.
  _pickKind() {
    if (!this.recentKinds.length) return 'jump';
    let options = this.kinds;
    const [a, b] = this.recentKinds.slice(-2);
    if (a && a === b) options = options.filter((k) => k !== a);
    if (!options.length) options = this.kinds;
    return options[(Math.random() * options.length) | 0];
  }

  _spawn() {
    while (this.mode === 'run' && this.nextSpawnPos < this.street.distance + SPAWN_AHEAD) {
      const kind = this._pickKind();
      const free = this.pools[kind].filter((o) => !o.visible);
      if (!free.length) break;
      const obj = free[(Math.random() * free.length) | 0];
      const d0 = this.diff;
      if (kind === 'pose') { // nothing else may be on the road while copying the pose
        const last = this.active[this.active.length - 1];
        if (last) this.nextSpawnPos = Math.max(this.nextSpawnPos, last.pos + d0.speed * (d0.poseSeconds + 1.2));
      }
      this.recentKinds.push(kind);
      obj.visible = true;
      obj.position.set(0, 0, -this.nextSpawnPos);
      const entry = { kind, obj, pos: this.nextSpawnPos, resolved: false, cued: false, crossT: null };
      obj.rotation.set(0, 0, 0);
      if (kind === 'side') {
        entry.side = Math.random() < 0.5 ? -1 : 1; // which half is blocked
        placeSideBlock(obj, entry.side, LANE_WIDTH);
      }
      if (kind === 'pose') {
        entry.pose = obj.userData.pose;
        entry.okSince = null; entry.matched = false; entry.score = 0; entry.anim = null;
        obj.userData.body.rotation.set(0, 0, 0);
        obj.userData.body.position.y = 0;
        obj.userData.glow.material.opacity = 0;
      }
      for (const tag of this._tags(obj)) tag.scale.set(1.5, 1.5, 1);
      this.active.push(entry);
      const d = this.diff;
      // Side steps need a bit more time to come back to the middle afterwards.
      const gap = d.gapSec * (kind === 'side' ? 1.15 : 1) * (0.85 + Math.random() * 0.3) + (kind === 'pose' ? 1.2 : 0);
      this.nextSpawnPos += d.speed * gap;
    }
  }

  _tags(obj) {
    const u = obj.userData;
    return u.tags ? Object.values(u.tags) : [u.tag];
  }

  // Did the player do the right thing for this obstacle? Checks the motion history
  // around the moment the obstacle reached the player (forgiving, age-dependent window).
  _check(o, now, motion) {
    const d = this.diff;
    const from = o.crossT - d.graceBefore * 1000;
    if (o.kind === 'jump') return motion.wasAirborne(from, now);
    if (o.kind === 'duck') return motion.wasDucking(from, now);
    if (o.kind === 'side') return motion.wasInLane(-o.side, o.crossT - SIDE.before * 1000, now); // must be on the free side
    return true;
  }

  // Advance the world. now = performance.now() (ms). Returns gameplay events.
  update(dt, now, motion) {
    const events = [];
    this.t += dt;
    this.poseUi = null; // set again below by a wall that is in its pose window

    // Speed: ramp toward the target, scaled down for a moment after a hit.
    const sinceHit = (now - this.hitT) / 1000;
    const hitFactor = sinceHit < HIT_SLOWDOWN.recoverSec
      ? HIT_SLOWDOWN.factor + (1 - HIT_SLOWDOWN.factor) * Math.pow(sinceHit / HIT_SLOWDOWN.recoverSec, 2)
      : 1;
    const accel = this.mode === 'stopping' ? 6 : 3;
    this.speed += Math.sign(this.targetSpeed - this.speed) * Math.min(Math.abs(this.targetSpeed - this.speed), accel * dt);
    // Running in place makes you go faster (standing still: slower). See RUN_BOOST.
    let runTarget = 1;
    if (this.mode === 'practice') {
      // Practice: standing = standing still; running in place = running (faster = faster).
      const a = motion.runActivity ?? 0;
      const act = Math.max(0, Math.min(1, (a - RUN_BOOST.activityLow) / (RUN_BOOST.activityHigh - RUN_BOOST.activityLow)));
      this.targetSpeed = 1 + 7 * act;
      if (act <= 0) this.targetSpeed = 0;
      runTarget = 1 + (RUN_BOOST.maxFactor - 1) * act;
    } else if (this.mode === 'run') {
      const a = motion.runActivity;
      runTarget = a == null ? RUN_BOOST.noKneesFactor
        : RUN_BOOST.minFactor + (RUN_BOOST.maxFactor - RUN_BOOST.minFactor)
          * Math.max(0, Math.min(1, (a - RUN_BOOST.activityLow) / (RUN_BOOST.activityHigh - RUN_BOOST.activityLow)));
    }
    this.runFactor += (runTarget - this.runFactor) * Math.min(1, dt * 3);
    // 0..1: how hard the child is running in place (drives the runner's pace and the HUD)
    this.boost = Math.max(0, Math.min(1, (this.runFactor - 1) / (RUN_BOOST.maxFactor - 1)));
    this._effSpeed = this.speed * hitFactor * this.runFactor;
    const camZ = this.street.update(dt, this._effSpeed); // = the player's z

    this._spawn();
    const dist = this.street.distance;
    const d = this.diff;
    const v = Math.max(0.5, this._effSpeed);
    const behind = this.view === 'third' ? THIRD_PERSON.back + 2 : 3; // remove once behind the camera
    this.marker = null;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const o = this.active[i];
      const ahead = o.pos - dist;

      if (o.kind === 'duck') {
        animateCreature(o.obj, this.t);
        // The creature drifts toward the player's side of the road as it approaches.
        if (!o.resolved && ahead < 30) o.obj.position.x += (this.camX - o.obj.position.x) * Math.min(1, dt * 2.5);
      }
      if (o.kind === 'pose') {
        this._updateWall(o, ahead, v, now, dt, motion, events);
        if (o.obj.position.z > camZ + behind) { o.obj.visible = false; this.active.splice(i, 1); }
        continue;
      }
      // Timing: "get ready" (sound + marker appears) → spoken instruction → "now!".
      // (timeLeft is shifted by the display delay, so cues reach the TV screen on time)
      const timeLeft = ahead / v - this.displayLatency, go = o.kind === 'side' ? (o.side < 0 ? 'right' : 'left') : null;
      const cueAt = d ? d.graceBefore + CUE_LEAD[o.kind] : 0, nowAt = NOW_LEAD[o.kind];
      if (d && !o.resolved && this.mode === 'run') {
        if (!o.cued && timeLeft < cueAt) { o.cued = true; if (o.kind === 'side') motion.announceSide(-o.side, now); events.push({ type: 'cue', kind: o.kind, go }); }
        if (!o.said && timeLeft < nowAt + SAY_BEFORE_NOW + this.voiceDelay) { o.said = true; events.push({ type: 'say', kind: o.kind, go }); }
        if (!o.nowed && timeLeft < nowAt) { o.nowed = true; events.push({ type: 'now', kind: o.kind, go }); }
        if (o.cued && (!this.marker || ahead < this.marker.ahead)) {
          this.marker = { kind: o.kind, go, ahead, now: o.nowed, frac: Math.max(0, Math.min(1, (timeLeft - nowAt) / Math.max(0.1, cueAt - nowAt))) };
        }
      }
      if (o.cued && !o.resolved) { // pulse the tag as it gets close
        const s = 1.5 + Math.abs(Math.sin(this.t * 10)) * 0.35;
        for (const tag of this._tags(o.obj)) tag.scale.set(s, s, 1);
      }
      if (!o.resolved && this.mode === 'run') {
        if (o.crossT == null && ahead <= 0.3) o.crossT = now;
        if (o.crossT != null) {
          if (this._check(o, now, motion)) {
            o.resolved = true; this.stats.cleared++;
            events.push({ type: 'cleared', kind: o.kind });
          } else if (now - o.crossT >= (o.kind === 'side' ? Math.max(d.graceAfter, SIDE.after) : d.graceAfter) * 1000) {
            o.resolved = true; this.stats.hits++;
            this.hitT = now; this.shakeT = now; o.knockT = now;
            events.push({ type: 'hit', kind: o.kind });
          }
        }
      }
      if (o.knockT != null) { // knocked over by the runner (visible in third person)
        const k = Math.min(1, (now - o.knockT) / 350);
        if (o.kind === 'jump') { o.obj.rotation.x = -1.45 * k; o.obj.position.y = 0.1 * Math.sin(Math.PI * k); }
        if (o.kind === 'duck') { o.obj.position.y += dt * 4; o.obj.rotation.z += dt * 9; }
      }
      if (o.obj.position.z > camZ + behind) { o.obj.visible = false; this.active.splice(i, 1); }
    }

    // First-person camera: eye height + jump arc + duck + side step + running bob + shakes.
    const running = this.mode === 'run' || this.mode === 'practice';
    if (running && motion.jumpCount !== this.lastJumpCount) { // a new take-off was detected
      const p = this.jumpStart != null ? (now - this.jumpStart) / JUMP.dur : 1;
      if (p > 0.55) { this.jumpStart = now; events.push({ type: 'jump' }); }
    }
    this.lastJumpCount = motion.jumpCount;
    let arc = 0;
    if (this.jumpStart != null) {
      const p = (now - this.jumpStart) / JUMP.dur;
      if (p >= 1) { this.jumpStart = null; this.landT = now; events.push({ type: 'land' }); }
      else arc = Math.sin(Math.PI * p);              // 0 → 1 → 0
    }
    const land = Math.max(0, 1 - (now - this.landT) / 280); // short knee-bend dip after landing
    const duck = running ? motion.visualDuck(now) : 0;
    const lift = JUMP.height * arc - duck - JUMP.landDip * Math.sin(Math.PI * (1 - land));
    this.camLift += (lift - this.camLift) * Math.min(1, dt * 18);
    const side = running ? motion.visualSide(now, LANE_WIDTH) : 0;
    this.camX += (side - this.camX) * Math.min(1, dt * 11);
    if (motion.wantSide && !this.active.some((o) => o.kind === 'side' && o.cued && !o.resolved)) motion.announceSide(0, now);
    const sp = this._effSpeed;
    const bob = arc > 0 ? 0 : Math.abs(Math.sin(this.t * (4 + sp * 0.6))) * 0.03 * Math.min(1, sp / 4);
    const shake = Math.max(0, 1 - (now - this.shakeT) / 450) + land * 0.25;
    const jx = (Math.random() - 0.5) * 0.25 * shake, jy = (Math.random() - 0.5) * 0.15 * shake;
    let fov;
    const third = this.view === 'third' || !running; // menus always show the character
    this.runner.root.visible = third;
    if (third) {
      // Behind and above the runner; follows its side steps and (a little) its jumps.
      const hitEnv = Math.max(0, 1 - (now - this.hitT) / 600);
      this.runner.animate({
        dt, speed: sp, arc, jumpHeight: JUMP.height * 0.85,
        crouch: Math.min(1, duck / 0.5), lane: this.camX,
        world: motion.body ? motion.world : null, lm: motion.body ? motion.lm : null,
        posing: !!this.poseUi || (this.mode === 'practice' && this.boost < 0.35), // legs copy the player too
        kbPose: running ? motion.keyboardPoseActive(now) : null, hit: Math.sin(Math.PI * hitEnv) * (hitEnv > 0 ? 1 : 0),
        mood: this.mood, boost: this.boost,
      });
      this.runner.root.position.z = camZ;
      if (this.stage) {
        const h = this.runner.height;
        this.camera.position.set(0, h * 0.62, camZ + 2.4 + h * 1.15);
        this.camera.lookAt(0, h * 0.52, camZ);
        fov = 36;
      } else {
        this.camera.position.set(this.camX * 0.6 + jx, THIRD_PERSON.height + 0.35 * JUMP.height * arc + jy, camZ + THIRD_PERSON.back);
        this.camera.lookAt(this.camX * 0.8, 1.0 + 0.5 * JUMP.height * arc, camZ - THIRD_PERSON.lookAhead);
        fov = 62 + 6 * this.boost; // a wider view when running fast feels faster
      }
    } else {
      this.camera.position.set(this.camX + jx, EYE_HEIGHT + this.camLift + bob + jy, camZ);
      // At the top of the jump look down a little (see the obstacle pass under you)
      // and widen the view slightly, for a feeling of flying.
      this.camera.rotation.set(-0.06 - JUMP.tilt * arc, 0, 0);
      fov = 66 + JUMP.fovKick * arc;
    }
    // Close-up: slide the picture sideways (lens shift), so the character stands in the
    // right-hand panel of the menu and still faces straight ahead.
    const w = window.innerWidth, hgt = window.innerHeight, shift = this.stage ? STAGE_CENTER - 0.5 : 0;
    if (Math.abs(fov - this.camera.fov) > 0.05 || shift !== this._shift || w !== this._w || hgt !== this._h) {
      this.camera.fov = fov; this._shift = shift; this._w = w; this._h = hgt;
      if (shift) this.camera.setViewOffset(w, hgt, -shift * w, 0, w, hgt); else this.camera.clearViewOffset();
      this.camera.updateProjectionMatrix();
    }
    return events;
  }

  // The pose wall: from `poseSeconds` before it arrives, compare the child's pose to the
  // target. Holding it for poseHoldMs = cleared (the wall sinks into the road); still
  // not matched just before arrival = bump (the wall tips over), no elimination.
  _updateWall(o, ahead, v, now, dt, motion, events) {
    const d = this.diff, u = o.obj.userData;
    const timeLeft = ahead / v;
    const win = d.poseSeconds + this.displayLatency; // the TV shows the wall a bit late
    if (!o.cued && timeLeft < win + 0.6) {
      o.cued = true;
      events.push({ type: 'cue', kind: 'pose', pose: o.pose });
    }
    const inWindow = this.mode === 'run' && !o.resolved && timeLeft < win;
    if (inWindow) {
      const kb = motion.keyboardPoseActive(now);
      const r = kb ? { ok: kb === o.pose, score: kb === o.pose ? 1 : 0 } : checkPose(o.pose, motion.features, d.poseTolerance);
      o.score += (r.score - o.score) * Math.min(1, dt * 8);
      if (r.ok) { o.okSince ??= now; if (now - o.okSince >= d.poseHoldMs) o.matched = true; }
      else o.okSince = null;
      u.glow.material.opacity = o.matched ? 1 : 0.15 + o.score * 0.55;
      this.poseUi = { pose: o.pose, score: o.score, timeFrac: Math.max(0, timeLeft / win), holding: o.okSince != null };
      if (o.matched) {
        o.resolved = true; o.anim = 'sink'; this.stats.cleared++;
        events.push({ type: 'cleared', kind: 'pose' });
      } else if (timeLeft < 0.7) { // tip it over early, so it is down when we get there
        o.resolved = true; o.anim = 'fall'; this.stats.hits++;
        this.hitT = now; this.shakeT = now;
        events.push({ type: 'hit', kind: 'pose' });
      }
    }
    if (o.anim === 'sink') {                       // the wall drops into the road: open way
      u.body.position.y = Math.max(-4.6, u.body.position.y - dt * 10);
    } else if (o.anim === 'fall') {                // tips over backwards, then sinks
      u.body.rotation.x = Math.max(-Math.PI / 2, u.body.rotation.x - dt * 6);
      if (u.body.rotation.x <= -Math.PI / 2) u.body.position.y = Math.max(-1, u.body.position.y - dt * 3);
    }
  }

  render() { this.renderer.render(this.scene, this.camera); }
}
