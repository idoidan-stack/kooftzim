// Turns pose landmarks into game actions: jump, duck, and moving left/right.
// Distances are measured in "torso lengths" (shoulder-to-hip height in the image),
// so it works the same whether the child stands 2.5 m or 3 m away, and for any height.
// Every action is kept as a short history of time intervals, so the game can ask
// "was the child in the air / ducking / on the right side around the moment the
// obstacle arrived?" — which makes it forgiving about timing and detection latency.
import { CALIBRATION_SEC, SIDE } from './config.js';
import { poseFeatures } from './pose-match.js';

const VIS = 0.5;
const CENTER_MIN = 0.28, CENTER_MAX = 0.72; // the "center" zone, as a fraction of image width
const KEEP_MS = 6000;

// Read the body features we need, or null if the torso isn't clearly visible.
export function readBody(lm) {
  if (!lm) return null;
  const v = (i) => lm[i * 4 + 3], x = (i) => lm[i * 4], y = (i) => lm[i * 4 + 1];
  if (v(11) < VIS || v(12) < VIS || v(23) < VIS || v(24) < VIS) return null;
  const shY = (y(11) + y(12)) / 2, hipY = (y(23) + y(24)) / 2;
  const torso = hipY - shY;
  if (torso < 0.03) return null;
  return {
    shY, hipY, torso,
    hipX: 1 - (x(23) + x(24)) / 2, // mirrored: left/right as the child sees it
    shX: 1 - (x(11) + x(12)) / 2,
  };
}

// Head and shoulders visible but hips not: standing too close to the camera.
function isTooClose(lm) {
  if (!lm) return false;
  const v = (i) => lm[i * 4 + 3];
  return v(0) > VIS && v(11) > VIS && v(12) > VIS && (v(23) < VIS || v(24) < VIS);
}

// A boolean (or small-integer) state over time, stored as intervals.
class Track {
  constructor() { this.list = []; this.value = 0; }
  set(value, t) {
    if (value === this.value) return;
    const last = this.list[this.list.length - 1];
    if (last && last.end == null) last.end = t;
    this.value = value;
    if (value !== 0) this.list.push({ value, start: t, end: null });
  }
  add(value, start, end) { this.list.push({ value, start, end }); }
  // Was the state equal to `value` (any non-zero value if omitted) at some moment in [t0, t1]?
  during(t0, t1, value) {
    return this.list.some((iv) => (value == null || iv.value === value) && iv.start <= t1 && (iv.end ?? Infinity) >= t0);
  }
  at(t) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const iv = this.list[i];
      if (iv.start <= t && (iv.end ?? Infinity) >= t) return iv.value;
    }
    return 0;
  }
  trim(t) { while (this.list.length && (this.list[0].end ?? Infinity) < t - KEEP_MS) this.list.shift(); }
}

export class Motion {
  constructor() {
    this.jumpThreshold = 0.25;
    this.duckThreshold = 0.35;
    this.sideThreshold = 0.7;
    this.aspect = 16 / 9; // camera image width / height (x is measured in widths, torso in heights)
    this.reset();
  }

  setDifficulty(d) {
    this.jumpThreshold = d.jumpThreshold;
    this.duckThreshold = d.duckThreshold;
    this.sideThreshold = d.sideThreshold;
  }

  reset() {
    this.base = null;        // { hipY, shY, torso, hipX } standing baseline
    this.body = null;
    this.lift = 0;           // hip rise above baseline, torso lengths
    this.drop = 0;           // shoulder drop below baseline, torso lengths
    this.offset = 0;         // how far aside the body is (step or lean), torso lengths (+ = right)
    this.sideSpeed = 0;      // ...and how fast that changes, torso lengths/s
    this.laneAt = 0;         // when the lane last changed
    this.wantSide = 0;       // crates are coming and this is the free side (see announceSide)
    this.air = new Track();  // 1 while in the air
    this.duck = new Track(); // 1 while ducking
    this.lane = new Track(); // -1 left, 0 center, +1 right
    this.kbAirUntil = 0;
    this.kbDuckUntil = 0;
    this.kbLane = 0;
    this.kbLaneAt = -1e9;
    this.duckSince = null;
    this.calib = null;
    this.tooClose = false;
    this.centered = false;
    this.centerSince = null;
    this.clearSince = performance.now();
    this.lastT = 0;
    this.history = [];       // recent { t, hipY, shY } for the stillness check
    this.features = null;    // joint angles for the pose wall (see pose-match.js)
    this.kbPose = null;
    this.kbPoseUntil = 0;
    this.lm = null;          // last landmarks (the on-screen character copies them)
    this.world = null;
    this.runActivity = null; // running-in-place activity, torso-lengths/s (null = knees not visible)
    this._kneeDiff = null;
    this.jumpCount = 0;      // +1 at every take-off (camera or keyboard): drives the jump animation
    this.lastBodyAt = -1e9;  // last time a body was seen (for "player left" auto-pause)
    this.presentSince = null;
  }

  get airborne() { return this.air.value === 1; }
  get ducking() { return this.duck.value === 1; }

  // ---- presence (for automatic turn switching and auto-pause) ----
  presentFor(now) { return this.presentSince != null ? now - this.presentSince : 0; }
  lostFor(now) { return now - this.lastBodyAt; }
  centeredFor(now) { return this.centerSince != null ? now - this.centerSince : 0; }
  clearFor(now) { return this.clearSince != null ? now - this.clearSince : 0; }

  // ---- calibration: 3 s of standing still ----
  startCalibration() {
    this.calib = { start: null, samples: [], status: 'absent', progress: 0 };
    this.base = null;
    this.air = new Track(); this.duck = new Track(); this.lane = new Track();
    this.kbLane = 0;
  }
  cancelCalibration() { this.calib = null; }

  // Use whatever we see right now as the baseline (Enter = skip calibration).
  forceBaseline() {
    this.calib = null;
    const b = this.body;
    if (b) this.base = { hipY: b.hipY, shY: b.shY, torso: b.torso, hipX: b.hipX };
    return !!this.base;
  }

  _calibrate(b, t) {
    const c = this.calib;
    if (!b || !this.centered) { c.start = null; c.samples = []; c.status = 'absent'; c.progress = 0; return; }
    if (c.samples.length) { // moving too much? start over
      const n = c.samples.length;
      const mean = (k) => c.samples.reduce((s, q) => s + q[k], 0) / n;
      const mT = mean('torso');
      if (Math.abs(b.hipY - mean('hipY')) > 0.15 * mT || Math.abs(b.hipX - mean('hipX')) * this.aspect > 0.35 * mT) {
        c.start = null; c.samples = []; c.status = 'moving';
      }
    }
    if (c.start == null) c.start = t;
    c.samples.push(b);
    if (c.status !== 'moving' || c.samples.length > 5) c.status = 'still';
    c.progress = Math.min(1, (t - c.start) / (CALIBRATION_SEC * 1000));
    if (c.progress >= 1 && c.samples.length >= 8) {
      const med = (k) => { const a = c.samples.map((q) => q[k]).sort((p, q) => p - q); return a[a.length >> 1]; };
      this.base = { hipY: med('hipY'), shY: med('shY'), torso: med('torso'), hipX: med('hipX') };
      c.status = 'done';
    }
  }

  // ---- per detection result. t = when the camera frame was captured (ms) ----
  update(lm, t, world = null) {
    const b = readBody(lm);
    this.lm = lm;
    this.world = world;      // the same body in 3D, for the on-screen character
    this.features = poseFeatures(lm, world, this.aspect, this.base);
    const dt = this.lastT ? Math.min(500, t - this.lastT) : 0;
    this.lastT = t;
    this.body = b;
    this.tooClose = !b && isTooClose(lm);
    if (b) { this.lastBodyAt = t; this.presentSince ??= t; } else this.presentSince = null;

    const centered = !!b && b.hipX > CENTER_MIN && b.hipX < CENTER_MAX;
    if (centered && !this.centered) { this.centerSince = t; this.clearSince = null; }
    if (!centered && this.centered) { this.clearSince = t; this.centerSince = null; }
    this.centered = centered;

    if (this.calib && this.calib.status !== 'done') this._calibrate(b, t);

    if (!b || !this.base) {
      this.lift = 0; this.drop = 0;
      this.air.set(0, t); this.duck.set(0, t);
      return;
    }
    const base = this.base;
    this.lift = (base.hipY - b.hipY) / base.torso;
    this.drop = (b.shY - base.shY) / base.torso;
    const was = this.offset; this.offset = this._aside(b);
    const rate = dt > 0 ? (this.offset - was) / (dt / 1000) : 0; this.sideSpeed += (Math.max(-4, Math.min(4, rate)) - this.sideSpeed) * Math.min(1, dt / 120);
    this._updateRunning(lm, base, dt);

    // Each action has hysteresis: switch on above the threshold, off well below it.
    if (!this.airborne && this.lift > this.jumpThreshold) { this.air.set(1, t); this.jumpCount++; }
    else if (this.airborne && this.lift < this.jumpThreshold * 0.4) this.air.set(0, t);

    if (!this.ducking && this.drop > this.duckThreshold && !this.airborne) { this.duck.set(1, t); this.duckSince = t; }
    else if (this.ducking && this.drop < this.duckThreshold * 0.5) { this.duck.set(0, t); this.duckSince = null; }

    const lane = this.lane.value;
    const o = this.offset, th = this.sideThreshold, soon = Math.abs(o) > th * 0.5 && o * this.sideSpeed > 0 ? o + Math.sign(o) * Math.max(0, Math.abs(this.sideSpeed) - 1) * SIDE.lead : o; // where the body is by now
    let next = lane;
    if (lane === 0 && Math.abs(soon) > th) next = Math.sign(soon);
    else if (lane !== 0 && (Math.sign(o) !== lane || Math.abs(o) < th * SIDE.release) && Math.sign(this.sideSpeed) !== lane) next = Math.abs(o) > th ? Math.sign(o) : 0;
    if (next !== lane) this.laneAt = t;
    if (t - this.kbLaneAt > 2000) this.lane.set(next, t); // keyboard wins for 2 s after a key press

    this._adaptBaseline(b, t, dt);
    this.air.trim(t); this.duck.trim(t); this.lane.trim(t);
  }

  // Running in place: the knees move up and down in opposite directions, so the
  // difference between their heights changes fast. (A jump moves both knees together.)
  _updateRunning(lm, base, dt) {
    const v = (i) => lm[i * 4 + 3];
    if (v(25) < 0.4 || v(26) < 0.4 || dt <= 0) { this.runActivity = null; this._kneeDiff = null; return; }
    const diff = (lm[25 * 4 + 1] - lm[26 * 4 + 1]) / base.torso;
    if (this._kneeDiff != null) {
      const rate = Math.abs(diff - this._kneeDiff) / (dt / 1000);
      const a = Math.min(1, dt / 350); // ~0.35 s smoothing (reacts quickly)
      this.runActivity = this.runActivity == null ? rate * a : this.runActivity + (rate - this.runActivity) * a;
    }
    this._kneeDiff = diff;
  }

  // Follow the standing position when the child is holding still (they may have
  // stepped closer or further away). "Still" = hips and shoulders moved less than
  // 6% of a torso length during the last 0.8 s. Jumps and ducks are short, so they
  // don't count; a duck held for more than 4 s is treated as the new normal.
  _adaptBaseline(b, t, dt) {
    const base = this.base;
    const hist = this.history;
    hist.push({ t, hipY: b.hipY, shY: b.shY });
    while (hist.length && t - hist[0].t > 800) hist.shift();
    const span = (k) => { let lo = Infinity, hi = -Infinity; for (const h of hist) { lo = Math.min(lo, h[k]); hi = Math.max(hi, h[k]); } return hi - lo; };
    const still = hist.length > 4 && t - hist[0].t > 650
      && span('hipY') < 0.06 * base.torso && span('shY') < 0.06 * base.torso;
    const lastAir = this.air.list[this.air.list.length - 1];
    const longDuck = this.ducking && this.duckSince != null && t - this.duckSince > 4000;
    if (still && !this.airborne && (!this.ducking || longDuck) && dt > 0 && (!lastAir || t - (lastAir.end ?? t) > 500)) {
      const a = Math.min(1, dt / 1200);
      base.hipY += (b.hipY - base.hipY) * a;
      base.shY += (b.shY - base.shY) * a;
      base.torso += (b.torso - base.torso) * a;
    }
    // Sideways: only drift-correct very slowly, and only near the center, so a child
    // who stepped aside and waits there for the crates to pass stays "aside".
    // With nothing coming, a player who stays aside simply has a new middle.
    const aside = this.lane.value !== 0, free = !this.wantSide, tau = !aside ? (free ? 3000 : 12000) : free && t - this.laneAt > SIDE.settleSec * 1000 ? 1500 : 0;
    if (tau && dt > 0) base.hipX += (b.hipX - base.hipX) * Math.min(1, dt / tau);
  }

  // How far aside: by the hips or by the shoulders, whichever moved more (so leaning helps too).
  _aside(b) {
    const k = this.aspect / this.base.torso, hip = (b.hipX - this.base.hipX) * k, sh = (b.shX - this.base.hipX) * k;
    return Math.abs(sh) > Math.abs(hip) ? sh : hip;
  }
  // Crates are coming. dir = the free side (-1 left, +1 right), 0 = they have passed. Whoever drifted
  // away from that side while running starts the step from here, and not from the old middle.
  announceSide(dir, now) {
    this.wantSide = dir; const b = this.body, base = this.base; if (!dir || !b || !base || now - this.kbLaneAt < 2000) return;
    if (this.offset * dir > -0.02) return; // already on the way there: that counts
    base.hipX = Math.max(CENTER_MIN, Math.min(CENTER_MAX, b.hipX)); this.offset = this._aside(b); this.sideSpeed = 0; this.laneAt = now;
    if (this.lane.value === -dir) this.lane.set(0, now);
  }

  // ---- keyboard fallback ----
  keyboardJump(now) {
    if (now < this.kbAirUntil) return;
    this.kbAirUntil = now + 600;
    this.air.add(1, now, now + 600);
    this.jumpCount++;
  }
  keyboardDuck(now) { // held key repeats extend the duck
    const start = now < this.kbDuckUntil ? null : now;
    this.kbDuckUntil = now + 450;
    if (start != null) this.duck.add(1, start, null);
    const last = this.duck.list[this.duck.list.length - 1];
    if (last) last.end = this.kbDuckUntil;
  }
  keyboardSide(dir, now) { // dir: -1 left, +1 right; one press = one step
    this.kbLane = Math.max(-1, Math.min(1, this.lane.value + dir));
    this.kbLaneAt = now;
    this.lane.set(this.kbLane, now);
  }

  keyboardPose(key, now) { this.kbPose = key; this.kbPoseUntil = now + 3000; }
  keyboardPoseActive(now) { return now < this.kbPoseUntil ? this.kbPose : null; }

  // ---- queries used by the game ----
  wasAirborne(t0, t1) { return this.air.during(t0, t1); }
  wasDucking(t0, t1) { return this.duck.during(t0, t1); }
  wasInLane(lane, t0, t1) { return this.lane.during(t0, t1, lane) || (lane === 0 && this.lane.at(t1) === 0); }
  get currentLane() { return this.lane.value; }

  // First-person camera offsets in meters (visual feedback).
  visualLift(now) {
    if (now < this.kbAirUntil) {
      const p = 1 - (this.kbAirUntil - now) / 600;
      return 0.75 * 4 * p * (1 - p);
    }
    return Math.min(0.9, Math.max(0, this.lift) * 0.5);
  }
  visualDuck(now) {
    if (now < this.kbDuckUntil) return 0.55;
    return Math.min(0.6, Math.max(0, this.drop) * 0.5);
  }
  // Sideways camera position: follows the body smoothly, snaps to the lane with the keyboard.
  visualSide(now, laneWidth) {
    if (now - this.kbLaneAt < 2000 || !this.base || !this.body) return this.lane.value * laneWidth;
    const k = this.offset / this.sideThreshold, lane = this.lane.value; // a side step that counts is always shown as a whole one
    if (lane) return lane * Math.max(1, Math.min(1.2, k * lane)) * laneWidth;
    return Math.sign(k) * Math.max(0, Math.min(1, (Math.abs(k) - SIDE.quiet) / (1 - SIDE.quiet))) * laneWidth;
  }

  debugLines() {
    const f = (v) => (v == null ? '–' : v.toFixed(3));
    const b = this.base, cur = this.body;
    return [
      `JUMP    lift ${f(this.lift)} / ≥ ${f(this.jumpThreshold)}  ${this.airborne ? 'AIRBORNE' : 'ground'}`,
      `DUCK    drop ${f(this.drop)} / ≥ ${f(this.duckThreshold)}  ${this.ducking ? 'DUCKING' : 'up'}`,
      `SIDE    offset ${f(this.offset)} / ±${f(this.sideThreshold)}  lane ${this.lane.value}   centered ${this.centered}${this.tooClose ? '  TOO CLOSE' : ''}`,
      `BASE    hipY ${f(b?.hipY)}  shY ${f(b?.shY)}  torso ${f(b?.torso)}  hipX ${f(b?.hipX)}   now hipY ${f(cur?.hipY)}  hipX ${f(cur?.hipX)}`,
    ];
  }
}
