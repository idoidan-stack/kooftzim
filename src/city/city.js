// The good giant: the flow. Planes land on a hand → a rain cloud puts out fires → giant balls → the
// train over the river → the moon goes up → fireworks. The rules are in rules.js, the picture in
// world.js. Pictures live in memory only and are erased on leaving.
import { t as tr } from '../i18n.js';
import { CITY, CITY_AGES, byAges } from '../config.js';
import { crewApi, playHud, scoreEnd, watchCrew } from '../platform/play-hud.js';
import { CityActor } from './player.js';
import { CityRules, JOBS } from './rules.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const JOB = { // icon, word, voice when it begins; what helps after a while
  planes: ['✈️', tr('יד ישרה הצידה: מסלול נחיתה'), tr('יש עיר קטנטנה בסלון! המטוסים מחפשים מסלול. להושיט יד ישרה הצידה, ולא לזוז'), tr('יד הצידה, בגובה הכתף, כמו פסל')],
  fire: ['🌧️', tr('לקחת את הענן אל העשן'), tr('שריפה בעיר! לתפוס את ענן הגשם ביד, ולהחזיק אותו מעל העשן'), tr('לגעת בענן, ולהזיז אותו מעל האש')],
  balls: ['🏖️', tr('להדוף את הכדורים!'), tr('כדורי ענק נופלים על העיר! להדוף אותם בידיים, או עם הראש'), tr('יד אל הכדור, והוא עף למעלה')],
  train: ['🚂', tr('להעביר את הרכבת, לאט'), tr('הגשר נשבר! להרים את הרכבת ביד, ולהעביר אותה לאט לצד השני'), tr('יד על הרכבת, ולאט אל התחנה. אפשר להעביר מיד ליד')],
  moon: ['🌕', tr('שתי ידיים מתחת לירח, ולמעלה'), tr('העיר רוצה לישון. להחזיק את הירח בשתי ידיים, ולהרים אותו לאט לשמיים'), tr('שתי הידיים על הירח, ולאט למעלה')],
  show: ['🎆', tr('יד למעלה: זיקוק!'), tr('העיר חוגגת לכבוד הענקים! כל יד שעולה למעלה יורה זיקוק'), ''],
};
const CHEER = { planes: [tr('כל המטוסים נחתו בשלום!')], fire: [tr('השריפות כבו! העיר ניצלה!')], balls: [tr('אף כדור לא פגע בעיר!'), tr('איזו הגנה ענקית!')], train: [tr('הרכבת הגיעה לתחנה! כל הנוסעים מנופפים')], moon: [tr('לילה טוב, עיר קטנה')], show: [tr('איזו חגיגה!')] };

export function cityScreens(app) {
  const { say, sfx } = app, hud = playHud(app), quiet = () => !app.isSpeaking(); let G = null;
  const card = (q, now, ms = 5000) => hud.card(q[0], q[1], now, ms), puppets = (dt) => (app.cameraOk() ? null : G.actors.map((a) => a.step(dt, G.world.view === 'end' ? null : G.rules).lm));
  function onEvent(e, now) {
    const W = G.world, q = JOB[e.name];
    if (e.type === 'job') { sfx.city('job'); card(q, now, 6500); say(q[2]); app.music.setLevel({ moon: 0.4, show: 1 }[e.name] ?? 0.7); }
    else if (e.type === 'help') { if (q[3]) { card(q, now); say(q[3]); } }
    else if (e.type === 'good') {
      if (e.at) W.burst(e.at, { fire: '#8fd8ff', moon: '#fff1b0' }[e.job] ?? '#ffe27a', 18, 1.7); if (e.job === 'show') return;
      if (e.job === 'balls') sfx.city('boing'); else if (e.job === 'fire') sfx.city('hiss'); else if (e.job === 'train') sfx.city('choo'); sfx.star(Math.min(7, e.n)); if (e.job === 'planes' && quiet()) say(pick([tr('נחת, נח, והמריא!'), tr('תודה, ענקים!'), tr('נחיתה מושלמת!')]));
    }
    else if (e.type === 'plane') sfx.city('plane'); else if (e.type === 'land') { sfx.city('land'); if (quiet()) say(pick([tr('ששש… לא לזוז'), tr('נחת! להחזיק ישר')])); } else if (e.type === 'miss') { sfx.city('plane'); if (quiet()) say(tr('אופס, המטוס ממשיך לסיבוב. יד ישרה, כמו פסל')); }
    else if (e.type === 'fire') sfx.city('siren'); else if (e.type === 'grab') sfx.city('grab'); else if (e.type === 'rain') sfx.city('rain');
    else if (e.type === 'bounce') { sfx.city('boing'); W.burst(e.at, '#ffffff', 10, 1.2); if (quiet()) say(pick([tr('התושבים תפסו ברשת!'), tr('הופה! הרשת הצילה')])); }
    else if (e.type === 'train') sfx.city('choo'); else if (e.type === 'lift' || e.type === 'pass') sfx.city('grab'); else if (e.type === 'wild') { sfx.city('wobble'); say(pick([tr('לאט, לאט! יש נוסעים'), tr('הנוסעים מסתחררים. לאט יותר')])); }
    else if (e.type === 'hold') { sfx.city('moon'); if (quiet()) say(tr('ועכשיו לאט, למעלה')); }
    else if (e.type === 'rocket') { W.rocket(e.at); sfx.city('rocket'); }
    else if (e.type === 'cheer') { sfx.fanfare(); app.pop(e.name === 'moon' ? '🌙' : '🎉'); for (let i = 0; i < 5; i++) W.burst({ x: (Math.random() - 0.5) * 1.3, y: 0.35 + Math.random() * 0.45 }, pick(['#ffe27a', '#ff8fc4', '#8fd8ff']), 14, 1.8); say(pick(CHEER[e.name])); }
    else if (e.type === 'done') app.go('cityEnd');
  }
  const play = {
    enter() {
      const who = app.group(), motions = app.motions(), W = app.world(), d = byAges(CITY_AGES, who.map((i) => app.players()[i].age)); W.reset(); W.view = 'play'; W.onBoom = () => sfx.city('boom');
      G = { who, world: W, clock: 0, motions, actors: who.map((_, i) => new CityActor(i, who.length)) }; G.crew = who.map((i, k) => ({ i, motion: motions[k], away: false })); G.rules = W.rules = new CityRules(CITY, d, who.length); W.puppets = puppets; hud.open(who); hud.hint('');
    },
    tick(t, dt) {
      const R = G.rules, W = G.world; if (['balls', 'train', 'moon', 'show'].includes(R.job)) app.hand.rest(); // these moves can look like the stop sign
      if (!watchCrew(app, G.crew, t, G.clock > 1.5)) return; G.clock += dt; hud.tick(t);
      const bodies = W.look(t, G.motions, puppets(dt)).slice(0, G.who.length); G.crew.forEach((c, i) => { if (c.away) bodies[i] = null; });
      for (const e of R.update(dt, bodies, W.rect)) onEvent(e, t); if (R.done) return;
      hud.stars(R.stars); hud.time(R.progress); hud.hint(app.cameraOk() && G.crew.some((c) => c.motion.tooClose) ? tr('🚶 צעד אחורה') : '');
    },
    key(e) { const R = G.rules; if (e.key === 'Enter' && !R.done) { if (R.stage === 'do') R.count = R.goal; else R.t = 99; } }, // debug mode only: the next job
  };
  const end = scoreEnd(app, 'city', () => { const W = G.world; W.view = 'end'; sfx.fanfare(); return { who: G.who, stars: G.rules.stars, title: tr('העיר הקטנה אומרת תודה!'), extra: '🏙️', say: tr('העיר הקטנה אומרת תודה לענקים הכי טובים בעולם') }; });
  return { play, end, ...crewApi(() => G.crew), debugLine: () => (G ? `CITY ${G.rules.job} ${G.rules.stage} ${G.rules.t.toFixed(1)} s  ${G.rules.count}/${G.rules.goal}  part ${G.rules.part.toFixed(2)}  job ${G.rules.step + 1}/${JOBS.length}  delay ${G.world.mirror.delay.toFixed(0)} ms` : '') };
}
