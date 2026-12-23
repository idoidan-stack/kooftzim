// The light painters' flow: hello → three pictures to trace → free painting → the creatures dance.
// The rules are in rules.js and the picture in world.js. There are no points here and no mistakes.
import { t as tr } from '../i18n.js';
import { PAINT, PAINT_AGES, byAges } from '../config.js';
import { present } from '../platform/crew.js';
import { Reader } from '../platform/moves.js';
import { crewApi, playHud, scoreEnd, watchCrew } from '../platform/play-hud.js';
import { PaintRules, PICTURES } from './rules.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const WAKE = { rainbow: tr('איזו קשת! כל הצבעים!'), heart: tr('הלב דופק! איזה יופי!'), star: tr('הכוכב התעורר, והוא מסתובב!'), flower: tr('הפרח פתח עיניים!'), fish: tr('הדג שוחה באוויר!'), butterfly: tr('הפרפר מנפנף בכנפיים!'), sun: tr('השמש זרחה באמצע הלילה!') };

export function paintScreens(app) {
  const { say, sfx } = app, hud = playHud(app), quiet = () => !app.isSpeaking();
  let G = null;

  function onEvent(e, now) {
    const W = G.world;
    if (e.type === 'picture') { W.rest(); W.clean(); const P = PICTURES[e.kind]; hud.card('✨', P.name, now, 3000); say(G.first ? tr`נצייר ${P.name}! להעביר את הידיים על הנקודות` : tr`ועכשיו, ${P.name}!`); G.first = false; }
    else if (e.type === 'dot') { if (now - G.noteAt > 70) { G.noteAt = now; sfx.paint(e.item.y); } W.spark(e.item.x, e.item.y, 4, PICTURES[G.rules.kind].color); }
    else if (e.type === 'alive') { W.wake(e.kind); sfx.bloom(); app.pop('✨'); for (const p of W.crew) p.smile(3); say(e.kind ? WAKE[e.kind] : pick([tr('תראו מי התעורר! מפלצת אור חדשה בעולם!'), tr('הציור פתח עיניים! איזו יצירה!')])); }
    else if (e.type === 'free') { W.rest(); W.clean(); hud.card('🎨', tr('ציור חופשי!'), now, 4000); say(tr('ועכשיו ציור חופשי! כל תנועה היא צבע. מה נצייר?')); }
    else if (e.type === 'done') app.go('paintEnd');
  }
  // where the hands are on the board. Two players: each one has an own half for tracing, and everything when painting freely
  function pens(k, c, R) {
    const m = c.reader.moves; if (!m.hands) return [null, null]; const half = G.who.length > 1 && R.name !== 'free', home = half ? (k ? -0.68 : 0.68) : 0;
    return [1, 0].map((w, side) => { const [hx, hy] = m.hands[w]; return { x: Math.max(-1.6, Math.min(1.6, home - hx * (half ? 0.8 : 1.05))), y: Math.max(-1.05, Math.min(1.05, (hy - 0.12) * 1.12)), down: hy > PAINT.penUp, who: k, side }; });
  }
  function keyboard(k) { // without a camera the hands paint by themselves
    const R = G.rules, t = G.clock; return [0, 1].map((side) => { const a = t * 1.1 + side * Math.PI + k, dark = R.name === 'trace' ? R.dots.filter((q) => !q.on) : [], q = dark[side ? dark.length - 1 : 0], o = (G.auto[k * 2 + side] ??= { x: 0, y: 0 }), to = q ?? { x: Math.sin(a) * (0.75 + 0.35 * Math.sin(t * 0.7)), y: Math.cos(a * 1.5) * 0.8 }; o.x += (to.x - o.x) * 0.12; o.y += (to.y - o.y) * 0.12; return { x: o.x, y: o.y, down: true, who: k, side }; });
  }

  const play = {
    enter() {
      const who = app.group(), motions = app.motions(), W = app.world(), d = byAges(PAINT_AGES, who.map((i) => app.players()[i].age)); W.reset(); W.view = 'play';
      G = { who, world: W, clock: 0, hello: PAINT.introSec, first: true, noteAt: 0, auto: [], smooth: [], told: 0 }; G.crew = who.map((i, k) => ({ i, motion: motions[k], away: false, reader: new Reader(motions[k]) })); G.rules = W.rules = new PaintRules(PAINT, d, who.length);
      hud.open(who, { stars: false }); hud.hint(''); hud.card('🎨', tr('הידיים מציירות באור'), performance.now(), 4400); say(tr('לילה טוב, ציירי האור! הידיים הן מכחולים. יד למעלה מציירת, ויד למטה נחה'));
    },
    tick(t, dt) {
      if (!watchCrew(app, G.crew, t, G.clock > 1.5)) return;
      const R = G.rules, W = G.world, cam = app.cameraOk(), on = present(G.crew); G.clock += dt; hud.tick(t); for (const c of G.crew) c.reader.read();
      const raw = G.crew.flatMap((c, k) => (!cam ? keyboard(k) : on.includes(c) ? pens(k, c, R) : [null, null]));
      const hands = raw.map((p, k) => { const o = G.smooth[k]; if (!p) { G.smooth[k] = null; return null; } const e = o ? 1 - Math.exp(-dt * 13) : 1; return (G.smooth[k] = { ...p, x: (o?.x ?? p.x) + (p.x - (o?.x ?? p.x)) * e, y: (o?.y ?? p.y) + (p.y - (o?.y ?? p.y)) * e }); }); // soft lines between camera pictures
      const busy = R.name === 'trace' || R.name === 'free' || G.hello > 0; W.paint(busy ? hands : hands.map((p) => (p ? { ...p, down: false } : null)), R.name === 'free'); if (G.hello > 0) { G.hello -= dt; if (G.hello <= 0) W.clean(); return; }
      if (R.name === 'free') { const p = hands.find((q) => q?.down); if (p && t - G.noteAt > 260 && R.ink - G.told > 0.22) { G.noteAt = t; G.told = R.ink; sfx.paint(p.y); } }
      for (const e of R.update(dt, hands)) onEvent(e, t); if (R.done) return;
      hud.time(R.progress); hud.hint(cam && G.crew.some((c) => c.motion.tooClose) ? tr('🔙 צעד אחורה') : '');
    },
    key(e) { if (e.key === 'Enter') { if (G.hello > 0) G.hello = 0; else G.rules.t = 1e3; } }, // debug mode only: the next part
  };
  const end = scoreEnd(app, 'paint', () => {
    G.world.rest(); G.world.view = 'end'; sfx.bloom();
    return { who: G.who, stars: null, title: tr('איזו תערוכה! 🎨'), extra: `✨ × ${G.rules.made}`, say: tr('איזו תערוכה! כל הציורים רוקדים יחד בשמיים') };
  });
  return { play, end, ...crewApi(() => G.crew), debugLine: () => (G ? `PAINT   ${G.rules.name} ${G.rules.kind ?? ''} ${G.rules.t.toFixed(0)} s  picture ${G.rules.stage + 1}  lit ${(G.rules.part * 100).toFixed(0)}%  ink ${G.rules.ink.toFixed(0)}` + G.world.hands.map((p) => (p ? `  ${p.who + 1}:${p.x.toFixed(1)},${p.y.toFixed(1)}${p.down ? '' : ' up'}` : '')).join('') : '') };
}
