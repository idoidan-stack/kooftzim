// The color hunt's flow: hello → find something of this color at home and show it to the camera
// (two players: each with an own magnifying glass) → the rainbow, with every color there is.
// The camera picture is drawn in the magnifying glass and measured, here in the browser, and is
// never kept or sent. Rules and colors: rules.js, picture: world.js.
import { t as tr } from '../i18n.js';
import { HUNT, HUNT_AGES, byAges } from '../config.js';
import { crewApi, playHud, scoreEnd } from '../platform/play-hud.js';
import { COLORS, HuntRules, balanceOf, sharesOf } from './rules.js';
import { PAINT } from './world.js';

const pick = (a) => a[(Math.random() * a.length) | 0], N = 40;
const NAMES = { red: tr('אדום'), yellow: tr('צהוב'), green: tr('ירוק'), blue: tr('כחול'), purple: tr('סגול'), pink: tr('ורוד') };
const IDEAS = { red: '🍎 🧦 🚗', yellow: '🍋 🐤 📒', green: '🥒 🌿 🐸', blue: '👖 🧢 📘', purple: '🍇 🍆 🧶', pink: '🌸 🐷 🎀' }, HINT = { red: tr('אולי תפוח, גרב או מכונית?'), yellow: tr('אולי לימון, ברווז או מחברת?'), green: tr('אולי מלפפון, עלה או צפרדע?'), blue: tr('אולי מכנסיים, כובע או ספר?'), purple: tr('אולי ענבים, חציל או צמר?'), pink: tr('אולי פרח, בובה או סרט?') };
const PRAISE = [tr('איזה יופי!'), tr('מצאנו!'), tr('עיניים חדות!'), tr('וואו, בדיוק!'), tr('איזה צבע יפה!')];

export function huntScreens(app) {
  const { say, sfx, $ } = app, hud = playHud(app), quiet = () => !app.isSpeaking(), name = (k) => app.playerName(G.who[k]);
  const eye = document.createElement('canvas'); eye.width = eye.height = N; const eyeG = eye.getContext('2d', { willReadFrequently: true }), all = document.createElement('canvas'); all.width = 32; all.height = 18; const allG = all.getContext('2d', { willReadFrequently: true });
  let G = null, box = null;

  // the magnifying glasses: the camera picture, a ring that fills up, and the color to look for
  function glasses(n) {
    if (!box) { box = document.createElement('div'); box.id = 'hunt-glasses'; $('play-hud').append(box); }
    box.className = n > 1 ? 'two' : 'one'; box.innerHTML = Array.from({ length: n }, () => '<div class="glass"><div class="want"><span class="dot"></span><b></b><span class="ideas"></span></div><div class="lens"><canvas width="300" height="300"></canvas><svg viewBox="0 0 100 100"><circle class="track" cx="50" cy="50" r="47"/><circle class="fill" cx="50" cy="50" r="47" pathLength="100"/></svg></div></div>').join('');
    return [...box.children].map((el) => ({ el, g: el.querySelector('canvas').getContext('2d'), fill: el.querySelector('.fill'), dot: el.querySelector('.dot'), word: el.querySelector('b'), ideas: el.querySelector('.ideas') }));
  }
  const video = () => { const v = app.hunt?.source ?? $('video'); return (v.videoWidth || v.width) && (v.readyState ?? 4) >= 2 ? v : null; };
  // the first player's glass is on the right, like everywhere; alone it looks at the middle
  function look(v) {
    const W = v.videoWidth || v.width, H = v.videoHeight || v.height, d = H * HUNT.size; allG.drawImage(v, 0, 0, 32, 18); const gain = balanceOf(allG.getImageData(0, 0, 32, 18).data);
    return G.glass.map((q, i) => { const mid = G.glass.length > 1 ? (i ? 0.72 : 0.28) : 0.5, x = Math.max(0, Math.min(W - d, W * mid - d / 2)), y = (H - d) / 2; q.g.setTransform(-1, 0, 0, 1, 300, 0); q.g.drawImage(v, x, y, d, d, 0, 0, 300, 300); eyeG.drawImage(v, x, y, d, d, 0, 0, N, N); return sharesOf(eyeG.getImageData(0, 0, N, N).data, gain); });
  }
  function paint() {
    const R = G.rules; G.glass.forEach((q, i) => { const l = R.lanes[i], rain = R.name === 'rainbow', show = rain ? 'rain' : l.phase === 'seek' || l.phase === 'ask' ? COLORS[l.color] : ''; if (q.show !== show) { q.show = show; q.el.classList.toggle('idle', !show); q.el.classList.toggle('rain', rain); if (show && !rain) { q.el.style.setProperty('--c', PAINT[l.color]); q.word.textContent = NAMES[show]; q.ideas.textContent = ''; } else if (rain) { q.el.style.setProperty('--c', '#ffffff'); q.word.textContent = tr('כל הצבעים!'); q.ideas.textContent = ''; } } const near = rain ? 0 : l.k, k = Math.max(l.fill, near * 0.3); q.fill.style.strokeDashoffset = String(100 - (l.phase === 'got' && !rain ? 100 : k * 100)); });
  }

  function onEvent(e, now) {
    const W = G.world, color = COLORS[e.color], side = G.glass.length > 1 && !e.who ? 1 : -1;
    if (e.type === 'ask') { sfx.cue('pose'); G.hinted[e.who] = G.close[e.who] = false; const who = G.who.length > 1 ? `${name(e.who)}, ` : ''; G.talk.push(tr`${who}למצוא משהו ${NAMES[color]}!`); }
    else if (e.type === 'found') { sfx.fruit(); sfx.star(G.rules.found.length); W.take(e.color, side); app.pop('⭐'.repeat(e.stars)); G.talk.push(tr`${pick(PRAISE)} ה${NAMES[color]} חזר!`); }
    else if (e.type === 'extra') { sfx.ring(); W.take(e.color, side); app.pop('🌈'); if (quiet()) say(`${NAMES[color]}!`); }
    else if (e.type === 'swap') { sfx.boing(false); G.talk.push(tr('לא נורא, ננסה צבע אחר')); }
    else if (e.type === 'self') { W.bloom(e.color); G.talk.push(tr`הזיקית מצאה ${NAMES[color]} לבד!`); }
    else if (e.type === 'rainbow') { sfx.fanfare(); hud.card('🌈', tr('כל הצבעים ביחד!'), now, 4400); G.talk = []; say(tr('כל הצבעים חזרו! ועכשיו, קשת! להראות כמה שיותר צבעים, אחד אחרי השני!')); }
    else if (e.type === 'done') app.go('huntEnd');
  }

  const play = {
    enter() {
      const who = app.group(), W = app.world(), levels = who.map((i) => byAges(HUNT_AGES, [app.players()[i].age])); W.reset(); W.view = 'play';
      G = { who, world: W, hello: HUNT.introSec, talk: [], hinted: [], close: [], glass: glasses(who.length), next: 0, shares: who.map(() => null), key: -1, auto: 0, hint: '' }; G.crew = who.map((i, k) => ({ i, motion: app.motions()[k], away: false })); G.rules = W.rules = new HuntRules(HUNT, levels); paint();
      hud.open(who); hud.hint(''); hud.card('🦎', tr('הזיקית איבדה את הצבעים!'), performance.now(), 5200); say(tr('אוי! הזיקית איבדה את הצבעים שלה! למצוא בבית דברים צבעוניים, ולהראות אותם למצלמה מקרוב. ללכת בזהירות, בלי לרוץ!'));
    },
    exit() { if (box) box.innerHTML = ''; },
    tick(t, dt) {
      if (app.hand.takeCross()) { app.pauseGame('manual', t); return; } // walking out of the picture is the whole idea here: no pause for that
      const R = G.rules, v = app.hunt?.source || app.cameraOk() ? video() : null; hud.tick(t);
      if (v && t >= G.next) { G.next = t + 66; G.shares = look(v); } else if (!v) G.shares = demo(dt); if (G.hello > 0) { G.hello -= dt; return; }
      for (const e of R.update(dt, G.shares)) onEvent(e, t); if (R.done) return; paint(); if (G.talk.length && quiet()) say(G.talk.shift());
      let hint = ''; R.lanes.forEach((l, i) => { if (l.phase !== 'seek') return; const q = G.glass[i]; if (l.k > 0.25 && l.k < 1) { G.near = t; hint = tr('🔍 עוד קצת קרוב למצלמה'); if (!G.close[i] && quiet() && l.p > 4) { G.close[i] = true; say(tr('עוד קצת קרוב!')); } } if (l.p > 11 && !G.hinted[i]) { G.hinted[i] = true; q.ideas.textContent = IDEAS[COLORS[l.color]]; if (quiet()) say(HINT[COLORS[l.color]]); } });
      hud.stars(R.stars); hud.time(R.progress); hud.hint(hint);
    },
    // Debug mode only: Space = the color is found, Enter = on to the rainbow / the end.
    key(e) { if (e.key === ' ') { e.preventDefault(); G.key = 1.2; } else if (e.key === 'Enter') { if (G.hello > 0) G.hello = 0; else if (G.rules.name === 'hunt') G.rules.time = 1e3; else G.rules.t = 1e3; } },
  };
  function demo(dt) { // without a camera the colors are found by themselves, or with the space bar
    const R = G.rules; G.key = Math.max(-1, G.key - dt); return R.lanes.map((l) => { const on = G.key > 0 || l.p > 6, q = COLORS.map(() => 0); if (R.name === 'rainbow') { if (R.t > 2) q[Math.floor(R.t / 3) % 6] = 0.3; } else if (l.phase === 'seek' && on) q[l.color] = 0.3; return q; });
  }
  const end = scoreEnd(app, 'hunt', () => {
    const W = G.world, R = G.rules; W.view = 'end'; W.want = W.want.map(() => true); sfx.fanfare();
    return { who: G.who, stars: R.stars, title: tr('איזו זיקית צבעונית! 🦎'), extra: `🌈 × ${R.extra.length}`, say: tr('הזיקית שוב צבעונית, ורוקדת משמחה! ואפשר גם להחזיר כל דבר למקום.') };
  });
  return { play, end, ...crewApi(() => G.crew), missing: () => [], debugLine: () => (G ? `HUNT ${G.rules.name} ${G.rules.t.toFixed(0)} s found ${G.rules.found.length}/${G.rules.total} extra ${G.rules.extra.length}` + G.rules.lanes.map((l, i) => `  | ${i + 1}: ${l.phase} ${COLORS[l.color] ?? '–'} base ${l.base.toFixed(2)} k ${l.k.toFixed(2)}  ${(G.shares[i] ?? []).map((v) => v.toFixed(2)).join(' ')}`).join('') : '') };
}
