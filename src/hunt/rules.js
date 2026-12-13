// The color hunt: which color a pixel has, how much of the magnifying glass is filled with it,
// and what is asked for next. The picture is only measured here, never kept. No drawing or
// sound, so it can be tested alone. Orange is missing on purpose: hands and faces are orange.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const COLORS = ['red', 'yellow', 'green', 'blue', 'purple', 'pink']; // the first four are the easiest to find at home

// r, g, b: 0..255 → the index of a color in COLORS, or −1 (grey, skin, wood, in between)
export function colorOf(r, g, b) {
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b), v = max / 255, s = max ? d / max : 0; if (v < 0.16 || s < 0.22) return -1;
  const h = 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
  if (h >= 347 || h <= 11) return s > 0.55 && v > 0.22 ? 0 : -1;
  if (h >= 44 && h < 69) return s > 0.42 && v > 0.4 ? 1 : -1;
  if (h >= 74 && h < 172) return 2;
  if (h >= 182 && h < 250) return s > 0.3 ? 3 : -1;
  if (h >= 254 && h < 304) return 4;
  if (h >= 304 && h < 347) return s > 0.26 && v > 0.35 ? 5 : -1;
  return -1;
}
// Yellow lamps and blue windows: a gentle correction from the average of the whole picture.
export function balanceOf(data) {
  let r = 1, g = 1, b = 1; for (let i = 0; i < data.length; i += 4) { r += data[i]; g += data[i + 1]; b += data[i + 2]; } const m = (r + g + b) / 3; return [r, g, b].map((c) => clamp(Math.pow(m / c, 0.6), 0.78, 1.35));
}
// data: RGBA pixels of the magnifying glass → the part that each color fills (0..1)
export function sharesOf(data, gain = [1, 1, 1]) { const n = COLORS.map(() => 0); for (let i = 0; i < data.length; i += 4) { const k = colorOf(Math.min(255, data[i] * gain[0]), Math.min(255, data[i + 1] * gain[1]), Math.min(255, data[i + 2] * gain[2])); if (k >= 0) n[k]++; } return n.map((c) => c / (data.length / 4)); }

export class HuntRules {
  // levels: the age settings of each player; each one has an own magnifying glass (lane)
  constructor(C, levels, random = Math.random) {
    this.C = C; this.levels = levels; this.random = random; this.time = 0; this.stars = 0; this.done = false; this.name = 'hunt'; this.t = 0; const n = Math.max(...levels.map((l) => l.colors)); this.left = COLORS.map((_, i) => i).slice(0, n); this.total = n; this.found = []; this.extra = [];
    this.lanes = levels.map(() => ({ phase: 'free', p: 0, color: null, base: 1, k: 0, fill: 0, swaps: 0, usual: COLORS.map(() => 0), bases: null, fills: COLORS.map(() => 0) }));
  }
  get progress() { return this.name === 'hunt' ? this.found.length / this.total * 0.75 : 0.75 + clamp(this.t / this.C.finalSec, 0, 1) * 0.25; }
  // shares: for each lane the list from sharesOf(), or null without a picture
  update(dt, shares) {
    const ev = [], C = this.C; if (this.done) return ev; this.time += dt; this.t += dt;
    this.lanes.forEach((l, i) => { const s = shares[i]; if (s) { l.usual = l.met ? l.usual.map((u, k) => u + (s[k] - u) * Math.min(1, dt * 0.8)) : [...s]; l.met = true; } });
    if (this.name === 'rainbow') { this._rainbow(dt, shares, ev); return ev; }
    if (this.time > C.huntMax && !this.late) { this.late = true; for (const c of this.left.splice(0)) { this.found.push(c); ev.push({ type: 'self', who: 0, color: c }); } } // long enough: on to the rainbow
    this.lanes.forEach((l, i) => {
      const s = shares[i], L = this.levels[i]; l.p += dt; const go = (phase) => { l.phase = phase; l.p = 0; };
      if (l.phase === 'free') { if (!this._next(l, i, ev)) return; go('ask'); l.base = s ? s[l.color] : 0; l.fill = l.k = 0; }
      else if (l.phase === 'ask') { if (s) l.base = Math.max(l.base * (1 - dt), s[l.color]); if (l.p > C.askSec) { go('seek'); if (l.base > 0.4) this._swap(l, i, ev); } }
      else if (l.phase === 'seek') {
        if (s) { const q = s[l.color]; if (q < l.base) l.base += (q - l.base) * Math.min(1, dt * 1.5); l.k = clamp((q - l.base) / L.need, 0, 1); l.fill = clamp(l.fill + (l.k >= 1 ? dt / L.hold : -dt / 0.8), 0, 1); }
        if (l.fill >= 1) { const stars = l.p < C.quick[0] ? 3 : l.p < C.quick[1] ? 2 : 1; this.stars += stars; this.found.push(l.color); ev.push({ type: 'found', who: i, color: l.color, stars }); go('got'); } else if (l.p > L.maxSec) this._swap(l, i, ev);
      }
      else if (l.phase === 'got' && l.p > C.gotSec) go('free');
    });
    if (this.lanes.every((l) => l.phase === 'free') && !this.left.length) { this.name = 'rainbow'; this.t = -C.finalIntro; for (const l of this.lanes) { l.color = null; l.k = 0; l.fills.fill(0); } ev.push({ type: 'rainbow' }); }
    return ev;
  }
  _next(l, i, ev) { // what is already in front of this camera would be too easy
    if (!this.left.length) return false; const easy = this.left.filter((c) => c < 4 || this.found.length > 1), from = (easy.length ? easy : this.left).slice().sort((a, b) => Math.round((l.usual[a] - l.usual[b]) * 12) || this.random() - 0.5), other = from.find((c) => c !== l.last) ?? from[0]; l.color = l.last = other; this.left = this.left.filter((c) => c !== other); ev.push({ type: 'ask', who: i, color: other, again: l.swaps > 0 }); return true;
  }
  _swap(l, i, ev) { // not found: nothing is lost. With no other color left the chameleon finds this one by itself
    l.swaps++; if (this.left.length) { const was = l.color; ev.push({ type: 'swap', who: i, color: was }); l.phase = 'free'; l.p = 0; this._late ??= {}; this._late[was] = (this._late[was] ?? 0) + 1; if (this._late[was] < 2) this.left.push(was); else { this.found.push(was); ev.push({ type: 'self', who: i, color: was }); } }
    else { this.found.push(l.color); ev.push({ type: 'self', who: i, color: l.color }); l.phase = 'got'; l.p = 0; }
  }
  _rainbow(dt, shares, ev) { // any color that was not shown yet, as many as possible
    const C = this.C; this.lanes.forEach((l, i) => { const s = shares[i]; if (!s) return; if (!l.bases || this.t < 0) { l.bases = l.bases && this.t > -C.finalIntro + 0.3 ? l.bases.map((b, k) => Math.max(b * (1 - dt * 0.5), s[k])) : [...s]; return; }
      let best = 0; s.forEach((q, k) => { if (q < l.bases[k]) l.bases[k] += (q - l.bases[k]) * Math.min(1, dt * 1.5); const full = (q - l.bases[k]) / this.levels[i].need; if (this.extra.includes(k)) return; l.fills[k] = clamp(l.fills[k] + (full >= 1 ? dt / 0.6 : -dt / 0.6), 0, 1); best = Math.max(best, l.fills[k]); if (l.fills[k] >= 1) { this.extra.push(k); this.stars += 2; ev.push({ type: 'extra', who: i, color: k }); } }); l.fill = best; });
    if (this.t > C.finalSec || this.extra.length === COLORS.length) { this.done = true; ev.push({ type: 'done' }); }
  }
}
