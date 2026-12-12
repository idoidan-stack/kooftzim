// Module worker: runs pose detection off the main (render) thread.
// Camera frames arrive as transferred ImageBitmaps; only numbers go back.
import { createPoseEngine } from './pose-engine.js';

let engine = null;

self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'init') {
    try {
      engine = await createPoseEngine({ delegate: m.delegate, inWorker: true });
      self.postMessage({ type: 'ready', delegate: engine.delegate, fallbackReason: engine.fallbackReason });
    } catch (err) {
      self.postMessage({ type: 'error', message: String(err?.message || err) });
    }
  } else if (m.type === 'frame') {
    const bmp = m.bitmap;
    if (!engine) { bmp.close(); self.postMessage({ type: 'result', landmarks: null, ms: 0, sent: m.sent }); return; }
    try {
      const r = engine.detect(bmp, m.ts);
      bmp.close();
      const transfer = [];
      if (r.landmarks) transfer.push(r.landmarks.buffer);
      if (r.world) transfer.push(r.world.buffer);
      self.postMessage({ type: 'result', landmarks: r.landmarks, world: r.world, ms: r.ms, sent: m.sent, resets: r.resets }, transfer);
    } catch (err) {
      bmp.close();
      self.postMessage({ type: 'result', landmarks: null, ms: 0, sent: m.sent, error: String(err?.message || err) });
    }
  }
};
