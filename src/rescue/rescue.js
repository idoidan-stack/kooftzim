// The rescue team's flow: hello → the kitten in the tree → water on the little house → through the
// forest to the lost cub → the cub goes home. The rules are in rules.js and the picture in world.js.
import { t as tr } from '../i18n.js';
import { RESCUE, RESCUE_AGES, byAges } from '../config.js';
import { present } from '../platform/crew.js';
import { Reader } from '../platform/moves.js';
import { crewApi, playHud, scoreEnd, watchCrew } from '../platform/play-hud.js';
import { RescueRules } from './rules.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const CARD = { tree: ['🐱', tr('חתלתול על העץ!')], fire: ['🔥', tr('מים על הבית!')], path: ['🐻', tr('דובון ביער!')], home: ['🧺', tr('לאט, הסל ישר')] };
const SAY = { tree: tr('חתלתול תקוע על העץ! להרים יד ולמשוך בחבל, יד אחרי יד'), fire: tr('הבית של הכלבלב צריך מים! ידיים למעלה ולמטה על המשאבה, ולזוז לצדדים כדי לכוון'), path: tr('דובון הלך לאיבוד ביער! צועדים במקום. ענף נמוך? להתכופף'), home: tr('עכשיו הביתה, לאמא דובה! שתי ידיים קדימה, הסל ישר, וצועדים לאט') };
const TEAM = { tree: tr('חתלתול תקוע על העץ! ביחד, מושכים בחבל, יד אחרי יד'), home: tr('עכשיו הביתה, לאמא דובה! מחזיקים את הסל ביחד, באותו גובה, וצועדים') };
const SAVED = { tree: tr('החתלתול ניצל! איזו משיכה!'), fire: tr('הבית ניצל! הכלבלב אומר תודה!'), path: tr('מצאנו את הדובון! בוא, קטן, הולכים הביתה'), home: tr('אמא דובה והדובון ביחד! איזה חיבוק!') };
const MOVE = { tree: ['🙌', tr('יד למעלה, ולמשוך')], fire: ['↕️', tr('ידיים למעלה ולמטה')], path: ['🚶', tr('צועדים במקום')], home: ['🚶', tr('צועדים במקום')] };

export function rescueScreens(app) {
  const { say, sfx } = app, hud = playHud(app), quiet = () => !app.isSpeaking();
  let G = null;

  const jobs = (now) => { const R = G.rules, n = (k) => app.playerName(G.who[k]); hud.card('🚒', `💧 ${n(R.pumper)}   ·   🎯 ${n(R.aimer)}`, now, 4200); };
  function onEvent(e, now) {
    const W = G.world, R = G.rules, x = (k) => W.crew[k]?.root.position.x ?? 0;
    if (e.type === 'mission') { sfx.siren(); G.last = G.clock + RESCUE.stageIntro; hud.card(...CARD[e.name], now, 3600); const two = G.who.length > 1; say(two && e.name === 'fire' ? tr('הבית של הכלבלב צריך מים! בצד אחד מכוונים את הצינור, ובצד השני שואבים: ידיים למעלה ולמטה') : (two && TEAM[e.name]) || SAY[e.name]); }
    else if (e.type === 'go') { sfx.go(); if (e.name === 'fire' && G.who.length > 1) jobs(now); }
    else if (e.type === 'pull') { W.act[e.who] = 1; sfx.grip(G.row++); }
    else if (e.type === 'pump') { W.act[e.who] = 1; W.pumpNow(e.hit); sfx.splash(); if (!e.hit && G.plain++ % 5 === 1 && quiet()) { const right = (R.flames.filter((f) => f.left > 0)[0]?.x ?? 0) > R.aim; hud.card(right ? '➡️' : '⬅️', tr('לכוון אל הלהבה'), now, 2000); say(tr('לזוז הצידה, לכוון אל הלהבה')); } }
    else if (e.type === 'out') { const [a, b, c] = W.flameAt(e.item); W.sparks.burst(a, b, c + 0.2, 18, 2, '#d7f3ff', 2); sfx.cleared(); if (quiet() && Math.random() < 0.5) say(pick([tr('כבתה!'), tr('יופי של מים!'), tr('עוד אחת!')])); }
    else if (e.type === 'swap') { sfx.milestone(); jobs(now); say(tr('מתחלפים! עכשיו להפך: החלפה בין השאיבה לכיוון')); }
    else if (e.type === 'step') { G.row++; if (G.row % 2) sfx.tap?.(); }
    else if (e.type === 'branch') { sfx.hover(); hud.card('⬇️', tr('ענף! להתכופף'), now, 2400); say(tr('ענף נמוך! להתכופף')); }
    else if (e.type === 'under') { sfx.cleared(); W.crew[e.who]?.smile(); }
    else if (e.type === 'through') { if (e.self) { sfx.boing(false); if (quiet()) say(tr('הענף זז בעצמו. ממשיכים')); } }
    else if (e.type === 'wobble') { sfx.hover(); hud.card('⚖️', tr('ליישר את הסל'), now, 2200); if (quiet()) say(G.who.length > 1 ? tr('אופס, מתנדנד! להחזיק באותו גובה') : tr('אופס, מתנדנד! שתי הידיים באותו גובה')); }
    else if (e.type === 'saved') { for (const p of W.crew) p.smile(3); sfx.fanfare(); app.pop('❤️'); say(SAVED[e.name]); hud.card('❤️', { tree: tr('החתלתול ניצל!'), fire: tr('הבית ניצל!'), path: tr('מצאנו אותו!'), home: tr('ביחד עם אמא!') }[e.name], now, 3400); const [a, b, c] = { tree: [1.25, 1.2, -3.1], fire: [W.pair ? 0 : -0.95, 1.2, -2.5], path: [W.pair ? 0 : 0.85, 1.3, -1.4], home: [W.pair ? 0 : 1.2, 1.5, 1] }[e.name]; G.love = [a, b, c, 1.1]; for (const p of W.crew) p.smile(4); for (const k of G.crew.keys()) W.sparks.burst(x(k), 1.3, 0.2, 10, 1.8); }
    else if (e.type === 'done') app.go('rescueEnd');
  }
  function keyboard(k, dt) { // without a camera the team works by itself, until a key is pressed
    const K = G.keys[k], R = G.rules, W = G.world, level = { hands: [-0.5, -0.5] }; if (K.used) { const n = K.n ?? 0; K.n = 0; return { pulls: n, pumps: n, steps: n, x: K.x ?? 0, duck: W.duckT[k] > 0, ...level }; }
    K.t = (K.t ?? k * 0.4) + dt * 1.25; const beat = K.t > 1 ? ((K.t -= 1), 1) : 0, f = R.flames.find((q) => q.left > 0); K.x = (K.x ?? 0) + Math.max(-dt * 1.6, Math.min(dt * 1.6, (f?.x ?? 0) - (K.x ?? 0))); if (R.name === 'fire' && R.aimer === k) W.put[k] = K.x * 0.4; else W.put[k] = 0; if (R.block && R.block.t > 0.7) W.duckT[k] = 0.7;
    return { pulls: beat, pumps: beat, steps: beat * 2, x: K.x, duck: W.duckT[k] > 0, ...level };
  }

  const play = {
    enter() {
      const who = app.group(), motions = app.motions(), W = app.world(), d = byAges(RESCUE_AGES, who.map((i) => app.players()[i].age)); W.reset(); W.view = 'play';
      G = { who, world: W, clock: 0, hello: RESCUE.introSec, row: 0, plain: 0, keys: [{}, {}], last: 0, love: null }; G.crew = who.map((i, k) => ({ i, motion: motions[k], away: false, reader: new Reader(motions[k], { pull: d.pull, duck: 0.24 }) })); G.rules = W.rules = new RescueRules(RESCUE, d, who.length);
      hud.open(who); hud.hint(''); hud.card('🚒', tr('צוות החילוץ יוצא לדרך!'), performance.now(), 4300); say(tr('צוות החילוץ, יוצאים לדרך! יש חיות קטנות שצריכות עזרה'));
    },
    tick(t, dt) {
      if (!watchCrew(app, G.crew, t, G.clock > 1.5)) return;
      const R = G.rules, W = G.world, cam = app.cameraOk(), on = present(G.crew), two = W.pair; G.clock += dt; hud.tick(t); const reads = G.crew.map((c) => c.reader.read()); if (G.hello > 0) { G.hello -= dt; return; }
      const inputs = G.crew.map((c, k) => { if (!cam) return keyboard(k, dt); if (!on.includes(c)) return null; const m = c.motion, v = c.reader.moves, q = reads[k]; return { pulls: q.pulls, pumps: q.pumps, steps: q.steps, x: m.body ? (m.body.hipX - (two ? (k ? 0.32 : 0.68) : 0.5)) * (two ? 6.5 : 5) : R.aim, duck: v.duck, hands: v.hands ? v.up : null }; });
      if (R.phase === 'go') { const need = { tree: 'pulls', fire: 'pumps', path: 'steps', home: 'steps' }[R.name]; if (R.block || inputs.some((q) => q?.[need])) G.last = G.clock; else if (G.clock - G.last > 6 && quiet()) { G.last = G.clock; hud.card(...MOVE[R.name], t, 2600); say(MOVE[R.name][1]); } }
      for (const e of R.update(dt, inputs)) onEvent(e, t); if (G.love && (G.love[3] -= dt) < 0) { W.love(...G.love.slice(0, 3)); G.love = null; } if (R.done) return;
      hud.stars(Math.round(R.stars)); hud.time(R.progress); hud.hint(cam && G.crew.some((c) => c.motion.tooClose) ? tr('🔙 צעד אחורה') : '');
    },
    // Debug mode only: Space / ↑ = pull, pump, step; ← → = point the hose; ↓ = duck; Enter = the next mission.
    key(e) { const K = G.keys[0], W = G.world, k = e.key; for (const q of G.keys) q.used = true; if (k === ' ' || k === 'ArrowUp') { e.preventDefault(); for (const q of G.keys) q.n = (q.n ?? 0) + 1; } else if (k === 'ArrowLeft' || k === 'ArrowRight') { K.x = Math.max(-1.6, Math.min(1.6, (K.x ?? 0) + (k === 'ArrowLeft' ? -0.4 : 0.4))); G.keys[1].x = K.x; W.put[0] = K.x * 0.4; } else if (k === 'ArrowDown') W.duckT.fill(0.7); else if (k === 'Enter') { if (G.hello > 0) G.hello = 0; else if (G.rules.phase === 'go') { for (const b of G.rules.branches) b.over = true; G.rules.block = null; for (const f of G.rules.flames) f.left = 0; G.rules.part = 1; } else G.rules.t = 99; } },
  };
  const end = scoreEnd(app, 'rescue', () => {
    G.world.view = 'end'; sfx.fanfare();
    return { who: G.who, stars: Math.round(G.rules.stars), title: tr('כל החיות ניצלו! 🚒'), extra: '🐱 🐶 🐻', say: tr('כל החיות ניצלו! איזה צוות חילוץ!') };
  });
  return { play, end, ...crewApi(() => G.crew), debugLine: () => (G ? `RESCUE   ${G.rules.name} ${G.rules.phase} ${G.rules.t.toFixed(0)} s  part ${(G.rules.part * 100).toFixed(0)}%  aim ${G.rules.aim.toFixed(2)}  tilt ${G.rules.tilt.toFixed(2)}${G.rules.block ? '  BRANCH' : ''}` + G.crew.map((c, k) => { const m = c.reader.moves; return `  | ${k + 1}: pulls ${m.pulls}  pumps ${m.pumps}  steps ${m.steps}${m.duck ? '  DUCK' : ''}  hands ${m.up.map((v) => v.toFixed(1)).join(' ')}`; }).join('') : '') };
}
