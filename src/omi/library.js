// The library: a shelf of posters. A hand that rests on a poster shows that game in the big
// picture and says its name; a full ring (or a click) opens it.
import { GAMES } from '../platform/games.js';
import { rtl } from '../i18n.js';
import { peekBody, peekHands } from './omi.js';

const LAST = 'omiland.last';
const lastGame = () => { try { return localStorage.getItem(LAST); } catch { return null; } };
export const picture = (id) => `assets/games/${id}.webp`, posterPicture = (id) => `assets/games/${id}-poster.webp`;
// A title in two short lines, like on a poster.
export const twoLines = (name) => {
  const w = name.split(' '), k = Math.ceil(w.length / 2);
  return w.length > 1 ? `${w.slice(0, k).join(' ')}<br>${w.slice(k).join(' ')}` : name;
};

export function library({ $, show, say, sfx, hand, open, big = () => false }) {
  const game = (id) => GAMES.find((g) => g.id === id);
  let hero = game(lastGame()) ? lastGame() : GAMES[0].id; // the game in the big picture
  let from = 0, drawn = null, layer = 0, resting = 0;
  // as many posters as the width has room for
  const room = () => Math.max(4, Math.min(GAMES.length, Math.floor((innerWidth / parseFloat(getComputedStyle(document.documentElement).fontSize) - 2.18) / 1.74)));

  function paint(id) {
    const g = game(id); hero = id;
    $('hero-name').innerHTML = `<span>${twoLines(g.name)}</span>`; $('hero-about').textContent = g.about;
    for (const b of $('shelf').children) b.classList.toggle('on', b.dataset.game === id);
    if (drawn === id) return;
    drawn = id; layer = 1 - layer;
    const img = $('hero').children[layer], old = $('hero').children[1 - layer];
    img.src = picture(id);
    img.decode().catch(() => {}).then(() => { if (drawn === id) { img.classList.add('on'); old.classList.remove('on'); } }); // the old one stays until the new one is ready
  }
  // Big moves: the chosen game is always in the middle, its neighbours around it, and the row has no end.
  const at = (k) => GAMES[((k % GAMES.length) + GAMES.length) % GAMES.length], where = () => GAMES.findIndex((g) => g.id === hero);
  function shelf() {
    const n = room(); from = Math.max(0, Math.min(GAMES.length - n, from));
    const half = Math.floor((innerWidth / parseFloat(getComputedStyle(document.documentElement).fontSize) - 3.6) / 3.48), list = big() ? Array.from({ length: Math.min(GAMES.length - 1, half * 2) + 1 }, (_, k) => at(where() + k - half)) : GAMES.slice(from, from + n);
    $('home').classList.toggle('big', big());
    $('shelf').innerHTML = list.map((g) => `<button class="poster" data-game="${g.id}" style="--c:${g.color}"><img src="${posterPicture(g.id)}" alt=""><b>${twoLines(g.name)}</b></button>`).join('');
    for (const b of $('shelf').children) {
      b.addEventListener('click', () => choose(b.dataset.game));
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !big()) paint(b.dataset.game); });
    }
    paint(hero);
  }
  function more() { // the next games; after the last ones, the first again
    const n = room(), end = GAMES.length - n;
    from = from >= end ? 0 : Math.min(end, from + n); hero = GAMES[from].id; shelf();
  }
  function step(d) { hero = at(where() + (rtl ? -d : d)).id; shelf(); sfx.hover(); say(game(hero).name); } // d = +1: to the right of the screen, where the game before is in Hebrew and the next one in English
  function choose(id) { hero = id; try { localStorage.setItem(LAST, id); } catch { /* ignore */ } open(id); }
  function bringIn(id) {
    const i = GAMES.findIndex((g) => g.id === id), n = room();
    if (i < from) from = i; else if (i >= from + n) from = i - n + 1;
    hero = id; shelf();
  }

  if (!rtl) for (const a of ['title', 'aria-label']) { const l = $('side-left'), r = $('side-right'), x = l.getAttribute(a); l.setAttribute(a, r.getAttribute(a)); r.setAttribute(a, x); }
  $('peek').innerHTML = peekBody(); $('peek-hands').innerHTML = peekHands();
  $('shelf-more').addEventListener('click', more); $('side-left').addEventListener('click', () => step(-1)); $('side-right').addEventListener('click', () => step(1));
  $('hero-play').addEventListener('click', () => { sfx.unlock(); choose(hero); });
  window.addEventListener('resize', () => { if (!$('home').hidden) shelf(); });
  return {
    enter() { show($('home')); bringIn(hero); }, step, play: () => choose(hero),
    hover(el) { // by hand: a moment of rest first, so a passing hand changes nothing
      const id = el.dataset.game; clearTimeout(resting);
      if (id) resting = setTimeout(() => { if (hand.target === el && id !== hero) { paint(id); say(game(id).name); } }, 280);
    },
    key(e) {
      if (e.key === 'Enter') { choose(hero); return; }
      const side = { ArrowLeft: -1, ArrowRight: 1 }[e.key], step0 = rtl ? -side : side; if (!side) return;
      if (big()) { step(side); return; }
      bringIn(GAMES[(GAMES.findIndex((g) => g.id === hero) + step0 + GAMES.length) % GAMES.length].id);
    },
  };
}
