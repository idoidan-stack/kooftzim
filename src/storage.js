// Players, settings and best scores, kept in localStorage (stays on this computer).
import { DEFAULT_SETTINGS, MIN_AGE, MAX_AGE, ADULT_AGE } from './config.js';

const KEY_PLAYERS = 'kooftzim.players';
const KEY_SETTINGS = 'kooftzim.settings';
const KEY_BEST = 'kooftzim.best';
const KEY_GARDENS = 'omeriland.gardens';
const KEY_FRUIT = 'omeriland.fruit';
const KEY_STARS = 'omeriland.stars';

export const AVATARS = ['boy', 'girl', 'boy2', 'girl2', 'man', 'woman', 'grandpa', 'grandma']; // see PEOPLE in human-look.js
const defaultAvatar = (age, i) => (age >= ADULT_AGE ? ['man', 'woman'] : ['boy', 'girl'])[i % 2];
export const COLORS = ['#ff7a00', '#18b663', '#4d7cff', '#e8407a'];

// A player without a name is "Player 1" on the screen, in any language, and one and the same here: the progress stays when the language changes.
export const keyOf = (name) => String(name).replace(/^(?:שחקן|Player) ([1-4])$/, 'שחקן $1');

function read(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
}

export function loadPlayers() {
  const list = read(KEY_PLAYERS, null);
  if (!Array.isArray(list) || !list.length) return [{ name: '', age: 6, avatar: AVATARS[0] }];
  return list.slice(0, 4).map((p, i) => {
    const age = Math.min(MAX_AGE, Math.max(MIN_AGE, parseInt(p.age, 10) || 6));
    return { name: String(p.name ?? '').slice(0, 14), age, avatar: AVATARS.includes(p.avatar) ? p.avatar : defaultAvatar(age, i) };
  });
}
export function savePlayers(players) {
  write(KEY_PLAYERS, players.map(({ name, age, avatar }) => ({ name, age, avatar })));
}

export function loadSettings() {
  return { ...DEFAULT_SETTINGS, ...read(KEY_SETTINGS, {}) };
}
export function saveSettings(s) { write(KEY_SETTINGS, s); }

export function loadBest() { return read(KEY_BEST, {}); }
// Returns true if this is a new personal best.
export function recordBest(who, meters) {
  const name = keyOf(who);
  const best = loadBest();
  if (!best[name] || meters > best[name]) {
    best[name] = meters;
    write(KEY_BEST, best);
    return true;
  }
  return false;
}

// The Magic Garden: { visits, plants: [{ k: kind, g: growth 0..1, s: seed }] } per player name.
// A player who played without a name and then typed one keeps their garden (fallback = the old name).
export function loadGarden(who, old = null) {
  const name = keyOf(who), fallback = old && keyOf(old);
  const all = read(KEY_GARDENS, {});
  if (!all[name] && fallback && fallback !== name && all[fallback]) { all[name] = all[fallback]; delete all[fallback]; write(KEY_GARDENS, all); }
  const g = all[name];
  const plants = (Array.isArray(g?.plants) ? g.plants : []).filter((p) => ['tree', 'sun', 'patch'].includes(p?.k) && p.g > 0)
    .map((p) => ({ k: p.k, g: Math.min(1, +p.g), s: Math.abs(parseInt(p.s, 10)) || 1 }));
  return { visits: Math.max(0, parseInt(g?.visits, 10) || 0), plants };
}
export function saveGarden(who, garden) {
  const name = keyOf(who);
  const all = read(KEY_GARDENS, {}), grown = garden.plants.filter((p) => p.g > 0);
  const plants = ['tree', 'sun', 'patch'].flatMap((k) => grown.filter((p) => p.k === k).slice(-12)); // as many as are drawn
  all[name] = { visits: garden.visits, plants: plants.map(({ k, g, s }) => ({ k, g: +g.toFixed(2), s })) };
  write(KEY_GARDENS, all);
}

// The Sleeping Giant: how much glowing fruit each player has collected so far.
export function loadFruit(name) { return Math.max(0, parseInt(read(KEY_FRUIT, {})[keyOf(name)], 10) || 0); }
export function addFruit(names, n) { // everybody in the team gets all of it → the new totals
  const all = read(KEY_FRUIT, {});
  const totals = names.map(keyOf).map((name) => (all[name] = Math.max(0, parseInt(all[name], 10) || 0) + n));
  write(KEY_FRUIT, all); return totals;
}

// Stars collected so far in the other games: { game: { player name: stars } }.
export function loadTotal(game, name) { return Math.max(0, parseInt(read(KEY_STARS, {})[game]?.[keyOf(name)], 10) || 0); }
export function addTotal(game, names, n) {
  const all = read(KEY_STARS, {}), mine = (all[game] ??= {});
  const totals = names.map(keyOf).map((name) => (mine[name] = Math.max(0, parseInt(mine[name], 10) || 0) + n));
  write(KEY_STARS, all); return totals;
}
