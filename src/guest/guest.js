// A guest in the living room: the flow of Poof's visit. An egg lands on a hand and hatches → he
// walks up the arm → eats → is petted → hides → does tricks → is rocked to sleep, and leaves a
// present. The rules are in rules.js, the live picture in world.js and mirror.js. Only the number of
// visits is remembered: what he wears next time. No picture is ever kept.
import { GUEST, GUEST_AGES, byAges } from '../config.js';
import { crewApi, playHud, scoreEnd, watchCrew } from '../platform/play-hud.js';
import { addTotal, loadTotal } from '../storage.js';
import { Actor } from './actor.js';
import { COLORS, THINGS } from './poof.js';
import { GuestRules } from './rules.js';

const pick = (a) => a[(Math.random() * a.length) | 0], MET = 'poof-met', WEAR = { '': 'צבע חדש', party: 'כובע מסיבה', bow: 'עניבת פרפר', scarf: 'צעיף חם', crown: 'כתר זהב' };
const TELL = { // icon, word, voice, and what helps after a while
  arrive: ['🥚', 'משהו מגיע…', 'ששש. משהו נכנס לסלון. ביצה זוהרת!'],
  egg: ['🤲', 'להושיט יד לביצה', 'להושיט יד הצידה, שהביצה תנחת עליה. ואז לחמם אותה עם היד השנייה', 'היד השנייה קרוב לביצה, שיהיה לה חם'],
  walk: ['💪', 'יד ישרה הצידה, הוא מטפס', 'הוא רוצה לטפס עד הראש! להחזיק את היד ישרה הצידה, שלא יחליק', 'להרים קצת את היד, שהדרך תהיה ישרה'],
  food: ['🍓', 'לתפוס פרי ולהביא לפוף', 'פוף רעב! לתפוס פרי באוויר, ולהביא לו לפה', 'לגעת בפרי עם היד, ואז להביא אותו לפוף'],
  pass: ['🤝', 'להושיט יד, הוא עובר', 'פוף רוצה לבקר גם אצל השני! להושיט לו יד', 'להושיט יד אל פוף'],
  pet: ['🫳', 'ללטף אותו לאט לאט', 'עכשיו ללטף אותו, לאט לאט. תנועה חדה מבהילה אותו', 'להניח עליו יד, ולהזיז אותה לאט'],
  hide: ['🙈', 'איפה פוף? לגעת בו', 'פוף משחק מחבואים! הוא מתחבא מאחורינו. כשהוא מציץ, לגעת בו', 'להסתכל טוב בראי. הוא מציץ מאחורי הגב'],
  trick: ['🙌', 'שתי ידיים למעלה: סלטה!', 'פוף יודע לעשות סלטה באוויר! להרים שתי ידיים למעלה', 'שתי ידיים גבוה מעל הראש'],
  sleep: ['🤲', 'שתי ידיים יחד, ולנדנד לאט', 'פוף עייף. לשים שתי ידיים קרוב זו לזו, מול הבטן, ולנדנד אותו לאט', 'שתי ידיים קרובות, כמו ערסל קטן'],
};
TELL.pet[0] = '🤚';
const SAY = { eat: ['ממ, טעים!', 'נם נם!', 'עוד! עוד!', 'הוא אוהב את זה!'], found: ['מצאנו אותו!', 'הנה הוא!', 'קוקו! נתפס'], landed: ['איזו סלטה!', 'וואו! ונחיתה על הראש', 'אלוף!'], fright: ['אופס, הוא נבהל. לאט לאט, הוא כבר חוזר', 'זה היה מהר מדי בשבילו. רגע, והוא חוזר'], woke: ['ששש, לאט יותר'], slip: ['אוי, הוא מחליק! ליישר את היד'], dodge: ['הפרי ברח! עוד פעם'] };

export function guestScreens(app) {
  const { say, sfx } = app, hud = playHud(app), soft = (text) => say(text, { rate: 0.94 }); let G = null;
  const tell = (name, now, help = false) => { const q = TELL[name]; if (!q) return; hud.card(q[0], q[1], now, help ? 5000 : 5500); soft(help && q[3] ? q[3] : q[2]); };
  const puppets = (dt) => (app.cameraOk() ? null : G.actors.map((a) => a.step(dt, G.world.view === 'end' ? null : G.rules).lm));
  const dress = (n) => [Math.floor(n / THINGS.length) % COLORS.length, n % THINGS.length];

  function onEvent(e, now) {
    const W = G.world, R = G.rules, p = R.pos, joy = () => { W.joyT = W.t; };
    if (e.type === 'phase') { G.told = null; app.music.setLevel(e.name === 'sleep' ? 0.18 : e.name === 'gift' ? 0.3 : e.name === 'pet' ? 0.3 : 0.5); if (e.name === 'gift') G.told = 'gift'; }
    else if (e.type === 'help') tell(e.name, now, true);
    else if (e.type === 'land') { sfx.guest('land'); W.bumpT = W.t; }
    else if (e.type === 'crack') { W.crack++; W.bumpT = W.t; sfx.guest('crack'); W.burst(p, '#fff3dc', 8, 0.8); }
    else if (e.type === 'hatch') { W.was = true; joy(); sfx.guest('hatch'); W.burst(p, '#ffe27a', 34, 2.4); W.burst(p, '#c9a8ff', 20, 1.8); app.pop('✨'); hud.card('💜', G.visits ? 'פוף חזר לבקר!' : 'שלום, אני פוף!', now, 3400); soft(G.visits ? `זה פוף! הוא זוכר אותנו${G.wears ? `, ותראו: יש לו ${G.wears}` : ''}` : 'שלום! זה פוף, והוא בא להתארח אצלנו בסלון'); }
    else if (e.type === 'top') { joy(); sfx.guest('giggle'); hud.card('👑', 'הגיע עד הראש!', now, 2600); soft('הגיע! הוא יושב לנו על הראש'); }
    else if (e.type === 'slip') { sfx.guest('slip'); soft(pick(SAY.slip)); }
    else if (e.type === 'fruit') sfx.guest('pop');
    else if (e.type === 'dodge') { sfx.guest('slip'); soft(pick(SAY.dodge)); }
    else if (e.type === 'catch') { sfx.guest('pop'); W.burst(R.fruit ?? p, '#fff2a8', 10, 1); }
    else if (e.type === 'eat') { W.eatT = W.t; sfx.guest('munch'); W.burst(p, '#ff8fa8', 14, 1.2); if (Math.random() < 0.7) soft(pick(SAY.eat)); }
    else if (e.type === 'fright') { sfx.guest('eek'); soft(pick(SAY.fright)); }
    else if (e.type === 'back') sfx.guest('chirp');
    else if (e.type === 'love') { G.colour = (G.colour + 1) % COLORS.length; W.poof.look(G.colour, G.thing); W.love(); joy(); sfx.guest('hatch'); W.burst(p, COLORS[G.colour][0], 34, 2); app.pop('❤️'); hud.card('💖', 'הוא מאושר, והחליף צבע!', now, 2800); soft('איזה ליטוף! הוא כל כך מאושר, שהחליף צבע'); }
    else if (e.type === 'hide') sfx.guest('chirp');
    else if (e.type === 'found') { joy(); sfx.guest('giggle'); W.burst(p, '#ffe27a', 18, 1.6); soft(pick(SAY.found)); }
    else if (e.type === 'loop') sfx.guest('whee');
    else if (e.type === 'landed') { joy(); sfx.guest('giggle'); W.burst(p, COLORS[G.colour][1], 20, 1.8); soft(pick(SAY.landed)); }
    else if (e.type === 'passed') { sfx.guest('whee'); soft(`${app.playerName(G.who[R.host])}, פוף אצלך!`); }
    else if (e.type === 'woke') { sfx.guest('chirp'); soft(pick(SAY.woke)); }
    else if (e.type === 'asleep') { sfx.guest('lull'); W.love(); hud.card('🎁', 'לילה טוב, פוף', now, 6000); soft(`ששש. הוא נרדם. והוא השאיר לנו מתנה: בפעם הבאה הוא יבוא עם ${G.next}`); }
    else if (e.type === 'done') app.go('guestEnd');
  }

  const play = {
    enter() {
      const who = app.group(), motions = app.motions(), W = app.world(), d = byAges(GUEST_AGES, who.map((i) => app.players()[i].age)), visits = Math.min(...who.map((i) => loadTotal(MET, app.playerName(i)))), [colour, thing] = dress(visits); W.reset(); W.view = 'play';
      const name = WEAR[THINGS[thing]]; G = { who, world: W, d, visits, colour, thing, wears: visits ? name : '', next: WEAR[THINGS[dress(visits + 1)[1]]], clock: 0, told: null, purr: 0, actors: who.map((_, i) => new Actor(i, who.length)) };
      G.crew = who.map((i, k) => ({ i, motion: motions[k], away: false })); G.rules = W.rules = new GuestRules(GUEST, d, who.length); W.puppets = puppets; W.poof.look(colour, thing); hud.open(who); hud.hint('');
    },
    tick(t, dt) {
      const R = G.rules, W = G.world; if (['egg', 'pet', 'sleep'].includes(R.phase)) app.hand.rest(); // two hands together look like the stop sign
      if (!watchCrew(app, G.crew, t, G.clock > 1.5)) return; G.clock += dt; hud.tick(t); G.motions ??= app.motions();
      const bodies = W.look(t, G.motions, puppets(dt)).slice(0, G.who.length); G.crew.forEach((c, i) => { if (c.away) bodies[i] = null; });
      for (const e of R.update(dt, bodies, W.rect)) onEvent(e, t); if (R.done) return;
      if (G.told !== R.phase && R.gap <= 0 && (!app.isSpeaking() || R.t > 2)) { G.told = R.phase; tell(R.phase, t); }
      if ((R.petting || R.rocking) && G.clock > G.purr) { G.purr = G.clock + (R.petting ? 0.8 : 1.7); sfx.guest(R.petting ? 'purr' : 'lull'); }
      hud.stars(R.stars); hud.time(R.progress); hud.hint(app.cameraOk() && G.crew.some((c) => c.motion.tooClose) ? '🚶 צעד אחורה' : '');
    },
    // Debug mode only: Enter = the next part of the visit.
    key(e) { if (e.key === 'Enter' && !G.rules.done) { if (G.rules.phase === 'egg') G.world.was = true; G.rules._next(); } },
  };
  const end = scoreEnd(app, 'guest', () => {
    const W = G.world; W.view = 'end'; W.was = true; W.joyT = W.t; W.love(); sfx.fanfare(); if (!G.saved) { G.saved = true; addTotal(MET, G.who.map(app.playerName), 1); }
    return { who: G.who, stars: G.rules.stars, title: 'פוף נהנה אצלנו! 💜', extra: '🎁', say: `איזה ביקור! בפעם הבאה פוף יבוא עם ${G.next}` };
  });
  return { play, end, ...crewApi(() => G.crew), debugLine: () => (G ? `GUEST ${G.rules.phase} ${G.rules.t.toFixed(1)} s  part ${(G.rules.part * 100).toFixed(0)}%  seat ${G.rules.seat.on}  host ${G.rules.host + 1}  delay ${G.world.mirror.delay.toFixed(0)} ms  hands ${G.rules.speed.map((s) => s.map((v) => v.toFixed(1)).join('/')).join('  ')}` : '') };
}
