// The monster band's flow: one, two, three, four → eight rounds of "I show, we answer" → free dance.
// The rules are in rules.js, the song in music.js and the picture in world.js.
import { t as tr } from '../i18n.js';
import { BAND, BAND_AGES, byAges } from '../config.js';
import { present } from '../platform/crew.js';
import { Reader } from '../platform/moves.js';
import { crewApi, playHud, scoreEnd, watchCrew } from '../platform/play-hud.js';
import { BandMusic, LAYERS } from './music.js';
import { BandRules, MOVES } from './rules.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const CARD = { // picture, words on the card, what the voice says
  clap: ['👏', tr('מחיאות כפיים'), tr('למחוא כפיים!')], up: ['🙌', tr('ידיים למעלה ולמטה'), tr('ידיים למעלה, ולמטה!')], knees: ['🦵', tr('ברכיים למעלה'), tr('ברך למעלה, ועוד ברך!')], roll: ['🌀', tr('לגלגל ידיים'), tr('לגלגל ידיים!')],
  sway: ['↔️', tr('להתנדנד מצד לצד'), tr('להתנדנד, מצד לצד!')], shake: ['👐', tr('לנער ידיים'), tr('לנער את הידיים!')], jump: ['⬆️', tr('לקפוץ'), tr('לקפוץ!')],
};

export function bandScreens(app) {
  const { say, sfx } = app, hud = playHud(app), song = new BandMusic(), quiet = () => !app.isSpeaking();
  let G = null;

  function onEvent(e, now) {
    const W = G.world, R = G.rules, at = (i) => W.crew[i]?.root.position ?? { x: 0 };
    if (e.type === 'phase') {
      const p = e.phase;
      if (p.type === 'show') { const [icon, word, text] = CARD[p.move]; W.active = W.who(LAYERS[R.layers]); hud.card(icon, word, now, 3 * 60000 / R.d.bpm * 4); say(e.again ? tr`עוד פעם! ${text}` : text); }
      else if (p.type === 'copy') { sfx.go(); if (p.who.length === 1 && G.who.length > 1) { const first = R.queue.length > 0; if (first) G.turns++; hud.card(CARD[p.move][0], tr`עכשיו: ${app.playerName(G.who[p.who[0]])}`, now, 3200); if (G.turns < 3) say(first ? tr('עכשיו רק אחד!') : tr('ועכשיו התשובה!')); } else if (R.round < 2) say(tr('עכשיו ביחד!')); }
      else if (p.type === 'finale') { W.active = -1; hud.card('🕺', tr('ריקוד חופשי!'), now, 4000); say(tr('השיר מוכן! עכשיו ריקוד חופשי, איך שרוצים!')); }
    }
    else if (e.type === 'hit') { W.hit(e.who, Math.floor(R.hits[e.who] + 1e-6)); sfx.beatHit(e.beat); if (e.beat) W.note(at(e.who).x + (Math.random() - 0.5) * 0.8, W.crew[e.who].height + 0.1, 1, true); }
    else if (e.type === 'got') { sfx.ring(); W.crew[e.who]?.smile(2); W.sparks.burst(at(e.who).x, 1, 1.4, 14, 2); if (quiet()) say(pick([tr('יש!'), tr('מצוין!'), tr('איזה קצב!'), tr('וואו!'), tr('נהדר!')])); }
    else if (e.type === 'result') {
      if (e.again) { sfx.oops(); return; }
      const name = LAYERS[e.layer], m = W.monsters[W.who(name)]; song.layers.add(name); m.joy = 1.6; W.sparks.burst(m.D.x, 1.8, m.D.z + 0.6, 20, 2.4, '#ffd23f'); if (e.ok) app.pop('🎵');
    }
    else if (e.type === 'dance') { sfx.star(G.row++); W.crew[e.who]?.smile(1.5); W.sparks.burst(at(e.who).x, 1.4, 1.2, 12, 2.4, pick(['#ffd23f', '#ff7ab0', '#6fd8ff', '#9df07a'])); }
    else if (e.type === 'done') { song.finish(); app.go('bandEnd'); }
  }
  // without a camera: the players answer by themselves, until a key is pressed
  function keyboard(k, dt) {
    const p = G.rules.phase, K = G.keys, out = { energy: 0.7 }; if (!p.move) return out; const M = MOVES[p.move];
    if (K.used) { out[M.count] = K.n ?? 0; K.n = 0; } else if (p.type === 'copy' && p.who.includes(k)) { K[k] = (K[k] ?? 0) + dt * G.rules.d.bpm / 60 * M.plenty / 6.5; if (K[k] >= 1) { K[k]--; out[M.count] = 1; } } return out;
  }

  const play = {
    enter() {
      const who = app.group(), motions = app.motions(), W = app.world(), d = byAges(BAND_AGES, who.map((i) => app.players()[i].age)); W.reset(); W.view = 'play'; W.songs = LAYERS; song.stop();
      G = { who, world: W, clock: 0, hello: 3.4, row: 0, turns: 0, keys: {} }; G.crew = who.map((i, k) => ({ i, motion: motions[k], away: false, reader: new Reader(motions[k]) })); G.rules = W.rules = new BandRules(BAND, d, who.length);
      hud.open(who); hud.hint(''); hud.card('🥁', tr('המפלצת מראה – ואנחנו עושים!'), performance.now(), 4200); say(tr('להקת המפלצות! מפלצת מראה תנועה, ואנחנו עונים. כל תנועה מוסיפה כלי לשיר!'));
    },
    tick(t, dt) {
      if (!watchCrew(app, G.crew, t, G.clock > 1.5)) return;
      const R = G.rules, cam = app.cameraOk(), on = present(G.crew); G.clock += dt; hud.tick(t); const reads = G.crew.map((c) => c.reader.read());
      if (G.hello > 0) { G.hello -= dt; return; }
      const late = (app.screenDelay() / 1000 + 0.1) * R.d.bpm / 60; // the picture and the sound arrive late, and the camera needs a moment too
      const inputs = G.crew.map((c, k) => (!cam ? keyboard(k, dt) : on.includes(c) ? { ...reads[k], energy: Math.min(1, c.reader.moves.speed / 3) } : null));
      for (const e of R.update(dt, inputs, late)) onEvent(e, t); if (R.done) return;
      song.tick(R.pos, R.d.bpm, { quiet: app.isSpeaking(), count: R.phase.type === 'intro' });
      hud.stars(R.stars); hud.time(R.progress); hud.hint(cam && G.crew.some((c) => c.motion.tooClose) ? tr('🔙 צעד אחורה') : '');
    },
    // Debug mode only: Space = one move, Enter = the next part.
    key(e) { const R = G.rules; if (e.key === ' ') { e.preventDefault(); G.keys.used = true; G.keys.n = (G.keys.n ?? 0) + 1; } else if (e.key === 'Enter') { if (G.hello > 0) G.hello = 0; else R.pos = R.phase.from + R.phase.len - 0.05; } },
  };
  const end = scoreEnd(app, 'band', () => {
    G.world.view = 'end'; sfx.fanfare();
    return { who: G.who, stars: G.rules.stars, title: tr('איזו הופעה! 🎸'), extra: `🎵 × ${G.rules.got}`, say: tr('איזו הופעה! הלהקה מוחאת כפיים!') };
  });
  return { play, end, ...crewApi(() => G.crew), debugLine: () => (G ? `BAND   ${G.rules.phase.type} ${G.rules.phase.move ?? ''}  round ${G.rules.round + 1}  beat ${G.rules.pos.toFixed(1)}  layers ${G.rules.layers}  need ${G.rules.need}  on beat ${G.rules.onBeat}` + G.crew.map((c, k) => `  | ${k + 1}: ${G.rules.hits[k].toFixed(1)}${G.rules.won?.[k] ? ' ✓' : ''}  gap ${c.reader.moves.gap.toFixed(2)}  speed ${c.reader.moves.speed.toFixed(1)}`).join('') : '') };
}
