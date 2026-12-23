// The shy friend's flow: who is there? → come closer when he lets you, wait when he needs it → be
// small → he comes out, waves, and you copy each other → the hug. The rules are in rules.js, the
// friend himself in friend.js and the forest in world.js. Nothing here guesses how players feel.
import { t as tr } from '../i18n.js';
import { SHY, SHY_AGES, byAges } from '../config.js';
import { Statue } from '../giant/senses.js';
import { present } from '../platform/crew.js';
import { Reader } from '../platform/moves.js';
import { crewApi, playHud, scoreEnd, watchCrew } from '../platform/play-hud.js';
import { addTotal, loadTotal } from '../storage.js';
import { FRIENDS } from './friend.js';
import { ShyRules } from './rules.js';

const pick = (a) => a[(Math.random() * a.length) | 0], MET = 'shy-met';
const SIGN = { // picture, word, voice
  come: ['🚶', tr('אוזניים למעלה: אפשר להתקרב'), tr('האוזניים למעלה! אפשר להתקרב. צעדים קטנים במקום')],
  wait: ['✋', tr('אוזניים למטה: עוצרים ומחכים'), tr('האוזניים ירדו. עוצרים, ומחכים בשקט')],
  low: ['⬇️', tr('להתכופף, להיות קטנים כמוהו'), tr('הוא מסתכל מלמטה. בואו נהיה קטנים כמוהו. להתכופף')],
  wave: ['👋', tr('לנופף לו בחזרה'), tr('הוא מנופף! לנופף לו בחזרה, לאט')],
  up: ['🙌', tr('ידיים למעלה, כמוהו'), tr('הוא רוצה לשחק! ידיים למעלה, כמוהו')],
  sway: ['↔️', tr('מתנדנדים כמוהו'), tr('מתנדנדים מצד לצד, כמוהו')],
  shake: ['👐', tr('מנענעים ידיים, כמוהו'), tr('מנענעים ידיים, כמוהו')],
  mirror: ['🔁', tr('עכשיו הוא עושה כמונו!'), tr('ועכשיו הוא עושה כמונו! אפשר לזוז איך שרוצים')],
  open: ['🤗', tr('לפתוח ידיים לגמרי'), tr('הוא פותח ידיים! גם אנחנו, ידיים פתוחות לגמרי')],
};
const GOOD = { wait: [tr('חיכינו לו, והוא נרגע'), tr('איזו סבלנות!'), tr('האוזניים עולות שוב')], come: [tr('קרוב יותר!'), tr('הוא מרשה')], low: [tr('עכשיו אנחנו באותו גובה. הוא יוצא קצת!')], wave: [tr('הוא יצא החוצה! שלום!')], copy: [tr('בדיוק כמוהו!'), tr('הוא צוחק!'), tr('איזה כיף לו!')], mirror: [tr('הוא לומד מאיתנו!')] };

export function shyScreens(app) {
  const { say, sfx } = app, hud = playHud(app), quiet = () => !app.isSpeaking(), soft = (text) => say(text, { rate: 0.92 });
  let G = null;

  function tell(kind, now, voice = true) { const [icon, word, line] = SIGN[kind]; hud.card(icon, word, now, 3600); if (voice) soft(line); }
  function onEvent(e, now) {
    const W = G.world, k = e.kind;
    if (e.type === 'sign') {
      G.stuck = 0; app.music.setLevel(k === 'wait' ? 0.12 : 0.5);
      if (k === 'hug') { sfx.shy('hug'); app.show(app.$('play-card'), false); return; }
      sfx.shy(k === 'wait' ? 'wait' : k === 'come' || k === 'low' ? 'come' : 'giggle'); const first = !G.told.has(k); G.told.add(k); if (first || e.again || Math.random() < G.d.remind) tell(k, now);
    } else if (e.type === 'do') { if (k === 'wait') for (const c of G.crew) { c.statue.start(); c.lm = null; } }
    else if (e.type === 'step') { if (G.clock - G.stepAt > 0.16) { G.stepAt = G.clock; sfx.step(G.foot = !G.foot); } }
    else if (e.type === 'fright') { sfx.shy('eek'); app.music.setLevel(0.2); soft(pick(e.why === 'fast' ? [tr('מהר מדי בשבילו. לא נורא, הוא כבר חוזר'), tr('לאט לאט. הוא כבר מציץ שוב')] : [tr('הוא נבהל קצת. לא נורא, הוא כבר חוזר'), tr('אופס, הוא התחבא. רגע, והוא מציץ שוב')])); hud.card('🌿', e.why === 'fast' ? tr('לאט לאט') : tr('רגע, הוא כבר חוזר'), now, 2400); }
    else if (e.type === 'good') {
      W.good(); for (const p of W.crew) p.smile(2); if (k === 'wait') sfx.bloom(); else sfx.cleared(); if (k === 'mirror' || k === 'wave') sfx.shy('giggle'); if (k === 'open') return;
      const list = GOOD[k] ?? GOOD.copy; if (k !== 'come' || Math.random() < 0.4) soft(pick(list));
    } else if (e.type === 'done') app.go('shyEnd');
  }
  // What the players do, in the words of the rules.
  function sense(now, reads) {
    const R = G.rules, on = present(G.crew), k = R.kind;
    return G.crew.map((c, i) => {
      if (!on.includes(c)) return null;
      const v = c.reader.moves, q = reads[i], m = c.motion, lm = m.body ? m.lm : null; let moved = false;
      if (k === 'wait' && R.phase === 'do' && lm !== c.lm) { c.lm = lm; moved = c.statue.push(lm, m.aspect, now, G.d.moveLimit / R.mercy); }
      const H = v.hands, wide = H && v.gap > 1.65 && Math.min(...v.up) > -0.75, self = H && H[0][0] - H[1][0] < -0.1 && Math.min(...v.up) > -0.95; // open arms, or arms around oneself
      c.open = wide || self; c.low = v.drop > G.d.low;
      return { steps: q.steps, moved, low: c.low, wave: !!H && Math.max(...v.up) > -0.1 && v.speed > 0.55, raised: q.raised, sways: q.sways, shakes: q.shakes, hug: !!c.open };
    });
  }
  // Shush copies the players: one, and then the other.
  function copying() {
    const R = G.rules, on = present(G.crew), c = on.length ? on[Math.min(on.length - 1, Math.floor(R.part * on.length))] : null, v = c?.reader.moves; if (!app.cameraOk() || !v?.hands) { const t = G.clock; return { armL: 1.5 + Math.sin(t * 3) * 1.2, armR: 1.5 + Math.sin(t * 3 + 1) * 1.2, lean: Math.sin(t * 2) * 0.15 }; }
    const arm = ([x, y], d) => Math.max(-0.4, Math.min(2.9, Math.atan2(Math.max(-0.3, x * d - 0.35), -y))), two = G.who.length > 1, k = G.crew.indexOf(c);
    return { armL: arm(v.hands[0], 1), armR: arm(v.hands[1], -1), small: v.drop > 0.15 ? 1 : 0, lean: Math.max(-0.35, Math.min(0.35, (c.motion.body ? c.motion.body.hipX - (two ? (k ? 0.32 : 0.68) : 0.5) : 0) * -2)) };
  }
  function keyboard(i, dt) { // without a camera the characters make friends by themselves, until a key is pressed
    const K = G.keys, R = G.rules, W = G.world, k = R.kind, go = R.phase === 'do' && R.t > 1.1; G.beat[i] += dt * 1.6; const hit = G.beat[i] > 1 ? ((G.beat[i] -= 1), 1) : 0, act = K.used ? K.on > 0 : go;
    W.put[i] = !act ? null : k === 'low' ? 'duck' : k === 'wave' ? 'wave' : k === 'up' ? (Math.sin(G.clock * 2.4) > 0 ? 'handsUp' : 'rest') : k === 'open' ? 'star' : k === 'shake' ? (Math.sin(G.clock * 14) > 0 ? 'climbL' : 'climbR') : null; if (k === 'hug') W.put[i] = 'hug';
    const n = K.used ? (i ? 0 : K.n) : go ? hit : 0; return { steps: k === 'come' ? n : 0, moved: K.used && K.moved, low: act && k === 'low', wave: act && k === 'wave', raised: n, sways: n, shakes: n * 2, hug: act && k === 'open' };
  }

  const play = {
    enter() {
      const who = app.group(), motions = app.motions(), W = app.world(), d = byAges(SHY_AGES, who.map((i) => app.players()[i].age)), met = Math.min(...who.map((i) => loadTotal(MET, app.playerName(i)))), one = met < 2 ? 0 : met < 4 ? met - 1 : met % 3; W.reset(); W.view = 'play';
      W.who = one; W.old = [0, 1, 2].filter((i) => i !== one && i < Math.min(3, met)); const again = met === 1 || met > 3, name = FRIENDS[one].name;
      G = { who, world: W, d, name, again, clock: 0, hello: SHY.introSec, told: new Set(), stuck: 0, foot: false, stepAt: 0, hugged: false, keys: { used: false, n: 0, on: 0, moved: false }, beat: [0, 0.4] };
      G.crew = who.map((i, k) => ({ i, motion: motions[k], away: false, reader: new Reader(motions[k], { duck: d.low }), statue: new Statue(), lm: null })); G.rules = W.rules = new ShyRules(SHY, d, who.length, { visits: again ? 1 : 0 });
      hud.open(who); hud.hint(''); hud.card('👀', again ? tr`${name} זוכר אותנו!` : tr`מי שם? זה ${name}`, performance.now(), 5200); app.music.setLevel(0.35);
      soft(again ? tr`${name} זוכר אותנו! הוא עדיין קצת ביישן. בואו נתקרב לאט` : one ? tr`יש ביער חבר חדש! קוראים לו ${name}, וגם הוא ביישן. האוזניים שלו מספרות איך הוא מרגיש` : tr('ששש. מאחורי הסלע גר שוש. הוא רוצה חברים, אבל הוא ביישן. האוזניים שלו מספרות איך הוא מרגיש'));
    },
    tick(t, dt) {
      const R = G.rules, W = G.world, hugging = ['open', 'hug'].includes(R.kind) && R.phase !== 'gap'; if (hugging) app.hand.rest(); // a hug looks like the stop sign
      if (!watchCrew(app, G.crew, t, G.clock > 1.5)) return;
      const cam = app.cameraOk(); G.clock += dt; hud.tick(t); const reads = G.crew.map((c) => c.reader.read()); if (G.hello > 0) { G.hello -= dt; return; }
      const before = R.part, inputs = cam ? sense(t, reads) : G.crew.map((c, i) => keyboard(i, dt)); G.keys.n = 0; G.keys.on -= dt; G.keys.moved = false;
      for (const e of R.update(dt, inputs)) onEvent(e, t); if (R.done) return; W.copy = R.kind === 'mirror' ? copying() : null;
      if (R.phase === 'do' && !['wait', 'mirror', 'hug'].includes(R.kind)) { G.stuck = R.part > before + 1e-4 ? 0 : G.stuck + dt; if (G.stuck > 4.5 && quiet()) { G.stuck = -2; tell(R.kind, t); } }
      if (R.kind === 'hug' && R.phase === 'do' && !G.hugged && R.t > 1.1) { G.hugged = true; W.love(); sfx.fanfare(); app.music.setLevel(0.9); app.pop('❤️'); for (const p of W.crew) p.smile(8); soft(G.who.length > 1 ? tr`חיבוק משולש! ל${G.name} יש חברים` : tr`איזה חיבוק! ל${G.name} יש חבר חדש`); }
      hud.stars(R.stars); hud.time(R.progress); hud.hint(cam && G.crew.some((c) => c.motion.tooClose) ? tr('🔙 צעד אחורה') : '');
    },
    // Debug mode only: Space = a step or the move he shows, M = moving while he waits, Enter = the next sign.
    key(e) { const K = G.keys; K.used = true; if (e.key === ' ') { e.preventDefault(); K.n++; K.on = 0.8; } else if (['m', 'M', 'צ'].includes(e.key)) K.moved = true; else if (e.key === 'Enter') { if (G.hello > 0) G.hello = 0; else if (G.rules.phase === 'do') { G.rules.part = 1; G.rules.t = Math.max(G.rules.t, 99); } else G.rules.t = 99; } },
  };
  const end = scoreEnd(app, 'shy', () => {
    const R = G.rules, W = G.world; W.view = 'end'; W.love(); sfx.fanfare(); if (!G.saved) { G.saved = true; addTotal(MET, G.who.map(app.playerName), 1); }
    return { who: G.who, stars: R.stars, title: tr`${G.name} מצא חברים! 💛`, extra: '🤗', say: tr`${G.name} כבר לא מתחבא. הוא מחכה לנו לפעם הבאה!` };
  });
  return { play, end, ...crewApi(() => G.crew), debugLine: () => (G ? `SHY   ${G.rules.kind} ${G.rules.phase} ${G.rules.t.toFixed(1)} s  part ${(G.rules.part * 100).toFixed(0)}%  near ${G.rules.near.toFixed(2)}  frights ${G.rules.frights}  rate ${G.rules.rate.toFixed(1)}` + G.crew.map((c, k) => { const v = c.reader.moves; return `  | ${k + 1}: steps ${v.steps}  off ${c.statue.off.toFixed(2)}  drop ${v.drop.toFixed(2)}  gap ${v.gap.toFixed(1)}  speed ${v.speed.toFixed(1)}${c.open ? '  OPEN' : ''}`; }).join('') : '') };
}
