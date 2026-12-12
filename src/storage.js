// Players, settings and best scores, kept in localStorage (stays on this computer).
import { DEFAULT_SETTINGS, MIN_AGE, MAX_AGE, ADULT_AGE } from './config.js';

const KEY_PLAYERS = 'kooftzim.players';
const KEY_SETTINGS = 'kooftzim.settings';
const KEY_BEST = 'kooftzim.best';

export const AVATARS = ['boy', 'girl', 'man', 'woman']; // see PEOPLE in human.js
const defaultAvatar = (age, i) => (age >= ADULT_AGE ? ['man', 'woman'] : ['boy', 'girl'])[i % 2];
export const COLORS = ['#ff7a00', '#18b663', '#4d7cff', '#e8407a'];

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
export function recordBest(name, meters) {
  const best = loadBest();
  if (!best[name] || meters > best[name]) {
    best[name] = meters;
    write(KEY_BEST, best);
    return true;
  }
  return false;
}
