// What the Sleeping Giant game measures: steps in place, and standing like a statue.
// Distances are in torso lengths, so it works for every height and every distance.
const VIS = 0.5;
const v = (lm, i) => lm[i * 4 + 3], x = (lm, i) => lm[i * 4], y = (lm, i) => lm[i * 4 + 1];
const torsoOf = (lm) => Math.max(0.03, (y(lm, 23) + y(lm, 24) - y(lm, 11) - y(lm, 12)) / 2);

// Counts steps in place, also small and lazy ones: the heels only have to leave the floor a
// little. Compares the height of the two legs (feet and knees together) and counts every time
// the difference turns around by more than `need`. No middle point is needed, so it doesn't
// matter that one foot stands closer to the camera, or that only one leg really works.
const LEGS = [[27, 28, 1], [25, 26, 1.4]]; // feet, knees (a knee moves less in the picture)
export class Steps {
  constructor() { this.reset(); }
  reset() { this.d = [null, null]; this.top = 0; this.dir = 0; this.t = 0; this.lastAt = -1e9; this.seen = false; }
  // need: how far a leg must move (torso lengths). Returns the number of new steps (0 or 1).
  push(lm, t, need) {
    const size = lm ? torsoOf(lm) : 1, dt = t - this.t; this.t = t;
    if (dt > 700) this.d = [null, null];
    let sum = 0, n = 0, fresh = false;
    LEGS.forEach(([a, b, k], i) => {
      if (!lm || v(lm, a) < 0.4 || v(lm, b) < 0.4) { this.d[i] = null; return; }
      const raw = ((y(lm, b) - y(lm, a)) / size) * k;
      if (this.d[i] == null) { this.d[i] = raw; fresh = true; }
      this.d[i] += (raw - this.d[i]) * (1 - Math.exp(-Math.max(dt, 1) / 45)); // takes out the trembling of the camera
      sum += this.d[i]; n++;
    });
    this.seen = n > 0;
    if (!n) return 0;
    const d = sum / n;
    if (fresh || n !== this.n) { this.n = n; this.top = d; this.dir = 0; return 0; }
    // follow the swing to its end; coming back by `need` is the next step
    if (this.dir > 0 && d > this.top) this.top = d; else if (this.dir < 0 && d < this.top) this.top = d;
    const back = d - this.top, side = this.dir === 0 ? (Math.abs(back) > need ? Math.sign(back) : 0) : back * -this.dir > need ? -this.dir : 0;
    if (!side || t - this.lastAt < 150) return 0;
    this.dir = side; this.top = d; this.lastAt = t;
    return 1;
  }
}

// Is the player a statue? Remembers how they stood, and measures how far any part went from it.
// Legs weigh more: a whole step lifts a knee only a little in the picture.
const PARTS = [[0, 0, 1], [11, 12, 1], [23, 24, 1], [15, 15, 1], [16, 16, 1], [25, 25, 1.8], [26, 26, 1.8], [27, 27, 1.8], [28, 28, 1.8]];
export class Statue {
  constructor() { this.start(); }
  start() { this.ref = null; this.n = 0; this.now = null; this.off = 0; this.doubt = 0; this.overs = 0; this.t = 0; }
  // → true when the player clearly moved: further than `limit`, and not just for one noisy picture.
  push(lm, aspect, t, limit) {
    if (!lm) { this.doubt = 0; this.overs = 0; return false; }
    if (!this.ref) this.size = torsoOf(lm);
    const p = PARTS.map(([a, b]) => [((x(lm, a) + x(lm, b)) / 2) * aspect / this.size, (y(lm, a) + y(lm, b)) / 2 / this.size, Math.min(v(lm, a), v(lm, b)) > VIS]);
    const dt = this.t ? t - this.t : 0; this.t = t;
    if (!this.ref) { this.ref = p; this.now = p.map((q) => [...q]); this.n = 1; return false; }
    this.n++;
    let off = 0;
    p.forEach((q, i) => {
      const r = this.ref[i], c = this.now[i];
      if (!q[2]) return;
      if (!r[2] || !c[2]) { this.ref[i] = [...q]; this.now[i] = [...q]; return; } // this part was hidden until now
      for (const k of [0, 1]) {
        c[k] += (q[k] - c[k]) * 0.6;
        // the memory is an average of the first pictures, and then follows very slowly (swaying is fine)
        r[k] += (c[k] - r[k]) * (this.n <= 3 ? 1 / this.n : Math.min(1, dt / 5000));
      }
      off = Math.max(off, Math.hypot(c[0] - r[0], c[1] - r[1]) * PARTS[i][2]);
    });
    this.off = off;
    // Doubt grows while he sees movement and fades slowly, so steps (there and back) add up too.
    if (off <= limit) { this.doubt = Math.max(0, this.doubt - dt * 0.4); if (!this.doubt) this.overs = 0; return false; }
    this.doubt += Math.min(dt, 130); this.overs++;
    return this.overs >= 2 && this.doubt >= 170;
  }
}
