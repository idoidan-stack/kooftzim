// Camera + pose detection driver.
// mode 'worker': detection in a Web Worker (render thread stays free)
// mode 'main'  : detection on the main thread (for comparison)
// mode 'off'   : camera only
// Only one frame is in flight at a time, so detection runs as fast as it can
// without queueing up stale frames. Nothing from the camera leaves this computer.

export class PoseTracker {
  constructor(video) {
    this.video = video;
    this.mode = 'off';
    this.status = 'off';
    this.delegate = null;
    this.worker = null;
    this.engine = null;
    this.busy = false;
    this.busySince = 0;
    this.gen = 0;
    this.onResult = null;
    this.landmarks = null;
    this.inferMs = 0;
    this.latencyMs = 0;
    this.loadMs = 0;
    this.error = null;
    this._resultTimes = [];
    this._camTimes = [];
    this.camFrameCount = 0;
    this.fastExposure = false;
    this._onFrame = this._onFrame.bind(this);
  }

  async startCamera(width = 640, height = 360) {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { width: { ideal: width }, height: { ideal: height }, frameRate: { ideal: 30, max: 30 }, facingMode: 'user' },
    });
    this.track = stream.getVideoTracks()[0];
    this.video.srcObject = stream;
    this.video.muted = true;
    await this.video.play();
    this.video.requestVideoFrameCallback(this._onFrame);
    return { width: this.video.videoWidth, height: this.video.videoHeight };
  }

  // Camera settings + what the driver lets us change (for diagnostics).
  cameraDetails() {
    if (!this.track) return null;
    const pickKeys = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k]) =>
      ['width', 'height', 'frameRate', 'resizeMode', 'exposureMode', 'exposureTime', 'exposureCompensation',
        'brightness', 'contrast', 'whiteBalanceMode', 'deviceId'].includes(k) && k !== 'deviceId'));
    return {
      label: this.track.label,
      settings: pickKeys(this.track.getSettings?.()),
      capabilities: pickKeys(this.track.getCapabilities?.()),
    };
  }

  get canSetExposure() {
    const c = this.track?.getCapabilities?.() || {};
    return Array.isArray(c.exposureMode) && c.exposureMode.includes('manual') && !!c.exposureTime;
  }

  // In a dim room webcams lengthen the exposure and drop to ~7.5 fps.
  // "Fast exposure" caps the exposure time to one 30 fps frame (darker image, more frames).
  async setFastExposure(on) {
    if (!this.track || !this.canSetExposure) return false;
    const c = this.track.getCapabilities();
    try {
      if (on) {
        const t = Math.min(c.exposureTime.max, Math.max(c.exposureTime.min, 333)); // 100 µs units → ~33 ms
        await this.track.applyConstraints({ advanced: [{ exposureMode: 'manual', exposureTime: t }] });
        if (c.brightness) { // brighten a little to make up for the shorter exposure
          this._origBrightness ??= this.track.getSettings().brightness;
          const b = c.brightness.min + (c.brightness.max - c.brightness.min) * 0.7;
          await this.track.applyConstraints({ advanced: [{ brightness: b }] }).catch(() => {});
        }
      } else {
        await this.track.applyConstraints({ advanced: [{ exposureMode: 'continuous' }] });
        if (this._origBrightness != null) {
          await this.track.applyConstraints({ advanced: [{ brightness: this._origBrightness }] }).catch(() => {});
        }
      }
      this.fastExposure = on;
      return true;
    } catch (err) {
      console.warn('exposure change failed', err);
      return false;
    }
  }

  async setMode(mode, delegate = 'GPU') {
    const gen = ++this.gen;
    this._teardown();
    this.mode = 'off';
    this.delegate = null;
    this.error = null;
    this.landmarks = null;
    if (mode === 'off') { this.status = 'off'; return; }
    this.status = 'loading';
    const t0 = performance.now();
    try {
      if (mode === 'worker') {
        const w = new Worker(new URL('./pose-worker.js', import.meta.url), { type: 'module' });
        const ready = await new Promise((resolve, reject) => {
          w.onmessage = (e) => {
            if (e.data.type === 'ready') resolve(e.data);
            else if (e.data.type === 'error') reject(new Error(e.data.message));
          };
          w.onerror = (e) => reject(new Error(e.message || 'worker failed to load'));
          w.postMessage({ type: 'init', delegate });
        });
        if (gen !== this.gen) { w.terminate(); return; }
        w.onmessage = (e) => this._onWorkerMessage(e.data);
        this.worker = w;
        this.delegate = ready.delegate;
      } else {
        const { createPoseEngine } = await import('./pose-engine.js');
        const eng = await createPoseEngine({ delegate, inWorker: false });
        if (gen !== this.gen) { eng.close(); return; }
        this.engine = eng;
        this.delegate = eng.delegate;
      }
      this.loadMs = performance.now() - t0;
      this.mode = mode;
      this.status = 'running';
      if (this.poses > 1) { const n = this.poses; this.poses = 1; this.setPoses(n); }
      this._resultTimes.length = 0;
    } catch (err) {
      if (gen !== this.gen) return;
      this.status = 'error';
      this.error = String(err?.message || err);
      console.error('pose init failed', err);
    }
  }

  // Look for one or two people.
  setPoses(n) {
    if (n === this.poses) return;
    this.poses = n;
    this.worker?.postMessage({ type: 'poses', n }); this.engine?.setPoses(n);
  }

  _teardown() {
    if (this.worker) { this.worker.terminate(); this.worker = null; }
    if (this.engine) { try { this.engine.close(); } catch { /* ignore */ } this.engine = null; }
    this.busy = false;
  }

  _onFrame() {
    this.video.requestVideoFrameCallback(this._onFrame);
    const now = performance.now();
    this._camTimes.push(now);
    this.camFrameCount++;
    if (this.busy && now - this.busySince > 15000) this.busy = false; // watchdog (first GPU run can be slow)
    if (this.busy || this.hold?.()) return;

    if (this.mode === 'worker' && this.worker) {
      this._sendToWorker();
    } else if (this.mode === 'main' && this.engine) {
      try {
        const r = this.engine.detect(this.video, now);
        this.resets = r.resets;
        this._deliver(r.landmarks, r.world, r.ms, performance.now() - now, r.people);
      } catch (err) {
        this.error = String(err?.message || err);
      }
    }
  }

  _sendToWorker() {
    const now = performance.now();
    this.busy = true; this.busySince = now;
    this._sentFrame = this.camFrameCount;
    const w = this.worker;
    createImageBitmap(this.video).then((bmp) => {
      if (w !== this.worker) { bmp.close(); return; }
      w.postMessage({ type: 'frame', bitmap: bmp, ts: now, sent: now }, [bmp]);
    }).catch(() => { this.busy = false; });
  }

  _onWorkerMessage(m) {
    if (m.type !== 'result') return;
    this.busy = false;
    if (m.error) this.error = m.error;
    if (m.resets != null) this.resets = m.resets;
    this._deliver(m.landmarks, m.world, m.ms, performance.now() - m.sent, m.people);
    // A newer camera frame arrived while we were busy: start on it right away
    // instead of waiting for the next one (saves ~16 ms per cycle on average).
    if (this.worker && this.camFrameCount > this._sentFrame && !this.hold?.()) this._sendToWorker();
  }

  _deliver(landmarks, world, ms, latency, people) {
    const now = performance.now();
    this._resultTimes.push(now);
    this.inferMs = this.inferMs ? this.inferMs * 0.85 + ms * 0.15 : ms;
    this.latencyMs = this.latencyMs ? this.latencyMs * 0.85 + latency * 0.15 : latency;
    this.landmarks = landmarks;
    this.world = world;
    if (this.onResult) this.onResult(landmarks, { ms, latency, now, world, people: people ?? (landmarks ? [{ landmarks, world }] : []) });
  }

  static _rate(times, now) {
    while (times.length && now - times[0] > 2000) times.shift();
    if (times.length < 2) return 0;
    return (times.length - 1) / ((times[times.length - 1] - times[0]) / 1000);
  }
  get detectFps() { return PoseTracker._rate(this._resultTimes, performance.now()); }
  get cameraFps() { return PoseTracker._rate(this._camTimes, performance.now()); }
}
