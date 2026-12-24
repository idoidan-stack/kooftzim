// The snowball fight's flow: hello → snow friends → (two players: a friendly duel) → the giant snowman.
// The rules are in rules.js and the picture in world.js.
import { t as tr } from '../i18n.js';
import { SNOW, SNOW_AGES, byAges } from '../config.js';
import { present } from '../platform/crew.js';
import { Reader } from '../platform/moves.js';
import { crewApi, playHud, scoreEnd, watchCrew } from '../platform/play-hud.js';
import { SnowRules } from './rules.js';
import { HOME } from './world.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const PRAISE = [tr('בול!'), tr('איזו זריקה!'), tr('פגיעה!'), tr('וואו!'), tr('ישר במטרה!')], OUCH = [tr('אופס! שלג באף!'), tr('ברררר! איזה קר!'), tr('חה! כולנו שלג!')];
const PART = ['', tr('הכובע עף!'), tr('הצעיף עף!'), tr('גם האף עף!')];

export function snowScreens(app) {
  const { say, sfx } = app, hud = playHud(app), quiet = () => !app.isSpeaking();
  let G = null;

  function onEvent(e, now) {
    const W = G.world, R = G.rules;
    if (e.type === 'stage') {
      sfx.go(); G.hint = '';
      if (e.name === 'giant') { hud.card('⛄', G.who.length > 1 ? tr('ביחד נגד הענק!') : tr('איש שלג ענק!'), now, 3600); say(G.who.length > 1 ? tr('וואו! איש שלג ענק! ביחד, כל הכדורים עליו!') : tr('וואו! איש שלג ענק! כל הכדורים עליו!')); }
      else if (e.name === 'duel') { hud.card('🟠 🟢', tr('תחרות! כל אחד והצבע שלו'), now, 3600); say(tr('עכשיו תחרות ידידותית! כל אחד פוגע באנשי השלג בצבע שלו')); }
      else if (e.stage === 0) { hud.card('✋ ⬇️', tr('יד למעלה – ולזרוק!'), now, 3600); say(tr('להרים יד גבוה, ולזרוק מהר!')); }
      else { hud.card('🏃', tr('עוד שלגונים!'), now, 3000); say(tr('הם חזרו! לזוז לצדדים, ולזרוק')); }
    }
    else if (e.type === 'throw') { sfx.toss(); W.hand[e.who] = 1; }
    else if (e.type === 'empty') { if (now - G.told > 3500) { G.told = now; hud.card('⬇️', tr('להתכופף ולאסוף שלג'), now, 2300); say(tr('נגמר השלג! להתכופף, ולאסוף עוד')); } }
    else if (e.type === 'scoop') { sfx.scoop(); W.puff(W.x(e.who), 0.2, 0.1, 10, 1.2); }
    else if (e.type === 'hit') {
      sfx.snow(); G.row++; if (e.giant) { W.puff(W.giant.position.x + (Math.random() - 0.5), 2.2 + Math.random(), -6.2, 16, 2.4); if (e.part) { W.drop(e.part); sfx.boing(false); if (PART[e.part]) say(PART[e.part]); } }
      else { W.puff(e.item.x, 0.9, -e.item.z + 0.3, 16, 2.2); if (G.row % 4 === 0) W.crew[e.who]?.smile(); if (G.row % 7 === 0 && quiet()) say(pick(PRAISE)); if (R.name === 'duel') { const [a, b] = R.players.map((p) => p.score); G.hint = `🟢 ${b}   ·   ${a} 🟠`; } }
    }
    else if (e.type === 'plain') W.puff(e.x, 0.15, -e.z, 8, 1.2);
    else if (e.type === 'coming') { sfx.fall(e.item.dur, false); if (G.warned++ < 3 && quiet()) { hud.card('↔️', tr('כדור שלג! לזוז הצידה'), now, 1900); say(tr('כדור שלג! לזוז הצידה!')); } }
    else if (e.type === 'dodge') { sfx.cleared(); W.crew[e.who]?.smile(); W.puff(e.item.x, 0.1, 0.1, 8, 1.2); }
    else if (e.type === 'splat') { sfx.snow(); W.crew[e.who]?.gasp(1.2); W.puff(W.x(e.who), W.crew[e.who].height * 0.8, 0.2, 26, 2.2); if (quiet()) say(pick(OUCH)); }
    else if (e.type === 'duel') { const name = e.winner == null ? null : app.playerName(G.who[e.winner]); G.duel = name ? `🏆 ${name}` : tr('🤝 תיקו'); hud.card(name ? '🏆' : '🤝', name ?? tr('תיקו!'), now, 3000); app.pop(name ? '🏆' : '🤝'); }
    else if (e.type === 'done') app.go('snowEnd');
  }
  // without a camera everything goes by itself, until a key is pressed
  function keyboard(k, dt) {
    const K = G.keys, W = G.world, home = W.pair ? (k ? -HOME : HOME) : 0, p = G.rules.players[k]; let throws = 0, duck = W.duckT[k] > 0;
    if (K.used) { if (!k) { throws = K.n ?? 0; K.n = 0; } } else { K[k] = (K[k] ?? 0) + dt; if (K[k] > 1.1) { K[k] = 0; if (p.balls) throws = 1; else W.duckT[k] = 0.6; } const b = G.rules.coming.find((o) => o.who === k && !o.over); W.put[k] = b ? (b.x > home ? -0.55 : 0.55) : 0; }
    return { x: home + W.off[k], home, throws, duck };
  }

  const play = {
    enter() {
      const who = app.group(), motions = app.motions(), W = app.world(), d = byAges(SNOW_AGES, who.map((i) => app.players()[i].age)); W.reset(); W.view = 'play';
      G = { who, world: W, clock: 0, hello: SNOW.introSec, row: 0, told: -1e9, warned: 0, keys: {}, hint: '', duel: null }; G.crew = who.map((i, k) => ({ i, motion: motions[k], away: false, reader: new Reader(motions[k], { throw: d.throw }) })); G.rules = W.rules = new SnowRules(SNOW, d, who.length);
      hud.open(who); hud.hint(''); hud.card('❄️', tr('מלחמת כדורי שלג!'), performance.now(), 4200); say(tr('מלחמת כדורי שלג! השלגונים מציצים מאחורי השלג. יד למעלה, ולזרוק עליהם!'));
    },
    tick(t, dt) {
      if (!watchCrew(app, G.crew, t, G.clock > 1.5)) return;
      const R = G.rules, W = G.world, cam = app.cameraOk(), on = present(G.crew); G.clock += dt; hud.tick(t); const reads = G.crew.map((c) => c.reader.read()); if (G.hello > 0) { G.hello -= dt; return; }
      const inputs = G.crew.map((c, k) => (!cam ? keyboard(k, dt) : on.includes(c) ? { x: W.x(k), home: W.pair ? (k ? -HOME : HOME) : 0, throws: reads[k].throws, duck: c.reader.moves.duck } : null));
      for (const e of R.update(dt, inputs)) onEvent(e, t); if (R.done) return;
      hud.stars(R.stars); hud.time(R.progress); hud.hint(cam && G.crew.some((c) => c.motion.tooClose) ? tr('🔙 צעד אחורה') : R.name === 'duel' ? G.hint : '');
    },
    // Debug mode only: Space = throw, ← → = to the side, ↓ = scoop / duck, Enter = the next stage.
    key(e) { const K = G.keys, W = G.world, k = e.key; K.used = true; if (k === ' ') { e.preventDefault(); K.n = (K.n ?? 0) + 1; } else if (k === 'ArrowLeft') W.put[0] = Math.max(-1, W.put[0] - 0.5); else if (k === 'ArrowRight') W.put[0] = Math.min(1, W.put[0] + 0.5); else if (k === 'ArrowDown') W.duckT[0] = 0.6; else if (k === 'Enter') { if (G.hello > 0) G.hello = 0; else { G.rules.intro = 0; G.rules.t = 1e3; } } },
  };
  const end = scoreEnd(app, 'snow', () => {
    G.world.view = 'end'; sfx.fanfare(); for (const k of [1, 2, 3]) G.world.drop(k);
    return { who: G.who, stars: G.rules.stars, title: tr('איזו מלחמת שלג! ⛄'), extra: G.duel ?? `❄️ × ${G.rules.hits}`, say: tr('הענק מתגלגל מצחוק! איזו מלחמת שלג!') };
  });
  return { play, end, ...crewApi(() => G.crew), debugLine: () => (G ? `SNOW   ${G.rules.name} ${G.rules.t.toFixed(0)} s  hits ${G.rules.hits}  giant ${G.rules.giant?.left ?? '–'}` + G.rules.players.map((p, k) => { const m = G.crew[k].reader.moves; return `  | ${k + 1}: x ${p.x.toFixed(2)}  balls ${p.balls}  throws ${m.throws}${m.duck ? '  DUCK' : ''}  hands ${m.up.map((v) => v.toFixed(1)).join(' ')}`; }).join('') : '') };
}
