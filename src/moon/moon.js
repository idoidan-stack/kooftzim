// Moon Guards' flow: hello → dream bubbles → meteors → storm clouds → good night.
// The rules are in rules.js and the picture in world.js.
import { t as tr } from '../i18n.js';
import { MOON, MOON_AGES, byAges } from '../config.js';
import { present } from '../platform/crew.js';
import { crewApi, playHud, scoreEnd, watchCrew } from '../platform/play-hud.js';
import { MoonRules } from './rules.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const STAGES = [
  { icon: '🔵', word: tr('בועות חלום'), say: tr('בועות חלום! נגיעה בידיים, והן מתפוצצות') },
  { icon: '☄️', word: tr('מטאורים'), say: tr('מטאורים! לעצור אותם עם הגוף, איפה שהעיגול') },
  { icon: '⚔️', word: tr('חרב אור'), say: tr('ענני סערה! הידיים הן חרב אור. לחתוך בתנועה גדולה') },
];
const PRAISE = [tr('איזה יופי!'), tr('מצוין!'), tr('וואו!'), tr('נהדר!'), tr('איזו שמירה!')];

export function moonScreens(app) {
  const { say, sfx } = app, hud = playHud(app);
  let G = null;

  function onEvent(e, now) {
    const W = G.world, R = G.rules;
    if (e.type === 'stage') { const s = STAGES[e.stage]; hud.card(s.icon, s.word, now, MOON.introSec * 1000 - 300); sfx.go(); say(s.say); G.row = 0; }
    else if (e.type === 'new') { if (e.item.kind === 'meteor') { sfx.fall(e.item.flight, e.item.big); if (e.item.big && !app.isSpeaking()) say(e.item.team ? tr('מטאור ענק! יד של כל אחד, ביחד!') : tr('מטאור ענק! שתי ידיים!')); } }
    else if (e.type === 'hit') {
      const o = e.item; W.burst(o.x, o.y, o.big ? 34 : o.kind === 'bubble' ? 9 : 14, o.big ? 2.8 : 1.7); G.row++;
      if (o.kind === 'bubble') sfx.bubble(G.row); else if (o.kind === 'storm') sfx.slash(); else sfx.boing(o.big);
      if (o.big) app.pop('🌟');
      if (o.big || G.row % 5 === 0) for (const p of W.crew) p.smile();
      if (G.row % 9 === 0 && !app.isSpeaking()) say(pick(PRAISE), { interrupt: false });
    }
    else if (e.type === 'grumpy') { W.wake(); sfx.yawn(); G.row = 0; if (!app.isSpeaking()) say(tr('ששש, הענן הזה ישן')); }
    else if (e.type === 'through') { W.wake(); sfx.yawn(); G.row = 0; if (!app.isSpeaking() && now - G.yawnSaid > 12000) { G.yawnSaid = now; say(pick([tr('הירח מפהק. לא נורא!'), tr('אופס! הירח התעורר לרגע')])); } }
    else if (e.type === 'done') app.go('moonEnd');
  }

  const play = {
    enter() {
      const who = app.group(), motions = app.motions(), W = app.world(); W.reset(); W.view = 'play';
      G = { who, world: W, crew: who.map((i, k) => ({ i, motion: motions[k], away: false })), clock: 0, hello: 4.5, row: 0, yawnSaid: -1e9, hit: false, autoAt: 0 };
      G.rules = new MoonRules(MOON, byAges(MOON_AGES, who.map((i) => app.players()[i].age)), W.homes());
      hud.open(who); hud.hint(''); hud.card('🌙', tr('ששש… הירח ישן'), performance.now(), 4200);
      say(tr('הירח ישן. הלילה, השמירה עליו היא שלנו'));
    },
    tick(now, dt) {
      if (!watchCrew(app, G.crew, now, G.clock > 1.5)) return;
      const R = G.rules, W = G.world, cam = app.cameraOk(); G.clock += dt; hud.tick(now);
      if (G.hello > 0) { G.hello -= dt; return; }
      const on = present(G.crew), bodies = G.crew.map((c, k) => (on.includes(c) ? W.bodies[k] : null));
      if (!cam && now - G.autoAt > 900) { G.autoAt = now; G.hit = true; } // without a camera the stars are caught by themselves
      for (const e of R.update(dt, cam ? bodies : G.crew.map(() => ({ hands: [], parts: [] })), { hit: G.hit })) onEvent(e, now);
      G.hit = false; W.items = R.items;
      hud.stars(R.stars); hud.time(R.time / R.total);
      hud.hint(cam && G.crew.some((c) => c.motion.tooClose) ? tr('🔙 צעד אחורה') : '');
    },
    // Debug mode only: Space = hit something, Enter = the next stage.
    key(e) { if (e.key === ' ') { e.preventDefault(); G.hit = true; } else if (e.key === 'Enter') { G.hello = 0; G.rules.intro = 0; G.rules.t = 1e9; G.rules.items = []; } },
  };
  const end = scoreEnd(app, 'moon', () => {
    G.world.reset(); G.world.view = 'end'; sfx.bloom();
    return { who: G.who, stars: G.rules.stars, title: tr('הירח ישן טוב 🌙'), extra: G.rules.woke ? '' : tr('🤫 בלי אף פיהוק!'), say: tr('כל הכבוד! הירח ישן טוב. לילה טוב, ירח') };
  });
  return {
    play, end, ...crewApi(() => G.crew),
    debugLine: () => (G ? `MOON    ${G.rules.name} ${G.rules.t.toFixed(1)}  items ${G.rules.items.filter((o) => !o.over).length}  woke ${G.rules.woke}` + G.world.bodies.map((b, k) => (b ? `  | ${k + 1}: hands ${b.hands.map((h) => `${h.x.toFixed(2)},${h.y.toFixed(2)} ${h.v.toFixed(1)}m/s`).join('  ')}` : '')).join('') : ''),
  };
}
