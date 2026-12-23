// The Sleeping Giant's flow: hello → walk while he sleeps, be a statue when he looks → the end.
// The rules are in rules.js, what the camera measures in senses.js, the picture in world.js.
import { t } from '../i18n.js';
import { GIANT, giantLevel } from '../config.js';
import { loadFruit, addFruit } from '../storage.js';
import { goOnWithout, missing, present, welcomeBack } from '../platform/crew.js';
import { GiantRules } from './rules.js';
import { Statue, Steps } from './senses.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const HELLO_SEC = 7.5;
const FRUIT = ['🍎', '🍇', '🍊'];
const CARD = { // what to do now: picture, words, color
  hello: ['🤫', t('ששש… הענק ישן'), 'walk'], sleep: ['👣', t('צעדים במקום'), 'walk'], stir: ['🗿', t('פסל!'), 'soon'],
  look: ['🗿', t('פסל!'), 'stop'], sneeze: ['🤧', t('אפצ׳י!'), 'wind'], done: ['🎉', t('הצלחנו!'), 'walk'],
};

// app = the parts of the platform the game uses (see main.js).
export function giantScreens(app) {
  const { $, show, say, sfx } = app;
  const whisper = (text, o = {}) => say(text, { rate: 0.9, pitch: 1.0, ...o });
  let G = null; // this game

  function card(kind) {
    const [icon, text, color] = CARD[kind], el = $('giant-card');
    if (el.dataset.kind !== kind) { el.dataset.kind = kind; el.dataset.color = color; $('giant-icon').textContent = icon; $('giant-word').textContent = text; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  }
  const hint = (text) => { if ($('giant-hint').textContent !== text) $('giant-hint').textContent = text; };

  function fruitRow() { $('giant-fruit').innerHTML = G.rules.fruits.map((f, i) => `<span class="${f.taken ? 'got' : ''}" style="inset-inline-start:${GIANT.fruitAt[i] * 100}%">${FRUIT[i % 3]}</span>`).join(''); }

  function asleep() { G.world.setMood('sleep'); app.music.setLevel(0.75); G.snoreAt = 0.6; G.idle = 0; for (const c of G.crew) c.steps.reset(); }

  function onEvent(e, now) {
    const W = G.world;
    if (e.type === 'stir') { W.setMood('stir'); app.music.setLevel(0.12); sfx.stir(); whisper(t('פסל!'), { rate: 1.1 }); }
    else if (e.type === 'look') { W.setMood('look'); app.music.setLevel(0); sfx.eyes(); G.watching = false; }
    else if (e.type === 'statue') { asleep(); sfx.cleared(); app.pop('⭐'); if (!app.isSpeaking()) whisper(pick([t('איזה שקט! להמשיך'), t('פסל מצוין! להמשיך'), t('יפה! הוא ישן שוב')])); }
    else if (e.type === 'caught') { W.setMood('sneeze'); sfx.sneeze(GIANT.blowAtSec); }
    else if (e.type === 'blow') { W.blow(); app.pop('💨'); }
    else if (e.type === 'sleep') { asleep(); whisper(pick([t('אופס! לא נורא, שוב'), t('איזה עיטוש! קדימה, שוב'), t('הוא נרדם שוב. להמשיך')])); }
    else if (e.type === 'fruit') { W.takeFruit(e.index); sfx.fruit(); app.pop(FRUIT[e.index % 3]); fruitRow(); if (e.index < G.rules.fruits.length - 1 && !app.isSpeaking()) whisper(t('יש! פרי זוהר')); }
    else if (e.type === 'done') { W.setMood('happy'); app.music.setLevel(0.9); sfx.fanfare(); G.doneAt = now; whisper(G.rules.collected === G.rules.fruits.length ? t('הצלחנו! הענק התעורר, והוא מחייך') : t('איזה טיול יפה ביער')); }
  }

  // What the players did since the last picture: how many steps, and did somebody move?
  function sense(now, dt) {
    const R = G.rules, crew = present(G.crew);
    if (!app.cameraOk()) { // following along without a camera: the characters walk by themselves
      const auto = R.phase === 'sleep' && now - G.autoAt > 600; if (auto) G.autoAt = now;
      return { steps: auto || G.keySteps ? 1 : 0, moved: G.keyMoved };
    }
    const start = R.watching && !G.watching; G.watching = R.watching;
    let steps = 0, moved = false; G.off = 0;
    for (const c of crew) {
      if (start) { c.statue.start(); c.lm = null; }
      const m = c.motion, lm = m.body ? m.lm : null;
      if (lm !== c.lm) { // a new picture
        c.lm = lm;
        const n = c.steps.push(lm, now, G.d.stepHeight);
        if (n && R.phase === 'sleep') { steps += n / crew.length; c.idle = 0; sfx.step(c.foot = !c.foot); }
        if (R.watching && c.statue.push(lm, m.aspect, now, R.moveLimit)) moved = true;
      }
      c.idle += dt;
      if (R.watching) G.off = Math.max(G.off, c.statue.off / R.moveLimit);
    }
    return { steps: steps + G.keySteps, moved: moved || G.keyMoved };
  }

  function tips(dt) {
    const R = G.rules, crew = present(G.crew);
    if (R.phase === 'sneeze') { hint(t('מי זז? 😄')); return; } // nobody is blamed by name
    if (R.phase !== 'sleep') { hint(R.phase === 'look' ? t('לא לזוז…') : ''); return; }
    const lazy = crew.filter((c) => c.idle > 2.5), c = lazy[0];
    const tip = !c || !app.cameraOk() ? '' : c.motion.tooClose || !c.steps.seen ? t('🔙 צעד אחורה') : t('להמשיך בצעדים קטנים');
    hint(tip && crew.length > 1 && lazy.length === 1 ? `${app.playerName(c.i)}: ${tip}` : tip);
    G.idle = lazy.length ? G.idle + dt : 0;
    if (tip && G.idle > GIANT.tipAfterSec && !app.isSpeaking()) { G.idle = -4; whisper(tip.startsWith('🔙') ? t('צעד אחורה, כדי לראות את הרגליים') : t('צעדים קטנים במקום, כמו בטיול')); }
  }

  const play = {
    enter() {
      const who = app.group(), motions = app.motions(), d = giantLevel(who.map((i) => app.players()[i].age));
      const crew = who.map((i, k) => ({ i, motion: motions[k], away: false, steps: new Steps(), statue: new Statue(), idle: 0, lm: null }));
      G = { who, crew, d, rules: new GiantRules(GIANT, d), world: app.world(), hello: HELLO_SEC, clock: 0, keySteps: 0, keyMoved: false, autoAt: 0, idle: 0, snoreAt: 1, off: 0, watching: false, doneAt: 0 };
      G.world.reset(); G.world.view = 'play';
      $('giant-me').innerHTML = who.map(app.avatarHtml).join('');
      $('giant-card').dataset.kind = ''; card('hello'); hint(''); fruitRow(); this.draw();
      show($('giant-hud'));
      whisper(t('הענק ישן. נתקרב אליו בשקט, בצעדים במקום. וכשהוא מתעורר, פסל!'));
    },
    draw() {
      const k = G.rules.pos / GIANT.pathMeters;
      $('giant-me').style.insetInlineStart = `${(k * 100).toFixed(1)}%`; $('giant-done').style.width = `${(k * 100).toFixed(1)}%`;
      $('giant-move').style.width = `${Math.round(Math.min(1, G.off) * 100)}%`; show($('giant-meter'), G.rules.phase === 'look' && app.cameraOk());
    },
    tick(now, dt) {
      if (app.hand.takeCross()) { app.pauseGame('manual', now); return; }
      welcomeBack(G.crew, now);
      const R = G.rules;
      if (app.cameraOk() && G.clock > 1.5 && R.phase !== 'done' && missing(G.crew, now, 2000).length) { app.pauseGame('lost', now); return; }
      G.clock += dt;
      if (G.hello > 0) { G.hello -= dt; if (G.hello <= 0) { asleep(); sfx.go(); } }
      else {
        for (const e of R.update(dt, sense(now, dt))) onEvent(e, now);
        G.keySteps = 0; G.keyMoved = false;
        card(R.phase); tips(dt);
      }
      if (G.world.mood === 'sleep' && (G.snoreAt -= dt) <= 0) { sfx.snore(); G.snoreAt = 4.19; } // together with his breathing
      G.world.pos = R.pos; G.world.speed = R.speed;
      this.draw();
      if (G.doneAt && now - G.doneAt > 4200) app.go('giantEnd');
    },
    // Debug mode only: Space = a step, M or ↓ = moving, Enter = skip to the end.
    key(e) {
      if (e.key === ' ') { e.preventDefault(); G.keySteps = 1; G.hello = Math.min(G.hello, 0.01); }
      else if (['m', 'M', 'צ', 'ArrowDown'].includes(e.key)) G.keyMoved = true;
      else if (e.key === 'Enter') { G.hello = 0; G.rules.time = 1e9; }
    },
  };

  let autoAt = 0;
  const end = {
    enter() {
      const { rules: R, who } = G, all = R.collected === R.fruits.length;
      const total = addFruit(who.map(app.playerName), R.collected);
      G.world.view = 'end'; G.world.setMood('happy');
      $('giant-end-title').textContent = all ? t('הענק מחייך! 🎉') : t('איזה טיול!');
      $('giant-end-count').innerHTML = `<span>${R.fruits.map((f, i) => (f.taken ? FRUIT[i % 3] : '')).join('') || '🌙'}</span>${R.statues ? `<span>🗿 × ${R.statues}</span>` : ''}${R.sneezes ? `<span>🤧 × ${R.sneezes}</span>` : all ? t('<span>🤫 בלי אף עיטוש!</span>') : ''}`;
      $('giant-end-total').textContent = who.length > 1 ? t`${who.map(app.playerName).join(t(' ו'))} ביחד` : t`🍎 עד עכשיו: ${total[0]} פירות`;
      const next = app.nextNames();
      $('giant-next').textContent = next ? t`עכשיו: ${next}` : t('עוד פעם');
      show($('giant-end'));
      say(all && !R.sneezes ? t('כל הכבוד! בלי אף עיטוש!') : t('כל הכבוד!'));
      autoAt = next ? performance.now() + 12000 : Infinity;
    },
    tick(now) { if (app.hand.active) autoAt = Math.max(autoAt, now + 4000); if (now > autoAt) app.nextPlayer(); },
    key(e) { if (e.key === 'Enter') app.nextPlayer(); },
  };

  return {
    play, end, count: loadFruit,
    missing: (now, ms) => missing(G.crew, now, ms), goOnWithout: (now) => goOnWithout(G.crew, now),
    // After a pause he is asleep again: nobody is caught while getting back into place.
    resume() { if (G.hello > 0 || G.rules.phase === 'done') return; G.rules.calmDown(); asleep(); },
    debugLine: () => (G ? `GIANT   ${G.hello > 0 ? 'hello' : G.rules.phase} ${G.rules.t.toFixed(1)}/${G.rules.len.toFixed(1)}  pos ${G.rules.pos.toFixed(1)}  limit ${G.rules.moveLimit.toFixed(2)}` + G.crew.map((c, k) => `  | ${k + 1}: ${c.away ? 'away' : c.steps.from ?? 'no legs'} off ${c.statue.off.toFixed(2)} idle ${c.idle.toFixed(1)}`).join('') : ''),
  };
}
