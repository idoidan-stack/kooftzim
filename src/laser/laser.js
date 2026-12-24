// Laser thieves: the flow. A museum at night, the diamond hidden behind beams → walls of beams come
// down the hall, and the players jump, duck and step to pass them → a safe that opens with a
// secret pose → the next room → the diamond. Touching a beam costs two seconds, nothing more.
import { keyOf } from '../storage.js';
import { t as tr } from '../i18n.js';
import { LASER, LASER_AGES, byAges } from '../config.js';
import { present } from '../platform/crew.js';
import { crewApi, playHud, scoreEnd, watchCrew } from '../platform/play-hud.js';
import { BodyFrame, LaserRules, POSE_ICON } from './rules.js';

const pick = (a) => a[(Math.random() * a.length) | 0], BEST = 'omiland.laserBest';
const TEACH = { // picture, word, voice
  low: ['⬆️', tr('קופצים מעל הקרן'), tr('קרן נמוכה! קופצים מעליה')],
  high: ['⬇️', tr('מתכופפים מתחת לקרן'), tr('קרן גבוהה! מתכופפים מתחתיה')],
  side: ['↔️', tr('צעד גדול לצד הפתוח'), tr('חצי קיר! צעד גדול לצד הפתוח')],
  pole: ['↔️', tr('צעד גדול הצידה'), tr('קרן באמצע! צעד גדול הצידה')],
  sweep: ['↕️', tr('למעלה או למטה?'), tr('הקרן הזאת זזה! מסתכלים איפה היא כשהיא מגיעה: קופצים או מתכופפים')],
  lowSide: ['⬆️', tr('צעד הצידה, וקפיצה'), tr('שתיים ביחד! צעד הצידה, וגם קפיצה')],
  highPole: ['⬇️', tr('צעד הצידה, והתכופפות'), tr('שתיים ביחד! צעד הצידה, וגם להתכופף')],
};
const POSE = { handsUp: tr('שתי ידיים למעלה!'), tee: tr('ידיים לצדדים, כמו מטוס!'), star: tr('כוכב! ידיים ורגליים לצדדים'), oneHandUp: tr('יד אחת למעלה!') };
const NICE = [tr('יפה!'), tr('אף קרן לא נגעה!'), tr('כמו נינג׳ה!'), tr('בדיוק!'), tr('עברנו!')];
const clockOf = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const bests = () => { try { return JSON.parse(localStorage.getItem(BEST)) ?? {}; } catch { return {}; } };

export function laserScreens(app) {
  const { say, sfx } = app, hud = playHud(app), quiet = () => !app.isSpeaking();
  let G = null;

  function onEvent(e, now) {
    const W = G.world, R = G.rules, two = G.who.length > 1;
    if (e.type === 'room') { sfx.go(); app.music.setLevel(0.55); app.music.setPace(0.3 + 0.15 * e.room); hud.card('🚪', tr`חדר ${e.room + 1} מתוך ${R.rooms}`, now, 2200); if (e.room) say(pick([tr('חדר חדש! זהירות, קרניים'), tr('ממשיכים פנימה. בשקט בשקט')])); }
    else if (e.type === 'coming') { sfx.laser('hum'); if (e.teach) { const [icon, word, line] = TEACH[e.wall.kind]; hud.card(icon, word, now, 3400); say(line); } }
    else if (e.type === 'pass') { sfx.laser('pass'); W.crew[e.who]?.smile(); W.pass(e.wall, e.who); if (quiet() && Math.random() < 0.3) say(pick(NICE)); }
    else if (e.type === 'touch') { sfx.laser('zap'); W.crew[e.who]?.gasp(); W.zap(e.who); hud.card('⏱️', `+${LASER.penalty}`, now, 1100); if (quiet() && now - G.saidAt > 6000) { G.saidAt = now; say(pick([tr('נגיעה קטנה. לא נורא, ממשיכים'), tr('אופס, נגיעה. הבאה תעבור')])); } }
    else if (e.type === 'vault') { sfx.laser('safe'); app.music.setLevel(0.3); hud.card(POSE_ICON[e.pose], tr('תנוחה סודית פותחת'), now, 4500); say(tr`כספת! הסיסמה היא תנוחה: ${POSE[e.pose]}${two ? tr(' שניכם ביחד') : ''}`); }
    else if (e.type === 'help') say(tr('כמעט! עוד קצת, כמו הדמות הזוהרת'));
    else if (e.type === 'open') { sfx.laser('safe'); sfx.cleared(); W.burst(0, 1.4, -5, '#ffe27a', 30); hud.card('🔓', tr('הכספת נפתחה!'), now, 2200); say(e.helped ? tr('הכספת נפתחה! ממשיכים') : pick([tr('הכספת נפתחה!'), tr('קליק! פתחנו!')])); }
    else if (e.type === 'diamond') { for (const p of W.crew) p.smile(3); sfx.laser('gem'); sfx.fanfare(); app.music.setLevel(0.8); hud.card('💎', tr('היהלום!'), now, 4000); say(tr('היהלום! מצאנו אותו! עכשיו הוא חוזר למקום שלו')); for (let k = 0; k < 4; k++) setTimeout(() => G && W.burst(-1.5 + Math.random(), 1.8, -2.4, ['#9ff3ff', '#ffe27a', '#ff9fd0', '#ffffff'][k], 24), k * 300); }
    else if (e.type === 'done') app.go('laserEnd');
  }

  const play = {
    enter() {
      const who = app.group(), motions = app.motions(), W = app.world(), d = byAges(LASER_AGES, who.map((i) => app.players()[i].age)), two = who.length > 1;
      W.reset(); W.view = 'play';
      G = { who, world: W, d, clock: 0, saidAt: 0, feetSaid: 0 };
      G.crew = who.map((i, k) => ({ i, motion: motions[k], away: false, frame: new BodyFrame(), mid: two ? (k ? 0.68 : 0.32) : 0.5 })); // mid: in the camera picture (not mirrored)
      G.rules = W.rules = new LaserRules(LASER, d, who.length);
      hud.open(who); hud.hint(''); hud.card('🔦', tr('שודדי הלייזר'), performance.now(), 5000); app.music.setLevel(0.4);
      say(tr('ברוכים הבאים למוזיאון, בלילה! מישהו החביא את היהלום מאחורי קרני לייזר. עוברים בלי לגעת בקרניים, ומחזירים אותו. עומדים כך שכל הגוף נראה, גם הרגליים'));
    },
    tick(t, dt) {
      const R = G.rules, W = G.world;
      if (!watchCrew(app, G.crew, t, G.clock > 1.5)) return;
      const cam = app.cameraOk(), on = present(G.crew), intro = R.phase === 'intro'; G.clock += dt; hud.tick(t);
      const inputs = G.crew.map((c) => {
        const m = c.motion; if (!cam || !on.includes(c) || !m.body) return null;
        if (intro) c.mid += (1 - m.body.hipX - c.mid) * Math.min(1, dt * 2); // where this player stands is the middle of their lane
        return { body: c.frame.read(m.lm, m.aspect, c.mid, dt, intro), lm: m.lm, world: m.world };
      });
      W.frames = inputs.map((q) => q?.body ?? null);
      // without a camera nobody is there: the walls pass, and the safes open by themselves
      for (const e of R.update(dt, cam ? inputs : inputs.map(() => null))) onEvent(e, t); if (R.done) return;
      const noFeet = cam && inputs.some((q) => q?.body && !q.body.feet);
      if (noFeet && quiet() && t - G.feetSaid > 15000) { G.feetSaid = t; say(tr('אני לא רואה את הרגליים. עוד צעד אחורה')); }
      hud.stars(R.stars); hud.time(R.progress);
      hud.hint(cam && G.crew.some((c) => c.motion.tooClose) ? tr('👣 צעד אחורה') : noFeet ? tr('👣 להתרחק, שהרגליים ייראו') : R.phase === 'intro' ? '' : `⏱️ ${clockOf(R.time)}`);
    },
    // Debug mode only: Enter = the next part.
    key(e) { if (e.key === 'Enter') { const R = G.rules; if (R.phase === 'room') for (const w of R.walls) w.at = Math.min(w.at, R.t); else R.t = 99; } },
  };
  const end = scoreEnd(app, 'laser', () => {
    const R = G.rules, W = G.world, sec = Math.round(R.time), names = G.who.map((i) => keyOf(app.playerName(i))), b = bests(), record = names.some((n) => !b[n] || sec < b[n]);
    if (!G.saved) { G.saved = true; for (const n of names) if (!b[n] || sec < b[n]) b[n] = sec; try { localStorage.setItem(BEST, JSON.stringify(b)); } catch { /* ignore */ } }
    W.view = 'end'; sfx.fanfare();
    return { who: G.who, stars: R.stars, title: record ? tr('שיא חדש! 💎') : tr('היהלום חזר! 💎'), extra: `⏱️ ${clockOf(sec)}`, say: record ? tr`היהלום חזר למקום, ויש שיא חדש: ${sec} שניות! ובהילוך איטי: המעבר הכי יפה` : tr('היהלום חזר למקום! ובהילוך איטי: המעבר הכי יפה') };
  });
  return { play, end, ...crewApi(() => G.crew), debugLine: () => (G ? `LASER   ${G.rules.phase} ${G.rules.room} ${G.rules.t.toFixed(1)} s  stars ${G.rules.stars}  passed ${G.rules.passed}  touched ${G.rules.touched}  time ${G.rules.time.toFixed(0)}` : '') };
}
