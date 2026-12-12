// Lightweight confetti for the "well done" screen: a 2D canvas at half resolution,
// ~120 pieces, runs for a few seconds and then stops drawing completely.
const COLORS = ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#ff7eb3', '#b980f0', '#ff9f43'];

export function confetti(canvas, { pieces = 120, ms = 3500 } = {}) {
  const scale = 0.5;
  const w = canvas.width = Math.round(innerWidth * scale);
  const h = canvas.height = Math.round(innerHeight * scale);
  const g = canvas.getContext('2d');
  const parts = Array.from({ length: pieces }, () => ({
    x: Math.random() * w, y: -Math.random() * h * 0.6,
    vx: (Math.random() - 0.5) * 60, vy: 60 + Math.random() * 90,
    r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 10,
    s: 4 + Math.random() * 5, c: COLORS[(Math.random() * COLORS.length) | 0],
  }));
  const start = performance.now();
  let last = start;
  canvas.hidden = false;
  function step(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    g.clearRect(0, 0, w, h);
    const fade = Math.min(1, (start + ms - now) / 600);
    g.globalAlpha = Math.max(0, fade);
    for (const p of parts) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; p.vx *= 0.99;
      g.save(); g.translate(p.x, p.y); g.rotate(p.r);
      g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      g.restore();
    }
    if (now - start < ms) requestAnimationFrame(step);
    else { g.clearRect(0, 0, w, h); canvas.hidden = true; }
  }
  requestAnimationFrame(step);
}
