// Sound effects synthesized with WebAudio (no files, works offline) and Hebrew speech
// through the browser's text-to-speech (prefers a local Windows voice such as "Asaf").
import { L } from './i18n.js';
import { AUDIO } from './config.js';

let ctx = null, fxBus = null, musicBus = null;
let soundOn = true, musicOn = true;
function ac() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    fxBus = ctx.createGain(); fxBus.gain.value = soundOn ? 1 : 0; fxBus.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(ctx.destination);
  }
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
  return ctx;
}
// A game left open in another tab or a minimized window is silent, and sounds again on return.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { ctx?.suspend(); window.speechSynthesis?.cancel(); } else ctx?.resume();
});

export function setSoundEnabled(on) {
  soundOn = on;
  if (fxBus) fxBus.gain.value = on ? 1 : 0;
  if (!on && 'speechSynthesis' in window) speechSynthesis.cancel();
}

// at: absolute AudioContext time (music scheduling); otherwise now + delay.
function tone({ freq = 440, to = null, dur = 0.15, type = 'sine', vol = 0.25, delay = 0, at = null, out = null, attack = 0.01 }) {
  const a = ac(), t0 = at ?? a.currentTime + delay;
  const osc = a.createOscillator(), g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(out ?? fxBus);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise({ dur = 0.25, vol = 0.3, freq = 800, type = 'lowpass', at = null, out = null }) {
  const a = ac(), t0 = at ?? a.currentTime;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = a.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(out ?? fxBus);
  src.start(t0);
}

// Filtered noise sweeping up in pitch: the sound of air rushing past.
function whoosh(dur, f0, f1, vol) {
  const a = ac(), t0 = a.currentTime;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / d.length);
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
  f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  const g = a.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(fxBus);
  src.start(t0);
}

export const sfx = {
  unlock() { ac(); },
  hover() { tone({ freq: 520, dur: 0.05, type: 'triangle', vol: 0.1 }); },
  fill() { tone({ freq: 440, to: 660, dur: 0.16, type: 'triangle', vol: 0.07 }); },
  press() { tone({ freq: 620, to: 1240, dur: 0.14, type: 'triangle', vol: 0.25 }); },
  tick() { tone({ freq: 660, dur: 0.12, type: 'square', vol: 0.12 }); },
  go() { tone({ freq: 880, to: 1320, dur: 0.35, type: 'square', vol: 0.15 }); },
  jumpCue() { tone({ freq: 520, to: 780, dur: 0.18, type: 'triangle', vol: 0.18 }); },
  cue(kind) {
    if (kind === 'duck') tone({ freq: 780, to: 420, dur: 0.22, type: 'triangle', vol: 0.18 });
    else if (kind === 'side') { tone({ freq: 600, to: 900, dur: 0.12, type: 'triangle', vol: 0.15 }); tone({ freq: 600, to: 900, dur: 0.12, type: 'triangle', vol: 0.15, delay: 0.14 }); }
    else if (kind === 'pose') [523, 659, 784].forEach((f, i) => tone({ freq: f, dur: 0.12, type: 'sine', vol: 0.18, delay: i * 0.09 }));
    else this.jumpCue();
  },
  cleared() { // happy little arpeggio
    [784, 988, 1175].forEach((f, i) => tone({ freq: f, dur: 0.14, type: 'triangle', vol: 0.2, delay: i * 0.07 }));
  },
  hit() { // soft "bonk" — no harsh sounds for little kids
    tone({ freq: 220, to: 90, dur: 0.3, type: 'sine', vol: 0.4 });
    noise({ dur: 0.18, vol: 0.25, freq: 600 });
  },
  jump() { // springy "boing-whoosh" on take-off
    tone({ freq: 300, to: 900, dur: 0.28, type: 'sine', vol: 0.22 });
    whoosh(0.35, 400, 2400, 0.12);
  },
  land() { // soft thud
    tone({ freq: 140, to: 70, dur: 0.16, type: 'sine', vol: 0.3 });
    noise({ dur: 0.1, vol: 0.12, freq: 350 });
  },
  pause() { tone({ freq: 660, to: 330, dur: 0.25, type: 'triangle', vol: 0.18 }); },
  now() { // "do it now!" whistle
    tone({ freq: 1400, to: 2200, dur: 0.12, type: 'square', vol: 0.14 });
    tone({ freq: 2200, dur: 0.1, type: 'square', vol: 0.1, delay: 0.12 });
  },
  milestone() { [660, 880, 1320].forEach((f, i) => tone({ freq: f, dur: 0.16, type: 'square', vol: 0.1, delay: i * 0.09 })); },
  oops() { tone({ freq: 440, to: 330, dur: 0.2, type: 'triangle', vol: 0.15 }); },
  timeWarn() { tone({ freq: 990, dur: 0.08, type: 'square', vol: 0.1 }); },
  fanfare() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 0.18, type: 'triangle', vol: 0.2, delay: i * 0.12 }));
  },
  // the Magic Garden: soft bells, a warm bloom, and air moving with the breath
  calm(i) { const f = [392, 440, 523, 587, 659, 784][Math.min(5, i)]; tone({ freq: f, dur: 1.6, vol: 0.14, attack: 0.03 }); tone({ freq: f * 2, dur: 1.1, vol: 0.04, attack: 0.03 }); },
  bloom() { [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 1.8, vol: 0.11, delay: i * 0.16, attack: 0.04 })); },
  breath(inhale, sec) { whoosh(sec, inhale ? 260 : 620, inhale ? 620 : 240, 0.07); },
  // the Sleeping Giant: a deep snore, a surprised grunt, eyes popping open, and a huge sneeze
  snore() { whoosh(1.7, 90, 190, 0.5); tone({ freq: 62, to: 84, dur: 1.6, type: 'triangle', vol: 0.16, attack: 0.5 }); setTimeout(() => whoosh(1.5, 420, 170, 0.1), 2000); },
  stir() { tone({ freq: 110, to: 170, dur: 0.35, type: 'triangle', vol: 0.4, attack: 0.05 }); tone({ freq: 130, to: 95, dur: 0.4, type: 'triangle', vol: 0.35, delay: 0.4, attack: 0.05 }); },
  eyes() { tone({ freq: 500, to: 1100, dur: 0.12, vol: 0.2 }); tone({ freq: 620, to: 1300, dur: 0.12, vol: 0.2, delay: 0.1 }); },
  sneeze(after) {
    [0, 0.45].forEach((d, i) => tone({ freq: 190 + i * 60, to: 290 + i * 90, dur: 0.32, type: 'triangle', vol: 0.3, delay: d, attack: 0.08 })); // ah … ah …
    setTimeout(() => { noise({ dur: 0.35, vol: 0.5, freq: 2600, type: 'bandpass' }); tone({ freq: 420, to: 110, dur: 0.35, type: 'sawtooth', vol: 0.14 }); whoosh(1.5, 1500, 300, 0.45); }, after * 1000);
  },
  step(left) { tone({ freq: left ? 150 : 175, to: 85, dur: 0.1, vol: 0.2 }); noise({ dur: 0.05, vol: 0.07, freq: 900 }); },
  fruit() { [784, 988, 1319, 1568].forEach((f, i) => tone({ freq: f, dur: 0.5, vol: 0.14, delay: i * 0.08, attack: 0.02 })); },
  // Moon Guards: bubbles that climb a scale, a falling meteor, a bounce, a sword of light, a yawn
  bubble(n) { const f = [523, 587, 659, 784, 880, 1047, 1175, 1319][(n - 1) % 8]; tone({ freq: f, to: f * 1.5, dur: 0.14, vol: 0.2 }); tone({ freq: f * 2, dur: 0.35, vol: 0.06, delay: 0.05 }); },
  fall(sec, big) { tone({ freq: big ? 700 : 1100, to: big ? 180 : 330, dur: sec, vol: big ? 0.09 : 0.05, attack: 0.3 }); },
  boing(big) { tone({ freq: 180, to: 620, dur: 0.28, type: 'triangle', vol: 0.32 }); tone({ freq: 880, dur: 0.3, vol: 0.12, delay: 0.1 }); if (big) this.fanfare(); },
  slash() { whoosh(0.28, 900, 4200, 0.4); [1319, 1760].forEach((f, i) => tone({ freq: f, dur: 0.4, vol: 0.09, delay: 0.06 + i * 0.06 })); },
  yawn() { tone({ freq: 260, to: 420, dur: 0.55, vol: 0.16, attack: 0.2 }); tone({ freq: 420, to: 190, dur: 0.9, vol: 0.16, delay: 0.5, attack: 0.1 }); },
  // Wings: a beat of the wings, a star, a ring
  flap() { whoosh(0.32, 500, 170, 0.3); },
  star(n) { const f = [784, 880, 988, 1175, 1319, 1568][n % 6]; tone({ freq: f, dur: 0.16, vol: 0.11 }); },
  ring() { [659, 988, 1319].forEach((f, i) => tone({ freq: f, dur: 0.5, type: 'triangle', vol: 0.14, delay: i * 0.06 })); whoosh(0.5, 500, 2400, 0.14); },
  // the Crazy Kitchen: something falls in the pot, the spoon, the salt, and the dragon
  plop(n) { const f = [392, 440, 494, 587, 659, 784][n % 6]; tone({ freq: f * 1.6, to: f * 0.7, dur: 0.13, vol: 0.28 }); tone({ freq: f, to: f * 2, dur: 0.12, vol: 0.16, delay: 0.1 }); },
  splash() { whoosh(0.4, 300, 900, 0.16); tone({ freq: 240, to: 420, dur: 0.16, vol: 0.14 }); },
  rattle() { for (let i = 0; i < 3; i++) setTimeout(() => noise({ dur: 0.05, vol: 0.2, freq: 6500, type: 'highpass' }), i * 70); },
  slurp() { [0, 0.7].forEach((d) => setTimeout(() => { whoosh(0.5, 500, 2600, 0.22); tone({ freq: 180, to: 330, dur: 0.4, type: 'triangle', vol: 0.12 }); }, d * 1000)); },
  dragon(mood) {
    if (mood === 'fire') { whoosh(1.8, 250, 900, 0.5); noise({ dur: 1.2, vol: 0.25, freq: 500 }); tone({ freq: 150, to: 90, dur: 1.1, type: 'sawtooth', vol: 0.1 }); }
    else if (mood === 'hiccup') [0, 1.5, 3].forEach((d) => { tone({ freq: 330, to: 880, dur: 0.1, type: 'triangle', vol: 0.3, delay: d }); });
    else if (mood === 'tears') [0, 0.35, 0.7].forEach((d) => tone({ freq: 620, to: 430, dur: 0.3, vol: 0.16, delay: d, attack: 0.05 }));
    else if (mood === 'cold') for (let i = 0; i < 8; i++) tone({ freq: 1500 + (i % 2) * 260, dur: 0.06, type: 'triangle', vol: 0.12, delay: i * 0.08 });
    else this.fanfare();
  },
  // climbing: a hand on the stalk, a bird, a small slide
  grip(n) { tone({ freq: [262, 294, 330, 392, 440, 523][n % 6], dur: 0.16, type: 'triangle', vol: 0.16 }); noise({ dur: 0.06, vol: 0.08, freq: 1500, type: 'bandpass' }); },
  tweet() { [0, 0.16, 0.42].forEach((d) => tone({ freq: 1900, to: 2700, dur: 0.11, vol: 0.14, delay: d })); },
  slide() { tone({ freq: 700, to: 260, dur: 0.5, type: 'triangle', vol: 0.18 }); },
  // snow: a throw, a soft hit, gathering more
  toss() { whoosh(0.26, 500, 1700, 0.26); },
  snow() { noise({ dur: 0.16, vol: 0.42, freq: 1300 }); tone({ freq: 240, to: 110, dur: 0.12, type: 'triangle', vol: 0.2 }); },
  scoop() { [0, 110].forEach((d) => setTimeout(() => noise({ dur: 0.12, vol: 0.2, freq: 2600, type: 'bandpass' }), d)); tone({ freq: 392, to: 660, dur: 0.16, vol: 0.14, delay: 0.16 }); },
  paint(y) { const f = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568][Math.max(0, Math.min(8, Math.round((y + 1) * 4)))]; tone({ freq: f, dur: 0.7, vol: 0.09, attack: 0.015 }); tone({ freq: f * 2, dur: 0.35, vol: 0.025 }); }, // light: the higher the hand, the higher the note
  siren() { [0, 1, 2, 3].forEach((i) => tone({ freq: i % 2 ? 587 : 784, dur: 0.2, type: 'triangle', vol: 0.1, delay: i * 0.22 })); }, // a soft two-note call, not an alarm
  tap() { tone({ freq: 180, to: 110, dur: 0.07, type: 'triangle', vol: 0.16 }); },
  // goalkeeper: a referee's whistle, a kick, gloves, the net, a happy crowd
  whistle() { [0, 0.16].forEach((d, i) => { tone({ freq: 2050, to: 2150, dur: i ? 0.3 : 0.1, type: 'triangle', vol: 0.12, delay: d }); tone({ freq: 2120, dur: i ? 0.3 : 0.1, vol: 0.07, delay: d }); }); },
  kick(big) { tone({ freq: big ? 130 : 190, to: 60, dur: 0.16, type: 'triangle', vol: 0.5 }); noise({ dur: 0.06, vol: 0.25, freq: 1800 }); whoosh(0.4, 400, 1300, 0.14); },
  glove() { noise({ dur: 0.09, vol: 0.45, freq: 900 }); tone({ freq: 240, to: 150, dur: 0.1, type: 'triangle', vol: 0.3 }); },
  net() { whoosh(0.35, 2600, 900, 0.2); tone({ freq: 330, to: 494, dur: 0.3, type: 'triangle', vol: 0.1, delay: 0.06 }); },
  crowd() { whoosh(1.5, 500, 1100, 0.2); whoosh(1.2, 900, 1500, 0.12); [523, 659, 784].forEach((f, i) => tone({ freq: f, dur: 0.3, type: 'triangle', vol: 0.06, delay: 0.1 + i * 0.12 })); },
  beatHit(onBeat) { tone({ freq: onBeat ? 1320 : 880, dur: 0.07, type: 'triangle', vol: 0.2 }); if (onBeat) tone({ freq: 1980, dur: 0.12, vol: 0.08 }); }, // one move with the band
  // the shy friend's small voice
  shy(mood) {
    const hum = (f, to, dur, delay = 0, vol = 0.14) => { tone({ freq: f, to, dur, type: 'triangle', vol, delay, attack: 0.04 }); tone({ freq: f * 2, to: to * 2, dur, vol: vol * 0.25, delay, attack: 0.04 }); };
    if (mood === 'come') { hum(392, 523, 0.22); hum(523, 659, 0.26, 0.26); } // a little question
    else if (mood === 'wait') hum(440, 294, 0.5, 0, 0.12);
    else if (mood === 'eek') { hum(880, 1175, 0.1); hum(700, 420, 0.28, 0.12, 0.1); }
    else if (mood === 'hug') [523, 659, 784, 1047].forEach((f, i) => hum(f, f * 1.04, 0.5, i * 0.2, 0.13));
    else { hum(587, 740, 0.12); hum(659, 830, 0.12, 0.16); hum(740, 988, 0.2, 0.32); } // a giggle
  },
  // Poof, the guest: a tiny voice, and what happens to him
  guest(kind) {
    const peep = (f, to, dur, delay = 0, vol = 0.13) => { tone({ freq: f, to, dur, type: 'triangle', vol, delay, attack: 0.02 }); tone({ freq: f * 3, to: to * 3, dur: dur * 0.8, vol: vol * 0.12, delay, attack: 0.02 }); };
    if (kind === 'chirp') { peep(880, 1320, 0.11); peep(1175, 1480, 0.14, 0.15); }
    else if (kind === 'giggle') [988, 1175, 1047, 1320, 1480].forEach((f, i) => peep(f, f * 1.18, 0.08, i * 0.1));
    else if (kind === 'land') { tone({ freq: 330, to: 220, dur: 0.18, type: 'triangle', vol: 0.2 }); tone({ freq: 1320, dur: 0.5, vol: 0.06, delay: 0.05, attack: 0.02 }); }
    else if (kind === 'crack') { noise({ dur: 0.05, vol: 0.22, freq: 3200, type: 'highpass' }); noise({ dur: 0.07, vol: 0.18, freq: 1800, type: 'bandpass' }); tone({ freq: 700, to: 420, dur: 0.07, type: 'triangle', vol: 0.14 }); }
    else if (kind === 'hatch') { noise({ dur: 0.12, vol: 0.2, freq: 2400, type: 'highpass' }); [659, 784, 988, 1319, 1568].forEach((f, i) => tone({ freq: f, dur: 0.6, vol: 0.1, delay: 0.06 + i * 0.08, attack: 0.02 })); peep(1175, 1760, 0.2, 0.6); }
    else if (kind === 'pop') peep(520, 1040, 0.09, 0, 0.16);
    else if (kind === 'munch') [0, 0.17, 0.34].forEach((d) => { noise({ dur: 0.07, vol: 0.2, freq: 900, type: 'bandpass', at: ac().currentTime + d }); tone({ freq: 300, to: 190, dur: 0.08, type: 'triangle', vol: 0.15, delay: d }); });
    else if (kind === 'purr') for (let i = 0; i < 9; i++) tone({ freq: 118 + (i % 2) * 14, dur: 0.07, type: 'triangle', vol: 0.12, delay: i * 0.075, attack: 0.02 });
    else if (kind === 'slip') { peep(1175, 520, 0.32); peep(700, 980, 0.12, 0.34); }
    else if (kind === 'eek') { peep(1320, 1975, 0.12, 0, 0.12); whoosh(0.4, 700, 2600, 0.1); }
    else if (kind === 'whee') { peep(660, 1760, 0.55); peep(1760, 990, 0.5, 0.55); whoosh(1, 500, 2200, 0.08); }
    else if (kind === 'lull') [659, 523, 587, 440].forEach((f, i) => tone({ freq: f, dur: 0.7, vol: 0.06, delay: i * 0.38, attack: 0.06 }));
  },
  // The crazy mirrors: rubber, balloons and jelly
  mirrors(kind) {
    if (kind === 'stretch') { tone({ freq: 180, to: 900, dur: 0.3, type: 'triangle', vol: 0.2, attack: 0.02 }); tone({ freq: 360, to: 1800, dur: 0.3, vol: 0.05, attack: 0.02 }); }
    else if (kind === 'new') tone({ freq: 1320, to: 1760, dur: 0.16, vol: 0.08, attack: 0.02 });
    else if (kind === 'pop') { noise({ dur: 0.04, vol: 0.22, freq: 1800, type: 'bandpass' }); tone({ freq: 900, to: 240, dur: 0.1, type: 'triangle', vol: 0.22 }); }
    else if (kind === 'squash') { tone({ freq: 520, to: 130, dur: 0.24, type: 'triangle', vol: 0.22 }); tone({ freq: 150, to: 260, dur: 0.16, type: 'triangle', vol: 0.12, delay: 0.24 }); }
    else if (kind === 'quack') [0, 0.2, 0.36].forEach((d, i) => { tone({ freq: 430 - i * 30, to: 300 - i * 20, dur: 0.12, type: 'sawtooth', vol: 0.09, delay: d, attack: 0.01 }); tone({ freq: 1150 - i * 60, to: 820, dur: 0.1, type: 'square', vol: 0.03, delay: d }); });
    else if (kind === 'coin') { tone({ freq: 1568, dur: 0.09, type: 'square', vol: 0.05 }); tone({ freq: 2093, dur: 0.4, type: 'triangle', vol: 0.12, delay: 0.08 }); }
    else if (kind === 'wobble') { tone({ freq: 150, to: 210, dur: 0.14, type: 'triangle', vol: 0.17, attack: 0.02 }); tone({ freq: 210, to: 140, dur: 0.16, type: 'triangle', vol: 0.15, delay: 0.14, attack: 0.02 }); }
    else if (kind === 'deflate') { for (let i = 0; i < 9; i++) tone({ freq: 620 - i * 48 + (i % 2) * 70, to: 540 - i * 46, dur: 0.12, type: 'sawtooth', vol: 0.05, delay: i * 0.1 }); whoosh(1, 1800, 300, 0.1); }
    else if (kind === 'swirl') { whoosh(1.1, 300, 2600, 0.13); [523, 622, 740, 880, 1047, 1245].forEach((f, i) => tone({ freq: f, to: f * 1.06, dur: 0.35, vol: 0.07, delay: i * 0.09, attack: 0.03 })); }
    else if (kind === 'fall') tone({ freq: 1200, to: 300, dur: 0.5, type: 'triangle', vol: 0.1 });
  },
  // The good giant: a tiny city
  city(kind) {
    if (kind === 'job') [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 0.3, type: 'triangle', vol: 0.12, delay: i * 0.1 }));
    else if (kind === 'plane') { tone({ freq: 130, to: 175, dur: 1.1, type: 'sawtooth', vol: 0.045, attack: 0.3 }); tone({ freq: 134, to: 181, dur: 1.1, type: 'sawtooth', vol: 0.035, attack: 0.3 }); }
    else if (kind === 'land') { tone({ freq: 880, dur: 0.18, type: 'triangle', vol: 0.14 }); tone({ freq: 660, dur: 0.4, type: 'triangle', vol: 0.14, delay: 0.17 }); }
    else if (kind === 'siren') [0, 0.36, 0.72, 1.08].forEach((d, i) => tone({ freq: i % 2 ? 587 : 784, dur: 0.33, type: 'triangle', vol: 0.09, delay: d, attack: 0.03 }));
    else if (kind === 'grab') tone({ freq: 440, to: 880, dur: 0.14, type: 'triangle', vol: 0.15, attack: 0.01 });
    else if (kind === 'rain') noise({ dur: 1.5, vol: 0.09, freq: 4200, type: 'highpass' });
    else if (kind === 'hiss') whoosh(0.7, 5200, 1500, 0.12);
    else if (kind === 'boing') { tone({ freq: 170, to: 420, dur: 0.13, type: 'triangle', vol: 0.24 }); tone({ freq: 420, to: 250, dur: 0.2, type: 'triangle', vol: 0.14, delay: 0.12 }); }
    else if (kind === 'choo') { [0, 0.5].forEach((d, i) => [466, 554, 698].forEach((f) => tone({ freq: f, dur: i ? 0.55 : 0.28, type: 'triangle', vol: 0.06, delay: d, attack: 0.03 }))); }
    else if (kind === 'wobble') [0, 0.16, 0.32].forEach((d) => tone({ freq: 330, to: 262, dur: 0.15, type: 'triangle', vol: 0.12, delay: d }));
    else if (kind === 'moon') [392, 494, 587, 784, 988].forEach((f, i) => tone({ freq: f, dur: 1.1, vol: 0.06, delay: i * 0.16, attack: 0.08 }));
    else if (kind === 'rocket') tone({ freq: 500, to: 1900, dur: 0.45, vol: 0.05, attack: 0.05 });
    else if (kind === 'boom') { noise({ dur: 0.35, vol: 0.13, freq: 500, type: 'lowpass' }); tone({ freq: 110, to: 45, dur: 0.3, vol: 0.18 }); }
  },
  // Me and me: the recording lamp, an echo that appears, and the sound of each magic
  duet(kind) {
    if (kind === 'rec') { tone({ freq: 880, dur: 0.12, type: 'square', vol: 0.1 }); tone({ freq: 1320, dur: 0.3, type: 'square', vol: 0.1, delay: 0.14 }); }
    else if (kind === 'appear') { whoosh(0.9, 400, 3200, 0.12); [784, 988, 1175, 1568].forEach((f, i) => tone({ freq: f, dur: 0.6, vol: 0.09, delay: 0.25 + i * 0.09, attack: 0.02 })); }
    else if (kind === 'slow') { tone({ freq: 520, to: 180, dur: 1.4, type: 'triangle', vol: 0.18, attack: 0.1 }); tone({ freq: 780, to: 270, dur: 1.4, vol: 0.07, attack: 0.1 }); }
    else if (kind === 'back') { for (let i = 0; i < 6; i++) tone({ freq: 1400 - i * 150, to: 1700 - i * 150, dur: 0.07, type: 'triangle', vol: 0.12, delay: i * 0.07 }); whoosh(0.5, 2600, 500, 0.12); }
    else if (kind === 'fast') [0, 0.09, 0.18, 0.27].forEach((d, i) => tone({ freq: 1200 + i * 180, to: 1900 + i * 180, dur: 0.07, vol: 0.12, delay: d }));
    else if (kind === 'giant') { tone({ freq: 70, to: 45, dur: 0.9, type: 'triangle', vol: 0.5 }); [196, 262, 330].forEach((f, i) => tone({ freq: f, dur: 0.6, type: 'triangle', vol: 0.12, delay: 0.2 + i * 0.14 })); }
    else if (kind === 'sync') { tone({ freq: 988, dur: 0.12, vol: 0.12 }); tone({ freq: 1319, dur: 0.22, vol: 0.12, delay: 0.08 }); }
  },
  // Laser thieves: a wall of beams on its way, passing it, touching it (soft), the safe
  laser(kind) {
    if (kind === 'hum') { tone({ freq: 110, to: 118, dur: 0.6, type: 'sawtooth', vol: 0.05, attack: 0.15 }); tone({ freq: 880, to: 940, dur: 0.5, vol: 0.03, attack: 0.1 }); }
    else if (kind === 'pass') { whoosh(0.3, 700, 2200, 0.12); tone({ freq: 1047, dur: 0.18, vol: 0.1, delay: 0.08 }); }
    else if (kind === 'zap') { tone({ freq: 300, to: 220, dur: 0.22, type: 'square', vol: 0.07 }); noise({ dur: 0.12, vol: 0.08, freq: 3000, type: 'highpass' }); }
    else if (kind === 'safe') { for (let i = 0; i < 3; i++) setTimeout(() => noise({ dur: 0.04, vol: 0.2, freq: 2400 }), i * 120); tone({ freq: 150, to: 90, dur: 0.35, type: 'triangle', vol: 0.3, delay: 0.42 }); [523, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 0.4, vol: 0.1, delay: 0.6 + i * 0.1 })); }
    else if (kind === 'gem') [1319, 1568, 1976, 2637].forEach((f, i) => tone({ freq: f, dur: 0.7, vol: 0.08, delay: i * 0.12, attack: 0.02 }));
  },
  join() { tone({ freq: 440, to: 880, dur: 0.25, type: 'sine', vol: 0.2 }); },
};

// ---- speech ----
// A woman's voice whenever the browser has one in the language of the game. In Hebrew: "Hila" in Microsoft Edge (natural,
// needs internet), "Carmit" on iPhone / Mac, Google's voice on Android. Otherwise the local
// voice. An internet voice sends the spoken text to its maker, so players' names are left
// out of it (see voiceIsLocal), and without internet we fall back to the local voice.
const { voices: OURS, woman: WOMAN, man: MAN, speech: SPEECH } = L;
let netVoice = true; // the settings: may an internet voice be used?
export function setNetVoice(on) { netVoice = on; if ('speechSynthesis' in window) { speechSynthesis.cancel(); pickVoice(); } }
let voice = null, localVoice = null, onlineBadUntil = 0, startDelay = 0;
function pickVoice() {
  const ours = speechSynthesis.getVoices().filter((v) => OURS.test(v.lang)).sort((a, b) => (b.lang.replace('_', '-') === SPEECH) - (a.lang.replace('_', '-') === SPEECH));
  const best = (list) => list.find((v) => WOMAN.test(v.name)) ?? list.find((v) => !MAN.test(v.name)) ?? list[0] ?? null;
  localVoice = best(ours.filter((v) => v.localService));
  const online = performance.now() >= onlineBadUntil && navigator.onLine !== false;
  voice = !netVoice ? localVoice : online ? best(ours) : localVoice ?? best(ours);
}
if ('speechSynthesis' in window) {
  pickVoice();
  speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
  addEventListener('online', pickVoice); addEventListener('offline', pickVoice);
}

export function hasLocalVoice() { pickVoice(); return !!localVoice; }
// Choose again if there is no voice yet, or when it is time to retry the internet voice.
function freshVoice() { if (!voice || (onlineBadUntil && performance.now() > onlineBadUntil)) { onlineBadUntil = 0; pickVoice(); } }
// May a player's name be spoken? Only when we know the voice works on this computer.
export function voiceIsLocal() {
  if (!('speechSynthesis' in window)) return true;
  freshVoice();
  return voice?.localService === true;
}
// Seconds from asking until the voice is heard (internet voices need a moment).
export function voiceDelay() { return startDelay; }

let speakingUntil = 0; // safety: some voices never report that they finished
export function isSpeaking() { return 'speechSynthesis' in window && speechSynthesis.speaking && performance.now() < speakingUntil; }

export function say(text, { rate = 0.95, pitch = 1.15, interrupt = true } = {}) {
  if (!soundOn || !('speechSynthesis' in window)) return;
  freshVoice();
  if (!netVoice && !voice) return; // the browser would choose a voice by itself, perhaps from the internet
  if (interrupt) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text), used = voice, natural = !!used && !used.localService, at = performance.now();
  u.lang = used?.lang ?? SPEECH;
  if (used) u.voice = used;
  u.rate = natural ? Math.min(1.1, rate + 0.03) : rate;
  u.pitch = natural ? 1 : pitch; // a natural voice sounds best as it is
  u.onstart = () => { const d = Math.min(1, (performance.now() - at) / 1000); if (interrupt) startDelay = natural ? startDelay * 0.7 + d * 0.3 : 0; };
  u.onerror = (e) => {
    if (!natural || !['network', 'synthesis-failed', 'synthesis-unavailable', 'voice-unavailable'].includes(e.error)) return;
    onlineBadUntil = performance.now() + 60000; pickVoice(); // no internet: use the local voice for a minute
    if (voice !== used) say(text, { rate, pitch, interrupt: false });
  };
  speakingUntil = at + 2500 + text.length * 130;
  speechSynthesis.speak(u);
}

// For games that play their own song (the monster band): the same instruments, an own volume.
// now() is null while the page may not make sounds yet.
export const synth = { tone, noise, hz: (m) => 440 * Math.pow(2, (m - 69) / 12), now: () => (ac().state === 'running' ? ctx.currentTime : null), bus() { const g = ac().createGain(); g.connect(fxBus); return g; } };

// ---- background music ----------------------------------------------------------
// An original, beat-driven loop generated live (nothing loaded from files):
// a kick on every beat, claps on 2 and 4, off-beat hi-hats, a bouncing bass line,
// pumping chord stabs and a lead melody. 16 bars: part A (8) + part B (8).
// The tempo follows the running pace: run in place faster → the music speeds up.
const PROG = [ // [chord notes, bass root] per bar
  [[60, 64, 67], 36], [[55, 59, 62], 43], [[57, 60, 64], 45], [[53, 57, 60], 41],
  [[60, 64, 67], 36], [[55, 59, 62], 43], [[53, 57, 60], 41], [[55, 59, 62], 43],
  [[57, 60, 64], 45], [[53, 57, 60], 41], [[60, 64, 67], 36], [[55, 59, 62], 43],
  [[57, 60, 64], 45], [[53, 57, 60], 41], [[62, 65, 69], 38], [[55, 59, 62], 43],
];
const MELODY = [ // 8 eighth-notes per bar, null = rest
  [76, 79, 84, 79, 76, null, 74, 76], [74, null, 71, 74, 79, null, 77, 74],
  [72, 76, 81, 76, 72, null, 71, 72], [69, 72, 77, null, 76, 74, 72, null],
  [79, null, 76, 79, 84, null, 83, 81], [79, null, 74, null, 71, 74, 79, null],
  [81, 79, 77, 76, 77, null, 81, null], [79, 77, 76, 74, 74, null, 71, null],
  [76, null, 76, 77, 79, null, 76, null], [77, null, 77, 76, 74, null, 72, null],
  [72, 74, 76, 79, 84, null, 79, null], [83, null, 81, 79, 74, null, null, null],
  [76, null, 76, 77, 79, null, 81, 83], [84, null, 81, null, 77, 76, 74, null],
  [74, 77, 81, 77, 74, null, 72, 74], [79, null, 83, null, 86, null, null, null],
];
const BASS_STEPS = { 0: 0, 3: 0, 6: 12, 8: 0, 10: 7, 11: 12, 14: 0 }; // 16th step → semitones above root
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

let musicTimer = null, nextStepTime = 0, stepIndex = 0, musicLevel = 0, pace = 0.3, comp = null;

function musicOut() {
  if (!comp) { // gentle compressor so the beat is punchy but never clips
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 4;
    comp.connect(musicBus);
  }
  return comp;
}

function scheduleStep(i, t) {
  const bar = Math.floor(i / 16) % 16, st = i % 16, out = musicOut();
  const [chord, root] = PROG[bar];
  const step = 60 / currentBpm() / 4;
  if (st % 4 === 0) tone({ freq: 150, to: 42, dur: 0.16, type: 'sine', vol: 0.95, at: t, out });               // kick
  if (st === 4 || st === 12) {                                                                                  // clap
    noise({ dur: 0.1, vol: 0.55, freq: 1600, type: 'bandpass', at: t, out });
    noise({ dur: 0.06, vol: 0.3, freq: 1600, type: 'bandpass', at: t + 0.012, out });
  }
  if (st % 4 === 2) noise({ dur: 0.07, vol: 0.22, freq: 8000, type: 'highpass', at: t, out });                // open hat
  else if (st % 2 === 1) noise({ dur: 0.025, vol: 0.09, freq: 9000, type: 'highpass', at: t, out });          // closed hat
  if (bar % 8 === 7 && st >= 12) noise({ dur: 0.05, vol: 0.3, freq: 2200, type: 'bandpass', at: t, out });   // fill
  if (BASS_STEPS[st] != null) {                                                                                 // bass
    const n = root + BASS_STEPS[st];
    tone({ freq: hz(n), dur: step * 1.6, type: 'triangle', vol: 0.7, at: t, out });
    tone({ freq: hz(n + 12), dur: step * 1.2, type: 'square', vol: 0.05, at: t, out });
  }
  if (st % 4 === 2) for (const n of chord) tone({ freq: hz(n), dur: step * 1.3, type: 'square', vol: 0.05, at: t, out }); // stabs
  if (st % 2 === 0) {                                                                                            // lead
    const note = MELODY[bar][st / 2];
    if (note != null) tone({ freq: hz(note), dur: step * 1.7, type: 'square', vol: 0.13, at: t, out });
  }
}

// Calm mood: slow warm chords and a few soft notes, no beat.
const CALM_CHORDS = [[48, 55, 64, 71], [45, 52, 60, 67], [41, 48, 57, 64], [43, 50, 59, 64]];
const CALM_NOTES = [76, 79, 83, 86, 88, 79, 74, 81];
function scheduleCalm(i, t) {
  const bar = Math.floor(i / 16), st = i % 16, out = musicOut(), step = 60 / currentBpm() / 4;
  if (st === 0) CALM_CHORDS[bar % 4].forEach((n, k) => tone({ freq: hz(n), dur: step * 19, vol: k ? 0.11 : 0.2, type: k ? 'sine' : 'triangle', attack: step * 5, at: t, out }));
  if ([2, 7, 10].includes(st) && (bar * 5 + st) % 4 !== 0) {
    const f = hz(CALM_NOTES[(bar * 3 + st) % 8]);
    tone({ freq: f, dur: 2.4, vol: 0.13, attack: 0.02, at: t, out }); tone({ freq: f, dur: 1.8, vol: 0.04, attack: 0.02, at: t + step * 1.5, out });
  }
}

let mood = 'beat';
function currentBpm() { if (mood === 'calm') return 50; const [lo, hi] = AUDIO.musicBpm; return lo + (hi - lo) * pace; }

function musicTick() {
  const a = ac();
  // Quieter while the voice speaks, so instructions are always clear.
  const target = musicOn ? AUDIO.musicVolume * musicLevel * (isSpeaking() ? 0.4 : 1) : 0;
  musicBus.gain.setTargetAtTime(target, a.currentTime, 0.12);
  if (nextStepTime < a.currentTime) nextStepTime = a.currentTime + 0.05;
  while (nextStepTime < a.currentTime + 0.15) {
    if (target > 0.0005 || musicBus.gain.value > 0.0005) (mood === 'calm' ? scheduleCalm : scheduleStep)(stepIndex, nextStepTime);
    nextStepTime += 60 / currentBpm() / 4;
    stepIndex++;
  }
}

export const music = {
  // level: 0 = silent … 1 = full (the run). Starts the loop on first use.
  setLevel(level) {
    musicLevel = level;
    if (!musicTimer) { ac(); musicTimer = setInterval(musicTick, 30); }
  },
  setEnabled(on) { musicOn = on; },
  setMood(m) { if (m !== mood) { mood = m; stepIndex = 0; } }, // 'beat' (running) | 'calm' (the garden)
  // 0 = walking pace … 1 = running fast; the tempo eases toward it.
  setPace(p) { pace += (p - pace) * 0.05; },
};
