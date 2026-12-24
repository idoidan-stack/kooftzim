// The Magic Garden's flow: hello → slow breaths → calm poses, each growing a plant → breaths → the garden.
//
// There is no losing: wobbling only slows the growing, and after a while the game moves on
// by itself. Plants are saved per player, so the garden is bigger at every visit. Two players
// can do it together: each one's effort grows the same plants, in a garden they share.
import { t as tr } from '../i18n.js';
import { GARDEN, difficulty, holdSeconds } from '../config.js';
import { drawPoseSilhouette } from '../poses.js';
import { loadGarden, saveGarden } from '../storage.js';
import { goOnWithout, missing, present, welcomeBack } from '../platform/crew.js';
import { CALM_POSES, Stillness, armsUp, breathDrawing, checkCalm, flip } from './poses.js';

const CALM_VOICE = { rate: 0.82, pitch: 1.0 };
const PRAISE = [tr('יפה מאוד'), tr('איזה רוגע'), tr('נהדר, לאט לאט'), tr('מצוין, להמשיך לנשום')];
const FRUIT = { sun: '🌻', tree: '🌳', patch: '🌸' };
const pick = (a) => a[(Math.random() * a.length) | 0];
const ease = (t) => t * t * (3 - 2 * t);

// app = the parts of the platform the game uses (see main.js).
export function gardenScreens(app) {
  const { $, show, say, sfx, garden } = app;
  const speak = (text, o = {}) => say(text, { ...CALM_VOICE, ...o });
  let G = null; // this visit

  const steps = () => [
    { type: 'hello', icon: '👋' }, { type: 'breath', icon: '🌬️', count: GARDEN.breaths },
    ...(app.settings.gardenPath === 'animals' ? [
      { type: 'pose', id: 'starfish', icon: '⭐', from: 0, to: 1, sunrise: true }, { type: 'pose', id: 'flamingo', icon: '🦩', from: 0, to: 0.5 },
      { type: 'pose', id: 'flamingo', icon: '🦩', from: 0.5, to: 1, other: true }, { type: 'pose', id: 'cat', icon: '🐱', from: 0, to: 1 },
    ] : [
      { type: 'pose', id: 'mountain', icon: '🌻', from: 0, to: 1, sunrise: true }, { type: 'pose', id: 'tree', icon: '🌳', from: 0, to: 0.5 },
      { type: 'pose', id: 'tree', icon: '🌳', from: 0.5, to: 1, other: true }, { type: 'pose', id: 'butterfly', icon: '🌸', from: 0, to: 1 },
    ]),
    { type: 'breath', icon: '🌬️', count: GARDEN.closingBreaths, closing: true },
  ];

  // Whose garden: one player's own, or the one a pair shares (the same in any order).
  const gardenKey = (who) => who.map(app.playerName).sort().join(' + ');
  const load = (who) => loadGarden(gardenKey(who), who.length === 1 ? tr`שחקן ${who[0] + 1}` : null);

  // Show a saved garden (also behind the menus). who = [player] or [player, player].
  function showGarden(who) {
    const saved = load(who);
    garden.plants.setPlants(saved.plants);
    garden.dayTo = 0.85; garden.setGlow(0);
    return saved;
  }

  function startStep(i) {
    const s = G.steps[i];
    G.i = i; G.s = s; G.t = 0; G.okFor = 0; G.tipAt = GARDEN.helpAfterSec; G.note = 0; G.praised = false;
    $('garden-steps').innerHTML = G.steps.map((q, k) => (q.type === 'hello' ? '' : `<span class="${k < i ? 'done' : k === i ? 'on' : ''}">${q.icon}</span>`)).join('');
    for (const c of G.crew) { c.lastOk = -1e9; c.holding = false; c.offFor = 0; }
    garden.setGlow(0);
    show($('calm-panel'), s.type !== 'hello');
    $('calm-hint').textContent = '';
    if (s.type === 'hello') speak(tr('שלום. זה הגן הקסום'));
    if (s.type === 'breath') {
      s.cycle = -1; s.inhaling = null;
      $('calm-name').textContent = tr('נשימה איטית');
      speak(s.closing ? tr('ולסיום, עוד כמה נשימות, לאט') : tr('נתחיל בנשימות. הידיים עולות ויורדות, לאט לאט'));
    }
    if (s.type === 'pose') {
      const P = CALM_POSES[s.id];
      s.plant = G.fresh[P.plant];
      // the drawing is a mirror: a lifted left foot is on the left side of the screen
      s.draw = s.other && G.crew.every((c) => c.leg === 'B') ? flip(P.draw) : P.draw;
      $('calm-name').textContent = s.other ? tr`${P.name} – רגל שנייה` : P.name;
      speak(s.other ? P.sayOther : P.say);
      sfx.calm(0);
    }
  }

  function save() { saveGarden(gardenKey(G.who), G.saved); }

  function finishPose(s) {
    s.plant.g = Math.max(s.plant.g, s.to); garden.plants.refresh(); save();
    if (s.sunrise) garden.dayTo = 1;
    sfx.bloom(); app.pop(FRUIT[s.plant.k]); for (const p of G.world.people) p.smile(2);
    speak(s.to === 1 || s.other ? pick([tr('פרח יפה'), tr('איזה יופי, זה גדל'), tr('נפלא')]) : tr('העץ גדל'));
    G.rest = 2.6; garden.setGlow(0.25);
  }

  function tickBreath(s, dt) {
    const len = GARDEN.inhaleSec + GARDEN.exhaleSec, lead = 3.6, t = G.t - lead; // time for the spoken introduction
    const at = Math.max(0, t) % len, inhale = at < GARDEN.inhaleSec, cycle = t < 0 ? -1 : Math.floor(t / len);
    const k = t < 0 ? 0 : ease(inhale ? at / GARDEN.inhaleSec : 1 - (at - GARDEN.inhaleSec) / GARDEN.exhaleSec);
    if (cycle >= s.count) { G.next = true; return; }
    if (t >= 0 && (s.inhaling !== inhale || s.cycle !== cycle)) {
      s.inhaling = inhale; s.cycle = cycle;
      speak(inhale ? tr('לשאוף') : tr('ולנשוף'), { rate: 0.75 });
      sfx.breath(inhale, inhale ? GARDEN.inhaleSec : GARDEN.exhaleSec);
      $('calm-hint').textContent = inhale ? tr('⬆️ לשאוף') : tr('⬇️ לנשוף');
    }
    // The morning light breathes with the players' own arms.
    const each = G.crew.map((c) => { const a = armsUp(c.motion.features) ?? k; return { a, follow: 1 - Math.min(1, Math.abs(a - k) * 1.6) }; });
    const arms = each.reduce((q, e) => q + e.a, 0) / each.length, follow = Math.min(...each.map((e) => e.follow));
    garden.setGlow(...each.map((e) => (t < 0 ? 0 : 0.2 + 0.6 * e.follow)));
    if (!s.closing) garden.dayTo = 0.12 + 0.14 * Math.max(0, t / (len * s.count)) + 0.16 * arms;
    drawPanel(breathDrawing(k), 0, 0.74 + 0.26 * k, follow > 0.55);
  }

  function tickPose(s, dt, now) {
    if (G.rest > 0) { G.rest -= dt; if (G.rest <= 0) G.next = true; drawPanel(s.draw, 1, 1, true); return; }
    const P = CALM_POSES[s.id], pretend = now < G.kbUntil || !app.cameraOk(); // testing, or following along without a camera
    const crew = present(G.crew);
    let growth = 0;
    for (const c of crew) {
      const notLeg = s.other ? c.leg : null, m = c.motion;
      const r = pretend ? { ok: true, arms: true, leg: notLeg === 'A' ? 'B' : 'A' } : checkCalm(s.id, m.features, m.lm, c.holding ? c.tol * 1.2 : c.tol, notLeg);
      if (r.ok) { c.lastOk = now; if (r.leg && !s.other) c.leg = r.leg; }
      c.holding = now - c.lastOk < GARDEN.graceMs && (r.ok || c.holding);
      c.calm = pretend ? 1 : c.still.calm(GARDEN.stillLow, GARDEN.stillHigh);
      if (c.holding) { c.offFor = 0; growth += (GARDEN.minGrowth + (1 - GARDEN.minGrowth) * c.calm) * (P.sayOther && !r.arms ? 0.8 : 1); } else c.offFor += dt;
      c.tip = m.tooClose ? tr('🔙 צעד אחורה') : s.other && r.leg ? P.tipOther : P.tip; // lifting the same leg again
    }
    garden.setGlow(...G.crew.map((c) => (c.holding && !c.away ? 0.35 + 0.65 * c.calm : 0)));
    const holding = crew.every((c) => c.holding), lost = crew.filter((c) => !c.holding);
    if (growth > 0) { // together: the plant grows from everybody's effort
      s.grown = Math.min(1, (s.grown ?? 0) + (dt * growth) / crew.length / G.hold);
      s.plant.g = s.from + (s.to - s.from) * s.grown;
      garden.plants.refresh();
      if (s.sunrise) garden.dayTo = 0.3 + 0.7 * s.grown;
      if (Math.floor(s.grown * 5) > G.note) { G.note = Math.floor(s.grown * 5); sfx.calm(G.note); }
      if (holding && !G.praised && s.grown > 0.5 && !app.isSpeaking()) { G.praised = true; speak(pick(PRAISE)); }
    }
    if (holding) { $('calm-hint').textContent = Math.min(...crew.map((c) => c.calm)) > 0.6 ? tr('✨ ככה, בשקט') : tr('🍃 לאט לאט'); G.tipAt = GARDEN.helpAfterSec; }
    else {
      const c = lost[0], off = Math.max(...lost.map((q) => q.offFor));
      $('calm-hint').textContent = (crew.length > 1 && lost.length === 1 ? `${app.playerName(c.i)}: ` : '') + c.tip;
      if (off > G.tipAt && !app.isSpeaking()) { G.tipAt = off + 9; speak(c.tip.replace('🔙 ', '')); }
    }
    drawPanel(s.draw, s.grown ?? 0, 1, holding);
    if ((s.grown ?? 0) >= 1) finishPose(s);
    else if (G.t > GARDEN.maxPoseSec) { s.plant.g = Math.max(s.plant.g, s.from + (s.to - s.from) * 0.6); finishPose(s); }
  }

  // The picture of what to do now, inside a ring that fills while the plant grows.
  function drawPanel(pose, fill, size, good) {
    const c = $('calm-pose'), g = c.getContext('2d'), W = c.width, R = (W / 2 - 14) * size;
    g.clearRect(0, 0, W, W);
    g.beginPath(); g.arc(W / 2, W / 2, R, 0, Math.PI * 2); g.fillStyle = good ? 'rgba(64, 140, 92, 0.72)' : 'rgba(52, 62, 110, 0.6)'; g.fill();
    g.lineWidth = 12; g.strokeStyle = 'rgba(255, 255, 255, 0.45)'; g.stroke();
    if (fill > 0) { g.beginPath(); g.arc(W / 2, W / 2, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, fill)); g.lineCap = 'round'; g.strokeStyle = '#ffe27a'; g.lineWidth = 15; g.stroke(); }
    const draw = (color) => drawPoseSilhouette(g, pose, W / 2, W * 0.83, W * 0.56, color);
    draw('#ffffff');
    if (fill > 0) { g.save(); g.beginPath(); g.rect(0, W * (0.86 - 0.72 * Math.min(1, fill)), W, W); g.clip(); draw('#ffd24d'); g.restore(); } // the body fills with color
  }

  const play = {
    enter() {
      const who = app.group(), saved = load(who), motions = app.motions();
      const crew = who.map((i, k) => ({ i, motion: motions[k], still: new Stillness(), leg: null, away: false, calm: 0, tol: difficulty(app.players()[i].age).poseTolerance }));
      const seed = saved.visits + who[0] + 1; // other colors at every visit
      const fresh = { sun: { k: 'sun', g: 0, s: seed }, tree: { k: 'tree', g: 0, s: seed }, patch: { k: 'patch', g: 0, s: seed + 1 } };
      saved.visits++;
      saved.plants.push(...Object.values(fresh));
      G = { saved, fresh, steps: steps(), who, crew, hold: who.reduce((q, i) => q + holdSeconds(app.players()[i].age), 0) / who.length, kbUntil: 0, rest: 0, next: false, clock: 0 };
      garden.plants.setPlants(saved.plants);
      garden.view = 'play'; garden.dayTo = garden.day = 0.1;
      show($('garden-hud'));
      startStep(0);
    },
    tick(now, dt) {
      if (app.hand.takeCross()) { app.pauseGame('manual', now); return; }
      welcomeBack(G.crew, now);
      if (app.cameraOk() && G.clock > 1.5 && missing(G.crew, now, 2000).length) { app.pauseGame('lost', now); return; }
      for (const c of G.crew) c.still.push(c.motion.body ? c.motion.lm : null, c.motion.aspect, now);
      G.clock += dt;
      G.t += dt;
      const s = G.s;
      if (s.type === 'hello') { if (G.t > 4) G.next = true; }
      else if (s.type === 'breath') tickBreath(s, dt);
      else tickPose(s, dt, now);
      if (G.next) {
        G.next = false;
        if (G.i + 1 < G.steps.length) startStep(G.i + 1); else app.go('gardenEnd');
      }
    },
    // Debug mode only: hold Space (or press it repeatedly) to pretend to be in the pose.
    key(e) { if (e.key === ' ') { e.preventDefault(); G.kbUntil = performance.now() + 1200; } else if (e.key === 'Enter') G.next = true; },
  };

  let autoAt = 0;
  const end = {
    enter() {
      const who = app.group(), saved = showGarden(who);
      garden.view = 'wide'; garden.dayTo = 1;
      $('garden-end-title').textContent = tr`הגן של ${who.map(app.playerName).join(tr(' ו'))}`;
      $('garden-end-count').textContent = saved.visits > 1 ? tr`כבר ${saved.visits} ביקורים בגן 🌱` : tr('הגן מתחיל לצמוח 🌱');
      const next = app.nextNames(), n = next ? 2 : 1;
      $('garden-next').textContent = next ? tr`עכשיו: ${next}` : tr('עוד פעם');
      show($('garden-end'));
      speak(tr('כל הכבוד. איזה גן יפה צמח כאן'));
      autoAt = n > 1 ? performance.now() + 15000 : Infinity; // alone: stay and enjoy the garden
    },
    tick(now) { if (app.hand.active) autoAt = Math.max(autoAt, now + 4000); if (now > autoAt) app.nextPlayer(); },
    key(e) { if (e.key === 'Enter') app.nextPlayer(); },
  };

  const debugLine = () => (G ? `GARDEN  step ${G.i} ${G.s.id ?? G.s.type}  grown ${(G.s.grown ?? 0).toFixed(2)}` + G.crew.map((c, k) => `  | ${k + 1}: ${c.away ? 'away' : c.holding ? 'holding' : '-'} move ${c.still.level.toFixed(2)} calm ${c.calm.toFixed(2)}`).join('') : '');
  return { play, end, showGarden, missing: (now, ms) => missing(G.crew, now, ms), goOnWithout: (now) => goOnWithout(G.crew, now), count: (who) => load(who).plants.length, debugLine };
}
