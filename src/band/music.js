// The band's own song, played live: eight layers, one joins after every round.
// The game tells it where in the song we are (in beats), so a paused game is silent by itself.
import { synth } from '../audio.js';

// 8 bars: chord notes and bass root
const PROG = [[[65, 69, 72], 41], [[62, 65, 69], 38], [[62, 65, 70], 34], [[60, 64, 67], 36], [[65, 69, 72], 41], [[64, 69, 72], 33], [[62, 65, 70], 34], [[60, 64, 70], 36]];
const TUNE = [
  [77, null, 77, 79, 81, null, 77, null], [74, null, 77, null, 74, 72, 69, null], [70, 74, 77, null, 74, null, 70, null], [72, null, 76, null, 79, null, null, null],
  [81, null, 81, 82, 84, null, 81, null], [76, null, 81, null, 76, 74, 72, null], [74, 77, 82, null, 81, 79, 77, null], [79, null, 76, null, 72, null, null, null],
];
const BASS = { 0: 0, 3: 0, 6: 12, 8: 0, 11: 7, 14: 12 };
export const LAYERS = ['drum', 'bass', 'chords', 'tune', 'hat', 'clap', 'bells', 'second']; // in the order they join
const { tone, noise, hz } = synth;

const PLAY = { // (16th in the bar, bar, time, seconds per 16th, where to)
  drum(st, bar, at, out) { if (st % 8 === 0 || (bar % 2 && st === 10)) tone({ freq: 150, to: 44, dur: 0.17, vol: 0.8, at, out }); if (bar % 4 === 3 && st >= 12) tone({ freq: 210 - (st - 12) * 25, to: 90, dur: 0.12, vol: 0.4, at, out }); },
  bass(st, bar, at, out, s) { if (BASS[st] != null) { const n = PROG[bar][1] + BASS[st]; tone({ freq: hz(n), dur: s * 2, type: 'triangle', vol: 0.5, at, out }); tone({ freq: hz(n + 12), dur: s * 1.4, type: 'square', vol: 0.035, at, out }); } },
  chords(st, bar, at, out, s) { if (st % 4 === 2) for (const n of PROG[bar][0]) tone({ freq: hz(n), dur: s * 1.5, type: 'square', vol: 0.035, at, out }); },
  tune(st, bar, at, out, s) { const n = st % 2 ? null : TUNE[bar][st / 2]; if (n != null) tone({ freq: hz(n), dur: s * 2.2, type: 'square', vol: 0.085, at, out }); },
  hat(st, bar, at, out) { if (st % 2 === 0) noise({ dur: st % 4 === 2 ? 0.07 : 0.03, vol: st % 4 === 2 ? 0.16 : 0.08, freq: 8000, type: 'highpass', at, out }); },
  clap(st, bar, at, out) { if (st === 4 || st === 12) for (const d of [0, 0.013]) noise({ dur: 0.09, vol: 0.32, freq: 1600, type: 'bandpass', at: at + d, out }); },
  bells(st, bar, at, out) { if (st % 2 === 0) tone({ freq: hz(PROG[bar][0][[0, 1, 2, 1][(st / 2) % 4]] + 12), dur: 0.28, vol: 0.065, at, out }); },
  second(st, bar, at, out, s) { const n = st % 4 ? null : TUNE[bar][st / 2]; if (n != null) { const c = PROG[bar][0], low = c.map((q) => [q, q - 12, q + 12]).flat().filter((q) => q < n - 2).sort((a, b) => b - a)[0] ?? n - 12; tone({ freq: hz(low), dur: s * 3.4, type: 'triangle', vol: 0.12, at, out }); } },
};

export class BandMusic {
  constructor() { this.layers = new Set(); this.step = null; this.off = null; this.bus = null; }
  stop() { this.step = this.off = null; this.layers.clear(); this.click = false; }
  // pos = beats since the start. count = only the wooden "one, two, three, four".
  tick(pos, bpm, { quiet = false, count = false } = {}) {
    const now = synth.now(); if (now == null) { this.step = null; return; }
    if (!this.bus) this.bus = synth.bus(); this.bus.gain.setTargetAtTime(quiet ? 0.45 : 0.95, now, 0.1);
    const sec = 60 / bpm / 4, here = now - pos * 4 * sec; // the game's clock and the sound's clock drift a little
    if (this.off == null || Math.abs(here - this.off) > 0.12) { this.off = here; this.step = Math.ceil(pos * 4); } else this.off += (here - this.off) * 0.05;
    for (let n = 0; n < 16 && this.off + this.step * sec < now + 0.2; n++, this.step++) {
      const at = this.off + this.step * sec, st = this.step % 16, bar = Math.floor(this.step / 16) % 8; if (at < now - 0.03) continue; const t = Math.max(now, at);
      if (st % 4 === 0 && (count || !this.layers.size)) tone({ freq: st ? 880 : 1175, dur: 0.06, type: 'triangle', vol: 0.22, at: t, out: this.bus });
      for (const l of this.layers) PLAY[l](st, bar, t, this.bus, sec);
    }
  }
  // the last big chord
  finish() { const now = synth.now(); if (now == null || !this.bus) return; [41, 53, 65, 69, 72, 77, 81].forEach((n, i) => tone({ freq: hz(n), dur: 2.4, type: i < 2 ? 'triangle' : 'square', vol: i < 2 ? 0.4 : 0.045, at: now + 0.02 + i * 0.03, out: this.bus })); noise({ dur: 1.4, vol: 0.25, freq: 5000, type: 'highpass', at: now, out: this.bus }); }
}
