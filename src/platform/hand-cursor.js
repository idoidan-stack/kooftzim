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
  constructor({ scope, onHover, onPress }) {
    this.scope = scope; this.onHover = onHover; this.onPress = onPress;
    this.side = null;            // 'L' | 'R' = which hand is in use
    this.sx = new Smooth(); this.sy = new Smooth();
    this.tx = 0.5; this.ty = 0.5; this.x = 0.5; this.y = 0.5; // 0..1 of the screen
    this.dwellMs = 2000; this.targetAt = 0; this.speed = 0; // speed: screen heights per second
    this.lastT = 0; this.seenAt = -1e9; this.torso = null;
    this.target = null; this.fill = 0; this.holdUntil = 0; this.visible = false;
    this.crossSince = null; this.crossFill = 0;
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
    const T = this.torso;
    // hand position in torso lengths: dx + = the player's right, dy + = above the shoulders
    const hand = (wrist, finger, shoulder) => {
      if (V(wrist) < 0.45) return null;
      const f = V(finger) > 0.4 ? 0.5 : 0, x = X(wrist) * (1 - f) + X(finger) * f, y = Y(wrist) * (1 - f) + Y(finger) * f;
      return { dx: -((x - X(shoulder)) * aspect) / T, dy: (shY - y) / T };
    };
    const h = { L: hand(15, 19, 11), R: hand(16, 20, 12) };

    // X sign: the left wrist is on the right side and the right wrist is on the left side
    const mid = (w) => -((X(w) - shX) * aspect) / T, low = (w) => (shY - Y(w)) / T;
    const crossed = V(15) > 0.45 && V(16) > 0.45 && mid(15) - mid(16) > 0.12 && [15, 16].every((w) => low(w) > -0.95 && low(w) < 0.25 && Math.abs(mid(w)) < 0.75);
    this._cross(crossed, t);

    const raised = (s, lim) => h[s] && h[s].dy > lim;
    if (crossed) this.side = null;
    else {
      if (this.side && !raised(this.side, HAND.lower)) this.side = null;
      const other = this.side === 'L' ? 'R' : 'L';
      if (this.side && raised(other, HAND.raise) && h[other].dy > h[this.side].dy + 0.45) this._use(other);
      if (!this.side) {
        const up = ['R', 'L'].filter((s) => raised(s, HAND.raise)).sort((a, b) => h[b].dy - h[a].dy)[0];
        if (up) this._use(up);
      }
    }
    if (!this.side) return;
    const p = h[this.side], centre = this.side === 'R' ? HAND.centre : -HAND.centre;
    this.tx = clamp(this.sx.push(0.5 + (p.dx - centre) / HAND.width, dt), 0, 1);
    this.ty = clamp(this.sy.push((HAND.top - p.dy) / HAND.height, dt), 0, 1);
    if (this.fresh) { this.x = this.tx; this.y = this.ty; this.fresh = false; }
    this.seenAt = t;
  }

  _use(side) { this.side = side; this.sx.reset(); this.sy.reset(); this.fresh = !this.visible; }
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
    let best = null, bestD = HAND.snap * unit;
    for (const [b, r] of this._buttons(roots)) {
      const d = gap(r) - (b === this.target ? 2.5 * unit : 0); // stay on the current button unless clearly off it
      if (d < bestD) { best = b; bestD = d; }
    }
    if (now < this.holdUntil) best = null;
    this._aim(best);
    if (best) {
      // Only a hand that came to rest on the button presses it; moving on empties the ring.
      const step = (dt * 1000) / (this.dwellMs * (+best.dataset.slow || 1));
      if (now - this.targetAt > HAND.settleMs) this.fill = this.speed < HAND.steady ? this.fill + step : Math.max(0, this.fill - step * 1.5);
      if (this.fill >= 1) {
        this.fill = 0; this.holdUntil = now + HAND.againMs;
        best.classList.add('hand-press'); setTimeout(() => best.classList.remove('hand-press'), 200);
        this._aim(null);
        this.onPress?.(best); best.click();
      }
    }
    this.el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -50%)`;
    this.el.style.opacity = this.shy && !best ? '0' : '1'; // practice: only near a button
    this.el.classList.toggle('left', this.side === 'L');
    this.arc.style.strokeDashoffset = String(264 * (1 - clamp(this.fill, 0, 1)));
  }
}
