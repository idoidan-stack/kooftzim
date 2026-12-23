// Target poses for the pose wall, as 2D stick-figure joints (as seen on the wall,
// y = 0 at the feet, ~1 at the top of the head). Used to draw the silhouette;
// joint-angle matching against MediaPipe comes in a later stage.
import { t } from './i18n.js';
export const POSES = {
  handsUp: {
    name: t('ידיים למעלה'),
    head: [0, 0.9],
    sh: [[-0.12, 0.79], [0.12, 0.79]], el: [[-0.16, 0.95], [0.16, 0.95]], ha: [[-0.17, 1.1], [0.17, 1.1]],
    hip: [[-0.08, 0.48], [0.08, 0.48]], kn: [[-0.09, 0.25], [0.09, 0.25]], ft: [[-0.1, 0.02], [0.1, 0.02]],
  },
  star: {
    name: t('כוכב'),
    head: [0, 0.9],
    sh: [[-0.12, 0.79], [0.12, 0.79]], el: [[-0.28, 0.86], [0.28, 0.86]], ha: [[-0.43, 0.94], [0.43, 0.94]],
    hip: [[-0.08, 0.48], [0.08, 0.48]], kn: [[-0.17, 0.25], [0.17, 0.25]], ft: [[-0.27, 0.02], [0.27, 0.02]],
  },
  oneHandUp: {
    name: t('יד אחת למעלה'),
    head: [0, 0.9],
    sh: [[-0.12, 0.79], [0.12, 0.79]], el: [[-0.15, 0.63], [0.16, 0.95]], ha: [[-0.16, 0.47], [0.17, 1.1]],
    hip: [[-0.08, 0.48], [0.08, 0.48]], kn: [[-0.09, 0.25], [0.09, 0.25]], ft: [[-0.1, 0.02], [0.1, 0.02]],
  },
  bendForward: {
    name: t('התכופפות קדימה'),
    head: [0, 0.6],
    sh: [[-0.13, 0.62], [0.13, 0.62]], el: [[-0.15, 0.45], [0.15, 0.45]], ha: [[-0.13, 0.3], [0.13, 0.3]],
    hip: [[-0.09, 0.5], [0.09, 0.5]], kn: [[-0.1, 0.26], [0.1, 0.26]], ft: [[-0.11, 0.02], [0.11, 0.02]],
  },
};

// Draw a filled silhouette. key = a name in POSES, or a pose object of the same shape. cx = center x, baseY = feet y (canvas px), h = figure height in px.
export function drawPoseSilhouette(g, key, cx, baseY, h, color) {
  const p = typeof key === 'string' ? POSES[key] : key;
  const P = ([x, y]) => [cx + x * h, baseY - y * h];
  g.save();
  g.strokeStyle = color; g.fillStyle = color;
  g.lineCap = 'round'; g.lineJoin = 'round';
  const seg = (pts, w) => {
    g.lineWidth = w * h; g.beginPath();
    const [x0, y0] = P(pts[0]); g.moveTo(x0, y0);
    for (const q of pts.slice(1)) { const [x, y] = P(q); g.lineTo(x, y); }
    g.stroke();
  };
  for (let i = 0; i < 2; i++) {
    seg([p.sh[i], p.el[i], p.ha[i]], 0.075);
    seg([p.hip[i], p.kn[i], p.ft[i]], 0.09);
  }
  // torso
  g.beginPath();
  for (const q of [p.sh[0], p.sh[1], p.hip[1], p.hip[0]]) { const [x, y] = P(q); g.lineTo(x, y); }
  g.closePath(); g.fill(); g.lineWidth = 0.06 * h; g.stroke();
  // neck + head
  const neck = [(p.sh[0][0] + p.sh[1][0]) / 2, (p.sh[0][1] + p.sh[1][1]) / 2];
  seg([neck, p.head], 0.06);
  const [hx, hy] = P(p.head);
  g.beginPath(); g.arc(hx, hy, 0.085 * h, 0, Math.PI * 2); g.fill();
  g.restore();
}
