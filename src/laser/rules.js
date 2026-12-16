// Laser thieves: rooms of red beams that come toward the players, a safe that opens with a secret
// pose at the end of each room, and the diamond at the end. Pure: the screens feed what the camera
// sees (through BodyFrame), the museum shows what the rules say. Touching a beam costs time,
// never the game.

// ---- the body as the game sees it: points in "heights" (H = the standing height), X to the
// right of the screen from the player's own middle, Y up from the floor.
const SEG = [['top', 'neck'], [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
const NEEDED = [11, 12, 23, 24];
export class BodyFrame {
  constructor() { this.torso = 0; this.floor = null; this.hip = null; this.ratio = 3.3; } // ratio: standing height / torso, learned while standing (children have bigger heads)
  // lm: 33 × [x, y, z, seen] of the camera picture; aspect = its width / height; mid = where the
  // player's middle is in the picture (0..1). → { p: points, segs, feet } or null
  read(lm, aspect, mid, dt, learn = false) {
    if (!lm) return null; const v = (i) => lm[i * 4 + 3], X = (i) => lm[i * 4] * aspect, Y = (i) => lm[i * 4 + 1];
    if (NEEDED.some((i) => v(i) < 0.4)) return null;
    const sx = (X(11) + X(12)) / 2, sy = (Y(11) + Y(12)) / 2, hx = (X(23) + X(24)) / 2, hy = (Y(23) + Y(24)) / 2, torso = Math.hypot(sx - hx, sy - hy);
    if (!this.torso) this.torso = torso; else this.torso += (torso - this.torso) * Math.min(1, dt * (torso > this.torso ? 3 : 0.15)); // bending forward looks shorter for a moment
    const H = this.torso * this.ratio, feet = v(27) > 0.35 && v(28) > 0.35;
    this.hip = this.hip == null ? hy : this.hip + (hy - this.hip) * Math.min(1, dt * 0.5);
    const low = feet ? Math.max(Y(27), Y(28)) : null; // the foot that stands
    if (low != null) { if (this.floor == null) this.floor = low; else this.floor += (low - this.floor) * Math.min(1, dt * (low > this.floor ? 4 : 0.35)); }
    const floor = this.floor ?? hy + H * 0.5, at = (x, y) => [(mid * aspect - x) / H, (floor - y) / H];
    const p = {}; for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) if (v(i) > 0.35) p[i] = at(X(i), Y(i));
    if (!feet) { const lift = (this.hip - hy) / H; for (const i of [27, 28]) if (p[i]) p[i][1] = Math.max(0, lift); } // the feet are not seen: a jump is the hips going up
    const nx = X(0), ny = Y(0), up = v(0) > 0.4 ? 0.55 * (sy - ny) : 0.33 * torso; p.top = at(v(0) > 0.4 ? nx : sx, (v(0) > 0.4 ? ny : sy - torso * 0.45) - up); p.neck = at(sx, sy);
    if (learn && feet && v(0) > 0.4) { const r = (Math.max(Y(27), Y(28)) - (ny - up)) / torso; if (r > 2.4 && r < 4) this.ratio += (r - this.ratio) * Math.min(1, dt * 1.5); }
    const segs = SEG.filter(([a, b]) => p[a] && p[b]).map(([a, b]) => [p[a][0], p[a][1], p[b][0], p[b][1]]);
    return { p, segs, feet, H };
  }
}
// do two segments cross?
export function cross([ax, ay, bx, by], [cx, cy, dx, dy]) {
  const d1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), d2 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
  const d3 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx), d4 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
  return d1 * d2 < 0 && d3 * d4 < 0;
}
export const touches = (body, beams) => { let n = 0; for (const b of beams) for (const s of body.segs) if (cross(s, b)) { n++; break; } return n; };

// ---- the beams: what each kind of wall is made of (in heights), at time t (seconds before or after it passes)
export const KINDS = { low: '⬆️', high: '⬇️', side: '↔️', pole: '↔️', sweep: '↕️', lowSide: '⬆️', highPole: '⬇️' };
const W = 1.7; // how far the beams reach to each side
export function beams(w, d, t = 0) {
  const L = [], line = (y) => L.push([-W, y, W, y]);
  const side = (dir) => { const e = -d.side * dir; for (let y = 0.1; y < 1.2; y += 0.15) L.push([e, y, W * dir, y]); L.push([e, 0, e, 1.2]); };
  const pole = (dir) => L.push([-0.12 * dir, 1.3, 0.12 * dir, -0.05]);
  if (w.kind === 'low' || w.kind === 'lowSide') line(d.low);
  if (w.kind === 'high' || w.kind === 'highPole') line(d.high);
  if (w.kind === 'side' || w.kind === 'lowSide') side(w.dir);
  if (w.kind === 'pole' || w.kind === 'highPole') pole(w.dir);
  if (w.kind === 'sweep') { const c = (d.low + d.high) / 2, a = (d.high - d.low) / 2; line(c + a * (w.up ? 1 : -1) * Math.cos(Math.PI * 2 * t / 2.6)); }
  return L;
}
// what to do with a wall, as the robot and the tests do it: { jump, duck, step (-1 / 1 / 0) }
export function answer(w) {
  const k = w.kind, step = k === 'side' || k === 'lowSide' ? -w.dir : k === 'pole' || k === 'highPole' ? w.dir : 0;
  return { jump: k === 'low' || k === 'lowSide' || (k === 'sweep' && !w.up), duck: k === 'high' || k === 'highPole' || (k === 'sweep' && w.up), step };
}

// ---- the secret poses that open the safes
export const POSES = ['handsUp', 'tee', 'star', 'oneHandUp'];
export const POSE_ICON = { handsUp: '🙌', tee: '✈️', star: '⭐', oneHandUp: '☝️' };
export function poseOf(body, pose, easy = 0) {
  const p = body?.p; if (!p?.[15] || !p?.[16] || !p[11] || !p[12]) return false;
  const top = p.top[1], sh = (p[11][1] + p[12][1]) / 2, w = [p[15], p[16]], s = [p[11], p[12]], k = 1 - easy * 0.5;
  const up = (q) => q[1] > (easy ? sh + 0.12 : top - 0.03), out = (q, j) => Math.abs(q[0] - s[j][0]) > 0.22 * k && Math.abs(q[1] - sh) < 0.14 / k, low = (q) => q[1] < sh;
  if (pose === 'handsUp') return up(w[0]) && up(w[1]);
  if (pose === 'tee') return out(w[0], 0) && out(w[1], 1);
  if (pose === 'star') return w.every((q, j) => q[1] > sh - 0.04 && Math.abs(q[0] - s[j][0]) > 0.16 * k) && (!p[27] || !p[28] || Math.abs(p[27][0] - p[28][0]) > 0.17 * k);
  if (pose === 'oneHandUp') return (up(w[0]) && low(w[1])) || (up(w[1]) && low(w[0]));
  return false;
}

export class LaserRules {
  // C = LASER, d = byAges(LASER_AGES, ...), n = 1 or 2 players
  constructor(C, d, n) {
    this.C = C; this.d = d; this.n = n; this.rooms = Math.round(d.rooms); this.room = -1; this.phase = 'intro'; this.t = 0; this.clock = 0;
    this.stars = 0; this.penalty = 0; this.passed = 0; this.touched = 0; this.taught = new Set(); this.walls = []; this.hold = 0; this.helped = 0;
    this.ring = Array.from({ length: n }, () => []); this.clip = null; this.done = false; this.events = [];
  }
  get time() { return this.clock + this.penalty; }
  get pose() { return POSES[this.room % POSES.length]; }
  get progress() { return Math.min(1, (Math.max(0, this.room) + (this.phase === 'vault' ? 0.9 : this.phase === 'room' && this.walls.length ? 0.85 * Math.min(1, this.t / this.walls[this.walls.length - 1].at) : 0)) / this.rooms); }
  // the kinds that may come in a room
  _kinds(r) {
    const d = this.d, k = ['low', 'high']; if (r >= 1) k.push('side', 'pole'); if (r >= 2 && d.sweep) k.push('sweep'); if (r >= 3 && d.combo) k.push('lowSide', 'highPole');
    return k;
  }
  _room() {
    this.room++; this.t = 0; this.phase = 'room'; this.walls = []; const d = this.d, kinds = this._kinds(this.room), n = Math.round(d.walls) + (this.room ? 1 : 0); let at = 2.2, last = [];
    for (let i = 0; i < n; i++) {
      const fresh = kinds.filter((k) => !this.taught.has(k) && !this.walls.some((w) => w.kind === k)), pool = kinds.filter((k) => !(last[0] === k && last[1] === k));
      const kind = fresh.length && (i % 2 === 0 || !pool.length) ? fresh[0] : pool[(Math.random() * pool.length) | 0], teach = !this.taught.has(kind) && !this.walls.some((w) => w.kind === kind), lead = d.lead * (teach ? 1.45 : 1);
      at += Math.max(lead * 0.55, (i ? d.gap : 0)) + (teach ? this.C.teachSec : 0);
      this.walls.push({ kind, dir: Math.random() < 0.5 ? -1 : 1, up: Math.random() < 0.5, at: at + (i ? 0 : lead), lead, teach, best: Array(this.n).fill(Infinity), seen: false, over: false });
      if (!i) at += lead; last = [kind, last[0]];
    }
    this.events.push({ type: 'room', room: this.room });
  }
  // inputs[i] = { body (from BodyFrame), lm, world } or null → events
  update(dt, inputs) {
    this.events = []; if (this.done) return this.events;
    this.t += dt; const C = this.C, d = this.d, now = this.t;
    if (this.phase !== 'intro' && this.phase !== 'escape') this.clock += dt;
    inputs.forEach((q, i) => { const r = this.ring[i]; if (q?.lm) { { const h = q.body?.p; r.push({ t: this.clock, hx: h?.[23] && h?.[24] ? (h[23][0] + h[24][0]) / 2 : 0, lm: Float32Array.from(q.lm), world: q.world ? Float32Array.from(q.world) : null }); } while (r.length && r[0].t < this.clock - 2.6) r.shift(); } });
    if (this.phase === 'intro') { if (now >= C.introSec) this._room(); return this.events; }
    if (this.phase === 'room') {
      for (const w of this.walls) {
        if (w.over) continue;
        if (!w.seen && now >= w.at - w.lead) { w.seen = true; this.events.push({ type: 'coming', wall: w, teach: w.teach }); if (w.teach) this.taught.add(w.kind); }
        const from = w.at - d.tol + C.lag, to = w.at + d.tol + C.lag;
        if (now >= from && now <= to) inputs.forEach((q, i) => { if (q?.body) w.best[i] = Math.min(w.best[i], touches(q.body, beams(w, d, now - C.lag - w.at))); });
        if (now > to) {
          w.over = true;
          w.best.forEach((b, i) => {
            if (!inputs[i] && b === Infinity) return; // not there: nothing happens to anyone
            if (b === 0 || b === Infinity) { const s = w.kind.length > 5 ? 3 : w.kind === 'sweep' ? 2 : 1; this.stars += s; this.passed++; this.events.push({ type: 'pass', who: i, wall: w, stars: s }); this._keep(i, w); }
            else { this.touched++; this.penalty += C.penalty; this.events.push({ type: 'touch', who: i, wall: w }); }
          });
        }
      }
      if (this.walls.every((w) => w.over) && now > this.walls[this.walls.length - 1].at + C.afterSec) { this.phase = 'vault'; this.t = 0; this.hold = 0; this.events.push({ type: 'vault', pose: this.pose, room: this.room }); }
      return this.events;
    }
    if (this.phase === 'vault') {
      const easy = now > C.vaultHelp ? 1 : 0, on = inputs.filter(Boolean), all = on.length > 0 && on.every((q) => poseOf(q.body, this.pose, easy));
      this.hold = all ? this.hold + dt : Math.max(0, this.hold - dt * 2);
      if (easy && !this.easy) this.events.push({ type: 'help' }); this.easy = easy;
      if (this.hold >= C.holdSec || now > C.vaultHelp * 2 || (!on.length && now > C.vaultHelp)) {
        const helped = this.hold < C.holdSec; if (!helped) this.stars += 3; else this.helped++;
        this.events.push({ type: 'open', room: this.room, helped }); this.easy = 0;
        if (this.room + 1 >= this.rooms) { this.phase = 'escape'; this.t = 0; this.events.push({ type: 'diamond' }); } else this._room();
      }
      return this.events;
    }
    if (this.phase === 'escape' && now >= C.escapeSec) { this.done = true; this.events.push({ type: 'done' }); }
    return this.events;
  }
  // the best pass so far, kept for the slow replay at the end (body points only)
  _keep(i, w) {
    const score = w.kind.length > 5 ? 4 : w.kind === 'sweep' ? 3 : w.kind === 'side' || w.kind === 'pole' ? 2 : 1, at = this.clock;
    if (this.clip && this.clip.score > score) return;
    this.clip = { score, wall: { ...w, best: null }, who: i, from: at - (this.C.lag + this.d.tol) - 1.0, frames: this.ring[i].filter((f) => f.t >= at - 2.4).map((f) => ({ ...f })), hitAt: at - this.d.tol };
  }
  forget() { this.ring = this.ring.map(() => []); this.clip = null; }
}
