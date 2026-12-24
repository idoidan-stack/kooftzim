// A computer that cannot keep up in a game: after 4 slow seconds in a row the picture is drawn a little
// smaller, twice at most and only until the page is closed. Smooth movement matters more than fine edges.
export const EASE = { slow: 24, wait: 4000, warm: 3000, steps: [1, 0.82, 0.66] };
export class Ease {
  constructor() { this.step = 0; this.since = 0; this.start = 0; this.last = 0; }
  // fps: pictures in the last second. Returns the new factor when it changes, otherwise null.
  tick(now, fps, playing) {
    const gap = now - this.last > 500; this.last = now; // the page was hidden, or something was loading
    if (!playing || gap) { this.start = 0; this.since = 0; return null; }
    this.start ||= now;
    if (now - this.start < EASE.warm || fps >= EASE.slow) { this.since = 0; return null; }
    this.since ||= now;
    if (now - this.since < EASE.wait || this.step >= EASE.steps.length - 1) return null;
    this.since = 0; this.start = now;
    return EASE.steps[++this.step];
  }
}
