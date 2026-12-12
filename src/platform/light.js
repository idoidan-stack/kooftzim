// Is the room too dark? Looks at the camera picture itself (a tiny copy of it, every 2 seconds,
// never kept or sent). A slow camera alone proves nothing: many cameras are slow in good light.
export const LIGHT = {
  dark: 50,          // average brightness 0..255 below this = dark, if the camera has also slowed down
  veryDark: 26,      // below this = dark in any case
  slowFps: 18,
  waitSec: 6,        // it has to stay dark this long
  showSec: 8,        // the hint goes away by itself...
  againSec: 240,     // ...and doesn't come back for this long
};

export class LightWatch {
  constructor(C = LIGHT) { this.C = C; this.level = null; this.since = null; this.until = 0; this.quiet = 0; }
  // brightness 0..255 (null = no picture), fps = camera pictures per second, seen = a player is
  // recognized well (then the light is good enough, whatever the numbers say). t in ms.
  // Returns whether to show the hint.
  update(brightness, fps, seen, t) {
    const C = this.C;
    if (brightness == null) { this.level = null; this.since = null; return false; }
    this.level = this.level == null ? brightness : this.level + (brightness - this.level) * 0.5;
    const dark = !seen && (this.level < C.veryDark || (this.level < C.dark && fps > 0 && fps < C.slowFps));
    if (!dark) { this.since = null; this.until = 0; return false; }
    this.since ??= t;
    if (t - this.since > C.waitSec * 1000 && t > this.quiet) { this.until = t + C.showSec * 1000; this.quiet = t + C.againSec * 1000; }
    return t < this.until;
  }
}

let canvas = null;
export function brightnessOf(video) {
  if (!video || video.readyState < 2) return null;
  if (!canvas) { canvas = document.createElement('canvas'); canvas.width = 24; canvas.height = 14; canvas.g = canvas.getContext('2d', { willReadFrequently: true }); }
  canvas.g.drawImage(video, 0, 0, 24, 14);
  const d = canvas.g.getImageData(0, 0, 24, 14).data; let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
  return sum / (d.length / 4);
}
