// The library: a shelf of posters. A hand that rests on a poster shows that game in the big
// picture and says its name; a full ring (or a click) opens it.
import { GAMES } from '../platform/games.js';
import { peekBody, peekHands } from './omi.js';

const LAST = 'omiland.last';
const lastGame = () => { try { return localStorage.getItem(LAST); } catch { return null; } };
export const picture = (id) => `assets/games/${id}.webp`, posterPicture = (id) => `assets/games/${id}-poster.webp`;
// A title in two short lines, like on a poster.
export const twoLines = (name) => {
  const w = name.split(' '), k = Math.ceil(w.length / 2);
  return w.length > 1 ? `${w.slice(0, k).join(' ')}<br>${w.slice(k).join(' ')}` : name;
};

export function library({ $, show, say, sfx, hand, open }) {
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
  function shelf() {
    const n = room(); from = Math.max(0, Math.min(GAMES.length - n, from));
    $('shelf').innerHTML = GAMES.slice(from, from + n).map((g) => `<button class="poster" data-game="${g.id}" style="--c:${g.color}"><img src="${posterPicture(g.id)}" alt=""><b>${twoLines(g.name)}</b></button>`).join('');
    for (const b of $('shelf').children) {
      b.addEventListener('click', () => choose(b.dataset.game));
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') paint(b.dataset.game); });
    }
    paint(hero);
  }
  function more() { // the next games; after the last ones, the first again
    const n = room(), end = GAMES.length - n;
    from = from >= end ? 0 : Math.min(end, from + n); hero = GAMES[from].id; shelf();
  }
  function choose(id) { hero = id; try { localStorage.setItem(LAST, id); } catch { /* ignore */ } open(id); }
  function bringIn(id) {
    const i = GAMES.findIndex((g) => g.id === id), n = room();
    if (i < from) from = i; else if (i >= from + n) from = i - n + 1;
    hero = id; shelf();
  }

  $('peek').innerHTML = peekBody(); $('peek-hands').innerHTML = peekHands();
  $('shelf-more').addEventListener('click', more);
  $('hero-play').addEventListener('click', () => { sfx.unlock(); choose(hero); });
  window.addEventListener('resize', () => { if (!$('home').hidden) shelf(); });
  return {
    enter() { show($('home')); bringIn(hero); },
    hover(el) { // by hand: a moment of rest first, so a passing hand changes nothing
      const id = el.dataset.game; clearTimeout(resting);
      if (id) resting = setTimeout(() => { if (hand.target === el && id !== hero) { paint(id); say(game(id).name); } }, 280);
    },
    key(e) {
      if (e.key === 'Enter') { choose(hero); return; }
      const step = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (!step) return;
      bringIn(GAMES[(GAMES.findIndex((g) => g.id === hero) + step + GAMES.length) % GAMES.length].id);
    },
  };
}
