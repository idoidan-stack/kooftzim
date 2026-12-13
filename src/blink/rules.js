// Who blinked first? Rounds of staring with a rest in between, and in the end the opposite:
// every blink lights up a firefly. Fed with "this eye closed now" events, so it can be tested alone.
export const FUNNY = ['spin', 'cross', 'fly', 'disguise', 'sneeze', 'puff']; // what the owl does to make people laugh

export class StareRules {
  // levels: the age settings of each player
  constructor(C, levels, random = Math.random) {
    this.C = C; this.random = random; this.n = levels.length; this.time = 0; this.stars = 0; this.round = 0; this.done = false; this.flies = 0; this.best = 0;
    this.owlBase = Math.max(...levels.map((l) => l.owl)); this.longest = Math.min(...levels.map((l) => l.longest)); // two: the younger eyes decide how long
    this.lanes = levels.map(() => ({ seen: 0, lost: 0, out: null, crowns: 0 })); this.jokes = []; this._go('find');
  }
  _go(phase) { this.phase = phase; this.t = 0; }
  get progress() { return this.phase === 'flies' ? 0.75 + Math.max(0, this.t) / this.C.flySec * 0.25 : Math.min(1, this.round / this.C.rounds) * 0.75; }
  // Is the picture needed for eyes now? Otherwise the body detection may run, for choosing by hand.
  get staring() { return this.phase === 'ready' || this.phase === 'stare' || this.phase === 'flies'; }
  // faces: is each player's face seen now; closed: whose eyes closed since the last call
  update(dt, faces, closed = []) {
    const C = this.C, ev = []; if (this.done) return ev; this.time += dt; this.t += dt;
    this.lanes.forEach((l, i) => { if (faces[i]) { l.seen += dt; l.lost = 0; } else { l.lost += dt; if (l.lost > 0.4) l.seen = 0; } });
    const gone = this.lanes.some((l) => l.lost > C.lostSec);
    if (this.phase === 'find') {
      if (this.lanes.every((l) => l.seen > C.seenSec)) { this._go('ready'); this.owlAt = this.owlBase + this.round * 1.5 + (this.random() - 0.5) * 3; this.joke = C.funnyFrom; for (const l of this.lanes) l.out = null; ev.push({ type: 'ready', round: this.round }); }
      else if (Math.floor(this.t / 9) > Math.floor((this.t - dt) / 9)) ev.push({ type: 'where', who: this.lanes.map((l, i) => (l.seen ? -1 : i)).filter((i) => i >= 0) });
    } else if (this.phase === 'ready') {
      if (gone) { this._go('find'); ev.push({ type: 'lost' }); } else if (this.t > C.readySec) { this._go('stare'); ev.push({ type: 'go' }); }
    } else if (this.phase === 'stare') this._stare(ev, gone, closed);
    else if (this.phase === 'show' && this.t > C.showSec) { this.round++; if (this.round >= C.rounds) { this._go('flies'); this.t = -C.flyIntro; ev.push({ type: 'flies' }); } else { this._go('rest'); ev.push({ type: 'rest' }); } }
    else if (this.phase === 'rest' && this.t > C.restSec) { this._go('find'); ev.push({ type: 'wake' }); }
    else if (this.phase === 'flies') {
      if (this.t > 0) for (const i of closed) if (this.flies < C.maxFlies) { this.flies++; if (this.flies % 2) this.stars++; ev.push({ type: 'light', who: i, n: this.flies }); }
      if (this.t > C.flySec || this.flies >= C.maxFlies) { this.done = true; ev.push({ type: 'done' }); }
    }
    return ev;
  }
  _stare(ev, gone, closed) {
    const C = this.C, two = this.n > 1, out = this.lanes.filter((l) => l.out != null);
    if (gone && !out.length) { this._go('find'); ev.push({ type: 'lost' }); return; } // walked away or turned around: the round starts again, nothing is lost
    if (this.t > C.grace) for (const i of closed) if (this.lanes[i].out == null) { this.lanes[i].out = this.t; ev.push({ type: 'blink', who: i, at: this.t }); }
    const now = this.lanes.filter((l) => l.out != null), first = Math.min(...now.map((l) => l.out)), end = (how, stars, winner = null) => { this.best = Math.max(this.best, Number.isFinite(first) ? Math.max(...this.lanes.map((l) => l.out ?? this.t)) : this.t); if (winner != null) this.lanes[winner].crowns++; this.stars += stars; this._go('show'); ev.push({ type: 'end', how, winner, stars, sec: this.best }); };
    if (two) {
      if (now.length === 2 && Math.abs(this.lanes[0].out - this.lanes[1].out) <= C.tie) return end('together', 6);
      if (now.length && this.t - first > C.tie) return end('winner', 5, this.lanes[0].out === first ? 1 : 0);
      if (this.t > this.longest && !now.length) return end('both', 6);
    } else {
      if (now.length) return end('owl', first > this.owlAt * 0.5 ? 2 : 1);
      if (this.t > Math.min(this.owlAt, this.longest)) return end('player', 3, 0);
    }
    if (!now.length && this.t > this.joke) { if (!this.jokes.length) this.jokes = [...FUNNY].sort(() => this.random() - 0.5); this.joke = this.t + C.funnyEvery; ev.push({ type: 'funny', kind: this.jokes.pop() }); }
  }
}
