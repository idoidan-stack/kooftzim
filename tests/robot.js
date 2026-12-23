// Pretend players for trying the games in a browser without a camera (from the console):
//   const { start } = await import('/tests/robot.js'); start(2);
// They see the game's own state and move like people would; the pose is fed in as if it came
// from the camera, 12 times a second, with a little noise.
import { fakeBody, groundBody } from './fake-body.js';
import { answer } from '../src/laser/rules.js';
import { Actor } from '../src/guest/actor.js';
import { MirrorActor } from '../src/mirrors/player.js';
import { CityActor } from '../src/city/player.js';
import { drawRoom } from '../src/guest/drawn.js';
import { dance } from '../src/duet/dance.js';

const reach = (dx, dy, u, f, out) => { // two-bone arm: directions of the upper and lower arm
  const d = Math.max(0.12, Math.min(Math.hypot(dx, dy), (u + f) * 0.985)), a = Math.atan2(dy, dx), A = Math.acos(Math.max(-1, Math.min(1, (u * u + d * d - f * f) / (2 * u * d))));
  const t = a - out * A, ex = Math.cos(t) * u, ey = Math.sin(t) * u, fx = Math.cos(a) * d - ex, fy = Math.sin(a) * d - ey;
  return { upper: [Math.cos(t), Math.sin(t), 0], fore: [fx / f, fy / f, 0] };
};
// Arms with the wrists at (out, up) in torso lengths from the shoulders.
const armTo = (out, up) => { const a = reach(out * 0.48, up * 0.48, 0.27, 0.25, 1); return { upper: a.upper, fore: [a.fore[0], a.fore[1], 0.001] }; };
export const arms = (L, R = L) => { const a = armTo(...L), b = armTo(...R); return { upperL: a.upper, foreL: a.fore, upperR: b.upper, foreR: b.fore }; };
const T2 = Math.PI * 2, sin = Math.sin, cos = Math.cos;
const MOVE = { // p = seconds → pose
  march: (p) => { const q = p * 1.8, k = 0.3 * Math.max(0, sin((q % 1) * Math.PI)), L = Math.floor(q) % 2 ? 'L' : 'R'; return { [`thigh${L}`]: [0.05, -1 + k, k * 0.9], [`shin${L}`]: [0, -1, 0] }; },
  stir: (p) => arms([-0.2 + 0.28 * cos(p * 5), -0.55 + 0.25 * sin(p * 5)], [-0.2 - 0.28 * cos(p * 5), -0.55 + 0.25 * sin(p * 5)]),
  shake: (p) => arms([0.2, -0.3 + 0.16 * sin(p * 16)], [0.2, -0.3 - 0.16 * sin(p * 16)]), climb: (p) => arms([0.1, 0.45 + 0.45 * sin(p * 6.5)], [0.1, 0.45 - 0.45 * sin(p * 6.5)]),
};
export const robot = { gone: [false, false], still: false, pose: null, timer: null }; // pose: hold this one (a fakeBody pose)

// Who blinked first?: drawn faces instead of the camera. robot.blinkAt = [seconds, seconds]: when
// each one blinks in a round; robot.faceSize: 1 = about a meter away.
function faces(K, n) {
  const C = faces.c ??= Object.assign(document.createElement('canvas'), { width: 640, height: 360 }), g = C.getContext('2d'), R = K.worldOf('blink').rules, now = performance.now() / 1000; K.huntEye.source = C; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#b9c4cf'; g.fillRect(0, 0, 640, 360);
  for (let i = 0; i < n; i++) {
    if (robot.gone[i]) continue; const at = robot.blinkAt?.[i] ?? 99, shut = R?.phase === 'stare' ? R.t > at && R.t < at + 0.3 : R?.phase === 'flies' ? (now + i * 0.4) % 1.1 < 0.28 : R?.phase === 'rest' ? R.t > 1 && R.t < 5 : false, k = 0.5 * (robot.faceSize ?? 0.7), x = n > 1 ? (i ? 480 : 160) : 320;
    const el = (c, ex, ey, a, b) => { g.fillStyle = c; g.beginPath(); g.ellipse(ex, ey, a, b, 0, 0, 7); g.fill(); }; g.setTransform(k, 0, 0, k, x + Math.sin(now * 0.9 + i) * 3, 165 + Math.sin(now * 1.3 + i) * 2);
    el('#39507a', 0, 310, 220, 130); g.fillStyle = '#c08c6e'; g.fillRect(-40, 110, 80, 90); el('#5a3a28', 0, -30, 125, 150); el('#d9a483', 0, 0, 105, 140);
    for (const s of [-1, 1]) { el('#c48f70', s * 42, -22, 26, 15); if (shut) { g.strokeStyle = '#3a2418'; g.lineWidth = 4; g.beginPath(); g.arc(s * 42, -30, 20, 0.5, 2.6); g.stroke(); } else { el('#fff', s * 42, -22, 21, 10); el('#3a2a20', s * 42, -22, 9, 9); } g.strokeStyle = '#4a2f20'; g.lineWidth = 8; g.beginPath(); g.arc(s * 42, -20, 36, 3.9, 5.5); g.stroke(); }
    g.strokeStyle = '#a8745a'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, -20); g.lineTo(-10, 32); g.lineTo(12, 34); g.stroke(); el('#b4544e', 0, 72, 32, 10);
  }
}

// Color hunt: a drawn living room instead of the camera, with people who bring things closer.
const THINGS = ['#b8262e', '#e6c02c', '#3a8f4c', '#2f59ac', '#75409f', '#e07aa8'];
function room(K, n, still) {
  const c = room.c ??= Object.assign(document.createElement('canvas'), { width: 640, height: 360 }), g = c.getContext('2d'), R = K.worldOf('hunt').rules, box = (col, ...r) => { g.fillStyle = col; g.fillRect(...r); }, disc = (col, x, y, r) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }; K.huntEye.source = c;
  box(robot.wall ?? '#cfc6b8', 0, 0, 640, 360); box('#8a6a4c', 0, 270, 640, 90); box('#6f7680', 60, 190, 150, 100); box('#7a5638', 470, 90, 120, 180); box('#dfe6ea', 270, 30, 110, 80);
  for (let i = 0; i < n; i++) {
    const x = n > 1 ? (i ? 460 : 180) : 320, l = R?.lanes[i]; disc('#c98e68', x, 120, 34); disc('#4a2f22', x, 100, 32); disc('#c98e68', x, 128, 28); box('#59606c', x - 42, 156, 84, 130); if (!R || still) continue;
    const rain = R.name === 'rainbow', k = rain ? Math.floor(Math.max(0, R.t) / 3) % 6 : l.color, p = rain ? (R.t > 1 ? (R.t % 3) - 0.5 : 0) : l.phase === 'seek' ? (l.p - 4) / 1.5 : 0; if (k == null || p <= 0) continue;
    const z = Math.min(1, p); disc('#c98e68', x + 20, 210 + 30 * z, 20 + 22 * z); disc(THINGS[k], x, 200, 8 + 62 * z); // the hand and the thing in it
  }
}

export function start(n = 1, { speed = 2.6, fps = 12 } = {}) {
  const K = window.kooftzim; robot.timer?.stop(); K._test.setCameraOk(true);
  const me = [0, 1].map(() => ({ hands: [[-0.25, 0.6], [0.25, 0.6]], beat: 0 })), motions = [K.motion, K.motion2];
  robot.timer = every(1000 / fps, () => {
    const now = performance.now(), dt = 1 / fps, W = document.body.dataset.game && K.state !== 'home' && !['runner', 'garden'].includes(document.body.dataset.game) ? K.worldOf(document.body.dataset.game) : null;
    for (let i = 0; i < n; i++) {
      const M = me[i], mid = n > 1 ? (i ? 0.68 : 0.32) : 0.5; let pose = {}, o = { x: mid, scale: n > 1 ? 0.8 : 1 };
      if (robot.gone[i]) { motions[i].update(null, now, null); continue; }
      if (K.state === 'moon' && W && !robot.still) {
        const p = W.people[i], s = p.s, hx = p.root.position.x, sh = s.thigh + s.shin + s.foot + s.torso * 0.95;
        const list = W.items.filter((q) => !q.over && q.kind !== 'grumpy' && q.age > 0.3 && Math.abs(q.x - hx) < 1.2 && (q.kind !== 'meteor' || q.age > q.flight - 0.7)).sort((a, b) => b.age - a.age);
        const big = list.find((q) => q.big);
        [-1, 1].forEach((side, k) => {
          const q = big ?? list.find((c) => (c.x - hx) * side > -0.08), to = q ? (q.kind === 'storm' ? [q.x + Math.sin(now / 90) * 0.4, q.y] : [q.x + (big ? side * 0.12 : 0), q.y]) : [hx + side * 0.25, sh - 0.4], h = M.hands[k];
          const dx = to[0] - h[0], dy = to[1] - h[1], l = Math.hypot(dx, dy), v = Math.min(1, speed * dt * 2 / Math.max(l, 1e-3)); h[0] += dx * v; h[1] += dy * v;
          const a = reach(h[0] - (hx + side * s.sh), h[1] - sh, s.upper, s.fore, side), S = side > 0 ? 'R' : 'L', flip = (d) => [d[0] * side, d[1], d[2]];
          pose[`upper${S}`] = flip(a.upper); pose[`fore${S}`] = flip(a.fore);
        });
      } else if (K.state === 'wings' && W?.rules && !robot.still) {
        const R = W.rules, f = R.flyers[i], g = R.rings.find((r) => r.who === i && r.at > R.dist), dx = g ? g.x - f.x : 0, dy = g ? g.y - f.y : 0;
        M.beat = dy > -0.2 || M.beat % 1 > 0.1 ? M.beat + dt * 1.4 : 0; const up = Math.cos(M.beat * Math.PI * 2) * 0.8 - 0.1, tilt = Math.max(-0.7, Math.min(0.7, dx * 0.6));
        pose = M.beat ? { upperL: [1, up + tilt, 0.1], upperR: [1, up - tilt, 0.1] } : { upperL: [1, tilt, 0.1], upperR: [1, -tilt, 0.1] };
        if (dy < -1.2) o.hipY = 0.69;
      }
      else if (K.state === 'kitchen' && W && !robot.still) {
        const p = now / 1000, job = W.roles[i], food = W.items.find((q) => !q.over && q.who === i), dx = food ? food.x - W.x[i] : 0; M.at = (M.at ?? mid) - Math.max(-0.02, Math.min(0.02, dx * 0.12)); M.at = Math.max(mid - 0.3, Math.min(mid + 0.3, M.at)); o.x = M.at;
        if (job === 'stir') pose = MOVE.stir(p); else if (job === 'season') pose = MOVE.shake(p); else if (job === 'catch') pose = arms([-0.2, -0.75]);
        else if (job === 'flip') { if (W.ringK[i] != null && W.ringK[i] < 0.06 && p - (M.jump ?? 0) > 1.2) M.jump = p; const u = (p - (M.jump ?? 0)) / 0.45; if (u < 1) o.hipY = 0.6 - 0.05 * sin(u * Math.PI); }
      }
      else if (K.state === 'climb' && W?.rules && !robot.still) {
        const c = W.rules.climbers[i], l = W.rules.leaves.find((q) => q.who === i && !q.passed && !q.gone), want = mid - (l && l.at - c.y < 2.6 ? -l.side * 0.16 : 0); M.at = (M.at ?? mid) + Math.max(-0.02, Math.min(0.02, want - (M.at ?? mid))); o.x = M.at;
        pose = MOVE.climb(now / 1000 + i); if (W.rules.bird && Math.abs(W.rules.bird.left) < 0.5) o.hipY = 0.67;
      }
      else if (K.state === 'band' && W?.rules && !robot.still) {
        const R = W.rules, q = R.phase, b = R.pos, go = q.type === 'finale' || (q.type === 'copy' && q.who.includes(i)), m = q.type === 'finale' ? 'roll' : q.move, w = 0.5 - 0.5 * cos(b / 2 * T2);
        if (go) {
          if (m === 'clap') pose = arms([0.4 - 0.7 * w, -0.3]); else if (m === 'up') pose = arms([0.2, -0.8 + 1.7 * w]); else if (m === 'shake') pose = MOVE.shake(now / 1000); else if (m === 'sway') o.x = mid + 0.045 * sin(b / 4 * T2);
          else if (m === 'roll') { const u = now / 1000 * T2 * 1.4; pose = arms([-0.2 + 0.14 * cos(u), -0.4 + 0.18 * sin(u)], [-0.2 - 0.14 * cos(u), -0.4 - 0.18 * sin(u)]); }
          else if (m === 'jump') { const u = (b / 2) % 1; if (u < 0.35) o.hipY = 0.6 - 0.05 * sin(u / 0.35 * Math.PI); }
          else if (m === 'knees') { const k = 0.3 * Math.max(0, sin((b % 1) * Math.PI)), S = Math.floor(b) % 2 ? 'L' : 'R'; pose = { [`thigh${S}`]: [0.05, -1 + k, k * 0.9], [`shin${S}`]: [0, -1, 0] }; }
        }
      }
      else if (K.state === 'snow' && W?.rules && !robot.still) {
        const R = W.rules, p = R.players[i], b = R.coming.find((q) => q.who === i && !q.over), want = mid + (b ? (b.x > W.x(i) - 0.01 && b.x > p.home - 0.3 ? 0.14 : -0.14) : 0); M.at = (M.at ?? mid) + Math.max(-0.03, Math.min(0.03, want - (M.at ?? mid))); o.x = M.at;
        const u = (now / 1000 + i * 0.5) % 1.2; if (!p.balls) o.hipY = 0.68; else pose = u < 0.6 ? arms([0.3, -0.8], [0.25, -0.8 + 1.4 * Math.min(1, u / 0.4)]) : arms([0.3, -0.8], [0.25, 0.6 - 1.4 * Math.min(1, (u - 0.6) / 0.22)]);
      }
      else if (K.state === 'paint' && W?.rules && !robot.still) {
        const R = W.rules, half = n > 1 && R.name !== 'free', home = half ? (i ? -0.68 : 0.68) : 0, H = M.pen ??= [[0.3, 0], [-0.3, 0]], t = now / 1000;
        H.forEach((h, k) => { const dark = R.dots.filter((q) => !q.on && R.name === 'trace' && (!half || (i ? q.x < 0.1 : q.x > -0.1))).sort((a, b) => Math.hypot(a.x - h[0], a.y - h[1]) - Math.hypot(b.x - h[0], b.y - h[1])), q = dark[0], a = t * 1.3 + k * 2 + i, to = q ? [q.x, q.y] : [(k ? -1 : 1) * (0.5 + 0.5 * cos(a)), 0.75 * sin(a * 1.4)], dx = to[0] - h[0], dy = to[1] - h[1], l = Math.hypot(dx, dy) || 1, v = Math.min(l, 0.13); h[0] += dx / l * v; h[1] += dy / l * v; });
        const at = (h, d) => [d * (h[0] - home) / (half ? 0.8 : 1.05) - 0.354, h[1] / 1.12 + 0.12]; pose = arms(at(H[1], -1), at(H[0], 1));
      }
      else if (K.state === 'rescue' && W?.rules && !robot.still) {
        const R = W.rules, w = 0.5 + 0.5 * sin(now / 1000 * 7), f = R.flames.filter((q) => q.left > 0)[0], go = R.phase === 'go';
        if (go && R.name === 'tree') pose = arms([0.3, 0.55 - 1.1 * w], [0.3, -0.55 + 1.1 * w]);
        else if (go && R.name === 'fire') { const aims = R.aimer === i, want = aims && f ? mid + f.x / (n > 1 ? 6.5 : 5) : mid; M.at = (M.at ?? mid) + Math.max(-0.015, Math.min(0.015, want - (M.at ?? mid))); o.x = M.at; pose = R.pumper === i ? arms([0.1, -0.7 + 0.8 * w]) : arms([0.1, -0.2]); }
        else if (go && (R.name === 'path' || R.name === 'home')) { if (R.block) { if (R.block.t > 0.6 && R.block.t < 1.8) o.hipY = 0.68; } if (R.name === 'home') pose = arms([0.1, -0.45 + (i ? 0 : robot.tilt ?? 0)], [0.1, -0.45 - (n > 1 ? 0 : robot.tilt ?? 0)]); if (!R.block) pose = { ...pose, ...MOVE.march(now / 1000) }; }
      }
      else if (K.state === 'keeper' && W?.rules && !robot.still) {
        const R = W.rules, p = W.people[i], s = p.s, home = R.home(i), hx = p.root.position.x, sh = s.thigh + s.shin + s.foot + s.torso * 0.95, gain = n > 1 ? 4.6 : 4;
        if (R.kicker === i) { if (R.phase === 'wait' && R.p > 1 && now - (M.kick ?? -1e9) > 3000) { M.kick = now; M.side = Math.random() * 1.2 - 0.6; M.up = 0.5 + Math.random() * 0.7; } const u = (now - (M.kick ?? -1e9)) / 550; if (u < 1) { const f = sin(u * Math.PI), d = [0.05 + M.side * f, -1, M.up * 1.2 * f]; pose = { thighR: d, shinR: d }; } }
        else { const q = R.balls.filter((b) => !b.over && b.t > 0.45 && (R.keepers.length < 2 || b.who === i)).sort((a, b) => a.dur - a.t - b.dur + b.t)[0], to = q ? Math.max(-1.1, Math.min(1.1, q.x - home)) : 0; M.off = (M.off ?? 0) + Math.max(-1.3 * dt, Math.min(1.3 * dt, to - (M.off ?? 0))); o.x = mid - M.off / gain;
          [-1, 1].forEach((side, k) => { const to = q ? [q.x + side * 0.08, q.y] : [hx + side * 0.3, sh - 0.3], h = M.hands[k], dx = to[0] - h[0], dy = to[1] - h[1], l = Math.hypot(dx, dy), v = Math.min(1, speed * dt / Math.max(l, 1e-3)); h[0] += dx * v; h[1] += dy * v; const a = reach(h[0] - (hx + side * s.sh), h[1] - sh, s.upper, s.fore, side), S = side > 0 ? 'R' : 'L', flip = (d) => [d[0] * side, d[1], d[2]]; pose[`upper${S}`] = flip(a.upper); pose[`fore${S}`] = flip(a.fore); }); }
      }
      else if (K.state === 'shy' && W?.rules && !robot.still) { // robot.rude: runs, and moves while he asks to wait
        const R = W.rules, k = R.kind, t = now / 1000, go = R.phase === 'do' && R.t > 0.5, q = 0.5 + 0.5 * sin(t * 4); M.low = (M.low ?? 0) + ((go && k === 'low' ? 1 : 0) - (M.low ?? 0)) * 0.3; o.hipY = 0.6 + 0.09 * M.low;
        if (k === 'come' && (go || robot.rude)) pose = MOVE.march(robot.rude ? t * 3.2 : t); else if (robot.rude && k === 'wait' && R.frights < 3) pose = arms([0.2, -0.8 + 1.3 * q]); else if (go && k === 'wave') pose = arms([0.2, -0.8], [0.5 + 0.35 * sin(t * 8), 0.7]); else if (go && k === 'up') pose = arms([0.25, -0.7 + 1.6 * q]); else if (go && k === 'sway') o.x = mid + 0.05 * sin(t * 3); else if (go && k === 'shake') pose = MOVE.shake(t); else if (k === 'mirror') pose = arms([0.6, sin(t * 1.5)], [0.6, -sin(t * 1.5)]); else if (k === 'open' && go) pose = arms([1, 0.05]); else if (k === 'hug') pose = R.t < 1 ? arms([1, 0.05]) : arms([-0.55, -0.35], [-0.55, -0.2]);
      }
      else if (K.state === 'duet' && W?.rules && !robot.still) { // dances its own dance, and in the duet the partner's, in time with the echo
        const R = W.rules, duet = R.phase === 'duet', b = dance(duet || R.phase === 'record' ? R.t : now / 1000, duet ? R.partner(i) : i, { x: mid, scale: o.scale }); motions[i].update(b.lm, now, b.world); continue;
      }
      else if (K.state === 'laser' && W?.rules && !robot.still) { // jumps, ducks and steps aside just in time (robot.late: seconds late), and shows the safe its pose
        const R = W.rules, q = { x: mid, scale: o.scale }; let p = {};
        if (R.phase === 'room') { const w = R.walls.find((c) => !c.over && R.t > c.at - 1.6), u = w ? R.t - w.at - (robot.late ?? 0.05) : -9, a = w ? answer(w) : {}; if (a.jump && Math.abs(u) < 0.25) q.lift = 0.22 * Math.cos(u / 0.25 * Math.PI / 2); if (a.duck && u > -0.6 && u < 0.6) q.crouch = 1; if (a.step && u > -1.3 && u < 0.7) q.x -= a.step * 0.1 * q.scale * Math.min(1, (u + 1.3) / 0.5); }
        if (R.phase === 'vault' && R.t > 1.5) p = { handsUp: arms([0.15, 1.05]), tee: arms([1.05, 0]), star: { ...arms([0.8, 0.65]), thighL: [0.35, -1, 0], thighR: [0.35, -1, 0] }, oneHandUp: arms([0.2, -0.9], [0.15, 1.05]) }[R.pose];
        const b = groundBody(p, q); motions[i].update(b.lm, now, b.world); continue;
      }
      else if (['guest', 'guestEnd', 'mirrors', 'mirrorsEnd', 'city', 'cityEnd'].includes(K.state) && W?.rules) { // a good host: a drawn picture now, and where the body was in it a moment later (robot.lag, ms)
        const a = (M[K.state.replace('End', '')] ??= K.state.startsWith('city') ? new CityActor(i, n) : K.state.startsWith('mirrors') ? new MirrorActor(i, n) : new Actor(i, n)), lag = robot.lag ?? 110, all = (robot.guests ??= [null, null]), C = (robot.pic ??= Object.assign(document.createElement('canvas'), { width: 640, height: 360 })); a.lazy = robot.still || K.state.endsWith('End'); W.mirror.outside = true;
        const seen = a.step(dt, W.rules).lm; all[i] = seen; if (i === n - 1) { drawRoom(C.getContext('2d'), 640, 360, all.slice(0, n)); W.mirror.grab(now, C, 640, 360); } setTimeout(() => motions[i].update(seen, now, null), lag); continue;
      }
      else if (K.state === 'blink' && i === 0) faces(K, n);
      else if (K.state === 'hunt' && i === 0) room(K, n, robot.still);
      else if (K.state === 'run' && !robot.still) { // Runner: one modest step (0.6 torso lengths) when the crates are announced, and slow drifting in between
        const g = K.world.marker, T = 0.48 * 0.3 * 9 / 16; M.run ??= { at: 0, go: 0, home: 0 }; const q = M.run; q.home = 0.45 * sin(now / 4000); const go = g?.kind === 'side' ? (g.go === 'right' ? 1 : -1) : 0; if (go && !q.go) q.from = q.at; q.go = go;
        const want = go ? q.from + 0.6 * go : q.home; q.at += Math.max(-0.14, Math.min(0.14, want - q.at)); o.x = 0.5 - (q.at + 0.08 * sin(now / 1000 * 9)) * T; Object.assign(pose, MOVE.march(now / 1000)); if (g?.now && g.kind === 'jump') o.hipY = 0.53; if (g?.now && g.kind === 'duck') o.hipY = 0.68;
      }
      if (robot.pose) pose = robot.pose;
      const b = fakeBody(pose, o); for (let j = 0; j < 33; j++) { b.lm[j * 4] += (Math.random() - 0.5) * 0.003; b.lm[j * 4 + 1] += (Math.random() - 0.5) * 0.003; }
      motions[i].update(b.lm, now, b.world);
    }
  });
}
export function stop() { robot.timer?.stop(); }
// A hidden or covered window slows the page's timers and stops its animation. A worker's timer
// keeps going: the players use it, and keepRunning() lets the game itself run from it too.
function every(ms, fn) {
  const w = new Worker(URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`]))); w.onmessage = fn; return { stop: () => w.terminate() };
}
export function keepRunning(fps = 30) {
  const real = window.requestAnimationFrame; let list = [];
  window.requestAnimationFrame = (f) => { list.push(f); return list.length; };
  const t = every(1000 / fps, () => { const now = performance.now(), l = list; list = []; for (const f of l) f(now); });
  return () => { t.stop(); window.requestAnimationFrame = real; for (const f of list) real(f); };
}
export const wait = (ms) => new Promise((r) => { const t = every(ms, () => { t.stop(); r(); }); });
// For the console: await open('snow', 2) goes into a game through its real buttons, with that many
// pretend players; await until(/giant/) waits for the game's state or debug line.
export const errors = [];
export async function open(game, n = 1) {
  const K = window.kooftzim; if (!errors.on) { errors.on = true; addEventListener('error', (e) => { const m = `${e.message} ${e.filename}:${e.lineno}`; if (!errors.includes(m)) errors.push(m); }); errors.stop = keepRunning(); }
  K.go('home'); await wait(300); stop(); start(n); K.openGame(game, true); await wait(500); document.querySelector(`#seg-together [data-v="${n - 1}"]`)?.click(); await wait(600); document.getElementById('start-btn').click(); await wait(300); return K.state;
}
const line = () => `${window.kooftzim.state} ${window.kooftzim.crewGame()?.debugLine?.() ?? ''}`;
export async function until(re, ms = 40000, after = 0) { const t = performance.now(); while (performance.now() - t < ms && !re.test(line())) await wait(50); if (after) await wait(after); return `${line()}  stars ${document.getElementById('play-count').textContent} ${errors.join(' ')}`; }
