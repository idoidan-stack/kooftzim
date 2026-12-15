// The steady hand cursor against the old way, on a made-up shaky hand held still in front of a button:
// noisy points, fingers seen on and off, the wrist lost for a moment, the other hand jumping up.
const el = () => ({ hidden: true, style: {}, classList: { toggle() {}, add() {}, remove() {} }, innerHTML: '', querySelector: () => el() });
globalThis.document = { createElement: el, body: { appendChild() {} } };
const { HandCursor } = await import('../src/platform/hand-cursor.js');

let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());

function run(steady) {
  seed = 7;
  const c = new HandCursor({ scope: () => [] }); c.steady = steady;
  const xs = [], ys = []; let jumps = 0, px = null, py = null, gone = 0;
  for (let f = 0; f < 15 * 30; f++) {               // 30 s at 15 detections a second
    const t = f * 66.7, lm = new Float32Array(132), n = () => gauss() * 0.004;
    const put = (i, x, y, v = 0.95) => { lm[i * 4] = x + n(); lm[i * 4 + 1] = y + n(); lm[i * 4 + 3] = v; };
    for (let i = 0; i < 33; i++) put(i, 0.5, 0.6, 0.2);
    put(11, 0.56, 0.35); put(12, 0.44, 0.35); put(23, 0.54, 0.56); put(24, 0.46, 0.56);
    put(16, 0.36, 0.2, rnd() < 0.06 ? 0.3 : 0.9);                 // the hand in use, sometimes not seen
    put(20, 0.35, 0.16, 0.3 + rnd() * 0.3);                        // its fingers: seen on and off
    put(15, 0.62, rnd() < 0.04 ? 0.08 : 0.3, 0.9);                // the other hand jumps up now and then
    put(19, 0.62, 0.27, 0.2);
    c.detect(lm, 16 / 9, t);
    if (!c.side) { gone++; continue; }
    if (c.side !== 'R') { gone++; continue; }
    if (px != null && Math.hypot(c.tx - px, c.ty - py) > 0.05) jumps++;
    px = c.tx; py = c.ty; if (f > 30) { xs.push(c.tx); ys.push(c.ty * 9 / 16); }
  }
  const sd = (a) => { const m = a.reduce((s, v) => s + v, 0) / a.length; return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length); };
  return { shake: +(Math.hypot(sd(xs), sd(ys)) * 100).toFixed(2), jumps, lost: c.events.lost, switched: c.events.switched, away: gone };
}
// How long until the cursor follows a quick move across the screen (90% of the way)?
function lag(steady) {
  const c = new HandCursor({ scope: () => [] }); c.steady = steady;
  for (let f = 0; f < 60; f++) {
    const t = f * 66.7, k = Math.min(1, Math.max(0, (t - 1000) / 400)), lm = new Float32Array(132);
    const put = (i, x, y, v = 0.95) => { lm[i * 4] = x; lm[i * 4 + 1] = y; lm[i * 4 + 3] = v; };
    put(11, 0.56, 0.35); put(12, 0.44, 0.35); put(23, 0.54, 0.56); put(24, 0.46, 0.56); put(15, 0.6, 0.6, 0.9);
    put(16, 0.42 - 0.12 * k, 0.2); put(20, 0.42 - 0.12 * k, 0.16);
    c.detect(lm, 16 / 9, t);
    (c.track ??= []).push([t, c.tx]);
  }
  const a = c.track.find(([t]) => t >= 900)[1], b = c.track[c.track.length - 1][1];
  return Math.round(c.track.find(([t, x]) => t > 1000 && Math.abs(x - a) >= 0.9 * Math.abs(b - a))[0] - 1000);
}
const old = run(false), now = run(true), lagOld = lag(false), lagNew = lag(true);
console.log('lag ms (old, new)', lagOld, lagNew);
console.log('old', JSON.stringify(old)); console.log('new', JSON.stringify(now));
const ok = now.shake < old.shake * 0.8 && now.jumps <= old.jumps && now.lost < old.lost && now.switched < old.switched && lagNew <= lagOld + 120;
console.log(ok ? 'ok, hand-steady' : 'FAIL hand-steady'); process.exit(ok ? 0 : 1);
