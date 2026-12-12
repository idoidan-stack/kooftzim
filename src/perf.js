// Stage 1: performance test — the street scene + MediaPipe together, with FPS counters
// and an automatic benchmark (key B) that tries several settings and saves the results.
import * as THREE from '../vendor/three/three.module.js';
import { Street, addSunlight, ROAD_HALF } from './street.js';
import { makeBarrier, makeCreature, makeSideBlock, makeWall, animateCreature, placeSideBlock } from './obstacles.js';
import { PoseTracker } from './pose-client.js';
import { drawSkeleton } from './skeleton-draw.js';

const params = new URLSearchParams(location.search);
const state = {
  scale: parseFloat(params.get('scale') ?? '0.75'),
  det: params.get('det') ?? 'worker',
  delegate: (params.get('delegate') ?? 'GPU').toUpperCase(),
  speed: 7,
  debug: true,
  fpsCap: parseInt(params.get('cap') ?? '0', 10), // 0 = no cap
};

const $ = (id) => document.getElementById(id);
const canvas = $('game'), video = $('video'), skel = $('skel'), debugEl = $('debug'), msgEl = $('msg');
const skelCtx = skel.getContext('2d');

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(66, 16 / 9, 0.1, 600);
camera.position.set(0, 1.2, 0);
camera.rotation.x = -0.06;
addSunlight(scene);
const street = new Street(scene);

function applySize() {
  renderer.setPixelRatio(window.devicePixelRatio * state.scale);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', applySize);
applySize();

const gl = renderer.getContext();
const dbg = gl.getExtension('WEBGL_debug_renderer_info');
const gpuName = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);

// ---------- demo obstacles (representative load for the test) ----------
const obstacles = {
  jump: [makeBarrier(), makeBarrier()],
  duck: [makeCreature()],
  side: [makeSideBlock()],
  pose: [makeWall('star')],
};
const active = [];
for (const list of Object.values(obstacles)) for (const o of list) { o.visible = false; scene.add(o); }
const SEQUENCE = ['jump', 'duck', 'side', 'jump', 'pose'];
let seqIdx = 0, nextSpawnZ = -45;

function updateObstacles(camZ, t) {
  while (nextSpawnZ > camZ - 130) {
    const kind = SEQUENCE[seqIdx % SEQUENCE.length];
    const free = obstacles[kind].find((o) => !o.visible);
    if (!free) break;
    seqIdx++;
    free.visible = true;
    free.position.set(0, 0, nextSpawnZ);
    if (kind === 'side') placeSideBlock(free, Math.random() < 0.5 ? -1 : 1, 2.2);
    active.push(free);
    nextSpawnZ -= 24 + Math.random() * 8;
  }
  for (let i = active.length - 1; i >= 0; i--) {
    const o = active[i];
    if (o.userData.kind === 'duck') animateCreature(o, t);
    if (o.position.z > camZ + 3) { o.visible = false; active.splice(i, 1); }
  }
}

// ---------- pose tracking ----------
const tracker = new PoseTracker(video);
let camInfo = null;
tracker.onResult = (lm) => drawSkeleton(skelCtx, lm);

async function startPose() {
  try {
    msgEl.textContent = 'מפעילים מצלמה…';
    camInfo = await tracker.startCamera(640, 360);
    $('cam').style.aspectRatio = `${camInfo.width} / ${camInfo.height}`;
    skel.width = 320; skel.height = Math.round(320 * camInfo.height / camInfo.width);
    msgEl.textContent = 'טוענים זיהוי תנועה…';
    await tracker.setMode(state.det, state.delegate);
    msgEl.textContent = '';
    if (params.get('bench') === '1') runBench();
  } catch (err) {
    msgEl.textContent = 'אין גישה למצלמה: ' + (err?.message || err);
    console.error(err);
  }
}

// ---------- frame stats ----------
const frameTimes = []; // last 5 s of rAF timestamps
let measure = null;    // active benchmark measurement
function fpsOver(ms, now) {
  let n = 0;
  for (let i = frameTimes.length - 1; i >= 0 && now - frameTimes[i] <= ms; i--) n++;
  return n / (ms / 1000);
}

// ---------- main loop ----------
let last = performance.now(), t = 0;
const distanceEl = $('distance-num');
function frame(now) {
  requestAnimationFrame(frame);
  // Optional frame cap (e.g. 30 fps) leaves the shared GPU more time for detection.
  if (state.fpsCap && now - last < 1000 / state.fpsCap - 4) return;
  const dt = Math.min(0.05, (now - last) / 1000);
  const interval = now - last;
  last = now; t += dt;

  const camZ = street.update(dt, state.speed);
  camera.position.z = camZ;
  camera.position.y = 1.2 + Math.abs(Math.sin(t * 7)) * 0.035; // gentle running bob
  updateObstacles(camZ, t);
  renderer.render(scene, camera);

  frameTimes.push(now);
  while (frameTimes.length && now - frameTimes[0] > 5000) frameTimes.shift();
  if (measure) { measure.frames++; measure.intervals.push(interval); }
}
requestAnimationFrame(frame);

setInterval(() => {
  distanceEl.textContent = Math.floor(street.distance);
  if (!state.debug) return;
  const now = performance.now();
  const lm = tracker.landmarks;
  const L = (i, k) => (lm ? lm[i * 4 + k].toFixed(2) : '–');
  const info = renderer.info.render;
  debugEl.textContent = [
    `RENDER  ${fpsOver(1000, now).toFixed(1)} fps (5s avg ${fpsOver(5000, now).toFixed(1)})  cap ${state.fpsCap || 'none'}   buffer ${canvas.width}x${canvas.height}  window ${innerWidth}x${innerHeight}  scale ${state.scale}  dpr ${window.devicePixelRatio}`,
    `DETECT  ${tracker.detectFps.toFixed(1)} fps   infer ${tracker.inferMs.toFixed(1)} ms   latency ${tracker.latencyMs.toFixed(0)} ms   ${tracker.mode}/${tracker.delegate ?? '-'}  [${tracker.status}]  load ${(tracker.loadMs / 1000).toFixed(1)}s`,
    `CAMERA  ${camInfo ? camInfo.width + 'x' + camInfo.height : '-'} @ ${tracker.cameraFps.toFixed(1)} fps   exposure ${tracker.fastExposure ? 'FAST' : 'auto'}${tracker.track ? (tracker.canSetExposure ? '' : ' (not adjustable)') : ''}`,
    `POSE    nose y ${L(0, 1)}  shoulders y ${L(11, 1)}/${L(12, 1)}  hips y ${L(23, 1)}/${L(24, 1)}  hip x ${L(23, 0)}`,
    `SCENE   draw calls ${info.calls}   triangles ${(info.triangles / 1000).toFixed(1)}k`,
    `GPU     ${gpuName}`,
    tracker.error ? `ERROR   ${tracker.error}` : '',
    `KEYS    B=benchmark  1-4=scale .5/.6/.75/1  W/M/O=worker/main/off  G/C=GPU/CPU  F=30fps cap  E=fast exposure  D=hide`,
  ].filter(Boolean).join('\n');
}, 250);

// ---------- benchmark ----------
// Round 1 showed detection stuck at 7.5 fps in every mode, while inference took only
// 45–85 ms: the camera itself was delivering ~7.5 fps (a dim room makes webcams use long
// exposures). So the benchmark first checks the camera, then compares settings.
const BENCH = [
  { name: 'worker + GPU, scale 0.75, no cap', det: 'worker', delegate: 'GPU', scale: 0.75, cap: 0 },
  { name: 'worker + GPU, scale 0.75, cap 30', det: 'worker', delegate: 'GPU', scale: 0.75, cap: 30 },
  { name: 'worker + CPU, scale 0.75, cap 30', det: 'worker', delegate: 'CPU', scale: 0.75, cap: 30 },
  { name: 'worker + GPU, scale 1.0, cap 30', det: 'worker', delegate: 'GPU', scale: 1.0, cap: 30 },
];
const WARMUP_MS = 8000, MEASURE_MS = 20000, CAMCHECK_MS = 8000;
let benchRunning = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function applyConfig(cfg) {
  state.scale = cfg.scale; applySize();
  state.fpsCap = cfg.cap ?? 0;
  if (tracker.mode !== cfg.det || tracker.delegate !== cfg.delegate || tracker.status !== 'running') {
    state.det = cfg.det; state.delegate = cfg.delegate;
    await tracker.setMode(cfg.det, cfg.delegate);
  }
}

function percentile(arr, p) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
}

// Measure render, detection and camera rates for `ms` milliseconds.
async function measureFor(ms) {
  const detTimes = [], inferSamples = [];
  const cam0 = tracker.camFrameCount;
  const prevOnResult = tracker.onResult;
  tracker.onResult = (lm, r) => { prevOnResult?.(lm, r); detTimes.push(r.now); inferSamples.push(r.ms); };
  let personFrames = 0;
  const personTimer = setInterval(() => { if (tracker.landmarks) personFrames++; }, 250);
  measure = { frames: 0, intervals: [], t0: performance.now() };
  await sleep(ms);
  const m = measure; measure = null;
  clearInterval(personTimer);
  const camFrames = tracker.camFrameCount - cam0;
  tracker.onResult = prevOnResult;
  const secs = (performance.now() - m.t0) / 1000;
  return {
    renderFps: +(m.frames / secs).toFixed(1),
    renderLow5: +(1000 / percentile(m.intervals, 0.95)).toFixed(1),
    cameraFps: +(camFrames / secs).toFixed(1),
    detectFps: +(detTimes.length / secs).toFixed(1),
    inferMsAvg: +(inferSamples.reduce((a, b) => a + b, 0) / (inferSamples.length || 1)).toFixed(1),
    inferMsP95: +percentile(inferSamples, 0.95).toFixed(1),
    latencyMs: +tracker.latencyMs.toFixed(0),
    personSeenPct: Math.round((personFrames / Math.max(1, (secs * 4))) * 100),
  };
}

async function runBench() {
  if (benchRunning) return;
  benchRunning = true;
  const results = [];
  const startedAt = performance.now();
  const row = (name, r) => ({
    name, ...r,
    delegateUsed: tracker.delegate ?? '-', buffer: `${canvas.width}x${canvas.height}`,
    exposure: tracker.fastExposure ? 'fast' : 'auto',
    minuteMark: +((performance.now() - startedAt) / 60000).toFixed(1),
    error: tracker.error || undefined,
  });
  renderResults(results, true);

  // 1) Camera check: auto exposure vs. fast exposure (if the driver allows it).
  await applyConfig({ det: 'worker', delegate: 'GPU', scale: 0.75, cap: 30 });
  await tracker.setFastExposure(false);
  msgEl.textContent = 'בודקים את המצלמה (1/2)…';
  await sleep(3000);
  const auto = row('camera check: auto exposure', await measureFor(CAMCHECK_MS));
  results.push(auto); renderResults(results, true);
  let useFast = false;
  if (tracker.canSetExposure) {
    msgEl.textContent = 'בודקים את המצלמה (2/2)…';
    await tracker.setFastExposure(true);
    await sleep(3000);
    const fast = row('camera check: fast exposure', await measureFor(CAMCHECK_MS));
    results.push(fast); renderResults(results, true);
    useFast = fast.cameraFps > auto.cameraFps * 1.3 && fast.personSeenPct >= auto.personSeenPct - 10;
    await tracker.setFastExposure(useFast);
  } else {
    results.push({ name: 'camera check: fast exposure — NOT SUPPORTED by this camera driver' });
  }

  // 2) Settings comparison.
  for (let i = 0; i < BENCH.length; i++) {
    const cfg = BENCH[i];
    msgEl.textContent = `בדיקה ${i + 1}/${BENCH.length}: ${cfg.name}`;
    await applyConfig(cfg);
    await sleep(WARMUP_MS);
    results.push(row(cfg.name, await measureFor(MEASURE_MS)));
    renderResults(results, i < BENCH.length - 1);
  }
  msgEl.textContent = 'הבדיקה הסתיימה ✔';
  const report = {
    when: new Date().toISOString(),
    round: 2,
    gpu: gpuName,
    userAgent: navigator.userAgent,
    cores: navigator.hardwareConcurrency,
    screen: `${screen.width}x${screen.height} @dpr ${window.devicePixelRatio}`,
    window: `${innerWidth}x${innerHeight}`,
    fullscreen: !!document.fullscreenElement || (innerHeight === screen.height),
    camera: { ...camInfo, ...tracker.cameraDetails() },
    fastExposureChosen: useFast,
    results,
  };
  console.table(results);
  try { await fetch('/api/bench', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(report) }); }
  catch (err) { console.warn('could not save results', err); }
  await applyConfig({ det: 'worker', delegate: 'GPU', scale: 0.75, cap: 30 });
  benchRunning = false;
}

function renderResults(results, running) {
  const el = $('results');
  el.hidden = false;
  const ok = (v, min) => (v == null ? '<td>–</td>' : `<td class="${v >= min ? 'good' : 'bad'}">${v}</td>`);
  el.innerHTML = `<h3>Benchmark ${running ? '(running…)' : '(done — saved to bench-results.jsonl, Esc to close)'}</h3>
    <table><tr><th>config</th><th>render fps</th><th>low 5%</th><th>camera fps</th><th>detect fps</th><th>infer ms avg/p95</th><th>person seen</th><th>exposure</th></tr>
    ${results.map((r) => (r.renderFps == null ? `<tr><td colspan="8">${r.name}</td></tr>` :
      `<tr><td>${r.name}</td>${ok(r.renderFps, 30)}${ok(r.renderLow5, 24)}${ok(r.cameraFps, 15)}${ok(r.detectFps, 15)}
      <td>${r.inferMsAvg} / ${r.inferMsP95}</td><td>${r.personSeenPct}%</td><td>${r.exposure}</td></tr>`)).join('')}
    </table>`;
}

// ---------- keys ----------
window.addEventListener('keydown', (e) => {
  // Fallback when Chrome did not start in full screen (a key press is a user gesture).
  if (!document.fullscreenElement && innerHeight < screen.height) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  }
  const k = e.key.toLowerCase();
  if (k === 'f') { state.fpsCap = state.fpsCap ? 0 : 30; }
  else if (k === 'e') { tracker.setFastExposure(!tracker.fastExposure); }
  else if (k === 'd') { state.debug = !state.debug; debugEl.hidden = !state.debug; }
  else if (k === 'b') runBench();
  else if (['1', '2', '3', '4'].includes(k)) { state.scale = { 1: 0.5, 2: 0.6, 3: 0.75, 4: 1 }[k]; applySize(); }
  else if (k === 'w' || k === 'm' || k === 'o') {
    state.det = { w: 'worker', m: 'main', o: 'off' }[k];
    tracker.setMode(state.det, state.delegate);
  } else if (k === 'g' || k === 'c') {
    state.delegate = k === 'g' ? 'GPU' : 'CPU';
    if (state.det !== 'off') tracker.setMode(state.det, state.delegate);
  } else if (k === 'escape') { $('results').hidden = true; }
});

startPose();
