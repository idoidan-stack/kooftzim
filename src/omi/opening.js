// The opening: Omi says hello and waits for a hand up. Then, once, everybody learns how to stop a game.
import { t } from '../i18n.js';
import { omi, oneHand } from './omi.js';

const TAUGHT = 'omiland.taught';
const taught = () => { try { return !!localStorage.getItem(TAUGHT); } catch { return false; } };
const setArc = (el, f, length) => { el.style.strokeDashoffset = String(length * (1 - f)); };

export function opening({ $, show, say, sfx, hand, go, seen, camera }) {
  let fill = 0, at = 0, greeted = false, asked = null, enteredAt = 0, learnedUntil = 0, sayAt = 0;
  const start = () => { sfx.unlock(); sfx.join(); go(taught() ? 'home' : 'teach'); };
  const finish = () => { try { localStorage.setItem(TAUGHT, '1'); } catch { /* ignore */ } go('home'); };
  // Omi asks for a wave only once a wave can be seen: the first visit ever loads for a while.
  const ASK = { wait: t('עוד רגע<br>מתחילים'), ready: t('נופפו לי<br>ונתחיל'), none: t('לחצו כאן<br>ונתחיל') };
  function ask(c) {
    if (c === asked) return; asked = c;
    $('open-ask').innerHTML = ASK[c]; $('open-go').classList.toggle('waking', c === 'wait');
    if (c === 'ready') say(t('נופפו לי, ונתחיל!'));
  }
  const teachText = (title, how) => { $('teach-title').innerHTML = title; $('teach-how').innerHTML = how; };
  $('open-hand').innerHTML = oneHand();
  $('open-go').addEventListener('click', start);
  $('teach-skip').addEventListener('click', finish);

  return {
    open: {
      enter() { fill = 0; at = enteredAt = performance.now(); greeted = false; asked = null; show($('open')); say(t('היי! אני אומי')); ask(camera()); },
      tick(now) { // a hand up, waving or still, fills the ring (real time, also on a slow computer)
        const dt = Math.max(0, Math.min(0.3, (now - at) / 1000)); at = now;
        ask(camera());
        if (!greeted && seen() && now - enteredAt > 4000) { greeted = true; say(t('אני רואה אתכם! יד למעלה, ונתחיל')); }
        fill = Math.max(0, Math.min(1, fill + (hand.side ? dt / 1.2 : -dt / 0.8)));
        setArc($('open-arc'), asked === 'wait' ? 0.25 : fill, 276.5);
        if (fill >= 1) start();
      },
      key(e) { if (e.key === 'Enter' || e.key === ' ') start(); },
      back() {},
    },
    teach: {
      enter() {
        learnedUntil = 0; sayAt = performance.now() + 9000;
        $('teach-omi').innerHTML = omi('cross', { sticker: 8, shadow: false });
        teachText(t('רוצים<br>לעצור?'), t('מצליבים ידיים, כמו Omi.<br>נסו עכשיו!'));
        show($('teach-skip')); show($('teach'));
        say(t('רוצים לעצור משחק? מצליבים ידיים, כמו אומי. נסו עכשיו!'));
      },
      tick(now) {
        if (learnedUntil) { if (now > learnedUntil) finish(); return; }
        setArc($('teach-arc'), hand.crossFill, 289);
        if (hand.takeCross()) {
          learnedUntil = now + 2800; setArc($('teach-arc'), 1, 289);
          $('teach-omi').innerHTML = omi('cheer', { sticker: 8, shadow: false });
          teachText(t('יש!<br>הצלחתם'), t('ככה עוצרים כל משחק, מתי שרוצים.'));
          show($('teach-skip'), false); sfx.fanfare(); say(t('מעולה! ככה עוצרים כל משחק'));
        } else if (now > sayAt) { sayAt = now + 12000; say(t('מצליבים ידיים על החזה, ומחזיקים רגע')); }
      },
      key(e) { if (e.key === 'Enter') finish(); },
      back() { finish(); },
    },
  };
}
