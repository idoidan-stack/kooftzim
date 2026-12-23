// Offline support: on the first visit every file of the game is saved on the device,
// so afterwards it opens and plays without internet. Bump VERSION to ship an update.
const VERSION = 'omiland-v26';
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/favicon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './src/omi/omi.js',
  './src/omi/omi.css',
  './src/omi/library.js',
  './src/omi/opening.js',
  './assets/fonts/fredoka-latin.woff2',
  './assets/fonts/karantina-hebrew.woff2',
  './assets/fonts/karantina-latin.woff2',
  './assets/fonts/rubik-hebrew.woff2',
  './assets/fonts/rubik-latin.woff2',
  './assets/games/band-poster.webp',
  './assets/games/band.webp',
  './assets/games/blink-poster.webp',
  './assets/games/blink.webp',
  './assets/games/climb-poster.webp',
  './assets/games/climb.webp',
  './assets/games/garden-poster.webp',
  './assets/games/garden.webp',
  './assets/games/giant-poster.webp',
  './assets/games/giant.webp',
  './assets/games/hunt-poster.webp',
  './assets/games/hunt.webp',
  './assets/games/keeper-poster.webp',
  './assets/games/keeper.webp',
  './assets/games/kitchen-poster.webp',
  './assets/games/kitchen.webp',
  './assets/games/mirrors-poster.webp',
  './assets/games/mirrors.webp',
  './assets/games/moon-poster.webp',
  './assets/games/moon.webp',
  './assets/games/paint-poster.webp',
  './assets/games/paint.webp',
  './assets/games/rescue-poster.webp',
  './assets/games/rescue.webp',
  './assets/games/runner-poster.webp',
  './assets/games/runner.webp',
  './assets/games/duet-poster.webp',
  './assets/games/guest-poster.webp',
  './assets/games/guest.webp',
  './assets/games/laser-poster.webp',
  './assets/games/laser.webp',
  './assets/games/duet.webp',
  './assets/games/shy-poster.webp',
  './assets/games/shy.webp',
  './assets/games/snow-poster.webp',
  './assets/games/snow.webp',
  './assets/games/wings-poster.webp',
  './assets/games/wings.webp',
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
  './src/duet/dance.js',
  './src/duet/duet.js',
  './src/duet/rules.js',
  './src/duet/world.js',
  './src/guest/actor.js',
  './src/guest/drawn.js',
  './src/guest/guest.js',
  './src/guest/live.js',
  './src/guest/mirror.js',
  './src/guest/poof.js',
  './src/guest/rules.js',
  './src/guest/world.js',
  './src/laser/laser.js',
  './src/laser/rules.js',
  './src/laser/world.js',
  './src/shy/friend.js',
  './src/shy/rules.js',
  './src/shy/shy.js',
  './src/shy/world.js',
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
  './src/mirrors/mirrors.js',
  './src/mirrors/player.js',
  './src/mirrors/rules.js',
  './src/mirrors/world.js',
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
  './src/platform/stance.js',
  './src/platform/support.js',
  './src/platform/welcome.js',
  './src/platform/play-hud.css',
  './src/platform/play-hud.js',
  './src/platform/play-world.js',
  './src/platform/hand-check.js',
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

// Once the site sent empty files that looked fine (a bad upload). Never keep or use such a file.
const whole = async (res) => !!res && res.ok && (await res.clone().blob()).size > 0;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(FILES.map(async (f) => {
    const res = await fetch(f, { cache: 'reload' }); // from the site itself, not an old copy of the browser
    if (!(await whole(res))) throw new Error(`${f} did not arrive whole`); // then the version before stays, and the next visit tries again
    await c.put(f, res);
  }))).then(() => self.skipWaiting()));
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
      if (await whole(hit)) return hit;
    }
    try {
      const res = await fetch(e.request);
      const good = await whole(res), saved = good ? null : await cache.match(key);
      if (good && !url.search) cache.put(e.request, res.clone());
      return (await whole(saved)) ? saved : res;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: true })) || (await cache.match(key)) || Response.error();
    }
  })());
});
