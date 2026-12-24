// The Crazy Kitchen's flow: hello → catch → stir → season → pancakes → the dragon tastes.
// The rules are in rules.js and the picture in world.js.
import { t as tr } from '../i18n.js';
import { KITCHEN, KITCHEN_AGES, byAges } from '../config.js';
import { present } from '../platform/crew.js';
import { Reader } from '../platform/moves.js';
import { crewApi, playHud, scoreEnd, watchCrew } from '../platform/play-hud.js';
import { KitchenRules } from './rules.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const PRAISE = [tr('איזה יופי!'), tr('מצוין!'), tr('ממממ, ריח נהדר!'), tr('איזה בישול!'), tr('נהדר!')];
const STAGES = {
  catch: ['🍲', tr('לתפוס בסיר'), tr('מהשמיים נופל אוכל! לזוז לצדדים, ולתפוס אותו בסיר')],
  stir: ['🥄', tr('לערבב'), tr('עכשיו לערבב! עיגולים גדולים עם הידיים')],
  season: ['🧂', tr('לתבל'), tr('חסר מלח! לנער את הידיים, מהר מהר')],
  flip: ['🥞', tr('לקפוץ ולהפוך'), tr('ולקינוח, פנקייק! כשהעיגול נסגר ונהיה ירוק, לקפוץ')],
};
const ODD = { fire: tr('פלפל חריף!'), tears: tr('בצל!'), hiccup: tr('גרב? במרק?!'), cold: tr('גלידה? במרק?!') };
// What the dragon says after the first spoon: voice, title of the end screen, picture.
const TASTE = {
  yum: [tr('טעים! טעים! המרק הכי טעים בעולם!'), tr('איזה מרק מושלם! 😋'), '😋'], fire: [tr('אש! אש! כמה פלפל חריף שמו פה!'), tr('חריףףף! 🔥'), '🔥'], tears: [tr('בצל... כמה בצל! זה כל כך טעים, שיורדות דמעות'), tr('בצל עד דמעות 😭'), '😭'],
  hiccup: [tr('היק! מה זה פה? היק! גרב! טעים! היק!'), tr('מרק גרביים! 🧦'), '🧦'], cold: [tr('בררר! גלידה במרק! קר, אבל טעים!'), tr('מרק גלידה ❄️'), '❄️'],
};

export function kitchenScreens(app) {
  const { say, sfx } = app, hud = playHud(app), praise = (list) => { if (!app.isSpeaking()) say(pick(list)); };
  let G = null;

  function onEvent(e, now) {
    const W = G.world, R = G.rules;
    if (e.type === 'stage') {
      W.roles = R.roles; G.row = 0; sfx.go();
      if (e.name === 'cook') { // two cooks: one catches, the other stirs, then they swap
        const a = R.roles.indexOf('catch'); hud.card('🍲 🥄', e.stage ? tr('מתחלפים!') : tr('סיר וכף'), now, 3600);
        say(e.stage ? tr('מתחלפים! הסיר עובר, והכף עוברת') : tr('סיר אחד וכף אחת! עם הסיר, לזוז ולתפוס. עם הכף, לערבב בעיגולים גדולים'));
        G.hint = `🍲 ${app.playerName(G.who[a])}   ·   🥄 ${app.playerName(G.who[1 - a])}`;
      } else { const [icon, word, text] = STAGES[e.name]; hud.card(icon, word, now, KITCHEN.introSec * 1000); say(text); G.hint = ''; }
    }
    else if (e.type === 'caught') { W.caught(e.item); sfx.plop(++G.row); if (e.item.kind) praise([ODD[e.item.kind]]); else if (G.row % 5 === 0) praise(PRAISE); }
    else if (e.type === 'missed') sfx.oops();
    else if (e.type === 'stirred') sfx.splash();
    else if (e.type === 'shaken') sfx.rattle();
    else if (e.type === 'flip') { W.flip(e.who, true); sfx.boing(false); if (R.flips % 3 === 0) praise([tr('הופ! התהפך!'), tr('איזה פליפ!'), tr('וואו!')]); }
    else if (e.type === 'flop') { W.crew[e.who]?.gasp(); W.flip(e.who, false); sfx.oops(); }
    else if (e.type === 'ready') { sfx.ring(); if (e.name !== 'flip') app.pop('👏'); }
    else if (e.type === 'done') { G.taste = KITCHEN.tasteSec; W.reaction = R.reaction; W.view = 'taste'; W.roles = []; hud.card('🐲', tr('הדרקון טועם…'), now, 3200); G.hint = ''; hud.hint(''); hud.time(1); say(tr('המרק מוכן! הדרקון טועם')); }
  }
  function onMood(m) {
    if (m === 'sniff') sfx.breath(true, 1.2); else if (m === 'eat') sfx.slurp();
    else if (TASTE[m]) { sfx.dragon(m); app.pop(TASTE[m][2]); say(TASTE[m][0]); }
  }
  // Without a camera the kitchen cooks by itself, until a key is pressed.
  function keyboard(k, dt) {
    const q = G.keys[k], R = G.rules, W = G.world, auto = !q.used, o = R.items.find((i) => !i.over && i.who === k);
    if (auto && o) W.put[k] = o.x - R.homes[k];
    const out = { x: W.x[k], turns: auto ? dt * 0.8 : q.turns ?? 0, shakes: auto ? dt * 4 : q.shakes ?? 0, jumps: auto ? +(R.name === 'flip' && R.left < 0.02 && !R.cakes[k]) : q.jumps ?? 0 };
    q.turns = q.shakes = q.jumps = 0; if (out.jumps) W.arc[k] = 1; return out;
  }

  const play = {
    enter() {
      const who = app.group(), motions = app.motions(), W = app.world(), d = byAges(KITCHEN_AGES, who.map((i) => app.players()[i].age)); W.reset(); W.view = 'play'; W.onMood = onMood;
      G = { who, world: W, clock: 0, hello: 5, row: 0, taste: null, keys: [{}, {}], hint: '' };
      G.crew = who.map((i, k) => ({ i, motion: motions[k], away: false, reader: new Reader(motions[k], { jump: d.jump }) })); G.rules = new KitchenRules(KITCHEN, d, who.length);
      hud.open(who); hud.hint(''); hud.card('🐲', tr('הדרקון רעב!'), performance.now(), 4600); say(tr('זה המטבח המשוגע! הדרקון רעב, ומחכה למרק'));
    },
    tick(now, dt) {
      if (!watchCrew(app, G.crew, now, G.clock > 1.5 && G.taste == null)) return;
      const R = G.rules, W = G.world, cam = app.cameraOk(); G.clock += dt; hud.tick(now);
      if (G.taste != null) { G.taste -= dt; if (G.taste <= 0) app.go('kitchenEnd'); return; }
      const reads = G.crew.map((c) => c.reader.read()); if (G.hello > 0) { G.hello -= dt; return; }
      const on = present(G.crew), inputs = G.crew.map((c, k) => (cam ? (on.includes(c) ? { x: W.x[k], ...reads[k] } : null) : keyboard(k, dt)));
      inputs.forEach((q, k) => { if (!q) return; if (R.roles[k] === 'stir') W.stir = Math.max(W.stir, q.turns); else if (R.roles[k] === 'season' && R.intro <= 0 && q.shakes > 0 && Math.random() < (cam ? 0.6 : 0.1)) W.salt(k); });
      for (const e of R.update(dt, inputs, W.rim)) onEvent(e, now);
      if (R.done) { W.items = []; return; }
      W.roles = R.acting; W.items = R.items; W.ringK = R.name === 'flip' && R.intro <= 0 ? R.homes.map((_, k) => (R.cakes[k] ? null : R.left)) : [null, null];
      hud.stars(R.stars); hud.time(R.progress); hud.hint(cam && G.crew.some((c) => c.motion.tooClose) ? tr('🔙 צעד אחורה') : G.hint);
    },
    // Debug mode only: ← → = the pot, ↑ / Space = jump, S = stir, A = shake, Enter = next stage.
    key(e) {
      const q = G.keys[0], W = G.world, k = e.key; q.used = true;
      if (k === 'ArrowLeft') W.put[0] -= 0.25; else if (k === 'ArrowRight') W.put[0] += 0.25; else if (k === ' ' || k === 'ArrowUp') { e.preventDefault(); q.jumps = 1; } else if (k === 's') q.turns = 0.5; else if (k === 'a') q.shakes = 3;
      else if (k === 'Enter') { if (G.hello > 0) G.hello = 0; else if (G.taste != null) G.taste = 0.1; else { G.rules.intro = 0; G.rules.t = 99; G.rules.cake = 99; } }
    },
  };
  const end = scoreEnd(app, 'kitchen', () => {
    G.world.view = 'end'; sfx.fanfare();
    return { who: G.who, stars: G.rules.stars, title: TASTE[G.rules.reaction][1], extra: `🥞 × ${G.rules.flips}`, say: tr('הדרקון שבע ושמח. איזה בישול!') };
  });
  return {
    play, end, ...crewApi(() => G.crew),
    debugLine: () => { if (!G) return ''; const R = G.rules; return `KITCHEN ${R.name} ${R.t.toFixed(1)}  caught ${R.caught}/${R.need}  turned ${R.turned.toFixed(1)}  shaken ${R.shaken.toFixed(0)}  ${R.reaction}` + G.crew.map((c, k) => `  | ${k + 1}: x ${G.world.x[k].toFixed(2)} lift ${c.reader.moves.lift.toFixed(2)} jumps ${c.reader.moves.jumps}`).join(''); },
  };
}
