// Thin wrapper around MediaPipe PoseLandmarker (lite, VIDEO mode, 1 pose, or 2 when two play together).
// Works both on the main thread and inside a module Web Worker.
import { FilesetResolver, PoseLandmarker } from '../vendor/mediapipe/vision_bundle.mjs';

// Relative to this file, so the game also works when hosted in a sub-folder.
const WASM_DIR = new URL('../vendor/mediapipe/wasm', import.meta.url).href;
const MODEL = new URL('../vendor/models/pose_landmarker_lite.task', import.meta.url).href;
export const NUM_LANDMARKS = 33;

export async function createPoseEngine({ delegate = 'GPU', inWorker = false } = {}) {
  // In a module worker the loader must use the ES-module build of the wasm glue.
  const fileset = await FilesetResolver.forVisionTasks(WASM_DIR, inWorker);
  const options = (d) => ({
    baseOptions: { modelAssetPath: MODEL, delegate: d },
    runningMode: 'VIDEO',
    numPoses: 1,
    minPoseDetectionConfidence: 0.4, // find a returning player a bit more easily
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.6,      // drop a weak track sooner (then the detector searches again)
    outputSegmentationMasks: false,
  });
  let landmarker, used = delegate, fallbackReason = null;
  try {
    landmarker = await PoseLandmarker.createFromOptions(fileset, options(delegate));
  } catch (err) {
    if (delegate !== 'GPU') throw err;
    fallbackReason = String(err?.message || err);
    landmarker = await PoseLandmarker.createFromOptions(fileset, options('CPU'));
    used = 'CPU';
  }

  // Warm-up: the first GPU inference compiles shaders and can take ~10 s on this
  // laptop, so do it now (during loading) instead of during a child's turn.
  const warmCanvas = new OffscreenCanvas(320, 180);
  const wctx = warmCanvas.getContext('2d');
  wctx.fillStyle = '#808080'; wctx.fillRect(0, 0, 320, 180);
  landmarker.detectForVideo(warmCanvas, 0).close?.();

  // Stuck-tracking recovery: after a player leaves, MediaPipe can keep "tracking" a
  // ghost in the background (landmarks with low visibility) and never search the whole
  // picture again, so a returning player isn't found. If there has been no clear body
  // for a while, feed two blank frames: tracking is lost, and the next real frame runs
  // the full-picture detector.
  const blank = new OffscreenCanvas(64, 36);
  const bctx = blank.getContext('2d'); bctx.fillStyle = '#000'; bctx.fillRect(0, 0, 64, 36);
  const TORSO = [11, 12, 23, 24];
  let lastGoodTs = 0, lastResetTs = 0, resets = 0;

  const pack = (lm, wl) => {
    const landmarks = new Float32Array(NUM_LANDMARKS * 4);
    for (let i = 0; i < NUM_LANDMARKS; i++) {
      const p = lm[i];
      landmarks[i * 4] = p.x; landmarks[i * 4 + 1] = p.y;
      landmarks[i * 4 + 2] = p.z; landmarks[i * 4 + 3] = p.visibility ?? 1;
    }
    let world = null;
    if (wl) {
      world = new Float32Array(NUM_LANDMARKS * 3);
      for (let i = 0; i < NUM_LANDMARKS; i++) { world[i * 3] = wl[i].x; world[i * 3 + 1] = wl[i].y; world[i * 3 + 2] = wl[i].z; }
    }
    return { landmarks, world };
  };

  let lastTs = 0, poses = 1;
  return {
    // How many people to look for (1 or 2). Looking for two costs more time per frame.
    async setPoses(n) { if (n !== poses) { poses = n; await landmarker.setOptions({ numPoses: n }); } },
    delegate: used,
    fallbackReason,
    get resets() { return resets; },
    // Returns { landmarks: Float32Array(33*4: x, y, z, visibility) | null,
    //           world: Float32Array(33*3: x, y, z in meters, hip-centered) | null,
    //           people: [{ landmarks, world }] (everyone found), ms }
    detect(source, timestampMs) {
      const ts = Math.max(Math.round(timestampMs), lastTs + 1); // must be strictly increasing
      lastTs = ts;
      const t0 = performance.now();
      const res = landmarker.detectForVideo(source, ts);
      const ms = performance.now() - t0;
      const lm = res.landmarks && res.landmarks[0];
      const people = (res.landmarks ?? []).map((l, k) => pack(l, res.worldLandmarks?.[k]));
      const landmarks = people[0]?.landmarks ?? null, world = people[0]?.world ?? null;
      res.close?.();
      const clear = (l) => TORSO.every((i) => (l[i].visibility ?? 1) >= 0.5);
      const good = !!lm && (res.landmarks ?? []).every(clear); // with two, a ghost counts as lost too...
      const pause = lm && res.landmarks.some(clear) ? 5000 : 1500; // ...but then search again only now and then
      if (good || !lastGoodTs) lastGoodTs = ts;
      if (!good && ts - lastGoodTs > 1200 && ts - lastResetTs > pause) {
        landmarker.detectForVideo(blank, ++lastTs).close?.();
        landmarker.detectForVideo(blank, ++lastTs).close?.();
        lastResetTs = lastTs; resets++;
      }
      return { landmarks, world, people, ms, resets };
    },
    close() { landmarker.close(); },
  };
}
