// Finds faces (up to two) off the main thread; only numbers go back, the picture is thrown away.
import { FilesetResolver, FaceLandmarker } from '../../vendor/mediapipe/vision_bundle.mjs';
const url = (p) => new URL(`../../vendor/${p}`, import.meta.url).href;
let face = null, lastTs = 0;

self.onmessage = async ({ data: m }) => {
  if (m.type === 'init') {
    try {
      const files = await FilesetResolver.forVisionTasks(url('mediapipe/wasm'), true);
      const make = (delegate) => FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: url('models/face_landmarker.task'), delegate }, runningMode: 'VIDEO', numFaces: m.faces ?? 1, outputFaceBlendshapes: true });
      let used = m.delegate ?? 'GPU'; try { face = await make(used); } catch (err) { used = used === 'GPU' ? 'CPU' : 'GPU'; files.wasmLoaderPath += '?again'; face = await make(used).catch(() => { throw err; }); } // another address: a module that is loaded twice doesn't start again
      const c = new OffscreenCanvas(320, 180); c.getContext('2d').fillRect(0, 0, 320, 180); face.detectForVideo(c, 1); lastTs = 1; // the first run is slow
      self.postMessage({ type: 'ready', delegate: used });
    } catch (err) { self.postMessage({ type: 'error', message: String(err?.message || err) }); }
  } else if (m.type === 'frame') {
    const t0 = performance.now(); let faces = [], error;
    try {
      const r = face.detectForVideo(m.bitmap, lastTs = Math.max(Math.round(m.t), lastTs + 1));
      faces = r.faceLandmarks.map((p, i) => {
        const b = Object.fromEntries((r.faceBlendshapes[i]?.categories ?? []).map((c) => [c.categoryName, c.score])), W = m.bitmap.width, H = m.bitmap.height;
        const d = (a, c) => Math.hypot((p[a].x - p[c].x) * W, (p[a].y - p[c].y) * H), eye = (o, i2, a, b2, c, e) => (d(a, b2) + d(c, e)) / (2 * d(o, i2)); // how open: height / width
        return { x: p[1].x, y: p[1].y, width: d(234, 454) / W, left: b.eyeBlinkLeft ?? 0, right: b.eyeBlinkRight ?? 0, ear: (eye(33, 133, 160, 144, 158, 153) + eye(362, 263, 385, 380, 387, 373)) / 2 };
      });
    } catch (err) { error = String(err?.message || err); }
    m.bitmap.close(); self.postMessage({ type: 'faces', faces, t: m.t, ms: performance.now() - t0, error });
  }
};
