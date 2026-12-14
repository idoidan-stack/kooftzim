// The shy friend: he shows how he feels, and the players answer. No drawing or sound here, so it can be tested alone.
//   come: ears up, he peeks → small steps in place     wait: ears down → stop and wait quietly
//   low:  he looks up → crouch, to be small            wave: he lifts a paw → wave back
//   up / sway / shake: he makes a move → copy it       mirror: now he copies the players
//   open: he opens his arms → open yours (or hug yourself)          hug: the end
// Nobody loses: a fright sends him behind the rock for a moment, and each time he needs less.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const COPY = ['up', 'sway', 'shake'];

export class ShyRules {
  // visits: how many of the shy friends these players have met already
  constructor(C, d, players, { visits = 0, random = Math.random } = {}) {
    this.C = C; this.d = d; this.n = players; this.time = 0; this.at = -1; this.phase = 'gap'; this.t = 0; this.part = 0; this.mercy = 1; this.frights = 0; this.stars = 0; this.rate = 0; this.done = false; this.trust = 0; this.near = 0;
    const waits = Math.max(2, Math.round(d.waits) - (visits ? 1 : 0)), list = [], come = () => list.push({ kind: 'come', size: 0.75 + random() * 0.5 });
    for (let i = 0; i < waits; i++) { come(); list.push({ kind: 'wait' }); if (i === 0) { come(); list.push({ kind: 'low' }); } }
    come(); for (const kind of ['wave', ...COPY, 'mirror', 'open', 'hug']) list.push({ kind });
    this.list = list; this.comes = list.filter((q) => q.kind === 'come').length; this.came = 0;
  }
  get kind() { return this.list[this.at]?.kind ?? ''; }
  get progress() { return clamp((Math.max(0, this.at) + (this.phase === 'do' ? this.part : 0)) / (this.list.length - 1), 0, 1); }
  // how far out he dares to be: 0 behind the rock, 1 half of him, 2 in front of it
  get out() { const i = (k) => this.list.findIndex((q) => q.kind === k); return this.at > i('wave') || (this.at === i('wave') && this.phase !== 'gap') ? 2 : this.at > i('low') ? 1 : 0; }
  _next(ev) { this.at++; this.phase = 'tell'; this.t = this.part = 0; this.rate = 0; ev.push({ type: 'sign', kind: this.kind }); }
  _fright(ev, why) { this.phase = 'hide'; this.t = 0; this.frights++; this.mercy *= this.C.mercy; ev.push({ type: 'fright', why }); }
  // inputs: for each player { steps, moved, low, wave, raised, sways, shakes, hug }, or null when away
  update(dt, inputs) {
    const ev = [], C = this.C, d = this.d, on = inputs.filter(Boolean), k = this.kind; if (this.done) return ev;
    this.time += dt; this.t += dt;
    if (this.phase === 'gap') { if (this.t > (this.at < 0 ? 0 : C.gapSec)) this._next(ev); return ev; }
    if (this.phase === 'hide') { if (this.t > C.hideSec) { this.phase = 'tell'; this.t = this.part = this.rate = 0; ev.push({ type: 'sign', kind: k, again: true }); } return ev; }
    if (this.phase === 'tell') { if (this.t > (k === 'wait' ? d.warnSec : 0.35)) { this.phase = 'do'; this.t = 0; ev.push({ type: 'do', kind: k }); } return ev; }
    if (k === 'hug') { this.part = clamp(this.t / C.hugSec, 0, 1); if (this.part >= 1) { this.done = true; ev.push({ type: 'done' }); } return ev; }
    if (k === 'mirror') this.part = this.t / C.mirrorSec;
    else if (k === 'wait') {
      if (on.some((q) => q.moved)) { this._fright(ev, 'moved'); return ev; }
      if (on.length) this.part += dt / (d.calmSec * this.mercy);
    } else {
      const all = (f) => on.length > 0 && on.every(f), sum = (f) => on.reduce((a, q) => a + f(q), 0) / Math.max(1, on.length);
      if (k === 'come') {
        const n = sum((q) => q.steps); const need = d.steps * this.list[this.at].size; this.rate += n / 0.8 - this.rate * Math.min(1, dt / 0.8); this.part = Math.min(this.part + n / need, Math.max(this.part, (this.t * 2.2 + 0.4) / need)); // hurrying does not help
        if (n) ev.push({ type: 'step' });
        if (this.rate > d.fast / this.mercy) { this._fright(ev, 'fast'); return ev; }
      } else if (k === 'low') this.part = clamp(this.part + (all((q) => q.low) ? dt / d.lowSec : -dt * 0.15), 0, 1);
      else if (k === 'wave') this.part = clamp(this.part + (all((q) => q.wave) ? dt / 1.1 : -dt * 0.1), 0, 1);
      else if (k === 'open') this.part = clamp(this.part + (all((q) => q.hug) ? dt / 0.7 : -dt * 0.3), 0, 1);
      else this.part += k === 'up' ? sum((q) => q.raised) * 0.5 : k === 'sway' ? sum((q) => q.sways) / 4 : sum((q) => q.shakes) / 8;
      if (this.t > C.helpSec) { this.part += dt / 2.5; this.helped = true; } // he is patient, but not for ever
    }
    if (k === 'come') this.near = Math.max(this.near, (this.came + clamp(this.part, 0, 1)) / this.comes); // nobody is sent back
    if (this.part >= 1) {
      this.part = 1; if (k === 'come') this.came++; const self = !!this.helped; this.helped = false; if (!self) this.stars += k === 'wait' ? 3 : 2; this.trust = this.progress; ev.push({ type: 'good', kind: k, self });
      if (k === 'open') this._next(ev); else { this.phase = 'gap'; this.t = 0; }
    }
    return ev;
  }
}
