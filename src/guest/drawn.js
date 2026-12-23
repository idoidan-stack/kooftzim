// A drawn living room with drawn people, instead of the camera: when there is no camera, and for
// the tests and the pictures. Drawn as a camera sees it (not mirrored), from the same body points.
const shirt = ['#ff8a1f', '#22a35a'], hair = ['#6a3f24', '#8c4a22'];
export function drawRoom(g, W, H, bodies) {
  const box = (c, x, y, w, h, r = 0) => { g.fillStyle = c; g.beginPath(); g.roundRect(x * W, y * H, w * W, h * H, r * H); g.fill(); }, disc = (c, x, y, a, b = a) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
  box('#e7d3bd', 0, 0, 1, 1); box('#b98a62', 0, 0.8, 1, 0.2); box('#a87a54', 0, 0.8, 1, 0.012); box('#fff6e6', 0.07, 0.1, 0.2, 0.34, 0.02); box('#a9dcf2', 0.083, 0.125, 0.082, 0.29); box('#a9dcf2', 0.175, 0.125, 0.082, 0.29); disc('#8cc77c', 0.12 * W, 0.41 * H, 0.03 * W, 0.03 * H);
  box('#d8b48c', 0.77, 0.12, 0.13, 0.2, 0.01); box('#f7e9c8', 0.78, 0.137, 0.11, 0.166); disc('#ef8f6b', 0.835 * W, 0.22 * H, 0.03 * W, 0.045 * H); box('#5f93a8', 0.18, 0.55, 0.64, 0.3, 0.06); box('#6fa6bb', 0.21, 0.68, 0.58, 0.16, 0.04); box('#f3c25b', 0.24, 0.6, 0.1, 0.15, 0.03); box('#53808f', 0.15, 0.62, 0.07, 0.24, 0.04); box('#53808f', 0.78, 0.62, 0.07, 0.24, 0.04);
  box('#7b5a45', 0.925, 0.42, 0.008, 0.42); g.fillStyle = '#ffdf96'; g.beginPath(); g.moveTo(0.9 * W, 0.42 * H); g.lineTo(0.96 * W, 0.42 * H); g.lineTo(0.948 * W, 0.28 * H); g.lineTo(0.912 * W, 0.28 * H); g.fill(); disc('rgba(224,106,90,0.75)', 0.5 * W, 0.95 * H, 0.34 * W, 0.06 * H);
  bodies.forEach((lm, i) => {
    if (!lm) return; const p = (k) => [lm[k * 4] * W, lm[k * 4 + 1] * H], T = Math.hypot((lm[92] + lm[96] - lm[44] - lm[48]) / 2 * W, (lm[93] + lm[97] - lm[45] - lm[49]) / 2 * H), line = (c, w, ...k) => { g.strokeStyle = c; g.lineWidth = w * T; g.lineCap = g.lineJoin = 'round'; g.beginPath(); k.forEach((q, j) => g[j ? 'lineTo' : 'moveTo'](...p(q))); g.stroke(); }, skin = '#e8b08a', c = shirt[i];
    disc('rgba(0,0,0,0.18)', (p(27)[0] + p(28)[0]) / 2, Math.max(p(27)[1], p(28)[1]) + T * 0.08, T * 0.55, T * 0.1); line('#35508a', 0.28, 23, 25, 27); line('#35508a', 0.28, 24, 26, 28); for (const k of [27, 28]) disc('#f4f1ea', p(k)[0], p(k)[1] + T * 0.06, T * 0.16, T * 0.09);
    line(skin, 0.15, 11, 13, 15); line(skin, 0.15, 12, 14, 16); for (const k of [15, 16]) { const a = p(k), f = p(k + 4); disc(skin, (a[0] + f[0]) / 2, (a[1] + f[1]) / 2, T * 0.105); }
    line(c, 0.24, 11, 13); line(c, 0.24, 12, 14); g.fillStyle = c; g.beginPath(); g.moveTo(...p(11)); g.lineTo(...p(12)); g.lineTo(...p(24)); g.lineTo(...p(23)); g.closePath(); g.fill(); line(c, 0.3, 11, 12, 24, 23, 11);
    const [nx, ny] = p(0), r = T * 0.27; g.strokeStyle = skin; g.lineWidth = T * 0.2; g.beginPath(); g.moveTo(nx, ny); g.lineTo((p(11)[0] + p(12)[0]) / 2, (p(11)[1] + p(12)[1]) / 2 - T * 0.05); g.stroke(); disc(hair[i], nx, ny - T * 0.1, r * 1.12, r * 1.1); disc(skin, nx, ny, r, r * 1.08); g.fillStyle = hair[i]; g.beginPath(); g.ellipse(nx, ny - T * 0.17, r * 1.02, r * 0.52, 0, Math.PI, 0); g.fill(); for (const d of [-1, 1]) { disc('#33241c', nx + d * r * 0.38, ny - T * 0.01, r * 0.11, r * 0.14); disc('rgba(255,120,120,0.35)', nx + d * r * 0.6, ny + r * 0.35, r * 0.17, r * 0.1); }
    g.strokeStyle = '#8c3b35'; g.lineWidth = r * 0.09; g.beginPath(); g.arc(nx, ny + r * 0.28, r * 0.32, 0.25, Math.PI - 0.25); g.stroke();
  });
}
