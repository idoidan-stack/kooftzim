// Hands-free control for every screen of Omi Land.
//
// Raise a hand → a hand cursor appears. Hold it over a button → a ring fills → the button
// is pressed. Works with either hand, from across the room; no remote, mouse or touch.
// The cursor snaps to the nearest button, so children don't have to aim precisely.
//
// Also detects the "X" sign (forearms crossed in front of the chest), used to pause a game,
// where a raised hand is already part of the play.
import { HAND } from '../config.js';
import { oneHand } from '../omi/omi.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// One-Euro filter: steady when the hand rests, quick when it moves.
class Smooth {
  constructor(minCut = 1.1, beta = 3.2) { this.minCut = minCut; this.beta = beta; this.x = null; this.dx = 0; }
  push(x, dt) {
    if (this.x == null) { this.x = x; this.dx = 0; return x; }
    const a = (cut) => 1 / (1 + 1 / (2 * Math.PI * cut * dt));
    this.dx += ((x - this.x) / dt - this.dx) * a(1);
    this.x += (x - this.x) * a(this.minCut + this.beta * Math.abs(this.dx));
    return this.x;
  }
  reset() { this.x = null; this.dx = 0; }
}

export class HandCursor {
  // scope(): the element(s) whose buttons can be pressed right now (empty = cursor off).
  constructor({ scope, onHover, onPress, onStart }) {
    this.scope = scope; this.onHover = onHover; this.onPress = onPress; this.onStart = onStart;
    this.side = null;            // 'L' | 'R' = which hand is in use
    this.sx = new Smooth(); this.sy = new Smooth();
    this.tx = 0.5; this.ty = 0.5; this.x = 0.5; this.y = 0.5; // 0..1 of the screen
    this.dwellMs = 2000; this.targetAt = 0; this.speed = 0; // speed: screen heights per second
    this.lastT = 0; this.seenAt = -1e9; this.torso = null;
    this.target = null; this.fill = 0; this.holdUntil = 0; this.visible = false;
    this.crossSince = null; this.crossFill = 0;
    this.steady = true;          // false = the old way (only for the hand check)
    this.handAt = 0; this.downSince = null; this.otherSince = null; this.anchor = null; this.fw = { L: 0, R: 0 };
    this.events = { lost: 0, switched: 0 }; // counted for the hand check
    this.lock = 0; this.lockAt = null;
    const el = this.el = document.createElement('div');
    el.id = 'hand-cursor'; el.hidden = true;
    el.innerHTML = '<svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="42"/><circle class="arc" cx="50" cy="50" r="42"/></svg><span></span>';
    el.querySelector('span').innerHTML = oneHand(); // Omi's hand
    this.arc = el.querySelector('.arc');
    document.body.appendChild(el);
  }

  get active() { return this.visible; }
  // No presses for a moment (after a screen changes, so one gesture can't press twice).
  hold(ms) { this.holdUntil = performance.now() + ms; this.fill = 0; this._aim(null); }

  // One detection. lm = 33 landmarks (x, y, z, visibility), t = ms.
  detect(lm, aspect, t) {
    const dt = clamp((t - this.lastT) / 1000, 0.01, 0.25); this.lastT = t;
    const V = (i) => lm[i * 4 + 3], X = (i) => lm[i * 4], Y = (i) => lm[i * 4 + 1];
    if (!lm || V(11) < 0.5 || V(12) < 0.5 || V(23) < 0.4 || V(24) < 0.4) { this._cross(false, t); return; }
    const shX = (X(11) + X(12)) / 2, shY = (Y(11) + Y(12)) / 2, torsoNow = Math.max(0.03, (Y(23) + Y(24)) / 2 - shY);
    this.torso = this.torso == null ? torsoNow : this.torso + (torsoNow - this.torso) * 0.15;
    const T = this.torso, S = this.steady;
    // The shoulders move slowly: smoothed, their own shaking doesn't shake the cursor.
    const a = this.anchor ??= { 11: X(11), 12: X(12), y: shY };
    if (S) { const k = HAND.anchor; a[11] += (X(11) - a[11]) * k; a[12] += (X(12) - a[12]) * k; a.y += (shY - a.y) * k; }
    const sx = (i) => (S ? a[i] : X(i)), sy = S ? a.y : shY;
    // hand position in torso lengths: dx + = the player's right, dy + = above the shoulders.
    // The fingers count half, when seen; the old way switched at once, and the cursor jumped.
    const hand = (side, wrist, finger, shoulder) => {
      if (V(wrist) < 0.45) return null;
      let f;
      if (S) { this.fw[side] += (clamp((V(finger) - 0.25) / 0.35, 0, 1) * 0.5 - this.fw[side]) * 0.3; f = this.fw[side]; }
      else f = V(finger) > 0.4 ? 0.5 : 0;
      const x = X(wrist) * (1 - f) + X(finger) * f, y = Y(wrist) * (1 - f) + Y(finger) * f;
      return { dx: -((x - sx(shoulder)) * aspect) / T, dy: (sy - y) / T };
    };
    const h = { L: hand('L', 15, 19, 11), R: hand('R', 16, 20, 12) };

    // X sign: the left wrist is on the right side and the right wrist is on the left side
    const mid = (w) => -((X(w) - shX) * aspect) / T, low = (w) => (shY - Y(w)) / T;
    const crossed = V(15) > 0.45 && V(16) > 0.45 && mid(15) - mid(16) > 0.12 && [15, 16].every((w) => low(w) > -0.95 && low(w) < 0.25 && Math.abs(mid(w)) < 0.75);
    this._cross(crossed, t);

    const raised = (s, lim) => h[s] && h[s].dy > lim;
    if (crossed) this._drop();
    else if (S) this._pickSteady(h, raised, t);
    else {
      if (this.side && !raised(this.side, HAND.lower)) this._drop();
      const other = this.side === 'L' ? 'R' : 'L';
      if (this.side && raised(other, HAND.raise) && h[other].dy > h[this.side].dy + 0.45) this._use(other, t);
      if (!this.side) {
        const up = ['R', 'L'].filter((s) => raised(s, HAND.raise)).sort((a, b) => h[b].dy - h[a].dy)[0];
        if (up) this._use(up, t);
      }
    }
    if (!this.side || !h[this.side]) return; // a hand not seen for a moment: the cursor waits
    this.handAt = t;
    const p = h[this.side], centre = this.side === 'R' ? HAND.centre : -HAND.centre;
    const u = (p.dx - centre) / HAND.width; // 0 = the middle; the middle moves as before, the sides more
    this.tx = clamp(this.sx.push(0.5 + u + 4 * HAND.edge * u ** 3, dt), 0, 1);
    this.ty = clamp(this.sy.push((HAND.top - p.dy) / HAND.height, dt), 0, 1);
    if (this.fresh) { this.x = this.tx; this.y = this.ty; this.fresh = false; }
    this.seenAt = t;
  }

  // The steady way: a hand lost for a moment, or down for a moment, is still the hand in use;
  // the other hand takes over only when this one goes down, or when it is clearly higher for a while.
  _pickSteady(h, raised, t) {
    if (this.side) {
      const s = this.side, other = s === 'L' ? 'R' : 'L';
      if (!h[s]) { if (t - this.handAt > HAND.graceMs) this._drop(); }
      else if (!raised(s, HAND.lower)) { this.downSince ??= t; if (t - this.downSince > HAND.lowerMs) this._drop(); }
      else this.downSince = null;
      if (this.side && raised(other, HAND.raise)) {
        const lowered = !!h[s] && !raised(s, HAND.raise), higher = h[s] && h[other].dy > h[s].dy + 0.45;
        if (lowered || higher) { this.otherSince ??= t; if (lowered || t - this.otherSince > HAND.switchMs) this._use(other, t); } else this.otherSince = null;
      } else this.otherSince = null;
    }
    if (!this.side) {
      const up = ['R', 'L'].filter((s) => raised(s, HAND.raise)).sort((a, b) => h[b].dy - h[a].dy)[0];
      if (up) this._use(up, t);
    }
  }
  _drop() { if (this.side) this.events.lost++; this.side = null; this.downSince = null; this.otherSince = null; }
  _use(side, t) {
    if (this.side && this.side !== side) this.events.switched++;
    this.side = side; this.downSince = null; this.otherSince = null; this.handAt = t;
    this.sx.reset(); this.sy.reset(); this.sx.minCut = this.sy.minCut = this.steady ? HAND.restCut : 1.1; this.fresh = !this.visible;
  }
  _cross(on, t) {
    if (on) { this.crossSince ??= t; this.crossFill = clamp((t - this.crossSince) / HAND.crossMs, 0, 1); }
    else { this.crossSince = null; this.crossFill = 0; }
  }
  rest() { this._cross(false); } // the X sign does not count now (a hug looks just like it)
  // True once, when the X sign has been held long enough.
  takeCross() {
    if (this.crossFill < 1) return false;
    this.crossSince = performance.now() + 1500; this.crossFill = 0; // needs to be released first
    return true;
  }

  _aim(el) {
    if (el === this.target) return;
    this.target?.classList.remove('hand-hover');
    this.target = el; this.fill = 0; this.targetAt = performance.now();
    if (el) { el.classList.add('hand-hover'); this.onHover?.(el); }
  }

  _buttons(roots) {
    const out = [];
    for (const root of roots) for (const b of root.matches('button') ? [root] : root.querySelectorAll('button')) {
      if (b.disabled || 'nohand' in b.dataset) continue;
      const r = b.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) continue;
      out.push([b, r]);
    }
    return out;
  }

  // Every frame: move the cursor, find the button under it, fill the ring, press.
  frame(dt, now) {
    const roots = this.scope();
    const on = roots.length > 0 && this.side != null && now - this.seenAt < 600;
    if (on !== this.visible) { this.visible = on; this.el.hidden = !on; if (!on) this._aim(null); }
    if (!on) return;
    const k = 1 - Math.exp(-dt * 18), mx = (this.tx - this.x) * k, my = (this.ty - this.y) * k;
    this.x += mx; this.y += my;
    this.speed += (Math.hypot(mx * innerWidth / innerHeight, my) / Math.max(dt, 0.01) - this.speed) * Math.min(1, dt * 8);
    const px = this.x * innerWidth, py = this.y * innerHeight, unit = innerHeight / 100;
    const gap = (r) => Math.hypot(Math.max(r.left - px, 0, px - r.right), Math.max(r.top - py, 0, py - r.bottom));
    let best = null, bestD = HAND.snap * unit, cur = null, curD = Infinity, curR = null, bestR = null;
    for (const [b, r] of this._buttons(roots)) {
      const d = gap(r);
      if (b === this.target) { cur = b; curD = d; curR = r; }
      if (d < bestD) { best = b; bestD = d; bestR = r; }
    }
    // A caught button is kept while the cursor stays near it: a shaky hand doesn't lose it.
    // It goes to another one only when the cursor is inside that one and off this one.
    if (cur && curD < HAND.keep * unit && !(best && best !== cur && bestD === 0 && curD > 1.5 * unit)) { best = cur; bestR = curR; }
    if (now < this.holdUntil) { best = null; bestR = null; }
    this._aim(best);
    if (best) {
      // Only a hand that came to rest on the button presses it; moving on empties the ring.
      const step = (dt * 1000) / (this.dwellMs * (+best.dataset.slow || 1));
      if (now - this.targetAt > HAND.settleMs) {
        const s = this.speed / HAND.steady;
        if (s < 1) { if (this.fill === 0) this.onStart?.(best); this.fill += step; }
        else if (s > HAND.wobble) this.fill = Math.max(0, this.fill - step * 1.5); // moving on: the ring empties
      }
      if (this.fill >= 1) {
        this.fill = 0; this.holdUntil = now + HAND.againMs;
        best.classList.add('hand-press'); setTimeout(() => best.classList.remove('hand-press'), 200);
        this._aim(null);
        this.onPress?.(best); best.click();
      }
    }
    // Drawn a little onto the caught button, so it looks caught; the button is chosen by the hand itself.
    this.lock += ((bestR ? 1 : 0) - this.lock) * Math.min(1, dt * 14);
    if (bestR) this.lockAt = [clamp(px, bestR.left + bestR.width * 0.3, bestR.right - bestR.width * 0.3), clamp(py, bestR.top + bestR.height * 0.3, bestR.bottom - bestR.height * 0.3)];
    const pl = this.lockAt ? HAND.pull * this.lock : 0, dx = this.lockAt ? (this.lockAt[0] - px) * pl : 0, dy = this.lockAt ? (this.lockAt[1] - py) * pl : 0;
    this.el.style.transform = `translate(${(px + dx).toFixed(1)}px, ${(py + dy).toFixed(1)}px) translate(-50%, -50%)`;
    this.el.style.opacity = this.shy && !best ? '0' : '1'; // practice: only near a button
    this.el.classList.toggle('left', this.side === 'L');
    this.arc.style.strokeDashoffset = String(264 * (1 - clamp(this.fill, 0, 1)));
  }
}
