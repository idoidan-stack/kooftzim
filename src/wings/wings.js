// Wings' flow: hello (arms open, first beats) → the flight → landing on the island.
// Flying and reading the arms are in rules.js, the picture in world.js.
import { t } from '../i18n.js';
import { WINGS, WINGS_AGES, byAges } from '../config.js';
import { present } from '../platform/crew.js';
import { crewApi, playHud, scoreEnd, watchCrew } from '../platform/play-hud.js';
import { Flap, WingsRules } from './rules.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const PRAISE = [t('איזו תעופה!'), t('וואו!'), t('מצוין!'), t('ישר דרך הטבעת!'), t('נהדר!')];
// what to try, and when (seconds into the flight)
const LESSONS = [
  { at: 0, icon: '🕊️', word: t('נפנוף = למעלה'), say: t('נפנוף גדול בידיים, וגבוה למעלה!') },
  { at: 9, icon: '↔️', word: t('הטיה = פנייה'), say: t('הטיה של הידיים לצד, וזה הכיוון') },
  { at: 19, icon: '⬇️', word: t('כפיפה = צלילה'), say: t('כפיפת ברכיים, וצלילה למטה') },
];

export function wingsScreens(app) {
  const { say, sfx } = app, hud = playHud(app);
  let G = null;

  function onEvent(e) {
    const f = G.rules.flyers;
    if (e.type === 'ring') { sfx.ring(); for (const p of G.world.crew) p.smile(); G.world.burst(e.item.x, e.item.y, 16, 4); if (G.rules.hit % 5 === 0 && !app.isSpeaking()) say(pick(PRAISE), { interrupt: false }); }
    else if (e.type === 'star') { sfx.star(G.row++); G.world.burst(e.item.x, e.item.y, 4, 1.6); }
    else if (e.type === 'bounce') { G.world.crew[e.who]?.gasp(); G.world.burst(f[e.who].x, f[e.who].y - 0.5, 8, 2); if (!app.isSpeaking() && G.bounces++ % 3 === 0) say(t('הענן רך! נפנוף, וחזרה למעלה')); }
    else if (e.type === 'done') app.go('wingsEnd');
  }

  const play = {
    enter() {
      const who = app.group(), motions = app.motions(), W = app.world(); W.reset(); W.view = 'play';
      G = { who, world: W, clock: 0, hello: 5, row: 0, bounces: 0, lesson: 0, keys: { push: 0, turn: 0, dive: 0 } };
      G.crew = who.map((i, k) => ({ i, motion: motions[k], away: false, flap: new Flap(), seen: 0, beats: 0 }));
      G.rules = W.rules = new WingsRules(WINGS, byAges(WINGS_AGES, who.map((i) => app.players()[i].age)), who.length);
      hud.open(who); hud.hint(''); hud.card('🕊️', t('הידיים הן כנפיים'), performance.now(), 4600);
      say(t('הידיים הן כנפיים! לפתוח לצדדים, ולעוף'));
    },
    tick(now, dt) {
      if (!watchCrew(app, G.crew, now, G.clock > 1.5)) return;
      const R = G.rules, cam = app.cameraOk(); G.clock += dt; hud.tick(now);
      for (const c of G.crew) { // the arms, once per camera picture
        const m = c.motion; if (m.lastT !== c.seen) { c.seen = m.lastT; c.flap.feed(m.body ? m.lm : null, m.aspect, m.lastT); if (c.flap.beats !== c.beats) { c.beats = c.flap.beats; sfx.flap(); } }
      }
      const on = present(G.crew), k = G.keys, inputs = G.crew.map((c) => { const q = c.flap.take(); return cam ? (on.includes(c) && c.motion.lostFor(now) < 700 ? q : null) : k.used ? { push: k.push, turn: k.turn, open: 1, dive: k.dive > 0 } : null; });
      k.push = 0; k.turn *= 1 - dt * 1.2; k.dive -= dt;
      if (G.hello > 0) { G.hello -= dt; return; } // hovering over the island; everybody opens their wings
      if (G.lesson < LESSONS.length && R.dist / WINGS.speed > LESSONS[G.lesson].at) { const l = LESSONS[G.lesson++]; hud.card(l.icon, l.word, now, 4200); say(l.say); }
      for (const e of R.update(dt, inputs)) onEvent(e);
      hud.stars(R.stars); hud.time(R.dist / R.length);
      hud.hint(cam && G.crew.some((c) => c.motion.tooClose) ? t('🔙 צעד אחורה') : '');
    },
    // Debug mode only: ↑ / Space = flap, ← → = turn, ↓ = dive, Enter = skip to the landing.
    key(e) {
      const k = G.keys; k.used = true;
      if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); k.push = 1; sfx.flap(); } else if (e.key === 'ArrowLeft') k.turn = -1; else if (e.key === 'ArrowRight') k.turn = 1; else if (e.key === 'ArrowDown') k.dive = 0.8;
      else if (e.key === 'Enter') { if (G.hello > 0) G.hello = 0; else G.rules.dist = G.rules.length - 12; }
    },
  };
  const end = scoreEnd(app, 'wings', () => {
    G.world.view = 'end'; sfx.fanfare();
    return { who: G.who, stars: G.rules.stars, title: t('נחיתה מושלמת! 🏝️'), extra: `⭕ × ${G.rules.hit}`, say: t`כל הכבוד! ${G.rules.hit} טבעות. איזו תעופה!` };
  });
  return {
    play, end, ...crewApi(() => G.crew),
    debugLine: () => (G ? `WINGS   ${G.rules.dist.toFixed(0)}/${G.rules.length.toFixed(0)} m` + G.crew.map((c, i) => { const f = G.rules.flyers[i], q = c.flap; return `  | ${i + 1}: x ${f.x.toFixed(1)} y ${f.y.toFixed(1)}  turn ${q.turn.toFixed(2)}  open ${q.open.toFixed(2)}  beats ${q.beats}${q.dive ? '  DIVE' : ''}`; }).join('') : ''),
  };
}
