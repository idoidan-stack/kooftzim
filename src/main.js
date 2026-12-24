// Omi Land — the platform (library, players, settings, TV setup, hand control) and its first game, Runner:
// opening → (learning to stop, once) → library → who is playing → (next up → calibrate → countdown → run → well done) × players.
import { t as tr, lang, LANGS, setLang, cap } from './i18n.js';
import { RunWorld } from './game.js';
import { Motion } from './motion.js';
import { PoseTracker } from './pose-client.js';
import { drawSkeleton } from './skeleton-draw.js';
import { difficulty, CAMERA, MIN_AGE, MAX_AGE, PAUSE, AUDIO, RUN_BOOST, ageLabel, ADULT_AGE, DISPLAY_LATENCY_MS, SYNC } from './config.js';
import { Ease } from './platform/ease.js';
import { loadPlayers, savePlayers, loadSettings, saveSettings, loadBest, recordBest, loadTotal, AVATARS, COLORS } from './storage.js';
import { consented, saveConsent, consentHtml, deleteAll } from './platform/consent.js';
import { sfx, say, music, setSoundEnabled, setNetVoice, hasLocalVoice, isSpeaking, voiceIsLocal, voiceDelay } from './audio.js';
import { confetti } from './confetti.js';
import { PEOPLE } from './human.js';
import { portrait } from './platform/portraits.js';
import { GAMES } from './platform/games.js';
import { HandCursor } from './platform/hand-cursor.js';
import { Seats, HandPicker } from './platform/seats.js';
import { initDisplay, toggleFullscreen, onFirstTouch } from './platform/display.js';
import { showSetup } from './setup.js';
import { drawPage, ic, oneHand } from './omi/omi.js';
import { library, posterPicture } from './omi/library.js';
import { opening } from './omi/opening.js';
import { welcomeHtml } from './platform/welcome.js';
import { LightWatch, brightnessOf } from './platform/light.js';
import { HandMeter, CHECK, resultTable } from './platform/hand-check.js';
import { stanceOf, worst, ADVICE, STANCE, StanceCoach } from './platform/stance.js';
import { TAG_STYLE, tagTexture } from './obstacles.js';
import { POSES, drawPoseSilhouette } from './poses.js';
import { POSE_KEYS, checkPose, featureLine } from './pose-match.js';
import { GardenWorld } from './garden/world.js';
import { gardenScreens } from './garden/garden.js';
import { GiantWorld } from './giant/world.js';
import { giantScreens } from './giant/giant.js';
import { MoonWorld } from './moon/world.js';
import { moonScreens } from './moon/moon.js';
import { WingsWorld } from './wings/world.js';
import { wingsScreens } from './wings/wings.js';
import { KitchenWorld } from './kitchen/world.js';
import { kitchenScreens } from './kitchen/kitchen.js';
import { ClimbWorld } from './climb/world.js';
import { climbScreens } from './climb/climb.js';
import { BandWorld } from './band/world.js';
import { bandScreens } from './band/band.js';
import { SnowWorld } from './snow/world.js';
import { snowScreens } from './snow/snow.js';
import { PaintWorld } from './paint/world.js';
import { paintScreens } from './paint/paint.js';
import { RescueWorld } from './rescue/world.js';
import { rescueScreens } from './rescue/rescue.js';
import { KeeperWorld } from './keeper/world.js';
import { keeperScreens } from './keeper/keeper.js';
import { HuntWorld } from './hunt/world.js';
import { huntScreens } from './hunt/hunt.js';
import { OwlWorld } from './blink/world.js';
import { blinkScreens } from './blink/blink.js';
import { ShyWorld } from './shy/world.js';
import { shyScreens } from './shy/shy.js';
import { DuetWorld } from './duet/world.js';
import { duetScreens } from './duet/duet.js';
import { LaserWorld } from './laser/world.js';
import { laserScreens } from './laser/laser.js';
import { GuestWorld } from './guest/world.js';
import { guestScreens } from './guest/guest.js';
import { MirrorsWorld } from './mirrors/world.js';
import { mirrorsScreens } from './mirrors/mirrors.js';
import { BigMoves } from './platform/big-moves.js';
import { CityWorld } from './city/world.js';
import { cityScreens } from './city/city.js';

const $ = (id) => document.getElementById(id);
drawPage(); // Omi, the icons and the logo
const show = (el, on = true) => { el.hidden = !on; };

// ---------------- core objects ----------------
const settings = loadSettings();
setSoundEnabled(settings.sound);
music.setEnabled(settings.music);
// Music volume on each screen (1 = full, during the run).
const MUSIC_LEVEL = { open: 0.5, teach: 0.3, home: 0.5, menu: 0.45, settings: 0.4, nextup: 0.45, calibrate: 0.3, countdown: 0.6, run: 1, end: 0.35, practice: 0.7, garden: 0.9, gardenEnd: 0.9, giant: 0.75, giantEnd: 0.9, moon: 0.8, moonEnd: 0.9, wings: 0.9, wingsEnd: 0.8, kitchen: 0.6, kitchenEnd: 0.8, climb: 0.7, climbEnd: 0.8, band: 0, bandEnd: 0.8, snow: 0.75, snowEnd: 0.8, paint: 0.9, paintEnd: 0.8, rescue: 0.75, rescueEnd: 0.8, keeper: 0.7, keeperEnd: 0.8, hunt: 0.75, huntEnd: 0.9, blink: 0.45, blinkEnd: 0.8, shy: 0.4, shyEnd: 0.8, duet: 0.6, duetEnd: 0.8, laser: 0.55, laserEnd: 0.8, guest: 0.5, guestEnd: 0.8, mirrors: 0.75, mirrorsEnd: 0.8, city: 0.7, cityEnd: 0.8 };
const PRAISE = [tr('יופי!'), tr('מצוין!'), tr('וואו!'), tr('כל הכבוד!'), tr('איזה יופי!'), tr('יש!'), tr('נהדר!')];
const OOPS = [tr('אופס! לא נורא'), tr('כמעט!'), tr('לא נורא, קדימה!')];
const pick = (a) => a[(Math.random() * a.length) | 0];
let players = loadPlayers();
const world = new RunWorld($('game'), { smooth: settings.renderScale > 0.5 }), ease = new Ease();
world.setRenderScale(settings.renderScale);
world.setView(settings.view);
// Screen delay: measured by the sync test (per connection type), else the default.
const screenDelay = () => settings.delays?.[settings.display] ?? DISPLAY_LATENCY_MS[settings.display] ?? 0;
world.setDisplayLatency(screenDelay());
world.setRunnerLook(COLORS[0], players[0].avatar, 1);
// The games with a 3D world of their own; each world is built when its game is first opened.
const WORLDS = { garden: GardenWorld, giant: GiantWorld, moon: MoonWorld, wings: WingsWorld, kitchen: KitchenWorld, climb: ClimbWorld, band: BandWorld, snow: SnowWorld, paint: PaintWorld, rescue: RescueWorld, keeper: KeeperWorld, hunt: HuntWorld, blink: OwlWorld, shy: ShyWorld, duet: DuetWorld, laser: LaserWorld, guest: GuestWorld, mirrors: MirrorsWorld, city: CityWorld }, made = {};
const worldOf = (id) => (made[id] ??= new WORLDS[id](world));
const gardenWorld = worldOf('garden');
window.addEventListener('resize', () => world.resize());

const tracker = new PoseTracker($('video'));
const motion = new Motion(), motion2 = new Motion(); // motion2: the second player, when two play together
const seats = new Seats(), handPicker = new HandPicker();
let pairOn = false;
let sheetOf = null; // the player whose page is open in the lobby
const skelCtx = $('skel').getContext('2d');
let cameraOk = false, cameraError = null;
let bodySeen = false; // the body detection gave its first answer
const DEV = ['localhost', '127.0.0.1'].includes(location.hostname) || new URLSearchParams(location.search).has('debug'); // the debug view is not for the public
let debug = false;

// "Where do I stand?" over the live picture, on the screens before a game (not during one).
const WRIST = { L: 15, R: 16 }, coach = new StanceCoach();
const STANCE_SCREENS = ['open', 'home', 'menu', 'turn', 'practice'], TALK_SCREENS = ['home', 'menu'];
let stanceKey = null;
function coachStance(list, t) {
  const key = coach.update(worst(list), t), on = cameraOk && STANCE_SCREENS.includes(state) && !pause;
  document.body.classList.toggle('stance', on);
  document.body.classList.toggle('stance-good', on && key === 'good');
  if (on && key !== stanceKey) { stanceKey = key; $('cam-tip').innerHTML = `<span>${ADVICE[key].icon}</span>${ADVICE[key].text}`; }
  show($('cam-tip'), on);
  if (on) placeZone();
  const line = coach.speak(t, on && TALK_SCREENS.includes(state) && !isSpeaking());
  if (line) say(line, { interrupt: false });
}

// The good spot on the picture, where the picture really is (the frame may cut its sides).
let zoneFor = '';
function placeZone() {
  const box = $('cam-in'), v = $('video'), key = `${state}|${box.clientWidth}x${box.clientHeight}|${v.videoWidth}`;
  if (key === zoneFor || !v.videoWidth) return; zoneFor = key;
  const w = box.clientWidth, h = box.clientHeight, k = Math.max(w / v.videoWidth, h / v.videoHeight);
  const pw = v.videoWidth * k, ph = v.videoHeight * k, ox = (w - pw) / 2, oy = (h - ph) / 2;
  const [lo, hi] = STANCE.side, z = $('cam-zone').style;
  z.left = `${Math.max(2, ox + lo * pw)}px`; z.right = `${Math.max(2, w - ox - hi * pw)}px`;
  z.top = `${Math.max(2, oy + 0.03 * ph)}px`; z.bottom = `${Math.max(2, h - oy - 0.98 * ph)}px`;
}

tracker.onResult = (lm, r) => {
  bodySeen = true;
  if (pairOn) {
    const people = seats.assign(r.people);
    [motion, motion2].forEach((m, k) => m.update(people[k]?.landmarks ?? null, r.now - r.latency, people[k]?.world ?? null));
    const h = handPicker.pick(people);
    if (h.changed) hand.side = null;
    hand.detect(h.person?.landmarks ?? null, motion.aspect, r.now); big.detect(h.person?.landmarks ?? null, motion.aspect, r.now);
    const wrist = (k) => (hand.side && h.person && h.person === people[k] ? WRIST[hand.side] : null);
    drawSkeleton(skelCtx, people[0]?.landmarks ?? null, { hand: wrist(0) });
    drawSkeleton(skelCtx, people[1]?.landmarks ?? null, { clear: false, color: '#6fc3ff', hand: wrist(1) });
    coachStance([0, 1].map((k) => stanceOf(people[k]?.landmarks ?? null, true)), r.now);
    return;
  }
  motion.update(lm, r.now - r.latency, r.world); // time the frame was captured
  hand.detect(lm, motion.aspect, r.now); big.detect(lm, motion.aspect, r.now);
  drawSkeleton(skelCtx, lm, { hand: hand.side ? WRIST[hand.side] : null });
  coachStance([stanceOf(lm)], r.now);
  if (debug) drawDebugLines();
};

async function startCamera() {
  try {
    const info = await tracker.startCamera(CAMERA.width, CAMERA.height);
    $('cam').style.aspectRatio = `${info.width} / ${info.height}`;
    $('skel').height = Math.round($('skel').width * info.height / info.width);
    motion.aspect = motion2.aspect = info.width / info.height;
    tracker.track?.addEventListener('ended', () => { cameraOk = false; cameraSeen = false; cameraError = 'NotReadableError'; renderCamStatus(); toast(tr('המצלמה התנתקה. מחברים אותה שוב, והמשחק ממשיך.')); }, { once: true });
    await tracker.setMode('worker', 'GPU');
    const live = tracker.track?.readyState !== 'ended'; // it may have been disconnected while the detection was loading
    cameraOk = live && tracker.status === 'running';
    cameraError = cameraOk ? null : live ? tracker.error || 'detection' : 'NotReadableError';
  } catch (err) {
    cameraOk = false;
    cameraError = navigator.mediaDevices ? String(err?.name || err) : 'none';
    console.warn('camera unavailable, keyboard mode', err);
  }
  renderCamStatus();
}

// ---------------- session ----------------
const session = { results: [], together: 0, current: 0 };
function resetSession() {
  session.results = players.map(() => []);
  session.together = 0;
  session.current = 0;
}
// One turn can be two players together (when chosen in the lobby of a game that has it).
const TOGETHER_GAMES = Object.keys(WORLDS);
const together = () => TOGETHER_GAMES.includes(game) && settings.together && players.length > 1;
let alone = false; // two are saved, but only one came: this one plays alone until a game is chosen again
const groupFrom = (c) => (!alone && together() && c + 1 < players.length ? [c, c + 1] : [c]);
const group = () => groupFrom(session.current);
const nextStart = () => { if (alone) return session.current; const n = session.current + group().length; return n >= players.length ? 0 : n; };
const names = (who) => who.map(playerName).join(tr(' ו'));
const playerName = (i) => players[i].name.trim() || tr`שחקן ${i + 1}`;
const faceOf = (i) => { const url = portrait(world.renderer, players[i].avatar, COLORS[i]); return url ? `<img src="${url}" alt="">` : '🙂'; };
const avatarHtml = (i) => `<span class="avatar" style="background:${COLORS[i]}">${faceOf(i)}</span>`;

// ---------------- state machine ----------------
let state = null, stateT = 0, phase = null, coveredFrames = 0;
let game = 'runner'; // the game whose lobby is open (see GAMES)
// The other games have their own 3D world, also behind their lobby (null = the Runner's street).
const ownWorld = () => (WORLDS[game] && ['menu', 'nextup', game, `${game}End`].includes(state) ? worldOf(game) : null);
const S = {};
const MUSIC_BTN = ['home']; // the screens with the music button
const COVERED = ['consent', 'open', 'teach', 'home', 'menu', 'settings', 'welcome', 'setup']; // nothing of the 3D world is seen behind these
const SCREENS = ['consent', 'open', 'teach', 'sheet', 'home', 'menu', 'settings', 'turn', 'end', 'sync', 'practice', 'setup', 'garden-end', 'garden-hud', 'giant-end', 'giant-hud', 'play-end', 'play-hud', 'welcome', 'handcheck'];
// Screens with the player on the left (camera) and their character on the right, copying them.
const SIDE_BY_SIDE = ['nextup', 'calibrate', 'end'];

function go(next, data = {}) {
  if (state === 'handcheck') S.handcheck.leave(); // the old cursor only lives inside the check
  state = next; stateT = performance.now(); phase = null;
  pause = null; show($('pause'), false); coveredFrames = 0; sheetOf = null;
  music.setLevel(MUSIC_LEVEL[next] ?? 0.4);
  for (const id of SCREENS) show($(id), false);
  const side = SIDE_BY_SIDE.includes(next);
  $('cam').classList.remove('big');
  $('cam').classList.toggle('side', side);
  show($('me-frame'), side);
  world.setStage(side);
  const own = ownWorld();
  for (const w of Object.values(made)) if (w !== own) w.leave();
  if (own) { own.enter(); own.view = 'stage'; }
  music.setMood(own && ['garden', 'giant', 'moon', 'paint', 'shy', 'guest'].includes(game) ? 'calm' : 'beat');
  show($('hud'), false);
  show($('hint'), false);
  hand.shy = next === 'practice'; // raised hands are part of the practice
  const pair = ['nextup', game, `${game}End`].includes(next) && group().length === 2;
  if (pair !== pairOn) { pairOn = pair; seats.reset(); hand.side = null; motion2.update(null, stateT, null); tracker.setPoses(pair ? 2 : 1); }
  document.body.classList.toggle('pair', pair);
  document.body.dataset.screen = next;
  document.body.classList.toggle('covered', COVERED.includes(next));
  showStop();
  show($('music-btn'), MUSIC_BTN.includes(next));
  hand.hold(900); big.hold(700); // one gesture must not press a button on the next screen too
  S[next].enter(data);
}

// In a game: the small TV in the corner, and the sign that shows how to stop.
function showStop() {
  const playing = PAUSABLE.includes(state) && !pause;
  document.body.classList.toggle('playing', playing); document.body.classList.toggle('paused', !!pause);
  show($('stop-btn'), playing);
}

// ---- hands-free control ----------------------------------------------------------------
// Which buttons can be pressed by hand right now. During the run hands are part of the game,
// so there the X sign (crossed arms) pauses instead.
function handScope() {
  if (state === 'home' && bigOn()) return []; // chosen with big moves
  if (state === 'open' || state === 'consent') return []; // a hand up is the answer there, not a cursor
  if (state === 'teach') return [$('teach')];
  if (state === 'welcome') return $('support').hidden ? [$('welcome'), $('full-btn')] : [$('support')];
  if (pause) return [$('pause'), $('full-btn')];
  if (state === 'menu' && sheetOf != null) return [$('sheet')];
  const screens = { home: 'home', menu: 'menu', settings: 'settings', setup: 'setup', nextup: 'turn', calibrate: 'turn', end: 'end', practice: 'practice', gardenEnd: 'garden-end', giantEnd: 'giant-end' };
  if (state === 'sync') return sync?.phase === 'test' ? [] : [$('sync')];
  if (state === 'handcheck') return check?.meter ? [$('hc-stage')] : [$('handcheck')]; // the stage has no buttons: the cursor only
  if (state === 'practice') return [$('practice')];
  const screen = screens[state] ?? (state.endsWith('End') ? 'play-end' : null);
  return screen ? [$(screen), $('full-btn'), ...(MUSIC_BTN.includes(state) ? [$('music-btn')] : [])] : [];
}
const hand = new HandCursor({
  scope: handScope,
  onHover: (el) => { sfx.hover(); if (state === 'home') shelf.hover(el); },
  onStart: () => sfx.fill(),
  onPress: () => { sfx.press(); show($('hand-tip'), false); handUsed = true; },
});
let handUsed = false;

// ---- big moves: an arm to the side = the next game, both hands up = yes (big-moves.js) ----
const bigOn = () => settings.control === 'big';
const YES = { home: 'hero-play', menu: 'start-btn', end: 'end-next', gardenEnd: 'garden-next', giantEnd: 'giant-next' };
function yesButton() { // the one button that both hands up press now
  if (!bigOn() || sheetOf != null || (/end$/i.test(state) && performance.now() - stateT < 3500)) return null; // hands up in joy, at the end of a game, are not an answer
  const id = pause ? (pause.phase === 'paused' ? 'pause-resume' : null) : YES[state] ?? (state.endsWith('End') ? 'play-next' : null), b = id && $(id);
  return b && b.offsetParent && !b.disabled ? b : null;
}
const big = new BigMoves({
  onStep: (d) => { handUsed = true; shelf.step(d); },
  onYes: () => { const b = yesButton(); if (b) { handUsed = true; sfx.press(); b.click(); } },
});
let yesShown = null;
function updateBig(dt, now) {
  const b = yesButton(), step = bigOn() && state === 'home' && !pause;
  if (b !== yesShown) { yesShown?.classList.remove('yes-btn'); yesShown?.querySelector('.two-hands')?.remove(); yesShown?.style.removeProperty('--yes'); b?.classList.add('yes-btn'); yesShown = b; }
  if (b && !b.querySelector('.two-hands')) b.insertAdjacentHTML('afterbegin', `<span class="two-hands">${oneHand()}${oneHand()}</span>`);
  big.frame(dt, now, { step, yes: !!b });
  if (big.fill > 0.1) hand.hold(200); // two hands up are not a cursor
  b?.style.setProperty('--yes', big.fill.toFixed(2));
  if (step) for (const [id, d] of [['side-right', 1], ['side-left', -1]]) $(id).style.setProperty('--f', big.side === d ? Math.max(0.15, big.sideFill).toFixed(2) : '0');
}

// ---- music on / off, on the home screen and in the lobbies ----
function setMusic(on) {
  settings.music = on; saveSettings(settings); music.setEnabled(on);
  $('music-btn').classList.toggle('off', !on); $('music-btn').title = on ? tr('להפסיק את המוזיקה') : tr('להפעיל מוזיקה');
}
setMusic(settings.music); setNetVoice(settings.voice !== 'device');
$('music-btn').addEventListener('click', () => { $('music-btn').blur(); setMusic(!settings.music); toast(settings.music ? tr('המוזיקה פועלת') : tr('המוזיקה כבויה')); });
hand.dwellMs = settings.dwellMs;

function toast(text) {
  const el = $('toast');
  el.textContent = text; show(el);
  clearTimeout(toast.t); toast.t = setTimeout(() => show(el, false), 4500);
}
const fullBtn = $('full-btn');
async function onFullscreen() { const msg = await toggleFullscreen(); if (msg) toast(msg); }
fullBtn.addEventListener('click', (e) => { e.stopPropagation(); fullBtn.blur(); onFullscreen(); });
initDisplay((on) => { fullBtn.innerHTML = ic(on ? 'small' : 'full'); fullBtn.title = on ? tr('יציאה ממסך מלא (F)') : tr('מסך מלא (F)'); });

// Every button with data-go opens that screen.
document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => {
  sfx.unlock(); go(b.dataset.go, { from: state });
}));

function enterMenuWorld() {
  motion.cancelCalibration();
  world.clearObstacles();
  world.setIdle();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

// ---- the opening, and learning to stop ----
const hello = opening({ $, show, say, sfx, hand, go, seen: () => cameraOk && !!motion.body,
  camera: () => (bodySeen ? 'ready' : cameraError ? 'none' : 'wait') });
S.consent = { // the camera has not been asked for yet: a mouse, a finger or the Enter of a remote
  enter() {
    show($('consent')); $('consent').innerHTML = consentHtml();
    $('consent-yes').addEventListener('click', () => { saveConsent(); sfx.unlock(); go('open'); startCamera(); });
    $('consent-yes').focus({ focusVisible: false });
  },
  tick() {}, key(e) { if (e.key === 'Enter' && e.target?.tagName !== 'A') $('consent-yes').click(); }, back() {},
};
S.open = hello.open;
S.teach = hello.teach;

// ---- the library ----
const shelf = library({ $, show, say, sfx, hand, big: bigOn, open: (id) => { sfx.unlock(); openGame(id); } });
let invited = false, askedAt = 0;
S.home = {
  enter() { enterMenuWorld(); shelf.enter(); if (!invited) { invited = true; say(bigOn() ? tr('איזה משחק בא לכם? יד הצידה, לעוד משחקים. שתי ידיים למעלה, ומשחקים!') : tr('איזה משחק בא לכם? יד למעלה, ולהחזיק על משחק')); } },
  tick(now) { // one hand up and nothing chosen: say what to do
    if (!bigOn() || !hand.side || big.pose) { askedAt = now; return; }
    if (now - askedAt > 3500 && !isSpeaking()) { askedAt = now + 6000; say(tr('שתי ידיים למעלה, ומשחקים!')); }
  },
  key(e) { shelf.key(e); },
  back() {},
};

// The players of last time play again: straight to "ready?". The first time ever, "who is playing?" comes first.
const LOBBY = 'omiland.lobby';
const lobbySeen = () => { try { return !!localStorage.getItem(LOBBY); } catch { return false; } };
let making = 0;
function openGame(id, lobby = !lobbySeen()) { if (making) return; game = id; alone = false; const from = state; document.body.dataset.game = id;
  const next = () => { making = 0; requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('making'))); if (state === from) { if (lobby) go('menu'); else startGame(); } };
  if (!WORLDS[id] || made[id]) { next(); return; }
  document.body.classList.add('making'); making = setTimeout(next, 60); // its world is built now, once: a sign first, because the picture stands still
}

// ---- the lobby (shared by the games): who is playing ----
S.menu = {
  enter() {
    enterMenuWorld();
    if (WORLDS[game] && game !== 'garden') worldOf(game).reset();
    $('menu-about').textContent = GAMES.find((g) => g.id === game).how;
    renderMenu();
    show($('menu'));
    say(tr('מי משחק?'));
  },
  tick() {},
  key(e) { if (e.key !== 'Enter') return; if (sheetOf != null) closeSheet(); else startGame(); },
  back() { if (sheetOf != null) closeSheet(); else go('home'); },
};

// ---- settings ----
S.settings = {
  enter() { enterMenuWorld(); renderSettings(); show($('settings')); },
  tick() {},
  key(e) { if (e.key === 'Enter') this.back(); },
  back() { go('home'); },
};
let sureUntil = 0;
$('delete-all').addEventListener('click', async () => { // twice: the names, the scores and the settings of everybody are gone
  if (performance.now() > sureUntil) { sureUntil = performance.now() + 6000; toast(tr('השמות, השיאים וההגדרות יימחקו לתמיד. ללחוץ שוב כדי למחוק.')); return; }
  await deleteAll(); location.reload();
});
$('settings-back').addEventListener('click', () => S.settings.back());

function startGame() {
  try { localStorage.setItem(LOBBY, '1'); } catch { /* ignore */ }
  savePlayers(players);
  if (session.results.length !== players.length) resetSession();
  session.current = 0;
  sfx.unlock();
  go('nextup', { needClear: false, first: true });
}

// ---- "ready?": who plays and how, and the game begins by itself when everybody stands in place with
// the hands down. Between turns: first wait for the center to clear, then for the next one to step in ----
let readyFill = 0, readyAt = 0, handsSaidAt = 0, loneSince = 0;
S.nextup = {
  enter({ needClear, first }) {
    world.resetWorld();
    world.setIdle();
    const who = group(), i = who[0];
    showCharacters(who); // the player's character, shirt color and number
    if (game === 'garden') magic.showGarden(who);
    else if (WORLDS[game]) worldOf(game).reset();
    $('turn-avatar').innerHTML = who.map(avatarHtml).join(' ');
    $('turn-title').textContent = first ? tr('מוכנים?') : who.length > 1 ? tr`${names(who)} ביחד!` : tr`התור של ${playerName(i)}!`;
    $('turn-how').textContent = GAMES.find((g) => g.id === game).how; show($('turn-how'), !!first); show($('turn-players'), !!first);
    readyFill = 0; loneSince = 0; readyAt = stateT; handsSaidAt = stateT + 3500; $('turn-bar').firstElementChild.style.width = '0';
    show($('turn-ring'), false); show($('countdown'), false);
    show($('turn-avatar')); show($('turn-title'));
    show($('turn'));
    phase = needClear && cameraOk ? 'clear' : 'enter';
    // an internet voice never gets the children's names
    say(alone ? tr('ממשיכים עם שחקן אחד! ידיים למטה, ומתחילים') : first ? tr('מוכנים? לעמוד במקום, ידיים למטה, ומתחילים!') : who.length > 1 ? tr('עכשיו ביחד!') : voiceIsLocal() ? tr`התור של ${playerName(i)}!` : players.length > 1 ? tr('התור הבא!') : tr('אפשר להתחיל!'));
    sfx.join();
  },
  tick(now) {
    const dt = Math.max(0, Math.min(0.3, (now - readyAt) / 1000)); readyAt = now; // real time, also on a slow computer
    show($('turn-bar'), cameraOk);
    if (phase === 'clear') {
      $('turn-step').innerHTML = tr('<span class="big-ico">🚶</span> לפנות את האמצע');
      if ((pairOn ? Math.min(motion.lostFor(now), motion2.lostFor(now)) : motion.clearFor(now)) > 1000 && now - stateT > 1500) phase = 'enter';
    } else {
      const ready = pairOn ? Math.min(motion.presentFor(now), motion2.presentFor(now)) : motion.centeredFor(now), up = hand.active || big.pose === 'yes', set = cameraOk && ready > 300 && !up;
      const loaded = !WORLDS[game] || [undefined, 'done'].includes(worldOf(game).warm) || now - stateT > 9000; // its first picture is ready: nothing stops in the game itself
      $('turn-step').innerHTML = set ? tr('<span class="big-ico">👍</span> מתחילים!') : cameraOk && up && ready > 300 ? tr('<span class="big-ico">👇</span> ידיים למטה, ומתחילים') : cameraOk
        ? (pairOn ? tr('<span class="big-ico">🧍🧍</span> לעמוד עם רווח באמצע') : tr('<span class="big-ico">🧍</span> להיכנס לאמצע'))
        : cameraError ? tr('<span class="big-ico">📷</span> המצלמה לא פועלת – אשרו גישה למצלמה') : tr('<span class="big-ico">⏳</span> עוד רגע, המצלמה נדלקת');
      const one = pairOn && cameraOk && (motion.presentFor(now) > 1000) !== (motion2.presentFor(now) > 1000); // only one of the two is here
      if (!one) loneSince = 0; else if (!loneSince) loneSince = now; else if (now - loneSince > 5000) { alone = true; go('nextup', { needClear: false, first: true }); return; }
      if (cameraOk && up && ready > 300 && now > handsSaidAt) { handsSaidAt = now + 7000; say(tr('ידיים למטה, ומתחילים!')); }
      readyFill = Math.max(0, Math.min(1, readyFill + (set ? dt / 1.2 : -dt / 0.6)));
      $('turn-bar').firstElementChild.style.width = `${Math.round(readyFill * 100)}%`;
      if (readyFill >= 1 && loaded && now - stateT > 1500) go(firstStep());
    }
  },
  key(e) { if (e.key === 'Enter') go(firstStep()); },
  back() { go('home'); },
};

const firstStep = () => (game === 'runner' ? 'calibrate' : game); // the other games need no calibration

// ---- calibration: stand straight for 3 seconds ----
S.calibrate = {
  enter() {
    const diff = difficulty(players[session.current].age);
    motion.setDifficulty(diff);
    motion.startCalibration(); // also clears last turn's jump/duck/side history
    if (!cameraOk) { motion.cancelCalibration(); go('countdown'); return; }
    show($('turn')); show($('turn-avatar'), false); show($('countdown'), false); for (const id of ['turn-how', 'turn-bar', 'turn-players']) show($(id), false);
    $('turn-title').textContent = tr('לעמוד ישר');
    show($('turn-ring'));
    say(tr('לעמוד ישר, בשקט'));
  },
  tick() {
    const c = motion.calib;
    if (!c) return;
    const arc = $('ring-arc');
    arc.style.strokeDashoffset = String(276.5 * (1 - c.progress));
    $('turn-step').innerHTML = {
      absent: tr('<span class="big-ico">↔️</span> להיכנס לאמצע'),
      moving: tr('<span class="big-ico">✋</span> לעמוד בשקט'),
      still: tr('<span class="big-ico">👍</span> מצוין!'),
      done: '<span class="big-ico">✅</span>',
    }[c.status];
    if (motion.tooClose) $('turn-step').innerHTML = tr('<span class="big-ico">🔙</span> צעד אחורה');
    if (c.status === 'done') go('countdown');
  },
  key(e) { if (e.key === 'Enter') { motion.forceBaseline(); go('countdown'); } },
};

// ---- 3-2-1 ----
const COUNT_WORDS = [tr('שלוש'), tr('שתיים'), tr('אחת')];
S.countdown = {
  enter() {
    show($('turn')); show($('turn-avatar'), false); show($('turn-ring'), false); for (const id of ['turn-how', 'turn-bar', 'turn-players']) show($(id), false);
    $('turn-title').textContent = ''; $('turn-step').textContent = '';
    show($('countdown'));
    phase = -1;
  },
  tick(now) {
    if (hand.takeCross()) { pauseGame('manual', now); return; }
    const n = Math.floor((now - stateT) / 1000);
    if (n !== phase && n < 3) {
      phase = n;
      $('countdown').textContent = String(3 - n);
      $('countdown').classList.remove('pop'); void $('countdown').offsetWidth; $('countdown').classList.add('pop');
      sfx.tick(); say(COUNT_WORDS[n]);
    }
    if (now - stateT >= 3000) go('run');
  },
  key() {},
};

// ---- the run ----
let runEndAt = 0, runStartAt = 0, stopAt = 0, lastWarnSec = -1, lastMilestone = 0;
S.run = {
  enter() {
    const i = session.current;
    world.startTurn(difficulty(players[i].age));
    runEndAt = performance.now() + settings.turnSeconds * 1000;
    runStartAt = performance.now();
    stopAt = 0; lastWarnSec = -1;
    $('timer-avatar').innerHTML = avatarHtml(i);
    show($('hud')); show($('timer')); show($('distance'));
    sfx.go(); say(tr('קדימה!'));
    popText(tr('קדימה!'));
    lastMilestone = 0;
  },
  tick(now) {
    const left = (runEndAt - now) / 1000;
    $('timer-arc').style.strokeDashoffset = String(276.5 * (1 - Math.max(0, left) / settings.turnSeconds));
    const sec = Math.ceil(left);
    if (sec <= 5 && sec > 0 && sec !== lastWarnSec) { lastWarnSec = sec; sfx.timeWarn(); }
    if (left <= 0 && !stopAt) { stopAt = now; world.stopTurn(); }
    if (stopAt && now - stopAt > 1300) go('end');
    show($('hint'), motion.tooClose);
    if (motion.tooClose) $('hint').textContent = tr('🔙 צעד אחורה');
    if (hand.takeCross()) { pauseGame('manual', now); return; }
    // Every 100 m: a chime, a banner and (if the voice is free) the distance spoken.
    const m = Math.floor(world.turnDistance / AUDIO.milestoneMeters);
    if (m > lastMilestone && !stopAt) {
      lastMilestone = m;
      sfx.milestone(); popText(tr`${m * AUDIO.milestoneMeters} מ'!`);
      if (!isSpeaking()) say(tr`${m * AUDIO.milestoneMeters} מטר!`, { interrupt: false });
    }
    // The camera lost the player for 1.5 s: pause until they come back.
    if (cameraOk && !stopAt && now - runStartAt > 1500 && motion.lostFor(now) > PAUSE.lostAfterMs) pauseGame('lost', now);
  },
  key(e) {
    const now = performance.now();
    if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); motion.keyboardJump(now); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); motion.keyboardDuck(now); }
    else if (e.key === 'ArrowLeft' && !e.repeat) motion.keyboardSide(-1, now);
    else if (e.key === 'ArrowRight' && !e.repeat) motion.keyboardSide(1, now);
    else if (['1', '2', '3', '4'].includes(e.key)) motion.keyboardPose(POSE_KEYS[+e.key - 1], now);
  },
};

function onWorldEvent(ev) {
  if (state !== 'run') return;
  if (ev.type === 'cue') {          // get ready: sound + the marker appears
    sfx.cue(ev.kind);
    if (ev.kind === 'pose') say(POSES[ev.pose].name + '!', { rate: 1.1 });
  } else if (ev.type === 'say') {   // spoken instruction, timed to end at "now"
    say(TAG_STYLE[ev.go || ev.kind].word, { rate: 1.15 });
  } else if (ev.type === 'now') {   // do it now!
    sfx.now(); markerNowAt = performance.now();
  } else if (ev.type === 'cleared') {
    sfx.cleared(); pop(ev.kind === 'pose' ? '🌟' : '⭐');
    if (Math.random() < AUDIO.praiseChance && !isSpeaking()) say(pick(PRAISE), { interrupt: false, pitch: 1.25 });
  } else if (ev.type === 'hit') {
    sfx.hit(); pop('💫'); flash();
    if (Math.random() < 0.35 && !isSpeaking()) say(pick(OOPS), { interrupt: false });
  }
  else if (ev.type === 'jump') sfx.jump();
  else if (ev.type === 'land') sfx.land();
}

// ---- welcome, parents (from the opening and from the library) ----
let welcomeFrom = 'home';
S.welcome = {
  enter({ from } = {}) {
    welcomeFrom = from === 'open' ? 'open' : 'home';
    $('welcome-box').innerHTML = welcomeHtml(); $('welcome').scrollTop = 0; show($('welcome'));
    $('welcome-go').addEventListener('click', () => this.back());
    $('welcome-tv').addEventListener('click', () => go('setup'));
    const open = $('support-open'); if (open.tagName === 'BUTTON') open.addEventListener('click', () => { show($('support')); hand.hold(600); });
    $('support-close').addEventListener('click', () => { show($('support'), false); hand.hold(600); });
  },
  tick() {}, key(e) { if (e.key === 'Enter' && !/^(A|BUTTON)$/.test(document.activeElement?.tagName)) this.back(); },
  back() { if (!$('support').hidden) { show($('support'), false); return; } go(welcomeFrom); },
};

// ---- parent setup guide (from the parents' page and the settings) -----------------------------
S.setup = {
  enter() {
    show($('setup'));
    showSetup($('setup-box'), (r) => {
      if (r) {
        settings.device = r.device; settings.connection = r.connection;
        settings.display = r.display; saveSettings(settings);
        world.setDisplayLatency(screenDelay());
      }
      go(r?.syncNow ? 'sync' : 'home');
    }, { device: settings.device });
  },
  tick() {},
  key() {},
  back() { go('home'); },
};

// Touch: the "skip" hints are buttons (same as pressing Enter).
document.querySelectorAll('.skip-btn').forEach((b) => b.addEventListener('click', (e) => {
  e.stopPropagation(); S[state]?.key({ key: 'Enter', preventDefault() {} });
}));

const isTouch = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('touch', isTouch);
const checkRotate = () => show($('rotate'), isTouch && innerHeight > innerWidth);
window.addEventListener('resize', checkRotate);
checkRotate();

// ---- practice: see your character and feel every move -------------------------------
// No obstacles, no timer. Each tile lights up while you do its move; the first time you
// do it you get a ✓, a sound and its name spoken. Running in place makes the runner run.
const PRACTICE_MOVES = [
  { id: 'jump', name: tr('קפיצה'), icon: 'jump' },
  { id: 'duck', name: tr('התכופפות'), icon: 'duck', minAge: 5 },
  { id: 'right', name: tr('צעד ימינה'), icon: 'right' },
  { id: 'left', name: tr('צעד שמאלה'), icon: 'left' },
  { id: 'run', name: tr('ריצה במקום'), icon: 'run' },
  { id: 'handsUp', name: POSES.handsUp.name, pose: true, minAge: 5 },
  { id: 'star', name: POSES.star.name, pose: true, minAge: 5 },
  { id: 'bendForward', name: POSES.bendForward.name, pose: true, minAge: 5 },
  { id: 'oneHandUp', name: POSES.oneHandUp.name, pose: true, minAge: 5 },
];
let practice = null;

function drawMoveIcon(canvas, move, color) {
  const g = canvas.getContext('2d'), W = canvas.width;
  g.clearRect(0, 0, W, W);
  if (move.pose) {
    g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 4, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
    g.lineWidth = 8; g.strokeStyle = '#ff2f7d'; g.stroke();
    drawPoseSilhouette(g, move.id, W / 2, W * 0.86, W * 0.62, '#1d3557');
  } else if (move.icon === 'run') {
    g.beginPath(); g.arc(W / 2, W / 2, W / 2 - 4, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
    g.lineWidth = 8; g.strokeStyle = color; g.stroke();
    g.font = `${Math.round(W * 0.55)}px "Segoe UI Emoji", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('🏃', W / 2, W / 2 + 4);
  } else {
    g.drawImage(tagTexture(move.icon).image, 0, 0, W, W);
  }
}

S.practice = {
  enter({ player = 0 }) {
    const i = Math.min(player, players.length - 1);
    const p = players[i];
    const diff = difficulty(p.age);
    practice = { i, diff, done: new Set(), active: new Set(), jumps: motion.jumpCount, poseSince: {}, allDone: false, kbRunUntil: 0 };
    practice.moves = PRACTICE_MOVES.filter((m) => !m.minAge || p.age >= m.minAge);
    world.resetWorld();
    world.setRunnerLook(COLORS[i], p.avatar, i + 1);
    motion.setDifficulty(diff);
    world.startPractice(diff);
    if (cameraOk) motion.startCalibration();
    practice.calibrating = cameraOk;
    $('practice-tiles').innerHTML = practice.moves.map((m) =>
      `<div class="tile" id="tile-${m.id}"><canvas width="128" height="128"></canvas><span>${cap(m.name)}</span><b class="check">✓</b></div>`).join('');
    for (const m of practice.moves) drawMoveIcon($(`tile-${m.id}`).querySelector('canvas'), m, COLORS[i]);
    $('practice-title').textContent = tr`🤸 אימון – ${playerName(i)}: כל התנועות!`;
    show($('practice')); show($('hud')); show($('timer'), false); show($('distance'), false);
    $('cam').classList.add('big');
    say(cameraOk ? tr('אימון! קודם לעמוד ישר, ואז לנסות את כל התנועות') : tr('אימון! אפשר לנסות את כל התנועות'));
  },
  tick(now) {
    const P = practice;
    if (hand.takeCross()) { go('menu'); return; }
    if (P.calibrating) {
      const c = motion.calib;
      $('practice-hint').innerHTML = c?.status === 'absent' ? tr('🧍 להיכנס לאמצע') : tr`🧍 לעמוד ישר… ${Math.round((c?.progress ?? 0) * 100)}%`;
      if (c?.status === 'done') { P.calibrating = false; sfx.go(); say(tr('מצוין! ועכשיו, לזוז!')); }
      return;
    }
    $('practice-hint').innerHTML = cameraOk && motion.lostFor(now) > 1500 ? tr('🧍 לחזור לאמצע')
      : motion.tooClose ? tr('🔙 צעד אחורה') : '';
    // which moves are happening right now
    const on = new Set();
    if (motion.jumpCount !== P.jumps) { P.jumps = motion.jumpCount; P.jumpFlash = now; }
    if (now - (P.jumpFlash ?? -1e9) < 700) on.add('jump');
    if (motion.ducking || now < motion.kbDuckUntil) on.add('duck');
    if (motion.currentLane > 0) on.add('right');
    if (motion.currentLane < 0) on.add('left');
    if (world.boost > 0.35 || now < P.kbRunUntil) on.add('run');
    const kbPose = motion.keyboardPoseActive(now);
    for (const m of P.moves) {
      if (!m.pose) continue;
      const ok = kbPose ? kbPose === m.id : checkPose(m.id, motion.features, P.diff.poseTolerance).ok;
      if (ok) { P.poseSince[m.id] ??= now; if (now - P.poseSince[m.id] > 300) on.add(m.id); }
      else P.poseSince[m.id] = null;
    }
    for (const m of P.moves) {
      const tile = $(`tile-${m.id}`);
      tile.classList.toggle('active', on.has(m.id));
      if (on.has(m.id) && !P.done.has(m.id)) {
        P.done.add(m.id); tile.classList.add('done');
        sfx.cleared(); pop('⭐');
        if (!isSpeaking()) say(m.name + '!', { interrupt: false, pitch: 1.25 });
      }
    }
    if (!P.allDone && P.done.size === P.moves.length) {
      P.allDone = true; sfx.fanfare(); say(tr('מעולה! כל התנועות הצליחו!'));
      confetti($('confetti'), { pieces: 160 });
    }
  },
  key(e) {
    if (!debug) return;
    const now = performance.now();
    if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); motion.keyboardJump(now); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); motion.keyboardDuck(now); }
    else if (e.key === 'ArrowLeft' && !e.repeat) motion.keyboardSide(-1, now);
    else if (e.key === 'ArrowRight' && !e.repeat) motion.keyboardSide(1, now);
    else if (['1', '2', '3', '4'].includes(e.key)) motion.keyboardPose(POSE_KEYS[+e.key - 1], now);
    else if (e.key === 'r' || e.key === 'R' || e.key === 'ר') { // pretend to run in place for 2 s
      practice.kbRunUntil = now + 2000; motion.runActivity = 4;
      setTimeout(() => { if (!cameraOk) motion.runActivity = null; }, 2000);
    }
  },
};
$('practice-exit').addEventListener('click', () => go('menu'));

// ---- sync test: jump when the ring closes; measures how late the TV shows things ----
let sync = null; // { phase, start, targets[], hits[], jumpsSeen }
S.sync = {
  enter() {
    show($('sync'));
    world.setIdle();
    $('sync-dots').innerHTML = '';
    show($('sync-save'), false); show($('sync-again'), false); show($('sync-stage'), false);
    sync = { phase: 'calib', targets: [], offsets: [] };
    $('sync-title').textContent = tr('⏱️ בדיקת סנכרון');
    if (!cameraOk) {
      sync.phase = 'nocam';
      $('sync-step').innerHTML = tr('<span class="big-ico">📷</span> הבדיקה צריכה מצלמה');
      return;
    }
    motion.setDifficulty(difficulty(players[0]?.age ?? 8));
    motion.startCalibration();
    say(tr('לעמוד ישר, באמצע'));
  },
  tick(now) {
    const s = sync;
    if (s.phase === 'calib') {
      const c = motion.calib;
      $('sync-step').innerHTML = c?.status === 'absent' ? tr('<span class="big-ico">🧍</span> להיכנס לאמצע')
        : tr`<span class="big-ico">🧍</span> לעמוד ישר… ${Math.round((c?.progress ?? 0) * 100)}%`;
      if (c?.status === 'done') {
        s.phase = 'test'; s.start = now + 1200;
        s.targets = Array.from({ length: SYNC.rounds }, (_, i) => s.start + SYNC.ringMs + i * SYNC.intervalMs);
        s.done = s.targets.map(() => false);
        s.offsets = []; s.seen = new Set(motion.air.list); // take-offs before the test don't count
        show($('sync-stage'));
        $('sync-step').textContent = tr('לקפוץ בדיוק כשהטבעת נסגרת!');
        $('sync-dots').innerHTML = s.targets.map((_, i) => `<span class="dot" id="sync-dot-${i}">●</span>`).join('');
        say(tr('לקפוץ כשהטבעת נסגרת!'));
      }
    } else if (s.phase === 'test') {
      // ring: closes onto the target over ringMs before each target time
      const next = s.targets.find((t) => t > now - 250);
      const frac = next != null ? Math.max(0, Math.min(1, (next - now) / SYNC.ringMs)) : 0;
      $('sync-ring').style.transform = `translate(-50%, -50%) scale(${(1 + frac * 2).toFixed(3)})`;
      $('sync-stage').classList.toggle('now', next != null && Math.abs(next - now) < 180);
      s.targets.forEach((t, i) => { if (!s.done[i] && now >= t) { s.done[i] = true; sfx.now(); } });
      // match every new take-off (capture time) to the nearest ring
      for (const iv of motion.air.list) {
        if (s.seen.has(iv)) continue;
        s.seen.add(iv);
        const tk = iv.start;
        let best = -1;
        s.targets.forEach((t, i) => { if (Math.abs(tk - t) < 700 && (best < 0 || Math.abs(tk - t) < Math.abs(tk - s.targets[best]))) best = i; });
        if (best >= 0 && !s.offsets.some((o) => o.i === best)) {
          s.offsets.push({ i: best, ms: tk - s.targets[best] });
          $(`sync-dot-${best}`).classList.add('hit');
          sfx.cleared();
        }
      }
      if (now > s.targets[s.targets.length - 1] + 900) this.finish();
    }
  },
  finish() {
    const s = sync;
    s.phase = 'result';
    show($('sync-stage'), false);
    show($('sync-again'));
    if (s.offsets.length < 3) {
      s.result = null;
      $('sync-step').innerHTML = tr('<span class="big-ico">🤔</span> לא נקלטו מספיק קפיצות – נסו שוב');
      show($('sync-save'), false);
      return;
    }
    const ms = s.offsets.map((o) => o.ms).sort((a, b) => a - b);
    const median = ms[ms.length >> 1];
    s.result = Math.round(Math.max(0, Math.min(SYNC.maxMs, median - SYNC.baselineMs)) / 10) * 10;
    show($('sync-save'));
    $('sync-step').innerHTML = tr`<span class="big-ico">📺</span> ההשהיה של המסך: <b>${s.result}</b> אלפיות שנייה`;
    say(tr('הבדיקה הסתיימה'));
  },
  key(e) {
    if (e.key === ' ' && debug) { e.preventDefault(); motion.keyboardJump(performance.now()); } // test without a camera
  },
};
function saveSync() {
  if (sync?.result == null) return;
  settings.delays = { ...(settings.delays || {}), [settings.display]: sync.result };
  saveSettings(settings);
  world.setDisplayLatency(screenDelay());
  go('settings');
}
$('sync-btn').addEventListener('click', () => go('sync'));
S.sync.back = () => go('settings');

// ---- hand check (from the settings): the old cursor against the steady one, in this room ----
let check = null;
S.handcheck = {
  enter() {
    show($('handcheck')); world.setIdle();
    show($('hc-again'), false); show($('hc-stage'), false); $('hc-result').innerHTML = '';
    check = { round: 0, results: [], meter: null, at: 0 };
    if (!cameraOk) { check.waitCam = true; $('hc-step').innerHTML = `<span class="big-ico">📷</span> ${cameraError ? tr('הבדיקה צריכה מצלמה') : tr('מחכים למצלמה…')}`; return; }
    this.next(performance.now());
  },
  next(now) {
    const k = check.round;
    hand.steady = k === 1; hand.side = null;
    check.meter = new HandMeter(); check.at = null; check.wait = now;
    show($('hc-stage'));
    $('hc-step').innerHTML = tr`<span class="big-ico">✋</span> ${k ? tr('עוד פעם') : tr('מרימים יד ומכוונים לעיגול')}. מחזיקים בלי לזוז (${k + 1} מתוך 2)`;
    say(k ? tr('עוד פעם. יד למעלה, על העיגול, ובלי לזוז') : tr('מרימים יד, מכוונים לעיגול, ומחזיקים בלי לזוז'));
  },
  tick(now) {
    const c = check; if (!c?.meter) return;
    if (c.at == null) { if (hand.visible && now - c.wait > 1200) { c.at = now; c.switched = hand.events.switched; } else return; } // starts once the hand is up
    c.meter.add({ visible: hand.visible, x: hand.tx, y: hand.ty, aspect: innerWidth / innerHeight, detT: hand.lastT });
    const f = (now - c.at) / CHECK.roundMs;
    $('hc-fill').style.width = `${Math.min(100, f * 100).toFixed(1)}%`;
    if (f < 1) return;
    c.results.push(c.meter.result(CHECK.roundMs / 1000, hand.events.switched - c.switched)); c.meter = null; c.round++;
    if (c.round < 2) { $('hc-step').innerHTML = tr('<span class="big-ico">👍</span> להוריד יד, ושוב'); show($('hc-stage'), false); c.breakUntil = now + CHECK.breakMs; return; }
    hand.steady = true; show($('hc-stage'), false); show($('hc-again'));
    $('hc-step').innerHTML = tr('<span class="big-ico">📋</span> התוצאות');
    $('hc-result').innerHTML = resultTable(c.results[0], c.results[1]);
    sfx.fanfare?.();
  },
  key(e) { if (e.key === 'Enter' && !check?.meter) go('settings'); },
  back() { go('settings'); },
  leave() { hand.steady = true; check = null; },
};
// the break between the rounds
const hcTick = S.handcheck.tick;
S.handcheck.tick = function (now) { if (check?.waitCam) { if (cameraOk) { check.waitCam = false; this.next(now); } return; } if (check?.breakUntil) { if (now < check.breakUntil) return; check.breakUntil = 0; this.next(now); return; } hcTick.call(this, now); };
$('hc-again').addEventListener('click', () => go('handcheck'));
$('sync-save').addEventListener('click', saveSync);
$('sync-again').addEventListener('click', () => go('sync'));

// ---- well done + scoreboard ----
let endAutoAt = 0;
S.end = {
  enter() {
    const i = session.current;
    const meters = Math.floor(world.turnDistance);
    session.results[i].push(meters);
    session.together += meters;
    const isBest = meters > 0 && recordBest(playerName(i), meters);
    world.clearObstacles();
    $('end-avatar').outerHTML = `<span id="end-avatar" class="avatar" style="background:${COLORS[i]}">${faceOf(i)}</span>`;
    $('end-name').textContent = playerName(i);
    $('end-meters').textContent = meters;
    $('end-stars').textContent = world.stats.cleared ? `⭐ × ${world.stats.cleared}` : '';
    show($('end-record'), isBest);
    $('end-scores').innerHTML = scoresHtml(i);
    const next = (i + 1) % players.length;
    $('end-next').innerHTML = ic('play') + (players.length > 1 ? tr`הבא בתור: ${escapeHtml(playerName(next))}` : tr('עוד סיבוב!'));
    show($('end'));
    sfx.fanfare();
    say(tr`כל הכבוד${voiceIsLocal() ? ' ' + playerName(i) : ''}! ${meters} מטר${isBest ? tr('. שיא חדש!') : ''}`);
    confetti($('confetti'), { pieces: isBest ? 200 : 120 });
    endAutoAt = performance.now() + 9000;
  },
  tick(now) {
    if (hand.active) endAutoAt = Math.max(endAutoAt, now + 3000); // someone is choosing: don't rush them
    if (now > endAutoAt) nextPlayer();
  },
  key(e) { if (e.key === 'Enter') nextPlayer(); },
};

// ---- the Magic Garden (src/garden) ----
const platform = { // what the games get to use
  $, show, say, isSpeaking, sfx, music, hand, session, settings, pop, go, pauseGame, nextPlayer, playerName, avatarHtml,
  players: () => players, cameraOk: () => cameraOk, group, motions: () => [motion, motion2],
  nextNames: () => (!alone && group().length < players.length ? names(groupFrom(nextStart())) : null),
};
const magic = gardenScreens({ ...platform, garden: gardenWorld });
S.garden = magic.play;
S.gardenEnd = magic.end;
$('garden-next').addEventListener('click', () => nextPlayer());

// ---- the Sleeping Giant (src/giant) ----
const sleepy = giantScreens({ ...platform, world: () => worldOf('giant') });
S.giant = sleepy.play;
S.giantEnd = sleepy.end;
$('giant-next').addEventListener('click', () => nextPlayer());

// ---- Moon Guards (src/moon) and Wings (src/wings) ----
const guards = moonScreens({ ...platform, world: () => worldOf('moon') });
S.moon = guards.play; S.moonEnd = guards.end;
const flying = wingsScreens({ ...platform, world: () => worldOf('wings') });
S.wings = flying.play; S.wingsEnd = flying.end;
// ---- the Crazy Kitchen (src/kitchen) ----
const cooking = kitchenScreens({ ...platform, world: () => worldOf('kitchen') });
S.kitchen = cooking.play; S.kitchenEnd = cooking.end;
// ---- Climbing to the clouds (src/climb) ----
const climbing = climbScreens({ ...platform, world: () => worldOf('climb') });
S.climb = climbing.play; S.climbEnd = climbing.end;
// ---- the monster band (src/band) ----
const concert = bandScreens({ ...platform, world: () => worldOf('band'), screenDelay });
S.band = concert.play; S.bandEnd = concert.end;
// ---- src/snow ----
const snowfight = snowScreens({ ...platform, world: () => worldOf('snow') });
S.snow = snowfight.play; S.snowEnd = snowfight.end;
// ---- src/paint ----
const painting = paintScreens({ ...platform, world: () => worldOf('paint') });
S.paint = painting.play; S.paintEnd = painting.end;
// ---- src/rescue ----
const saving = rescueScreens({ ...platform, world: () => worldOf('rescue') });
S.rescue = saving.play; S.rescueEnd = saving.end;
// ---- src/keeper ----
const goalie = keeperScreens({ ...platform, world: () => worldOf('keeper') });
S.keeper = goalie.play; S.keeperEnd = goalie.end;
// ---- src/hunt ----
const huntEye = { source: null }; // the tests can put a drawn picture here instead of the camera
const hunting = huntScreens({ ...platform, hunt: huntEye, world: () => worldOf('hunt') });
S.hunt = hunting.play; S.huntEnd = hunting.end;
// ---- src/blink ----
const staring = blinkScreens({ ...platform, eye: huntEye, paused: () => state !== 'blink' || !!pause, world: () => worldOf('blink') });
S.blink = staring.play; S.blinkEnd = staring.end;
tracker.hold = () => state === 'blink' && !pause && staring.staring; // only the eyes count then: the body detection rests, so the eyes are seen more often
// ---- src/shy ----
const befriending = shyScreens({ ...platform, world: () => worldOf('shy') });
S.shy = befriending.play; S.shyEnd = befriending.end;
// ---- src/duet ----
const dancing = duetScreens({ ...platform, world: () => worldOf('duet') });
S.duet = dancing.play; S.duetEnd = dancing.end;
// ---- src/laser ----
const sneaking = laserScreens({ ...platform, world: () => worldOf('laser') });
S.laser = sneaking.play; S.laserEnd = sneaking.end;
// ---- src/guest ----
const hosting = guestScreens({ ...platform, world: () => worldOf('guest') });
S.guest = hosting.play; S.guestEnd = hosting.end;
// ---- src/mirrors ----
const bending = mirrorsScreens({ ...platform, world: () => worldOf('mirrors') });
S.mirrors = bending.play; S.mirrorsEnd = bending.end;
// ---- src/city ----
const helping = cityScreens({ ...platform, world: () => worldOf('city') });
S.city = helping.play; S.cityEnd = helping.end;
const CREW = { garden: magic, giant: sleepy, moon: guards, wings: flying, kitchen: cooking, climb: climbing, band: concert, snow: snowfight, paint: painting, rescue: saving, keeper: goalie, hunt: hunting, blink: staring, shy: befriending, duet: dancing, laser: sneaking, guest: hosting, mirrors: bending, city: helping }; // the games that can be played together
$('play-next').addEventListener('click', () => nextPlayer());

function nextPlayer() {
  const others = !alone && group().length < players.length;
  session.current = nextStart();
  go('nextup', { needClear: others });
}

// ---------------- UI helpers ----------------
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function scoresHtml(highlight = -1) {
  const best = loadBest();
  const rows = players.map((p, i) => {
    const res = session.results[i] || [];
    const last = res.length ? res[res.length - 1] : '–';
    const b = best[playerName(i)];
    return `<tr class="${i === highlight ? 'me' : ''}"><td>${avatarHtml(i)}</td><td class="nm">${escapeHtml(playerName(i))}</td>
      <td>${last}${res.length ? tr(' מ\'') : ''}</td><td>🏆 ${b ?? '–'}${b ? tr(' מ\'') : ''}</td></tr>`;
  }).join('');
  return tr`<table class="scores"><tr><th></th><th></th><th>התור האחרון</th><th>שיא</th></tr>${rows}</table>
    <div class="together">🤝 ביחד: <b>${session.together}</b> מטר</div>`;
}

function pop(emoji) {
  const el = document.createElement('div');
  el.className = 'pop'; el.textContent = emoji;
  $('pops').appendChild(el);
  setTimeout(() => el.remove(), 1000);
}
function popText(text) {
  const el = document.createElement('div');
  el.className = 'pop pop-text'; el.textContent = text;
  $('pops').appendChild(el);
  setTimeout(() => el.remove(), 1000);
}
function flash() {
  const f = $('flash');
  f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
}

// The character(s) on the menus and in the garden: shirt color, number and look of each player.
function showCharacters(who) {
  const look = (i) => ({ color: COLORS[i], who: players[i].avatar, number: i + 1 });
  const a = look(who[0]); world.setRunnerLook(a.color, a.who, a.number);
  ownWorld()?.setPartner(who.length > 1 ? look(who[1]) : null);
}

// ---- lobby and settings rendering ----
const otherAge = { boy: 'man', girl: 'woman', man: 'boy', woman: 'girl', boy2: 'grandpa', girl2: 'grandma', grandpa: 'boy2', grandma: 'girl2' };
const label = (i) => escapeHtml(players[i].name.trim() || String(i + 1));
function segment(id, options, value, pick) {
  $(id).innerHTML = options.map(([v, html]) => `<button class="${v === value ? 'on' : ''}" data-v="${v}">${html}</button>`).join('');
  $(id).querySelectorAll('button').forEach((b, k) => b.addEventListener('click', () => { pick(options[k][0]); saveSettings(settings); renderMenu(); }));
}
function renderMenu() {
  savePlayers(players);
  const wrap = $('player-cards');
  wrap.classList.toggle('many', players.length > 2);
  wrap.innerHTML = players.map((p, i) => tr`<div class="pcard" style="--c:${COLORS[i]}">
      <button class="pick-avatar" data-i="${i}" aria-label="להחליף דמות" title="להחליף דמות">${faceOf(i)}</button>
      <div class="pcard-name"><b>${label(i)}</b><button class="edit-btn round-btn" data-i="${i}" aria-label="שם, גיל ודמות" title="שם, גיל ודמות">${ic('pencil')}</button></div>
    </div>`).join('');
  wrap.querySelectorAll('.pick-avatar').forEach((b) => b.addEventListener('click', () => {
    const p = players[+b.dataset.i]; p.avatar = AVATARS[(AVATARS.indexOf(p.avatar) + 1) % AVATARS.length]; renderMenu();
  }));
  wrap.querySelectorAll('.edit-btn').forEach((b) => b.addEventListener('click', () => openSheet(+b.dataset.i)));
  show($('add-player'), players.length < 4);
  show($('seg-together'), TOGETHER_GAMES.includes(game) && players.length > 1);
  segment('seg-together', [[true, tr`${ic('people')}ביחד`], [false, tr`${ic('one')}בתורות`]], !!settings.together, (v) => { settings.together = v; });
  show($('seg-garden'), game === 'garden');
  segment('seg-garden', [['plants', tr('צמחים')], ['animals', tr('חיות')]], settings.gardenPath, (v) => { settings.gardenPath = v; });
}
$('add-player').addEventListener('click', () => {
  const used = new Set(players.map((q) => q.avatar)), avatar = AVATARS.find((a) => !used.has(a)) ?? 'boy';
  players.push({ name: '', age: PEOPLE[avatar].grown ? ADULT_AGE : 6, avatar });
  resetSession(); sfx.join(); renderMenu();
});

// One player's page: name, age and character (everything that only a parent needs is here).
function closeSheet() { sheetOf = null; show($('sheet'), false); hand.hold(600); renderMenu(); }
function openSheet(i) { sheetOf = i; hand.hold(600); renderSheet(); show($('sheet')); }
function scoreOf(i) {
  if (game === 'garden') return tr`${magic.count([i])} צמחים בגן`;
  if (game === 'giant') return tr`${sleepy.count(playerName(i))} פירות`;
  if (WORLDS[game]) return tr`${loadTotal(game, playerName(i))} כוכבים`;
  const best = loadBest()[playerName(i)]; return best ? tr`שיא: ${best} מטר` : '';
}
function renderSheet() {
  const i = sheetOf, p = players[i], box = $('sheet-box');
  box.style.setProperty('--c', COLORS[i]);
  box.innerHTML = tr`<div id="sheet-face">${faceOf(i)}</div>
    <div class="sheet-fields">
      <input id="sheet-name" maxlength="14" aria-label="שם" placeholder="איך קוראים לשחקן ${i + 1}?" value="${escapeHtml(p.name)}">
      <div class="ages"><button class="age-step" data-d="-1" aria-label="פחות">−</button><span id="sheet-age">${p.age >= ADULT_AGE ? '' : tr('גיל ')}${ageLabel(p.age)}</span><button class="age-step" data-d="1" aria-label="יותר">+</button></div>
      <div id="sheet-score">${scoreOf(i)}</div>
    </div>
    <div id="sheet-looks">${AVATARS.map((a) => `<button data-a="${a}" class="${a === p.avatar ? 'on' : ''}" aria-label="${PEOPLE[a].name}" title="${PEOPLE[a].name}"><img src="${portrait(world.renderer, a, COLORS[i])}" alt=""></button>`).join('')}</div>
    <nav class="navbar">
      <button id="sheet-ok" class="big-btn">${ic('check')}מוכן</button>
      ${game === 'runner' ? tr('<button id="sheet-practice" class="line-btn">אימון</button>') : ''}
      ${players.length > 1 ? tr`<button id="sheet-remove" class="line-btn">${ic('bin')}להסיר</button>` : ''}
    </nav>`;
  const redo = (fn) => () => { fn(); savePlayers(players); renderSheet(); };
  $('sheet-name').addEventListener('input', () => { p.name = $('sheet-name').value.trim(); savePlayers(players); });
  box.querySelectorAll('.age-step').forEach((b) => b.addEventListener('click', redo(() => {
    const was = p.age >= ADULT_AGE;
    p.age = Math.max(MIN_AGE, Math.min(MAX_AGE, p.age + +b.dataset.d));
    const grown = p.age >= ADULT_AGE, drawnGrown = !!PEOPLE[p.avatar].grown;
    if (was !== grown && drawnGrown !== grown) p.avatar = otherAge[p.avatar]; // child ↔ adult
  })));
  box.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', redo(() => { p.avatar = b.dataset.a; })));
  $('sheet-ok').addEventListener('click', closeSheet);
  $('sheet-practice')?.addEventListener('click', () => go('practice', { player: i }));
  $('sheet-remove')?.addEventListener('click', () => { players.splice(i, 1); resetSession(); closeSheet(); });
}

function renderSettings() {
  $('seg-lang').innerHTML = Object.entries(LANGS).map(([code, l]) => `<button class="${code === lang ? 'on' : ''}" data-lang="${code}" lang="${code}">${l.name}</button>`).join('');
  renderSeg('seg-turn', [[30, tr('30 שניות')], [45, '45'], [60, '60']], settings.turnSeconds, (v) => { settings.turnSeconds = v; });
  renderSeg('seg-quality', [[0.5, tr('נמוכה')], [0.75, tr('רגילה')], [1, tr('גבוהה')]], settings.renderScale, (v) => {
    settings.renderScale = v; world.setRenderScale(v);
  });
  renderSeg('seg-control', [[1, tr('תנועות גדולות')], [0, tr('סמן')]], bigOn() ? 1 : 0, (v) => { settings.control = v ? 'big' : 'cursor'; });
  renderSeg('seg-dwell', [[1300, tr('קצרה')], [2000, tr('רגילה')], [3000, tr('ארוכה')]], settings.dwellMs, (v) => { settings.dwellMs = v; hand.dwellMs = v; });
  renderSeg('seg-view', [[1, tr('גוף שלישי')], [0, tr('גוף ראשון')]], settings.view === 'third' ? 1 : 0, (v) => {
    settings.view = v ? 'third' : 'first'; world.setView(settings.view);
  });
  const delayOf = (d) => settings.delays?.[d] ?? DISPLAY_LATENCY_MS[d];
  renderSeg('seg-display', [[0, tr`כבל${delayOf('hdmi') ? ` (${delayOf('hdmi')})` : ''}`], [1, tr`אלחוטי (${delayOf('wireless')})`]],
    settings.display === 'wireless' ? 1 : 0, (v) => {
      settings.display = v ? 'wireless' : 'hdmi'; world.setDisplayLatency(screenDelay());
    });
  renderSeg('seg-sound', [[1, tr('פועל')], [0, tr('כבוי')]], settings.sound ? 1 : 0, (v) => { settings.sound = !!v; setSoundEnabled(!!v); });
  renderSeg('seg-voice', [[1, tr('טבעי')], [0, tr('של המכשיר בלבד')]], settings.voice === 'device' ? 0 : 1, (v) => { settings.voice = v ? 'natural' : 'device'; setNetVoice(!!v); if (!v && !hasLocalVoice()) toast(tr('במכשיר הזה אין קול בעברית, ולכן ההוראות לא יישמעו. הציורים והטקסט נשארים.')); });
  renderSeg('seg-music', [[1, tr('פועל')], [0, tr('כבוי')]], settings.music ? 1 : 0, (v) => { settings.music = !!v; setMusic(!!v); });
  renderCamStatus();
}

function renderSeg(id, options, current, onPick) {
  const el = $(id);
  el.innerHTML = options.map(([v, label]) => `<button class="${v === current ? 'on' : ''}" data-v="${v}">${label}</button>`).join('');
  el.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    onPick(+b.dataset.v); saveSettings(settings); renderSettings();
  }));
}

// In "your TV" itself: what is missing, until the picture is there.
let cameraSeen = false;
$('video').addEventListener('playing', () => { cameraSeen = true; renderCamStatus(); });
function renderCamStatus() {
  const failed = !!cameraError && !cameraSeen;
  show($('cam-msg'), !cameraSeen);
  const why = { NotAllowedError: tr('מאשרים גישה למצלמה ליד שורת הכתובת, ולוחצים כאן. התמונה נשארת במכשיר.'), NotFoundError: tr('לא נמצאה מצלמה. מחברים מצלמה, ולוחצים כאן.'), NotReadableError: tr('המצלמה תפוסה או מנותקת. סוגרים תוכנות אחרות שמשתמשות בה, ולוחצים כאן.'), none: tr('הדפדפן הזה לא נותן מצלמה. פותחים את הקישור ב־Chrome, Edge או Safari.') }[cameraError] ?? tr('בודקים שהמצלמה מחוברת ומאושרת, ולוחצים כאן.');
  $('cam-msg').classList.toggle('again', failed);
  $('cam-msg').innerHTML = failed ? tr`<b>אין תמונה מהמצלמה</b><span>${why}</span>`
    : tr('<b>כאן תראו את עצמכם</b><span>מאשרים את המצלמה. התמונה נשארת במכשיר.</span>');
  $('cam-status').textContent = cameraOk ? tr('המצלמה מוכנה') : cameraError ? tr('המצלמה לא פועלת') : tr('מפעילים מצלמה…');
}

document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-lang]'); if (b && b.dataset.lang !== lang) setLang(b.dataset.lang); });
$('start-btn').addEventListener('click', startGame);
// The camera failed: a click on the message, or a camera that was just connected, tries again.
let trying = false;
async function cameraAgain() { if (trying || cameraOk || !cameraError || !consented()) return; trying = true; cameraError = null; renderCamStatus(); await startCamera(); trying = false; }
$('cam-msg').addEventListener('click', cameraAgain);
navigator.mediaDevices?.addEventListener?.('devicechange', cameraAgain);

// ---------------- "do it now" marker ----------------
// A big icon of the next move with a ring that closes in; when the ring reaches the
// icon it's time to move: it turns green, says "עכשיו!" and plays a whistle.
let markerKey = null, markerNowAt = -1e9;
function updateMarker(now) {
  const m = state === 'run' && !pause ? world.marker : null;
  show($('marker'), !!m);
  if (!m) { markerKey = null; return; }
  const key = m.go || m.kind;
  if (key !== markerKey) {
    markerKey = key;
    const c = $('marker-icon'), g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(tagTexture(key).image, 0, 0, c.width, c.height);
  }
  const isNow = m.now || now - markerNowAt < 500;
  $('marker').classList.toggle('now', isNow);
  $('marker-ring').style.transform = `translate(-50%, -50%) scale(${(1 + m.frac * 1.6).toFixed(3)})`;
}

// ---------------- pose wall panel ----------------
let panelPose = null;
function updatePosePanel() {
  const ui = state === 'run' ? world.poseUi : null;
  show($('pose-panel'), !!ui);
  $('cam').classList.toggle('big', !!ui || state === 'practice'); // let the player see themselves
  if (!ui) { panelPose = null; return; }
  if (ui.pose !== panelPose) {
    panelPose = ui.pose;
    const c = $('pose-target'), g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    drawPoseSilhouette(g, ui.pose, c.width / 2, c.height - 8, 150, '#ffffff');
  }
  $('pose-fill').style.width = `${Math.round(ui.score * 100)}%`;
  $('pose-time-fill').style.width = `${Math.round(ui.timeFrac * 100)}%`;
  $('pose-panel').classList.toggle('holding', ui.holding);
}

// ---------------- debug overlay ----------------
function drawDebugLines() {
  const b = motion.base;
  if (!b) return;
  const { width: w, height: h } = skelCtx.canvas;
  const line = (y, color) => { skelCtx.strokeStyle = color; skelCtx.lineWidth = 2; skelCtx.beginPath(); skelCtx.moveTo(0, y * h); skelCtx.lineTo(w, y * h); skelCtx.stroke(); };
  line(b.hipY, '#39ff88');                                   // standing hip baseline
  line(b.hipY - motion.jumpThreshold * b.torso, '#ff9f1a');  // hips above this = jump
  line(b.shY, '#4dd2ff');                                    // shoulder baseline
  line(b.shY + motion.duckThreshold * b.torso, '#c77dff');   // shoulders below this = duck
  if (b.hipX != null) {                                      // hips past these = side step
    const dx = motion.sideThreshold * b.torso / motion.aspect;
    for (const x of [b.hipX - dx, b.hipX + dx]) {
      skelCtx.strokeStyle = '#ffe066'; skelCtx.beginPath(); skelCtx.moveTo(x * w, 0); skelCtx.lineTo(x * w, h); skelCtx.stroke();
    }
  }
}

const debugEl = $('debug');
const frameTimes = [];
function updateDebug(now) {
  const fps = frameTimes.filter((t) => now - t <= 1000).length;
  debugEl.textContent = [
    `RENDER  ${fps} fps  cap ${settings.fpsCap}  buffer ${world.renderer.domElement.width}x${world.renderer.domElement.height}  scale ${settings.renderScale}`,
    `DETECT  ${tracker.detectFps.toFixed(1)} fps  infer ${tracker.inferMs.toFixed(0)} ms  latency ${tracker.latencyMs.toFixed(0)} ms  ${tracker.mode}/${tracker.delegate ?? '-'} [${tracker.status}]`,
    `CAMERA  ${tracker.cameraFps.toFixed(1)} fps  light ${lightWatch.level?.toFixed(0) ?? '-'}/255   tracking resets ${tracker.resets ?? 0}${cameraError ? '  ERROR ' + cameraError : ''}`,
    ...motion.debugLines(),
    featureLine(motion.features),
    ...(crewGame() ? [crewGame().debugLine()] : []),
    ...(world.poseUi ? [`TARGET  ${world.poseUi.pose}: ` + checkPose(world.poseUi.pose, motion.features, world.diff.poseTolerance).criteria
      .map((c) => `${c.name} ${c.v == null ? '–' : c.v.toFixed(c.v < 5 ? 2 : 0)}${c.ok ? '✓' : '✗'}`).join('  ')] : []),
    `STATE   ${state}${phase != null ? ' / ' + phase : ''}   speed ${world.speed.toFixed(1)}  dist ${world.turnDistance.toFixed(0)}  cleared ${world.stats.cleared}  hits ${world.stats.hits}`,
  ].join('\n');
}

// ---------------- low light warning ----------------
setInterval(() => {
  const now = performance.now();
  if (debug) updateDebug(now);
}, 250);
const lightWatch = new LightWatch();
setInterval(() => { // one tiny picture every 2 seconds
  const now = performance.now(), level = cameraOk && !document.hidden ? brightnessOf($('video')) : null;
  show($('light-warning'), lightWatch.update(level, tracker.cameraFps, motion.presentFor(now) > 1500, now));
}, 2000);

// ---------------- pause ----------------
// Any key or click during the game pauses it ("manual"). If the camera loses the player,
// the game pauses by itself ("lost") and continues 5 s after they are back.
const PAUSABLE = ['countdown', 'run', ...Object.keys(WORLDS)];
const NUMBER_WORDS = [tr('אחת'), tr('שתיים'), tr('שלוש'), tr('ארבע'), tr('חמש')];
let pause = null; // { reason, phase: 'paused' | 'waiting' | 'count', countEnd, lastNum, lastSay }

// Whoever is playing now: is everybody in the picture? And who is missing?
const crewGame = () => CREW[state];
const groupLost = (now) => (crewGame() ? (crewGame().missing(now, 1200).length ? 1e9 : 0) : motion.lostFor(now));
const groupBack = (now) => (crewGame() ? !crewGame().missing(now, 300).length : motion.presentFor(now) > PAUSE.backAfterMs);
const whoIsMissing = () => { const m = crewGame()?.missing(performance.now(), 300) ?? []; return m.length ? m : group(); };

function pauseGame(reason, now = performance.now()) {
  if (pause || !PAUSABLE.includes(state)) return;
  pause = { reason, phase: reason === 'lost' ? 'waiting' : 'paused', countEnd: 0, lastNum: null, lastSay: now };
  sfx.pause();
  music.setLevel(0.15);
  say(reason === 'lost' ? (voiceIsLocal() ? tr`איפה ${names(whoIsMissing())}? לחזור לאמצע` : tr('לחזור לאמצע')) : tr('עצרנו. ממשיכים, או חוזרים לספרייה?'));
  $('pause-fan').innerHTML = ['band', 'kitchen', 'climb', 'moon'].filter((id) => id !== game).slice(0, 3).map((id) => `<img src="${posterPicture(id)}" alt="">`).join('');
  show($('pause')); showStop(); hand.hold(900); big.hold(900); // opening the arms must not press anything
  renderPause(now);
}

function startResumeCount(seconds, now) {
  pause.phase = 'count'; pause.countEnd = now + seconds * 1000; pause.from = seconds; pause.lastNum = null;
}

function resumeNow() {
  pause = null; showStop();
  show($('pause'), false);
  music.setLevel(MUSIC_LEVEL[state] ?? 0.4);
  if (state === 'run') { world.onResume(motion); sfx.go(); say(tr('קדימה!')); }
  if (crewGame()) { say(GAMES.find((g) => g.id === state).back ?? tr('להמשיך, לאט לאט'), { rate: 0.85 }); crewGame().resume?.(); }
}

// "Continue" (button, Enter or Space): first press starts the countdown, a second press skips it.
function onResumePressed(now = performance.now()) {
  if (!pause) return;
  if (pairOn) crewGame()?.goOnWithout(now); // one of the two left: go on alone
  if (pause.phase === 'count') resumeNow();
  else startResumeCount(pause.reason === 'lost' ? PAUSE.lostResumeSec : PAUSE.manualResumeSec, now);
}

function updatePause(now) {
  const p = pause;
  if (cameraOk && (state === 'run' || crewGame())) {
    if (p.phase === 'waiting' && groupBack(now)) startResumeCount(PAUSE.lostResumeSec, now); // they're back
    else if (p.phase === 'count' && groupLost(now) > 1200) {                         // gone again
      p.reason = 'lost'; p.phase = 'waiting'; p.lastSay = now; say(tr('לחזור לאמצע'));
    }
  }
  if (p.phase === 'waiting' && now - p.lastSay > 10000) { p.lastSay = now; say(voiceIsLocal() ? tr`איפה ${names(whoIsMissing())}?` : tr('לחזור לאמצע')); }
  if (p.phase === 'count') {
    const n = Math.min(p.from, Math.ceil((p.countEnd - now) / 1000));
    if (n <= 0) { resumeNow(); return; }
    if (n !== p.lastNum) {
      p.lastNum = n;
      const el = $('pause-count');
      el.textContent = String(n);
      el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
      sfx.tick(); say(NUMBER_WORDS[n - 1] ?? String(n));
    }
  }
  renderPause(now);
}

function renderPause() {
  const p = pause, who = p.phase === 'waiting' ? whoIsMissing() : [], counting = p.phase === 'count';
  const key = [p.phase, ...who, motion.tooClose].join(); if (p.drawn === key) return; p.drawn = key;
  $('pause').classList.toggle('small', p.phase !== 'paused');
  show($('pause-count'), counting); show($('pause-icon'), !counting);
  $('pause-icon').innerHTML = who.map(avatarHtml).join(' ');
  $('pause-title').textContent = counting ? tr('עוד רגע…') : p.phase === 'waiting' ? tr`איפה ${names(who)}?` : tr('עצרנו. מה עכשיו?');
  $('pause-step').textContent = p.phase !== 'waiting' ? '' : motion.tooClose ? tr('צעד אחורה') : tr('לחזור לאמצע');
}

$('pause-resume').addEventListener('click', () => onResumePressed());
$('pause-home').addEventListener('click', () => go('home'));
$('pause-again').addEventListener('click', () => go('nextup', { needClear: false }));
$('stop-btn').addEventListener('click', () => pauseGame('manual')); // by keyboard; a press anywhere stops too (below)
window.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  if (e.target.closest?.('#full-btn')) return; // its own click handler decides
  onFirstTouch();
  if (!pause && PAUSABLE.includes(state)) { e.preventDefault(); pauseGame('manual'); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame('manual'); });

// ---------------- keys ----------------
window.addEventListener('keydown', (e) => {
  sfx.unlock();
  const k = e.key;
  const typing = e.target instanceof HTMLInputElement;
  if (!typing && ['f', 'F', 'כ'].includes(k)) { onFullscreen(); return; }
  if (['F11', 'Control', 'Alt', 'Meta', 'Shift'].includes(k)) return;
  if (k === 'Enter' && e.target instanceof HTMLButtonElement) return; // the button handles it
  if (DEV && !typing && (k === 'd' || k === 'D' || k === 'ד')) { // debug view (does not pause)
    debug = !debug; show(debugEl, debug); $('cam').classList.toggle('debug', debug);
    return;
  }
  if (pause) {
    e.preventDefault();
    if (k === 'Escape') go('home');
    else if ((k === 'Enter' || k === ' ') && !e.repeat) onResumePressed();
    return;
  }
  if (PAUSABLE.includes(state)) {
    // In debug mode the keyboard plays the game (for testing); otherwise any key pauses.
    const isP = k === 'p' || k === 'P' || k === 'פ';
    if (!debug || isP || k === 'Escape') { e.preventDefault(); pauseGame('manual'); return; }
    S[state].key(e);
    return;
  }
  if (k === 'Escape') { (S[state].back ?? (() => go('menu')))(); return; }
  if (typing && k !== 'Enter') return;
  S[state].key(e);
});

// ---------------- hand control hints ----------------
let crossShown = false;
function updateHandHints() {
  // "raise a hand" tip on the menus, until someone has used it
  const menus = ['home', 'menu', 'settings'].includes(state) && sheetOf == null;
  show($('hand-tip'), menus && !(state === 'home' && bigOn()) && cameraOk && !handUsed && !hand.active);
  // the X sign filling up (pauses the run, leaves practice)
  const crossing = (PAUSABLE.includes(state) || state === 'practice') && !pause && hand.crossFill > 0.15;
  show($('cross-sign'), crossing);
  if (crossing || crossShown) for (const id of ['cross-sign', 'stop-btn']) $(id).style.setProperty('--f', crossing ? hand.crossFill.toFixed(2) : '0');
  crossShown = crossing;
}

// ---------------- main loop ----------------
let last = performance.now();
// A fault in one game must not leave children in front of a picture that stands still: after half a second of
// nothing but faults, back to the library, with a word about it.
let faults = 0;
function frame(now) {
  requestAnimationFrame(frame);
  try { if (oneFrame(now) !== 'skipped') faults = 0; } catch (err) {
    if (!faults) console.error(err);
    last = now;
    if (++faults !== 30) return;
    if (state !== 'home') { try { go('home'); } catch (e) { console.error(e); } toast(tr('משהו השתבש, אז חזרנו לספרייה. אפשר לבחור משחק.')); }
  }
}
function oneFrame(now) {
  if (settings.fpsCap && now - last < 1000 / settings.fpsCap - 4) return 'skipped';
  const dt = Math.min(0.05, (now - last) / 1000);
  hand.frame(Math.min(0.2, (now - last) / 1000), now); // real time: the ring takes as long on a slow computer
  updateBig(Math.min(0.2, (now - last) / 1000), now);
  updateHandHints(now);
  if (pause) { // freeze the game clock: the turn timer and countdowns don't run
    const ms = now - last;
    stateT += ms; runEndAt += ms; runStartAt += ms; if (stopAt) stopAt += ms;
    last = now;
    updatePause(now);
    (ownWorld() ?? world).render();
    return;
  }
  last = now;
  frameTimes.push(now); while (frameTimes.length && now - frameTimes[0] > 1000) frameTimes.shift();
  const smaller = ease.tick(now, frameTimes.length, document.body.classList.contains('playing')); if (smaller) world.setEase(smaller);

  S[state].tick(now, dt);
  // Behind a full screen the 3D world rests, so the body detection gets the whole graphics chip.
  // Two pictures are still drawn, to have the next world ready.
  if (COVERED.includes(state) && coveredFrames++ > 1) return;
  const own = ownWorld();
  if (own) { // nothing of the run is needed
    own.update(dt, [motion, motion2]);
    updatePosePanel(); updateMarker(now); show($('speedlines'), false);
    own.render();
    return;
  }
  world.voiceDelay = voiceDelay();
  const events = world.update(dt, now, motion);
  for (const ev of events) onWorldEvent(ev);
  if (state === 'run') $('distance-num').textContent = Math.floor(world.turnDistance);
  updatePosePanel();
  updateMarker(now);
  if (state === 'run' || state === 'practice') {
    const f = (world.runFactor - RUN_BOOST.minFactor) / (RUN_BOOST.maxFactor - RUN_BOOST.minFactor);
    $('speed-fill').style.width = `${Math.round(Math.max(0.04, Math.min(1, f)) * 100)}%`;
    music.setPace(Math.max(0, Math.min(1, f)));
  }
  // speed lines when running in place fast
  const sl = $('speedlines'), linesOn = (state === 'run' || state === 'practice') && world.boost > 0.45;
  sl.hidden = !linesOn;
  if (linesOn) sl.style.opacity = String(((world.boost - 0.45) / 0.55) * 0.8);
  world.render();
}

window.kooftzim = { // for debugging in the console
  huntEye, hand, big, go, openGame, players: () => players, motion2, seats, world, gardenWorld, worldOf, settings, crewGame, motion, tracker, session, get state() { return state; }, get pause() { return pause; },
  _test: { setCameraOk(v) { cameraOk = v; renderCamStatus(); } }, // lets a test feed fake poses without a real camera
}; // for debugging in the console

resetSession();
// Installable / offline: register the service worker (needs https or localhost).
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('offline mode unavailable', err));
}
renderCamStatus();
go(consented() ? 'open' : 'consent');
requestAnimationFrame(frame);
if (consented()) startCamera();
