// Offline support: on the first visit every file of the game is saved on the device,
// so afterwards it opens and plays without internet. Bump VERSION to ship an update.
const VERSION = 'omeriland-v13';
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/favicon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './src/audio.js',
  './src/confetti.js',
  './src/config.js',
  './src/game.css',
  './src/game.js',
  './src/main.js',
  './src/human.js',
  './src/platform.css',
  './src/garden/garden.css',
  './src/garden/garden.js',
  './src/garden/plants.js',
  './src/garden/poses.js',
  './src/garden/world.js',
  './src/giant/giant.css',
  './src/giant/giant.js',
  './src/giant/rules.js',
  './src/giant/senses.js',
  './src/giant/world.js',
  './src/platform/moves.js',
  './src/band/band.js',
  './src/band/music.js',
  './src/band/rules.js',
  './src/band/world.js',
  './src/snow/rules.js',
  './src/snow/snow.js',
  './src/snow/world.js',
  './src/paint/paint.js',
  './src/paint/rules.js',
  './src/paint/world.js',
  './src/rescue/rescue.js',
  './src/rescue/rules.js',
  './src/rescue/world.js',
  './src/blink/blink.js',
  './src/blink/rules.js',
  './src/blink/sense.js',
  './src/blink/worker.js',
  './src/blink/world.js',
  './src/hunt/hunt.js',
  './src/hunt/rules.js',
  './src/hunt/world.js',
  './src/keeper/keeper.js',
  './src/keeper/rules.js',
  './src/keeper/world.js',
  './src/climb/climb.js',
  './src/climb/rules.js',
  './src/climb/world.js',
  './src/kitchen/dragon.js',
  './src/kitchen/kitchen.js',
  './src/kitchen/rules.js',
  './src/kitchen/world.js',
  './src/moon/moon.js',
  './src/moon/rules.js',
  './src/moon/world.js',
  './src/wings/rules.js',
  './src/wings/wings.js',
  './src/wings/world.js',
  './src/platform/crew.js',
  './src/platform/light.js',
  './src/platform/portraits.js',
  './src/human-look.js',
  './src/platform/welcome.js',
  './src/platform/play-hud.css',
  './src/platform/play-hud.js',
  './src/platform/play-world.js',
  './src/platform/hand-cursor.js',
  './src/platform/seats.js',
  './src/platform/games.js',
  './src/platform/display.js',
  './src/motion.js',
  './src/obstacles.js',
  './src/pose-client.js',
  './src/pose-engine.js',
  './src/pose-match.js',
  './src/pose-worker.js',
  './src/poses.js',
  './src/setup.js',
  './src/skeleton-draw.js',
  './src/storage.js',
  './src/street.js',
  './src/style.css',
  './vendor/three/three.module.js',
  './vendor/three/three.core.js',
  './vendor/mediapipe/vision_bundle.mjs',
  './vendor/mediapipe/wasm/vision_wasm_module_internal.js',
  './vendor/mediapipe/wasm/vision_wasm_module_internal.wasm',
  './vendor/mediapipe/wasm/vision_wasm_internal.js',
  './vendor/mediapipe/wasm/vision_wasm_internal.wasm',
  './vendor/models/pose_landmarker_lite.task',
  './vendor/models/face_landmarker.task',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Network first for the game's own code (so updates arrive), cache first for the big
// libraries and the model; always fall back to the saved copy when offline.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  const big = url.pathname.includes('/vendor/');
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const key = url.pathname === '/' || url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
    if (big) {
      const hit = await cache.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
    }
    try {
      const res = await fetch(e.request);
      if (res.ok && !url.search) cache.put(e.request, res.clone());
      return res;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: true })) || (await cache.match(key)) || Response.error();
    }
  })());
});
