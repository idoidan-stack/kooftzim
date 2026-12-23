// The screen furniture shared by the star-collecting games (Moon Guards, Wings): a time bar,
// a star counter, a big card that shows what to do, and the end screen.
import { t, cap } from '../i18n.js';
import { addTotal } from '../storage.js';
import { missing, goOnWithout, welcomeBack } from './crew.js';

export function playHud(app) {
  const { $, show } = app;
  let cardUntil = 0, shown = -1;
  return {
    open(who, { stars = true } = {}) { show($('play-stars'), stars); $('play-who').innerHTML = who.map(app.avatarHtml).join(''); shown = -1; this.stars(0); this.time(0); show($('play-card'), false); show($('play-hud')); },
    stars(n) { if (n !== shown) { const el = $('play-stars'); if (shown >= 0 && n > shown) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } shown = n; $('play-count').textContent = n; } },
    time(k) { $('play-bar').style.width = `${(Math.min(1, k) * 100).toFixed(1)}%`; },
    card(icon, text, now, ms) { $('play-icon').textContent = icon; $('play-word').textContent = cap(text); show($('play-card')); cardUntil = now + ms; },
    tick(now) { if (cardUntil && now > cardUntil) { cardUntil = 0; show($('play-card'), false); } },
    hint(text) { const el = $('play-hint'); if (el.textContent !== text) el.textContent = text; show(el, !!text); },
  };
}

// Pausing when somebody leaves, the same for every game that is played together.
// → false when the game was paused now.
export function watchCrew(app, crew, now, playing) {
  if (app.hand.takeCross()) { app.pauseGame('manual', now); return false; }
  welcomeBack(crew, now);
  if (playing && app.cameraOk() && missing(crew, now, 2000).length) { app.pauseGame('lost', now); return false; }
  return true;
}
export const crewApi = (get) => ({ missing: (now, ms) => missing(get(), now, ms), goOnWithout: (now) => goOnWithout(get(), now) });

// result() → { who, stars, title, extra }
export function scoreEnd(app, game, result) {
  const { $, show, say } = app;
  let autoAt = 0;
  return {
    enter() {
      const r = result(), free = r.stars == null, totals = addTotal(game, r.who.map(app.playerName), r.stars ?? 0), next = app.nextNames();
      $('play-end-title').textContent = r.title;
      $('play-end-count').innerHTML = `${free ? '' : `<span>⭐ × ${r.stars}</span>`}${r.extra ? `<span>${r.extra}</span>` : ''}`;
      $('play-end-total').textContent = r.who.length > 1 ? t`${r.who.map(app.playerName).join(t(' ו'))} ביחד` : free ? '' : t`עד עכשיו: ${totals[0]} כוכבים`;
      $('play-next').textContent = next ? t`עכשיו: ${next}` : t('עוד פעם');
      show($('play-end')); say(r.say);
      autoAt = next ? performance.now() + 12000 : Infinity;
    },
    tick(now) { if (app.hand.active) autoAt = Math.max(autoAt, now + 4000); if (now > autoAt) app.nextPlayer(); },
    key(e) { if (e.key === 'Enter') app.nextPlayer(); },
  };
}
