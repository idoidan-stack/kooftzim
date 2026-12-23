// The crazy mirrors: the flow. Long arms → a balloon head → a giraffe and an ant → jelly → liquid
// time. The rules are in rules.js, the bending in world.js. Pictures live in memory only (about a
// second of them, for liquid time) and are erased on leaving.
import { MIRRORS, MIRROR_AGES, byAges } from '../config.js';
import { crewApi, playHud, scoreEnd, watchCrew } from '../platform/play-hud.js';
import { MirrorActor } from './player.js';
import { MirrorRules, ROOMS } from './rules.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const ROOM = { // icon, word, voice when the mirror changes; what helps after a while
  arms: ['⭐', 'להצביע על כוכב', 'המראה הראשונה: ידיים ארוכות! להצביע על כוכב, והיד תימתח עד אליו', 'להושיט יד ישרה בדיוק לכיוון הכוכב'],
  head: ['🎈', 'לפוצץ בועות עם הראש', 'אוי, הראש מתנפח כמו בלון! זזים מצד לצד, ומפוצצים בועות עם הראש', 'לזוז הצידה, אל מתחת לבועה'],
  tall: ['🦒', 'ידיים למעלה: גבוהים!', 'מראת הג׳ירפה והנמלה! ידיים למעלה, ונמתחים. להתכופף, ומתקטנים', 'ידיים גבוה למעלה, מעל הראש'],
  jelly: ['🍮', 'לרעוד כמו ג׳לי!', 'עכשיו אנחנו ג׳לי! לרעוד עם כל הגוף, עד שהמטבעות ייפלו מהמראה', 'לנער ידיים, כתפיים, הכול!'],
  time: ['🐍', 'להתנדנד מצד לצד', 'המראה האחרונה: זמן נוזלי! להתנדנד מצד לצד, ולהפוך לנחש', 'לזוז מצד לצד, לאט ורחב'],
};
const DANCE = { snake: ['🐍', 'להתנדנד מצד לצד', 'להתנדנד מצד לצד, כמו נחש'], octopus: ['🐙', 'לנופף בידיים לצדדים', 'ועכשיו תמנון! לנופף בידיים לצדדים, למעלה ולמטה'], spiral: ['🌀', 'להסתובב במקום, לאט', 'והכי מוזר: להסתובב במקום, לאט לאט'] };
const CHEER = { arms: ['איזה ידיים!', 'אספנו את כל הכוכבים!'], head: ['פווו… הראש חזר לגודל שלו', 'איזה ראש ענק היה לנו!'], tall: ['ג׳ירפה, נמלה, ג׳ירפה, נמלה. כל הכבוד!'], jelly: ['ג׳לי מושלם! כל המטבעות נפלו'], time: ['וואו, איזה ריקוד נוזלי!'] };

export function mirrorsScreens(app) {
  const { say, sfx } = app, hud = playHud(app), quiet = () => !app.isSpeaking(); let G = null;
  const card = (q, now, ms = 5000) => hud.card(q[0], q[1], now, ms), puppets = (dt) => (app.cameraOk() ? null : G.actors.map((a) => a.step(dt, G.world.view === 'end' ? null : G.rules).lm));
  function onEvent(e, now) {
    const W = G.world, R = G.rules, q = ROOM[e.name];
    if (e.type === 'room') { sfx.mirrors('swirl'); card(q, now, 6500); say(q[2]); app.music.setLevel(e.name === 'time' ? 0.55 : 0.75); }
    else if (e.type === 'help') { if (e.name === 'time') { card(DANCE[R.dance], now); say(DANCE[R.dance][2]); } else { card(q, now); say(q[3]); } }
    else if (e.type === 'new') sfx.mirrors('new');
    else if (e.type === 'shoot') sfx.mirrors('stretch');
    else if (e.type === 'good') {
      if (e.at) W.burst(e.at, e.room === 'head' ? '#a8e4ff' : '#ffe27a', 18, 1.7); if (e.quiet) return;
      if (e.room === 'arms') sfx.star(Math.min(7, e.n)); else if (e.room === 'head') { sfx.mirrors('pop'); if (e.n % 3 === 0 && quiet()) say(pick(['הראש גדל עוד!', 'פופ!', 'עוד קצת והוא ימלא את המראה!'])); } else if (e.room === 'jelly') sfx.mirrors('coin'); else if (e.room === 'time') { sfx.cleared(); app.pop('✨'); }
    }
    else if (e.type === 'turn') { const up = e.kind === 'apple'; card(up ? ['🦒', 'ידיים למעלה: גבוהים!'] : ['🐜', 'להתכופף! ברווזים!'], now, 3600); if (!up) sfx.mirrors('quack'); if (quiet() || !up) say(up ? pick(['ידיים למעלה, אל התות!', 'להימתח גבוה!']) : pick(['ברווזים! להתכופף!', 'למטה, למטה!'])); }
    else if (e.type === 'bite') { const b = W.bodies[e.who]; sfx.guest('munch'); if (b) W.burst({ x: b.neck.x, y: Math.min(W.rect.y1 - 0.12, b.top.y * 1.3) }, '#ff6f7f', 18, 1.6); }
    else if (e.type === 'under') sfx.mirrors('squash');
    else if (e.type === 'bonk') { W.hit = W.t; sfx.mirrors('quack'); const b = W.bodies[e.who]; if (b) W.burst(b.top, '#ffffff', 18, 1.4); say(pick(['אופס! קווק!', 'הברווז אומר סליחה'])); }
    else if (e.type === 'dance') { sfx.mirrors('swirl'); card(DANCE[e.name], now); say(DANCE[e.name][2]); }
    else if (e.type === 'cheer') { sfx.mirrors(e.name === 'head' ? 'deflate' : 'fall'); sfx.fanfare(); app.pop('🎉'); for (let i = 0; i < 5; i++) W.burst({ x: (Math.random() - 0.5) * 1.3, y: 0.4 + Math.random() * 0.45 }, pick(['#ffe27a', '#ff8fc4', '#8fd8ff']), 14, 1.8); say(pick(CHEER[e.name])); }
    else if (e.type === 'done') app.go('mirrorsEnd');
  }
  const play = {
    enter() {
      const who = app.group(), motions = app.motions(), W = app.world(), d = byAges(MIRROR_AGES, who.map((i) => app.players()[i].age)); for (const p of W.people) p.root.scale.setScalar(1); W.reset(); W.view = 'play';
      G = { who, world: W, clock: 0, wob: 0, motions, actors: who.map((_, i) => new MirrorActor(i, who.length)) }; G.crew = who.map((i, k) => ({ i, motion: motions[k], away: false })); G.rules = W.rules = new MirrorRules(MIRRORS, d, who.length); W.puppets = puppets; hud.open(who); hud.hint('');
    },
    tick(t, dt) {
      const R = G.rules, W = G.world; if (['jelly', 'time', 'head'].includes(R.room)) app.hand.rest(); // wild moves can look like the stop sign
      if (!watchCrew(app, G.crew, t, G.clock > 1.5)) return; G.clock += dt; hud.tick(t);
      const bodies = W.look(t, G.motions, puppets(dt)).slice(0, G.who.length); G.crew.forEach((c, i) => { if (c.away) bodies[i] = null; });
      for (const e of R.update(dt, bodies, W.rect)) onEvent(e, t); if (R.done) return;
      if (R.room === 'jelly' && R.stage === 'do' && R.shaking && G.clock > G.wob) { G.wob = G.clock + 0.34; sfx.mirrors('wobble'); }
      hud.stars(R.stars); hud.time(R.progress); hud.hint(app.cameraOk() && G.crew.some((c) => c.motion.tooClose) ? '🚶 צעד אחורה' : '');
    },
    key(e) { const R = G.rules; if (e.key === 'Enter' && !R.done) { if (R.stage === 'do') R.count = R.goal; else R.t = 99; } }, // debug mode only: the next mirror
  };
  const end = scoreEnd(app, 'mirrors', () => { const W = G.world; W.view = 'end'; sfx.fanfare(); return { who: G.who, stars: G.rules.stars, title: 'המראות צוחקות איתנו! 😂', extra: '🎈', say: 'איזה צחוקים! כל חמש המראות נרגעו. כמעט' }; });
  return { play, end, ...crewApi(() => G.crew), debugLine: () => (G ? `MIRRORS ${G.rules.room} ${G.rules.stage} ${G.rules.t.toFixed(1)} s  ${G.rules.count}/${G.rules.goal}  part ${G.rules.part.toFixed(2)}  room ${G.rules.step + 1}/${ROOMS.length}  delay ${G.world.mirror.delay.toFixed(0)} ms` + G.rules.lanes.map((q, k) => `  | ${k + 1}: energy ${q.energy.toFixed(1)} tall ${q.tall.toFixed(2)} head ${q.head.toFixed(2)}`).join('') : '') };
}
