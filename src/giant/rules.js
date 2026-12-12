// The rules of the Sleeping Giant, without any drawing or sound (so they can be tested alone).
//
// sleep (walk!) → stir (a warning) → look (be a statue) → sleep …, or a sneeze that blows the
// players back when somebody moved. Nobody loses: fruit stays collected, and every sneeze
// makes the giant a little kinder. Distances are in meters along the path.
export class GiantRules {
  // d = { stirSec, lookSec, moveLimit, backMeters } by age (see giantLevel in config.js)
  constructor(C, d, random = Math.random) {
    this.C = C; this.d = d; this.random = random;
    this.pos = 0; this.goal = 0; this.speed = 0;
    this.fruits = C.fruitAt.map((k) => ({ at: k * C.pathMeters, taken: false }));
    this.time = 0; this.sneezes = 0; this.statues = 0; this.mercy = 1;
    this._to('sleep', C.firstSleepSec);
  }
  _to(phase, len) { this.phase = phase; this.t = 0; this.len = len; this.blown = false; }
  _sleepLen() { const [a, b] = this.C.sleepSec; return a + (b - a) * this.random() + Math.min(3, (this.mercy - 1) * 3); }
  get moveLimit() { return this.d.moveLimit * this.mercy; }
  get collected() { return this.fruits.filter((f) => f.taken).length; }
  // Is this the time in which moving wakes him? (After a moment to freeze.)
  get watching() { return this.phase === 'look' && this.t > this.C.graceSec; }
  // After a pause: he is asleep again, so nobody is caught while getting back into place.
  calmDown() { if (this.phase !== 'done') this._to('sleep', this.C.firstSleepSec); }

  // steps = new steps (two players: half a step each), moved = somebody moved while he is watching.
  update(dt, { steps = 0, moved = false } = {}) {
    const C = this.C, ev = [], was = this.pos;
    this.t += dt; this.time += dt;
    if (steps && (this.phase === 'sleep' || this.phase === 'stir')) this.goal = Math.min(C.pathMeters, this.goal + steps * C.stepMeters);
    const pull = this.phase === 'sneeze' ? C.blowSpeed : C.maxSpeed;
    this.pos += Math.max(-pull * dt, Math.min(pull * dt, (this.goal - this.pos) * Math.min(1, dt * 5)));
    this.speed = dt > 0 ? (this.pos - was) / dt : 0;
    if (this.phase === 'done') return ev;

    for (const f of this.fruits) if (!f.taken && this.pos >= f.at - 0.25) { f.taken = true; ev.push({ type: 'fruit', index: this.fruits.indexOf(f) }); }
    if (this.fruits.every((f) => f.taken) || this.time > C.maxSec) { this.goal = this.pos; this._to('done', 0); ev.push({ type: 'done' }); return ev; }

    if (this.phase === 'sleep' && this.t >= this.len && this.time < C.deepSleepSec) { this._to('stir', this.d.stirSec); ev.push({ type: 'stir' }); }
    else if (this.phase === 'stir' && this.t >= this.len) { this._to('look', this.d.lookSec + C.graceSec); this.goal = Math.min(this.goal, this.pos + 0.1); ev.push({ type: 'look' }); }
    else if (this.phase === 'look') {
      if (moved && this.watching) {
        this.sneezes++; this.mercy = Math.min(C.maxMercy, this.mercy * C.mercy);
        this._to('sneeze', C.sneezeSec); ev.push({ type: 'caught' });
      } else if (this.t >= this.len) { this.statues++; this._to('sleep', this._sleepLen()); ev.push({ type: 'statue' }); }
    } else if (this.phase === 'sneeze') {
      if (!this.blown && this.t >= C.blowAtSec) { this.blown = true; this.goal = Math.max(0, this.pos - this.d.backMeters / this.mercy); ev.push({ type: 'blow' }); }
      if (this.t >= this.len) { this._to('sleep', this._sleepLen()); ev.push({ type: 'sleep' }); }
    }
    return ev;
  }
}
