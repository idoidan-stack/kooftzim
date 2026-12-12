// The monster band: a monster shows a move, the players answer, and an instrument joins the song.
// No drawing or sound, so it can be tested alone. Time is counted in beats of the song.
// Only the number of moves matters; being exactly on the beat is a bonus, never a demand.

// move: which counter of Moves it is, and how many are plenty in two bars (8 beats)
export const MOVES = {
  clap: { count: 'claps', plenty: 4 }, up: { count: 'raised', plenty: 3 }, knees: { count: 'steps', plenty: 6 }, roll: { count: 'rolls', plenty: 5 },
  sway: { count: 'sways', plenty: 4 }, shake: { count: 'shakes', plenty: 8 }, jump: { count: 'jumps', plenty: 3 },
};
const BAR = 4;

export class BandRules {
  constructor(C, d, players, random = Math.random) {
    this.C = C; this.d = d; this.n = players; this.random = random; this.pos = 0; this.stars = 0; this.round = -1; this.layers = 0; this.again = 0; this.done = false; this.onBeat = 0; this.got = 0;
    this.queue = []; this.energy = Array(players).fill(0); this.given = Array(players).fill(0); this.hits = Array(players).fill(0); this.need = 0; this.won = Array(players).fill(false);
    this.moves = this._moves(); this.phase = { type: 'intro', from: 0, len: C.introBars * BAR, move: null, who: [] };
    this.total = C.introBars * BAR + C.finaleBars * BAR; for (let r = 0; r < C.rounds; r++) this.total += this._bars(r) * BAR;
  }
  // First the two easiest, then all the others, never the same one twice in a row.
  _moves() {
    const mix = (a) => a.map((v) => [this.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]), list = [...mix(['clap', 'up']), ...mix(['knees', 'roll', 'sway', 'shake', 'jump'])];
    while (list.length < this.C.rounds) { const next = mix(Object.keys(MOVES)).find((m) => !list.slice(-3).includes(m)); list.push(next); } return list;
  }
  _solo(r) { return this.n > 1 && r % 2 === 1; } // every second round: one answers the monster, and then the other one answers too
  _bars(r) { return this._solo(r) ? 5 : 3; }
  get progress() { return Math.min(1, this.pos / this.total); }
  get left() { return this.phase.from + this.phase.len - this.pos; }
  _open(r) {
    this.round = r; const move = this.moves[r], all = this.energy.map((_, i) => i), first = (r >> 1) % 2; this.best = 0;
    this.queue = [{ type: 'show', len: BAR, move, who: [] }, ...(this._solo(r) ? [first, 1 - first].map((i) => ({ type: 'copy', len: 2 * BAR, move, who: [i] })) : [{ type: 'copy', len: 2 * BAR, move, who: all }])];
  }
  _next(ev) {
    const p = this.phase, end = p.from + p.len;
    if (p.type === 'intro') this._open(0);
    else if (p.type === 'finale') { this.done = true; ev.push({ type: 'done' }); return; }
    else if (!this.queue.length) {
      const ok = this.best > 0, again = !ok && this.again < this.C.again;
      ev.push({ type: 'result', ok, again, layer: again ? null : this.layers });
      if (again) { this.again++; this.total += this._bars(this.round) * BAR; this._open(this.round); } // once more, together
      else { this.again = 0; this.layers++; if (ok) this.got++; if (this.round + 1 < this.C.rounds) this._open(this.round + 1); else this.queue = [{ type: 'finale', len: this.C.finaleBars * BAR, move: null, who: this.energy.map((_, i) => i) }]; }
    }
    this.phase = { ...this.queue.shift(), from: end }; if (this.phase.type !== 'copy') { this.hits.fill(0); this.won = this.hits.map(() => false); }
    this.need = this.phase.move ? Math.max(2, Math.round(MOVES[this.phase.move].plenty * this.d.need)) : 0; ev.push({ type: 'phase', phase: this.phase, again: this.again });
  }
  // inputs per player: what Reader.read() gave, plus energy (0…1, how busy the body is); null = nobody there.
  // late = beats that pass between the sound and the camera's answer (a slow screen makes it longer)
  update(dt, inputs, late = 0) {
    const ev = []; if (this.done) return ev; this.pos += dt * this.d.bpm / 60;
    const p = this.phase;
    if (p.type === 'copy' || (p.type === 'show' && this.pos > p.from + 2)) for (const i of p.type === 'show' ? this.queue[0].who : p.who) { // joining the monster early counts too
      const q = inputs[i], add = q?.[MOVES[p.move].count] ?? 0; if (!add || this.won[i]) continue;
      const whole = Math.floor(this.hits[i] + add) - Math.floor(this.hits[i]); this.hits[i] = Math.min(this.need, this.hits[i] + add);
      if (whole) { const off = Math.abs(((this.pos - late) % 1 + 1.5) % 1 - 0.5), beat = off < 0.22; if (beat) this.onBeat++; ev.push({ type: 'hit', who: i, beat }); }
      if (p.type === 'copy' && this.hits[i] >= this.need - 1e-6) this._got(i, ev);
    }
    if (p.type === 'copy') for (const i of p.who) if (!this.won[i] && inputs[i] && this.hits[i] >= this.need - 1e-6) this._got(i, ev); // all done while the monster was still showing
    if (p.type === 'finale') inputs.forEach((q, i) => { if (!q) return; this.energy[i] += dt * Math.min(1, q.energy ?? 0); const n = Math.min(8, Math.floor(this.energy[i] / 1.4)); if (n > this.given[i]) { this.given[i] = n; this.stars++; ev.push({ type: 'dance', who: i }); } });
    if (this.pos >= p.from + p.len) this._next(ev);
    return ev;
  }
  _got(i, ev) { this.won[i] = true; this.best++; this.stars += 3; ev.push({ type: 'got', who: i }); }
}
