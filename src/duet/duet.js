// "Me and me": the flow. Omi opens the curtain → each player records a short dance → the dance
// comes back as a glowing echo of their own character → dancing together with it (or with the
// other player's) → four magic tricks → the whole band, one after the other. Nothing is failed.
// The recordings are body points only (no picture), and are forgotten when the game ends.
import { t as tr } from '../i18n.js';
import { DUET, DUET_AGES, byAges } from '../config.js';
import { present } from '../platform/crew.js';
import { crewApi, playHud, scoreEnd, watchCrew } from '../platform/play-hud.js';
import { dance } from './dance.js';
import { DuetRules } from './rules.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const MAGIC = { // picture, word, voice, music pace
  slow: ['🐢', tr('לאט לאט'), tr('קסם! הכול הולך לאט לאט. רוקדים לאט, כמו ההד'), 0],
  back: ['⏪', tr('הפוך!'), tr('קסם! הריקוד הולך אחורה! מי מצליח לרקוד הפוך?'), 0.45],
  fast: ['🐇', tr('מהר מהר!'), tr('קסם! מהר מהר מהר!'), 1],
  giant: ['🌟', tr('ענק!'), tr('קסם! ההד נהיה ענק! לרקוד איתו'), 0.45],
};
const SYNC = [tr('ביחד!'), tr('בדיוק אותו דבר!'), tr('כמו במראה!'), tr('איזה דואט!')];

export function duetScreens(app) {
  const { say, sfx } = app, hud = playHud(app), quiet = () => !app.isSpeaking();
  let G = null;

  function onEvent(e, now) {
    const W = G.world, R = G.rules, two = G.who.length > 1, name = e.who != null ? app.playerName(G.who[e.who]) : '';
    if (e.type === 'phase') {
      app.music.setLevel(e.name === 'record' ? 0.75 : e.name === 'ready' ? 0.25 : e.name === 'reveal' ? 0.3 : 0.6); G.pace = 0.45;
      if (e.name === 'ready') { hud.card('🎬', two ? tr`התור של ${name}` : tr('מתכוננים להקליט'), now, 3200); say(two ? (e.who ? tr('ועכשיו הריקוד השני. מוכנים?') : tr('הריקוד הראשון. מוכנים? כל אחד בתורו')) : pick([tr('מוכנים? עוד רגע מקליטים ריקוד. רוקדים איך שרוצים!'), tr('מתכוננים! רוקדים איך שבא, וגדול')])); }
      else if (e.name === 'record') { sfx.duet('rec'); hud.card('🔴', tr('רוקדים!'), now, 2400); }
      else if (e.name === 'reveal') { sfx.duet('appear'); hud.card('✨', tr('הנה הריקוד!'), now, 3200); say(pick([tr('וואו! מי זה שם על הבמה? זה הריקוד שלנו!'), tr('תראו מי הגיע! זה הריקוד שהקלטנו!')])); }
      else if (e.name === 'duet') { hud.card('👯', two ? tr('כל אחד רוקד את הריקוד של השני') : tr('רוקדים ביחד עם ההד'), now, 4200); say(two ? tr('ועכשיו מתחלפים! כל אחד רוקד את הריקוד של השני. לרקוד בדיוק כמוהו') : tr('עכשיו דואט! רוקדים עם עצמנו, בדיוק אותו ריקוד')); }
      else if (e.name === 'magic') { const [icon, word, line, pace] = MAGIC[e.magic]; sfx.duet(e.magic); hud.card(icon, word, now, 3600); say(line); G.pace = pace; W.burst(0, 2, -1, '#c086ff', 26); }
      else if (e.name === 'band') { sfx.fanfare(); hud.card('🎉', tr('הלהקה!'), now, 3600); say(two ? tr('וגמר גדול! כל הלהקה על הבמה') : tr('וגמר גדול! להקה שלמה של... אנחנו!')); app.music.setLevel(0.9); G.confetti = [0, 1, 2].map((j) => R.t + j * DUET.canonSec); }
      else if (e.name === 'bow') { sfx.crowd(); W.cheer(); hud.card('🙇', tr('קידה לקהל!'), now, 3000); say(tr('קידה לקהל!')); }
    }
    else if (e.type === 'count') sfx.tick();
    else if (e.type === 'star') sfx.star(R.stars);
    else if (e.type === 'sync') { sfx.duet('sync'); W.crew[e.who]?.smile(); const p = W.crew[e.who]?.root.position; if (p) W.burst(p.x, 1.6, p.z + 0.2, '#ffe27a', 12); if (quiet() && now - G.saidAt > 5000) { G.saidAt = now; say(pick(SYNC)); } }
    else if (e.type === 'empty') say(tr('לא ראיתי אף אחד רוקד. עוד פעם! לעמוד קצת יותר רחוק, שכל הגוף ייראה'));
    else if (e.type === 'demo') say(tr('לא נורא! אומי ירקוד הפעם במקום. ממשיכים'));
    else if (e.type === 'done') app.go('duetEnd');
  }
  // reveal ends: the friends below clap
  function cheers(now) {
    const R = G.rules; if (R.phase === 'reveal' && R.t > R.dur() - 1.6 && !G.clapped) { G.clapped = true; G.world.cheer(); sfx.crowd(); }
    if (R.phase !== 'reveal') G.clapped = false;
    if (G.confetti) for (let j = 0; j < G.confetti.length; j++) if (G.confetti[j] != null && R.t >= G.confetti[j]) { G.confetti[j] = null; G.world.confetti(); sfx.cleared(); }
  }

  const play = {
    enter() {
      const who = app.group(), motions = app.motions(), W = app.world(), d = byAges(DUET_AGES, who.map((i) => app.players()[i].age));
      W.reset(); W.view = 'play';
      G = { who, world: W, d, clock: 0, saidAt: 0, pace: 0.45, clapped: false, confetti: null };
      G.crew = who.map((i, k) => ({ i, motion: motions[k], away: false }));
      G.rules = W.rules = new DuetRules(DUET, d, who.length);
      hud.open(who); hud.hint(''); hud.card('🎭', tr('אני ואני'), performance.now(), 5000); app.music.setLevel(0.5);
      say(who.length > 1 ? tr('ברוכים הבאים לבמה! כל אחד יקליט ריקוד קטן, ואז יקרה משהו מיוחד') : tr('ברוכים הבאים לבמה! קודם מקליטים ריקוד קטן, ואז נפגוש מישהו מאוד מיוחד'));
    },
    tick(t, dt) {
      const R = G.rules, W = G.world, dancing = ['record', 'duet', 'magic', 'band'].includes(R.phase); if (dancing) app.hand.rest(); // dancing arms may cross, and that is not "stop"
      if (!watchCrew(app, G.crew, t, G.clock > 1.5)) return;
      const cam = app.cameraOk(), on = present(G.crew); G.clock += dt; hud.tick(t);
      // what the camera sees; without a camera the characters dance by themselves
      const inputs = G.crew.map((c, k) => (cam ? (on.includes(c) && c.motion.body ? { lm: c.motion.lm, world: c.motion.world } : null) : dance(G.clock, k)));
      for (const e of R.update(dt, inputs)) onEvent(e, t); if (R.done) return;
      cheers(t); app.music.setPace(G.pace);
      hud.stars(R.stars); hud.time(R.progress); hud.hint(R.phase === 'record' ? `🔴 ${Math.max(1, Math.ceil(R.dur() - R.t))}` : cam && G.crew.some((c) => c.motion.tooClose) ? tr('👣 צעד אחורה') : '');
    },
    // Debug mode only: Enter = the next part.
    key(e) { if (e.key === 'Enter') { const R = G.rules; R.t = R.dur(); } },
  };
  const end = scoreEnd(app, 'duet', () => {
    const R = G.rules, W = G.world, k = Math.round(R.together * 100); W.view = 'end'; W.cheer(); W.confetti(); sfx.fanfare();
    return { who: G.who, stars: R.stars, title: G.who.length > 1 ? tr('איזו להקה! 🎭') : tr('איזה דואט! 🎭'), extra: `👯 ${k}%`, say: tr('איזו הופעה! הקהל לא מפסיק למחוא כפיים. ביי ביי, הד!') };
  });
  return { play, end, ...crewApi(() => G.crew), debugLine: () => (G ? `DUET   ${G.rules.phase} ${G.rules.magic ?? ''} ${G.rules.who ?? ''} ${G.rules.t.toFixed(1)} s  stars ${G.rules.stars}  together ${(G.rules.together * 100).toFixed(0)}%  seen ${G.rules.recs.map((r) => (r ? r.seen.toFixed(2) : '-')).join(' ')}` : '') };
}
