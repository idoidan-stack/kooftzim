// The goalkeeper's flow: hello → the octopus's kicks → trick balls → a ball storm. Two players:
// one keeps and one kicks with a real leg → they change places → the storm together.
// The rules and the kick detector are in rules.js, the picture in world.js.
import { t as tr } from '../i18n.js';
import { KEEPER, KEEPER_AGES, byAges } from '../config.js';
import { present } from '../platform/crew.js';
import { crewApi, playHud, scoreEnd, watchCrew } from '../platform/play-hud.js';
import { KeeperRules, KickSense } from './rules.js';
import { SPOT } from './world.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const PRAISE = [tr('איזו הצלה!'), tr('ידיים של זהב!'), tr('וואו!'), tr('איזה קיר!'), tr('הכדור לא עובר!')], CATCH = [tr('תפיסה מושלמת!'), tr('בשתי ידיים!'), tr('תפסנו!')], GOAL = [tr('גול! איזו בעיטה!'), tr('גול! הקהל משתגע!'), tr('ישר לרשת!')], IN = [tr('אופס! הכדור קפץ לרשת'), tr('כמעט! עוד כדור בדרך'), tr('איזה כדור ערמומי!')];
const KIND = { giant: ['🏐', tr('כדור ענק!')], curve: ['🌀', tr('כדור מסתובב! הוא עף בעיקול')], melon: ['🍉', tr('זה בכלל אבטיח!')], gold: ['🌟', tr('כדור זהב! שווה יותר כוכבים')] };

export function keeperScreens(app) {
  const { say, sfx } = app, hud = playHud(app), quiet = () => !app.isSpeaking(), name = (k) => app.playerName(G.who[k]);
  let G = null;

  function onEvent(e, now) {
    const W = G.world, R = G.rules, b = e.item;
    if (e.type === 'stage') {
      sfx.go(); G.hint = ''; for (const c of G.crew) c.kick.reset();
      if (e.name === 'warm') { hud.card('🧤', tr('לעצור את הכדור!'), now, 3600); say(tr('העיגול מראה לאן הכדור מגיע. לשים שם ידיים!')); }
      else if (e.name === 'tricks') { hud.card('🍉 🏐 🌀', tr('כדורים משוגעים!'), now, 3400); say(tr('ועכשיו, כדורים משוגעים!')); }
      else if (e.name === 'storm') { hud.card('⚽⚽⚽', G.who.length > 1 ? tr('סופת כדורים! ביחד!') : tr('סופת כדורים!'), now, 3400); say(G.who.length > 1 ? tr('התמנון חזר! סופת כדורים! ביחד בשער!') : tr('זהירות! סופת כדורים!')); }
      else { hud.card('🧤 ⚽', tr`${name(e.keeper)} בשער · ${name(e.kicker)} בבעיטה`, now, 4200); say(e.stage ? tr('מתחלפים! מי שבעט, עכשיו בשער. ומי שהיה בשער, עכשיו בועט ברגל!') : tr('אחד בשער, ואחד בועט. בעיטה אמיתית, עם הרגל!')); }
    }
    else if (e.type === 'next') { sfx.tap(); if (e.kind !== 'ball' && !G.met[e.kind]) { G.met[e.kind] = true; const [icon, text] = KIND[e.kind]; hud.card(icon, text, now, 2000); if (quiet()) say(text); } W.leg = (Math.random() * 4) | 0; }
    else if (e.type === 'whistle') { sfx.whistle(); if (e.kicker != null) { G.hint = tr`⚽ ${name(e.kicker)} – לבעוט!`; G.crew[e.kicker].kick.wait = false; if (R.shot === 0) hud.card('🦵', tr('לבעוט עם הרגל!'), now, 2200); } }
    else if (e.type === 'remind') { hud.card('🦵', tr('להרים רגל ולבעוט!'), now, 2600); if (quiet()) say(tr('לבעוט באוויר, עם הרגל!')); }
    else if (e.type === 'kick') { sfx.kick(b.kind === 'giant'); W.kickT = 0; G.hint = ''; const player = b.by != null ? W.crew[b.by] : null; b.mid = R.home(b.who); b.from = [player && !e.auto ? player.root.position.x : b.by == null ? W.octo.position.x * 0.8 : 0, 0.2, SPOT]; if (b.by == null && R.name === 'storm') W.leg = b.leg; W.sparks.burst(b.from[0], 0.15, SPOT, 8, 1.2, '#b7f08a', 5); }
    else if (e.type === 'save') {
      if (b.kind === 'melon') { sfx.splash(); W.burstAt(b, '#ff4f5e', 30); W.burstAt(b, '#3fae55', 10); } else { sfx.glove(); W.burstAt(b, b.kind === 'gold' ? '#ffd21f' : '#ffffff', b.kind === 'gold' ? 26 : 14); } sfx.star(e.row);
      W.cheer(0.55 + Math.min(0.45, e.row * 0.08)); W.crew[e.who]?.smile(); if (e.row % 3 === 0) sfx.crowd(); if (b.kind === 'gold') app.pop('🌟'); if (quiet() && (R.name !== 'storm' || e.row % 5 === 0)) say(e.both ? pick(CATCH) : pick(PRAISE));
    }
    else if (e.type === 'goal') { W.goalAt(b); if (b.kind === 'melon') { sfx.splash(); W.burstAt(b, '#ff4f5e', 26); } else sfx.net(); if (e.who != null) { sfx.crowd(); W.cheer(1); W.crew[e.who]?.smile(); app.pop('⚽'); if (quiet()) say(pick(GOAL)); } else if (quiet() && R.name !== 'storm') say(pick(IN)); }
    else if (e.type === 'duel') { const n = e.winner == null ? null : name(e.winner); G.duel = n ? `🏆 ${n}` : tr('🤝 תיקו'); hud.card(n ? '🏆' : '🤝', n ?? tr('תיקו!'), now, 2400); app.pop(n ? '🏆' : '🤝'); }
    else if (e.type === 'done') app.go('keeperEnd');
  }
  // without a camera everything goes by itself, until a key is pressed
  function keyboard(k) {
    const K = G.keys, W = G.world, R = G.rules; let kick = null; if (R.kicker === k) { if (K.used ? K.kick : R.phase === 'wait' && R.p > 0.8) kick = { side: Math.random() * 2 - 1, high: Math.random() }; K.kick = false; W.put[k] = 0; }
    else if (!K.used || k) { const b = R.balls.filter((q) => !q.over && q.who === k && q.t > 0.5)[0]; W.put[k] = b ? Math.max(-1.2, Math.min(1.2, (b.x - R.home(k)) * 0.8)) : 0; W.lift[k] = b ? b.y : 0.9; }
    return { ...W.body(k), kick };
  }

  const play = {
    enter() {
      const who = app.group(), motions = app.motions(), W = app.world(), levels = who.map((i) => byAges(KEEPER_AGES, [app.players()[i].age])); W.reset(); W.view = 'play';
      G = { who, world: W, clock: 0, hello: KEEPER.introSec, met: {}, keys: {}, hint: '', duel: null }; G.crew = who.map((i, k) => ({ i, motion: motions[k], away: false, kick: new KickSense(levels[k].kick), seenT: -1 })); G.rules = W.rules = new KeeperRules(KEEPER, levels);
      hud.open(who); hud.hint(''); hud.card('🥅', tr('שוער בשער!'), performance.now(), 4200); say(who.length > 1 ? tr('שוער בשער! הכפפות מוכנות, והקהל מחכה!') : tr('שוער בשער! מולנו תמנון עם שמונה רגליים. מי יודע באיזו רגל הוא יבעט?'));
    },
    tick(t, dt) {
      if (!watchCrew(app, G.crew, t, G.clock > 1.5)) return;
      const R = G.rules, W = G.world, cam = app.cameraOk(), on = present(G.crew); G.clock += dt; hud.tick(t);
      const kicks = G.crew.map((c) => { const m = c.motion; if (m.lastT === c.seenT) return null; c.seenT = m.lastT; return c.kick.push(m.body ? m.lm : null, m.aspect, m.lastT); }); if (G.hello > 0) { G.hello -= dt; return; }
      const inputs = G.crew.map((c, k) => (!cam ? keyboard(k) : on.includes(c) ? { ...W.body(k), kick: kicks[k] } : null));
      for (const e of R.update(dt, inputs)) onEvent(e, t); if (R.done) return;
      hud.stars(R.stars); hud.time(R.progress); hud.hint(cam && G.crew.some((c) => c.motion.tooClose) ? tr('🔙 צעד אחורה') : G.hint);
    },
    // Debug mode only: ← → = to the side, ↑ ↓ = hands up / low, Space = kick, Enter = the next stage.
    key(e) { const K = G.keys, W = G.world, k = e.key; if (k === 'Enter') { if (G.hello > 0) G.hello = 0; else { G.rules.intro = 0; G.rules.shot = 99; G.rules.t = 1e3; G.rules.phase = 'fly'; G.rules.balls = []; } return; } K.used = true; if (k === ' ') { e.preventDefault(); K.kick = true; } else if (k === 'ArrowLeft') W.put[0] = Math.max(-1.2, W.put[0] - 0.4); else if (k === 'ArrowRight') W.put[0] = Math.min(1.2, W.put[0] + 0.4); else if (k === 'ArrowUp') W.lift[0] = 1.1; else if (k === 'ArrowDown') W.lift[0] = 0.3; },
  };
  const end = scoreEnd(app, 'keeper', () => {
    G.world.view = 'end'; G.world.rules = null; sfx.fanfare(); sfx.crowd();
    return { who: G.who, stars: G.rules.stars, title: tr('איזה משחק! 🥅'), extra: `🧤 × ${G.rules.saves}${G.duel ? `  ·  ${G.duel}` : ''}`, say: tr('איזה משחק! כל הקהל על הרגליים, וגם התמנון, על כל השמונה!') };
  });
  return { play, end, ...crewApi(() => G.crew), debugLine: () => (G ? `KEEPER ${G.rules.name} ${G.rules.phase} shot ${G.rules.shot} t ${G.rules.t.toFixed(0)}  saves ${G.rules.saves}` + G.rules.players.map((p, k) => `  | ${k + 1}: ${G.rules.kicker === k ? 'KICKS' : 'keeps'} saves ${p.saves} goals ${p.goals} foot ${G.crew[k].kick.now.toFixed(2)}`).join('') : '') };
}
