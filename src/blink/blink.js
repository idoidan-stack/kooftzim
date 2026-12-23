// Who blinked first?: hello → three rounds of staring with a rest between them → blinking lights up
// fireflies. The camera picture goes to a face detector (worker.js), in the browser, and is never
// kept or sent. Every player gets an own detector that sees only that player's part of the picture:
// faster, and it works from further away. Rules: rules.js, eyes: sense.js, picture: world.js.
import { t as tr } from '../i18n.js';
import { STARE, STARE_AGES, byAges } from '../config.js';
import { crewApi, playHud, scoreEnd } from '../platform/play-hud.js';
import { StareRules } from './rules.js';
import { BlinkSense } from './sense.js';

const N = 400, pick = (a) => a[(Math.random() * a.length) | 0];
const READY = ['3', '2', '1'], JOKE = { spin: tr('וווואו!'), cross: '', fly: tr('בזזזז!'), disguise: tr('שלום, אני בכלל לא ינשוף!'), sneeze: tr('אה... אה...'), puff: '' };

export function blinkScreens(app) {
  const { say, sfx, $ } = app, hud = playHud(app), quiet = () => !app.isSpeaking(), name = (k) => app.playerName(G.who[k]), two = () => G.who.length > 1;
  let G = null, box = null; const eyes = [], times = [];

  // the detectors are made once, when the game is first opened, and wait for the next game
  function detector(i) {
    if (eyes[i]) return eyes[i]; const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), q = eyes[i] = { worker, state: 'loading', busy: false, at: 0 };
    worker.onerror = (e) => { q.state = 'error'; q.error = e.message; };
    worker.onmessage = ({ data: m }) => { if (m.type === 'ready') q.state = 'ready'; else if (m.type === 'error') { q.state = 'error'; q.error = m.message; } else { q.busy = false; q.ms = m.ms; if (G) onFace(i, m); if (!app.paused()) send(i); } };
    worker.postMessage({ type: 'init', faces: 1, delegate: app.eye?.delegate ?? 'GPU' }); return q;
  }
  function onFace(i, m) {
    const p = G.eye[i]; if (!p || m.t < G.from) return; const f = m.faces[0], t = m.t / 1000, v = f ? Math.min(1, (f.left + f.right) / 2) : null; if (i === 0) { times.push(t); if (times.length > 30) times.shift(); }
    if (f) p.seenAt = performance.now(); p.value = v; p.width = f?.width ?? 0; const e = p.sense.update(t, v); if (e === 'close') G.closed.push(i); p.shut = p.sense.shut;
  }
  const source = () => { const v = app.eye?.source ?? $('video'); return (v.videoWidth || v.width) && (v.readyState ?? 4) >= 2 ? v : null; };
  // the first player is on the right, like everywhere; alone: the middle of the picture
  const cut = (v, i) => { const W = v.videoWidth || v.width, H = v.videoHeight || v.height, d = two() ? Math.min(H, W / 2) : H, mid = two() ? (i ? 0.75 : 0.25) : 0.5; return [Math.max(0, Math.min(W - d, W * mid - d / 2)), two() ? (H - d) * 0.3 : 0, d]; };
  // One picture at a time for each detector, and the next one as soon as it is done.
  function send(i) {
    const w = eyes[i], v = source(), now = performance.now(); if (!G?.real || w?.state !== 'ready' || !v || i >= G.who.length) return; if (v.currentTime != null && v.currentTime === w.frame && now - w.at < 400) return; // the same picture again
    w.busy = true; w.at = now; w.frame = v.currentTime; const [x, y, d] = cut(v, i), size = Math.min(N, Math.round(d));
    createImageBitmap(v, x, y, d, d, { resizeWidth: size, resizeHeight: size }).then((bitmap) => w.worker.postMessage({ type: 'frame', bitmap, t: now }, [bitmap])).catch(() => { w.busy = false; });
  }
  function look(now) {
    const v = source(); if (!v) return;
    G.glass.forEach((q, i) => {
      const [x, y, d] = cut(v, i); if (now >= q.next) { q.next = now + 66; q.g.setTransform(-1, 0, 0, 1, 300, 0); q.g.drawImage(v, x, y, d, d, 0, 0, 300, 300); }
      const w = eyes[i]; if (!w.busy || now - w.at > 8000) send(i);
    });
  }
  function glasses(n) {
    if (!box) { box = document.createElement('div'); box.id = 'blink-glasses'; box.className = 'glasses'; $('play-hud').append(box); }
    box.classList.toggle('one', n < 2); box.classList.toggle('two', n > 1); box.innerHTML = Array.from({ length: n }, () => '<div class="glass"><div class="want"><span class="eye">👀</span><b></b></div><div class="lens"><canvas width="300" height="300"></canvas><svg viewBox="0 0 100 100"><circle class="track" cx="50" cy="50" r="47"/><circle class="fill" cx="50" cy="50" r="47" pathLength="100"/></svg></div></div>').join('');
    return [...box.children].map((el) => ({ el, next: 0, g: el.querySelector('canvas').getContext('2d'), fill: el.querySelector('.fill'), eye: el.querySelector('.eye'), word: el.querySelector('b') }));
  }
  function paint(now) {
    const R = G.rules; G.glass.forEach((q, i) => {
      const l = R.lanes[i], p = G.eye[i], seen = now - p.seenAt < 500, show = R.phase === 'show', icon = !seen && !show ? '❔' : show && G.won.includes(i) ? '👑' : R.phase === 'rest' ? '😌' : l.out != null && R.phase !== 'find' && R.phase !== 'flies' || p.shut ? '😌' : '👀';
      const word = R.phase === 'stare' || show ? (l.out ?? (show ? G.sec : R.t)).toFixed(1) : R.phase === 'flies' ? `✨ ${p.flies}` : ''; if (q.icon !== icon) q.eye.textContent = q.icon = icon; if (q.text !== word) q.word.textContent = q.text = word;
      const k = R.phase === 'find' ? Math.min(1, l.seen / STARE.seenSec) : R.phase === 'ready' ? 1 : R.phase === 'stare' ? (l.out == null ? Math.min(1, R.t / R.longest) : 0) : show && G.won.includes(i) ? 1 : 0; q.fill.style.strokeDashoffset = String(100 - k * 100); q.el.classList.toggle('won', show && G.won.includes(i));
    });
  }

  function onEvent(e, now) {
    const W = G.world, R = G.rules;
    if (e.type === 'ready') { for (const p of G.eye) p.sense.reset(); W.sleep = false; W.stare = 0; G.count = 0; say(e.round ? tr('מתכוננים! עיניים פקוחות...') : two() ? tr('לפקוח עיניים גדולות, ולא למצמץ!') : tr('לפקוח עיניים גדולות, ולהסתכל לינשוף בעיניים!')); }
    else if (e.type === 'go') { sfx.go(); W.stare = 1; hud.card('👀', tr('לא למצמץ!'), now, 1500); }
    else if (e.type === 'funny') { W.funny(e.kind); if (e.kind === 'fly') sfx.tap(); else if (e.kind !== 'sneeze') sfx.boing(false); if (JOKE[e.kind] && quiet()) say(JOKE[e.kind]); }
    else if (e.type === 'blink') sfx.tap();
    else if (e.type === 'lost') { W.stare = 0; W.joke = null; G.talk = [tr('לא נורא, מתחילים שוב. להסתכל על המסך')]; }
    else if (e.type === 'where') G.talk = [two() && e.who.length === 1 ? tr`איפה העיניים של ${name(e.who[0])}? לעמוד קרוב, עם הפנים למסך` : tr('איפה העיניים? לעמוד קרוב, עם הפנים למסך')];
    else if (e.type === 'end') {
      W.stare = 0; W.joke = null; G.sec = e.sec; G.won = e.winner != null ? [e.winner] : e.how === 'owl' ? [] : G.who.map((_, i) => i); app.pop('⭐'.repeat(Math.min(3, Math.ceil(e.stars / G.who.length)))); sfx.star(R.round + 2); const side = two() && e.winner != null ? (e.winner ? -1 : 1) : 0;
      if (e.how === 'player') { W.blink(1.1); W.cheer(0); sfx.fanfare(); say(pick([tr('הינשוף מצמץ ראשון! ניצחון!'), tr('וואו! הינשוף לא החזיק!'), tr('עיניים אלופות! הינשוף מצמץ!')])); }
      else if (e.how === 'owl') { W.cheer(0); say(pick([tr('מצמוץ! כמעט! הינשוף מתרשם'), tr('איזה מצמוץ יפה! עוד מעט מנסים שוב'), tr('הופ, מצמוץ! גם לינשוף זה קורה')])); }
      else if (e.how === 'winner') { W.cheer(side); sfx.fanfare(); say(tr`הכתר של הסיבוב הולך אל ${name(e.winner)}! כל הכבוד לשני הצדדים!`); }
      else { W.cheer(0); sfx.fanfare(); say(e.how === 'together' ? tr('מצמוץ ביחד! באותו רגע! כתר לכולם!') : tr('וואו, בלי אף מצמוץ! כתר לכולם!')); }
    }
    else if (e.type === 'rest') { W.sleep = true; sfx.breath(false, 2.5); hud.card('😌', tr('לעצום עיניים, לנוח'), now, STARE.restSec * 800); say(tr('ועכשיו לעצום עיניים, ולנוח'), { rate: 0.85 }); }
    else if (e.type === 'wake') { W.sleep = false; sfx.ring(); say(tr('לפקוח עיניים! עוד סיבוב!')); }
    else if (e.type === 'flies') { W.sleep = false; W.king = true; for (const p of G.eye) p.sense.reset(); hud.card('✨', tr('עכשיו למצמץ!'), now, STARE.flyIntro * 1000); G.talk = []; say(tr('עכשיו הפוך! מותר למצמץ! כל מצמוץ מדליק גחלילית!')); }
    else if (e.type === 'light') { G.eye[e.who].flies++; W.light(e.n); sfx.star(e.n); if (e.n === 8 && quiet()) say(tr('איזה אור יפה!')); }
    else if (e.type === 'done') app.go('blinkEnd');
  }

  const play = {
    enter() {
      const who = app.group(), W = app.world(); W.reset(); W.view = 'play'; W.onSneeze = () => { sfx.boing(true); if (G && quiet()) say(tr('אפצ׳י!')); };
      G = { who, world: W, hello: STARE.introSec, talk: [], closed: [], won: [], sec: 0, from: performance.now(), count: 0, key: [0, 0], glass: glasses(who.length), eye: who.map(() => ({ sense: new BlinkSense(), seenAt: -1e9, value: null, width: 0, shut: false, flies: 0 })) };
      G.crew = who.map((i, k) => ({ i, motion: app.motions()[k], away: false })); G.rules = W.rules = new StareRules(STARE, who.map((i) => byAges(STARE_AGES, [app.players()[i].age]))); G.real = !!app.eye?.source || app.cameraOk(); if (G.real) who.forEach((_, i) => detector(i));
      hud.open(who); hud.hint(''); hud.card('🦉', tr('מי מצמץ ראשון?'), performance.now(), 5200); say(two() ? tr('מי מצמץ ראשון? לעמוד קרוב למסך, כתף ליד כתף. הינשוף ינסה להצחיק!') : tr('הינשוף מזמין לתחרות! מי מצמץ ראשון? לעמוד קרוב למסך, ולהסתכל לו בעיניים!'));
    },
    tick(t, dt) {
      if (app.hand.takeCross()) { app.pauseGame('manual', t); return; }
      const R = G.rules, bad = eyes.slice(0, G.who.length).some((q) => q.state === 'error'), ready = eyes.slice(0, G.who.length).every((q) => q.state === 'ready'); hud.tick(t); if (G.real && bad) G.real = false; if (G.real) look(t); else demo(t);
      if (G.hello > 0) { G.hello -= dt; G.closed.length = 0; paint(t); return; }
      const faces = G.eye.map((p) => t - p.seenAt < 450), closed = G.closed.splice(0); for (const e of R.update(dt, faces, closed)) onEvent(e, t); if (R.done) return; paint(t); if (G.talk.length && quiet()) say(G.talk.shift());
      if (R.phase === 'ready') { const left = Math.ceil(STARE.readySec - R.t); if (left <= 3 && left !== G.count) { G.count = left; hud.card('👀', READY[3 - left], t, 900); sfx.tap(); } }
      hud.stars(R.stars); hud.time(R.progress); hud.hint(R.phase !== 'find' ? '' : G.real && !ready ? tr('🦉 הינשוף מתעורר...') : faces.every(Boolean) ? '' : tr('👀 לעמוד קרוב, עם הפנים למסך'));
    },
    resume() { G.closed.length = 0; if (G.rules.phase === 'stare' || G.rules.phase === 'ready') G.rules._go('find'); G.world.stare = 0; G.world.joke = null; },
    // Debug mode only: Space / Enter = the first / second player blinks.
    key(e) { if (e.key === ' ') { e.preventDefault(); G.closed.push(0); G.eye[0].shutUntil = performance.now() + 250; } else if (e.key === 'Enter') { if (G.hello > 0) G.hello = 0; else G.closed.push(G.who.length - 1); } },
  };
  function demo(t) { G.eye.forEach((p, i) => { p.seenAt = t; p.shut = (p.shutUntil ?? 0) > t; if (G.rules.phase === 'flies' && t > (p.auto ?? 0)) { p.auto = t + 900 + i * 250; p.shutUntil = t + 200; G.closed.push(i); } }); } // without a camera
  const end = scoreEnd(app, 'blink', () => {
    const W = G.world, R = G.rules; W.view = 'end'; W.sleep = false; W.king = true; W.joke = null; sfx.fanfare();
    return { who: G.who, stars: R.stars, title: tr('איזה עיניים! 🦉'), extra: tr`👀 × ${Math.round(R.best)} שניות`, say: tr`כל הכבוד! ${Math.round(R.best)} שניות בלי מצמוץ! עכשיו לתת לעיניים לנוח` };
  });
  const fps = () => (times.length > 2 ? (times.length - 1) / (times.at(-1) - times[0]) : 0);
  return { play, end, ...crewApi(() => G.crew), missing: () => [], resume: () => play.resume(), get staring() { return !!G?.real && G.rules.staring && G.hello <= 0; }, debugLine: () => (G ? `BLINK ${G.rules.phase} ${G.rules.t.toFixed(1)} s round ${G.rules.round} flies ${G.rules.flies}  eyes ${fps().toFixed(1)} fps` + G.eye.map((p, i) => `  | ${i + 1}: ${eyes[i]?.state ?? 'demo'} ${p.value?.toFixed(2) ?? '-'} usual ${p.sense.base?.toFixed(2) ?? '-'} face ${(p.width * 100).toFixed(0)}% ${eyes[i]?.ms?.toFixed(0) ?? '-'} ms ${eyes[i]?.error ?? ''}`).join('') : '') };
}
