// Draws the detected skeleton over the small mirrored camera preview.
const CONNECTIONS = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], // shoulders + arms
  [11, 23], [12, 24], [23, 24],                     // torso
  [23, 25], [25, 27], [24, 26], [26, 28],           // legs
];
const JOINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

export function drawSkeleton(ctx, lm, { mirror = true, color = '#39ff88', minVis = 0.4, clear = true } = {}) {
  const { width: w, height: h } = ctx.canvas;
  if (clear) ctx.clearRect(0, 0, w, h);
  if (!lm) return;
  const X = (i) => (mirror ? 1 - lm[i * 4] : lm[i * 4]) * w;
  const Y = (i) => lm[i * 4 + 1] * h;
  const vis = (i) => lm[i * 4 + 3] >= minVis;
  ctx.lineWidth = Math.max(2, w / 90);
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.beginPath();
  for (const [a, b] of CONNECTIONS) {
    if (!vis(a) || !vis(b)) continue;
    ctx.moveTo(X(a), Y(a)); ctx.lineTo(X(b), Y(b));
  }
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  for (const i of JOINTS) {
    if (!vis(i)) continue;
    ctx.beginPath(); ctx.arc(X(i), Y(i), ctx.lineWidth * (i === 0 ? 2.2 : 1), 0, Math.PI * 2); ctx.fill();
  }
}
