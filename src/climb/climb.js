// The climb's flow: hello → hand over hand up the beanstalk → the castle in the clouds.
// The rules are in rules.js and the picture in world.js.
import { t as tr } from '../i18n.js';
import { CLIMB, CLIMB_AGES, byAges } from '../config.js';
import { present } from '../platform/crew.js';
import { Reader } from '../platform/moves.js';
import { crewApi, playHud, scoreEnd, watchCrew } from '../platform/play-hud.js';
import { ClimbRules } from './rules.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const PRAISE = [tr('איזה טיפוס!'), tr('גבוה, עוד יותר גבוה!'), tr('וואו, כל הבתים קטנים!'), tr('מצוין!'), tr('נהדר!')];

export function climbScreens(app) {
  const { say, sfx } = app, hud = playHud(app), quiet = () => !app.isSpeaking();
  let G = null;

  function onEvent(e, now) {
    const W = G.world, R = G.rules, c = R.climbers[e.who], x = W.crew[e.who]?.root.position.x ?? 0;
    if (e.type === 'pull') { W.pull(e.who); sfx.grip(c.pulls); }
    else if (e.type === 'fruit') { if (e.item.side) { sfx.fruit(); W.crew[e.who]?.smile(); } else sfx.star(G.row++); W.sparks.burst(x + e.item.side * 0.4, e.item.at + 0.8, 0.7, e.item.side ? 9 : 4, 1.2); }
    else if (e.type === 'leaf') { if (G.leaf++ % 3 === 1 && quiet()) say(pick(PRAISE)); }
    else if (e.type === 'blocked') { sfx.hover(); if (G.told++ % 2 === 0) { hud.card(e.item.side > 0 ? '⬅️' : '➡️', tr('עלה בדרך! לצד השני'), now, 2600); say(tr('עלה גדול בדרך! לזוז לצד השני')); } }
    else if (e.type === 'bird') { sfx.tweet(); hud.card('🐦', tr('ציפור! להתכופף'), now, 2200); say(tr('ציפור! להתכופף')); }
    else if (e.type === 'under') { sfx.cleared(); W.crew[e.who]?.smile(); }
    else if (e.type === 'slide') { sfx.slide(); W.crew[e.who]?.gasp(); W.sparks.burst(x, c.y + 1, 0.8, 12, 1.4, '#ffb08a', 1); if (quiet()) say(pick([tr('אופס, החלקה קטנה!'), tr('לא נורא, ממשיכים למעלה')])); }
    else if (e.type === 'wait') { say(tr('תחנת מנוחה! רגע, מחכים, ומטפסים ביחד')); hud.card('☁️', tr('מחכים רגע…'), now, 2600); }
    else if (e.type === 'station') { sfx.milestone(); app.pop(e.together ? '🙌' : '🚩'); for (const p of W.crew) { p.smile(2.5); W.sparks.burst(p.root.position.x, p.root.position.y + 1.2, 0.8, 16, 2.2); } say(e.together ? tr('ביחד! כל הכבוד! ממשיכים למעלה') : pick([tr('תחנה! איזה גובה!'), tr('עוד תחנה! ממשיכים')])); }
    else if (e.type === 'done') app.go('climbEnd');
  }
  function keyboard(k, dt) { // without a camera the climb goes by itself, until a key is pressed
    const q = G.keys[k], R = G.rules, c = R.climbers[k]; if (q.used) { const out = { pulls: q.pulls ?? 0, x: G.world.put[k], duck: now() < (q.duck ?? 0) }; q.pulls = 0; return out; }
    q.k = (q.k ?? 0) + dt * 1.3; let pulls = 0; if (q.k > 1) { q.k -= 1; pulls = 1; } const l = R.leaves.find((o) => o.who === k && !o.passed && !o.gone); return { pulls, x: l && l.at - c.y < 2.5 ? -l.side * 0.5 : 0, duck: !!R.bird && Math.abs(R.bird.left) < 0.4 };
  }
  const now = () => performance.now();

  const play = {
    enter() {
      const who = app.group(), motions = app.motions(), W = app.world(), d = byAges(CLIMB_AGES, who.map((i) => app.players()[i].age)); W.reset(); W.view = 'play';
      G = { who, world: W, clock: 0, hello: CLIMB.introSec, row: 0, leaf: 0, told: 0, keys: [{}, {}], tip: 0, last: 0 };
      G.crew = who.map((i, k) => ({ i, motion: motions[k], away: false, reader: new Reader(motions[k], { pull: d.pull, duck: 0.24 }) })); G.rules = W.rules = new ClimbRules(CLIMB, d, who.length);
      hud.open(who); hud.hint(''); hud.card('🌱', tr('יד אחרי יד, למעלה!'), now(), 4400); say(tr('שעועית ענקית עד לעננים! להרים יד, ולמשוך למטה. יד אחרי יד'));
    },
    tick(t, dt) {
      if (!watchCrew(app, G.crew, t, G.clock > 1.5)) return;
      const R = G.rules, W = G.world, cam = app.cameraOk(); G.clock += dt; hud.tick(t);
      const reads = G.crew.map((c) => c.reader.read()); if (G.hello > 0) { G.hello -= dt; return; }
      const on = present(G.crew), inputs = G.crew.map((c, k) => {
        if (!cam) return keyboard(k, dt); if (!on.includes(c)) return null; const m = c.motion, mid = W.pair ? (k ? 0.32 : 0.68) : 0.5;
        return { pulls: reads[k].pulls, x: m.body ? (m.body.hipX - mid) * (W.pair ? 2.2 : 2.6) : 0, duck: c.reader.moves.duck };
      });
      if (inputs.some((q) => q?.pulls)) G.last = G.clock; else if (G.clock - G.last > 7 && !R.climbers.some((c) => c.wait) && quiet()) { G.last = G.clock; hud.card('🙌', tr('יד למעלה, ולמשוך'), t, 2600); say(tr('להרים יד גבוה, ולמשוך למטה')); }
      for (const e of R.update(dt, inputs)) onEvent(e, t); if (R.done) return;
      hud.stars(R.stars); hud.time(R.progress); hud.hint(cam && G.crew.some((c) => c.motion.tooClose) ? tr('🔙 צעד אחורה') : '');
    },
    // Debug mode only: ↑ / Space = pull, ← → = to the side, ↓ = duck, Enter = near the top.
    key(e) {
      const q = G.keys[0], W = G.world, k = e.key; q.used = true; if (k === ' ' || k === 'ArrowUp') { e.preventDefault(); q.pulls = 1; } else if (k === 'ArrowLeft') W.put[0] = Math.max(-0.5, W.put[0] - 0.5); else if (k === 'ArrowRight') W.put[0] = Math.min(0.5, W.put[0] + 0.5); else if (k === 'ArrowDown') q.duck = now() + 700;
      else if (k === 'Enter') { if (G.hello > 0) G.hello = 0; else for (const c of G.rules.climbers) c.y = c.want = CLIMB.height - 4; }
    },
  };
  const end = scoreEnd(app, 'climb', () => {
    G.world.view = 'end'; sfx.fanfare();
    return { who: G.who, stars: G.rules.stars, title: tr('הגענו לעננים! 🏰'), extra: `🍓 × ${G.rules.fruit.filter((f) => f.got && f.side).length}`, say: tr('הגענו לטירה שבעננים! איזה טיפוס!') };
  });
  return {
    play, end, ...crewApi(() => G.crew),
    debugLine: () => (G ? `CLIMB   ${G.rules.t.toFixed(0)} s  bird ${G.rules.bird?.left.toFixed(1) ?? '–'}` + G.rules.climbers.map((c, k) => { const m = G.crew[k].reader.moves; return `  | ${k + 1}: ${c.y.toFixed(1)} m  x ${c.x.toFixed(2)}  pulls ${c.pulls}${c.blocked ? '  LEAF' : ''}${c.wait ? '  WAIT' : ''}${m.duck ? '  DUCK' : ''}  hands ${m.up.map((v) => v.toFixed(1)).join(' ')}`; }).join('') : ''),
  };
}
