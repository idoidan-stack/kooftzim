// Original obstacle models (all built from primitives, no external art):
// road barrier (jump), round flying "puff-bird" (duck), crate pile (move aside),
// and the yellow pose wall with a black silhouette.
import * as THREE from '../vendor/three/three.module.js';
import { drawPoseSilhouette } from './poses.js';

export const TAG_STYLE = {
  jump:  { color: '#ff7a00', word: 'קפיצה!' },
  duck:  { color: '#7b4dff', word: 'למטה!' },
  left:  { color: '#10a85a', word: 'שמאלה!' },
  right: { color: '#10a85a', word: 'ימינה!' },
  pose:  { color: '#ff2f7d', word: 'אותה תנוחה!' },
};

const cache = new Map();
function once(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
}
function canvasTex(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

// --- Round tag with an icon of the move + a Hebrew word -------------------
function drawFigure(g, x, y, s, kind, color) {
  g.strokeStyle = '#222'; g.fillStyle = '#222';
  g.lineWidth = s * 0.13; g.lineCap = 'round'; g.lineJoin = 'round';
  const line = (pts) => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.stroke(); };
  const head = (hx, hy) => { g.beginPath(); g.arc(hx, hy, s * 0.13, 0, Math.PI * 2); g.fill(); };
  const arrow = (ax, ay, dir) => { // dir: 'up' | 'down' | 'left' | 'right'
    g.save(); g.translate(ax, ay);
    g.rotate({ up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }[dir]);
    g.fillStyle = color; g.beginPath();
    g.moveTo(0, -s * 0.42); g.lineTo(s * 0.3, -s * 0.08); g.lineTo(s * 0.12, -s * 0.08);
    g.lineTo(s * 0.12, s * 0.3); g.lineTo(-s * 0.12, s * 0.3); g.lineTo(-s * 0.12, -s * 0.08);
    g.lineTo(-s * 0.3, -s * 0.08); g.closePath(); g.fill(); g.restore();
  };
  if (kind === 'jump') {
    // A child in the air with knees tucked, above a little striped barrier.
    const fx = x - s * 0.12;
    head(fx, y - s * 0.5);
    line([[fx, y - s * 0.36], [fx, y - s * 0.05]]);                                   // body
    line([[fx - s * 0.24, y - s * 0.45], [fx, y - s * 0.28], [fx + s * 0.24, y - s * 0.45]]); // arms up
    line([[fx, y - s * 0.05], [fx - s * 0.2, y + s * 0.02], [fx - s * 0.08, y + s * 0.16]]);  // tucked leg
    line([[fx, y - s * 0.05], [fx + s * 0.16, y + s * 0.04], [fx + s * 0.04, y + s * 0.18]]); // tucked leg
    g.fillStyle = color;                                                              // barrier
    g.fillRect(fx - s * 0.36, y + s * 0.3, s * 0.72, s * 0.1);
    g.fillRect(fx - s * 0.32, y + s * 0.4, s * 0.06, s * 0.1);
    g.fillRect(fx + s * 0.26, y + s * 0.4, s * 0.06, s * 0.1);
    arrow(x + s * 0.42, y - s * 0.1, 'up');
  } else if (kind === 'duck') {
    head(x - s * 0.05, y + s * 0.0);
    line([[x - s * 0.2, y + s * 0.1], [x - s * 0.35, y + s * 0.3]]);
    line([[x - s * 0.35, y + s * 0.3], [x - s * 0.15, y + s * 0.42], [x - s * 0.35, y + s * 0.55]]);
    line([[x - s * 0.25, y + s * 0.15], [x + s * 0.05, y + s * 0.3]]);
    arrow(x + s * 0.38, y + s * 0.05, 'down');
  } else if (kind === 'left' || kind === 'right') {
    head(x, y - s * 0.4);
    line([[x, y - s * 0.25], [x, y + s * 0.1]]);
    line([[x - s * 0.22, y - s * 0.05], [x, y - s * 0.18], [x + s * 0.22, y - s * 0.05]]);
    line([[x - s * 0.15, y + s * 0.45], [x, y + s * 0.1], [x + s * 0.15, y + s * 0.45]]);
    arrow(x + (kind === 'left' ? -s * 0.55 : s * 0.55), y, kind);
  } else if (kind === 'pose') {
    head(x, y - s * 0.4);
    line([[x, y - s * 0.25], [x, y + s * 0.1]]);
    line([[x - s * 0.45, y - s * 0.4], [x, y - s * 0.18], [x + s * 0.45, y - s * 0.4]]);
    line([[x - s * 0.3, y + s * 0.45], [x, y + s * 0.1], [x + s * 0.3, y + s * 0.45]]);
  }
}

export function tagTexture(kind) {
  return once('tag:' + kind, () => {
    const { color, word } = TAG_STYLE[kind];
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    g.beginPath(); g.arc(128, 128, 116, 0, Math.PI * 2);
    g.fillStyle = '#ffffff'; g.fill();
    g.lineWidth = 14; g.strokeStyle = color; g.stroke();
    drawFigure(g, 128, 98, 110, kind, color);
    g.direction = 'rtl'; g.textAlign = 'center'; g.fillStyle = color;
    let size = 44; // shrink long words so they stay inside the circle
    do { g.font = `bold ${size}px "Segoe UI", Arial, sans-serif`; size -= 2; } while (g.measureText(word).width > 170 && size > 20);
    g.fillText(word, 128, 210);
    return canvasTex(c);
  });
}

export function makeTag(kind, scale = 1.5) {
  const mat = new THREE.SpriteMaterial({ map: tagTexture(kind), transparent: true, depthWrite: false, fog: false });
  const s = new THREE.Sprite(mat);
  s.scale.set(scale, scale, 1);
  return s;
}

// Soft round shadow blob under objects (fake shadow, no shadow maps).
function shadowBlob(w, d) {
  const mat = once('shadowMat', () => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 4, 32, 32, 31);
    grd.addColorStop(0, 'rgba(0,0,0,0.38)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    return new THREE.MeshBasicMaterial({ map: canvasTex(c), transparent: true, depthWrite: false });
  });
  const geo = once('shadowGeo', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(w, 1, d); m.position.y = 0.02;
  return m;
}

// --- Barrier (jump) ---------------------------------------------------------
export function makeBarrier(width = 3) {
  const stripeMat = once('stripeMat', () => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 32;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 32);
    g.fillStyle = '#ff4d1a';
    for (let x = -32; x < 160; x += 32) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 16, 0); g.lineTo(x + 32, 0); g.lineTo(x + 16, 32); g.fill(); }
    const t = canvasTex(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1);
    return lam('#ffffff', { map: t });
  });
  const legGeo = once('legGeo', () => new THREE.BoxGeometry(0.08, 0.95, 0.08));
  const legMat = once('legMat', () => lam('#d8dde3'));
  const lightGeo = once('lightGeo', () => new THREE.BoxGeometry(0.16, 0.16, 0.12));
  const lightMat = once('lightMat', () => new THREE.MeshBasicMaterial({ color: '#ffd400' }));

  const g = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(width, 0.36, 0.1), stripeMat);
  board.position.y = 0.7;
  g.add(board);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(sx * (width / 2 - 0.2), 0.45, sz * 0.16);
      leg.rotation.x = sz * 0.32;
      g.add(leg);
    }
    const light = new THREE.Mesh(lightGeo, lightMat);
    light.position.set(sx * (width / 2 - 0.2), 0.96, 0);
    g.add(light);
  }
  g.add(shadowBlob(width + 0.6, 0.9));
  const tag = makeTag('jump'); tag.position.y = 2.1; g.add(tag);
  g.userData = { kind: 'jump', tag };
  return g;
}

// --- Puff-bird (duck): an original round flying creature -------------------
export function makeCreature() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), lam('#ff5fa2', { flatShading: true }));
  const belly = new THREE.Mesh(new THREE.IcosahedronGeometry(0.33, 1), lam('#ffe3f0', { flatShading: true }));
  belly.position.set(0, -0.12, 0.26);
  const eyeW = lam('#ffffff'), eyeB = new THREE.MeshBasicMaterial({ color: '#1b1b2f' });
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 1), eyeW);
    e.position.set(sx * 0.18, 0.14, 0.4);
    const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 0), eyeB);
    p.position.set(sx * 0.18, 0.14, 0.53);
    g.add(e, p);
  }
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 4), lam('#ffb703', { flatShading: true }));
  beak.rotation.x = Math.PI / 2; beak.position.set(0, -0.02, 0.55);
  const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 4), lam('#ff5fa2', { flatShading: true }));
  tuft.position.set(0, 0.56, 0); tuft.rotation.z = 0.3;
  const wingGeo = new THREE.BoxGeometry(0.75, 0.05, 0.4).translate(0.37, 0, 0);
  const wingMat = lam('#ffd166', { flatShading: true });
  const wings = [];
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.4, 0.05, 0);
    pivot.scale.x = sx;
    pivot.add(new THREE.Mesh(wingGeo, wingMat));
    g.add(pivot); wings.push(pivot);
  }
  g.add(body, belly, beak, tuft);
  const shadow = shadowBlob(1.2, 1.0); g.add(shadow);
  const tag = makeTag('duck'); tag.position.y = 1.05; g.add(tag);
  g.userData = { kind: 'duck', wings, shadow, tag, flyY: 1.45 };
  return g;
}

export function animateCreature(g, t) {
  const u = g.userData;
  const flap = Math.sin(t * 14) * 0.65;
  u.wings[0].rotation.z = flap; u.wings[1].rotation.z = flap;
  g.position.y = u.flyY + Math.sin(t * 3) * 0.08;
  u.shadow.position.y = 0.02 - g.position.y;
}

// --- Crate pile on one half of the road (move aside) -----------------------
export function makeSideBlock() {
  const crateMat = once('crateMat', () => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#d9a05b'; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = '#9c6b30'; g.lineWidth = 6; g.strokeRect(3, 3, 58, 58);
    g.beginPath(); g.moveTo(6, 6); g.lineTo(58, 58); g.stroke();
    return lam('#ffffff', { map: canvasTex(c) });
  });
  const crateGeo = once('crateGeo', () => new THREE.BoxGeometry(1.1, 1.1, 1.1).translate(0, 0.55, 0));
  const g = new THREE.Group();
  // Two rows of crates, ~4.4 m wide: covers one half of the road plus the middle.
  const spots = [[-1.65, 0, 0], [-0.55, 0, 0.1], [0.55, 0, -0.05], [1.65, 0, 0.05], [-1.1, 1.1, 0], [0, 1.1, 0.05], [1.1, 1.1, -0.05]];
  for (const [x, y, z] of spots) {
    const m = new THREE.Mesh(crateGeo, crateMat);
    m.position.set(x, y, z); m.rotation.y = (Math.random() - 0.5) * 0.3;
    g.add(m);
  }
  g.add(shadowBlob(5, 1.6));
  g.userData = { kind: 'side', tags: { left: makeTag('left'), right: makeTag('right') } };
  for (const t of Object.values(g.userData.tags)) { t.position.y = 3; g.add(t); }
  return g;
}

// side: which half of the road is blocked: -1 = left (player must go right), +1 = right.
export const SIDE_BLOCK_X = 1.8; // center of the crate pile, from the road's middle

export function placeSideBlock(g, side, laneWidth) {
  g.position.x = side * SIDE_BLOCK_X;
  const go = side < 0 ? 'right' : 'left';
  g.userData.side = side;
  g.userData.tags.left.visible = go === 'left';
  g.userData.tags.right.visible = go === 'right';
  // Put the tag over the free lane so it shows where to go.
  g.userData.tags[go].position.x = -side * laneWidth - side * SIDE_BLOCK_X;
}

// --- Pose wall -------------------------------------------------------------
export function makeWall(poseKey, width = 8.4, height = 4.2) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#ffd21f'; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = 'rgba(190,140,0,0.35)'; g.lineWidth = 2; // brick pattern
  for (let row = 0, y = 0; y < 256; row++, y += 24) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
    for (let x = (row % 2) * 30; x < 512; x += 60) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 24); g.stroke(); }
  }
  g.strokeStyle = '#e0a800'; g.lineWidth = 10; g.strokeRect(5, 5, 502, 246);
  drawPoseSilhouette(g, poseKey, 256, 246, 205, '#111111');
  const front = lam('#ffffff', { map: canvasTex(c) });
  const side = once('wallSide', () => lam('#f2c200'));
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.35).translate(0, height / 2, 0),
    [side, side, side, side, front, side]);
  // Green copy of the silhouette in front of the wall: its opacity shows how close
  // the child's pose is, and it lights up fully when the pose matches.
  const gc = document.createElement('canvas'); gc.width = 512; gc.height = 256;
  drawPoseSilhouette(gc.getContext('2d'), poseKey, 256, 246, 205, '#39ff88');
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: canvasTex(gc), transparent: true, opacity: 0, depthWrite: false, fog: false }));
  glow.position.set(0, height / 2, 0.19);
  const body = new THREE.Group(); // tips over as one piece
  body.add(mesh, glow);
  const w = new THREE.Group();
  w.add(body, shadowBlob(width + 1, 1.4));
  const tag = makeTag('pose', 1.7); tag.position.y = height + 0.9; body.add(tag);
  w.userData = { kind: 'pose', pose: poseKey, tag, glow, body };
  return w;
}
