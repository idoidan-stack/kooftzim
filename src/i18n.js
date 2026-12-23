// The languages. The Hebrew text itself is the key: t('שלום') or t`שלום ${name}!`, and lang/<code>.js
// holds { 'שלום': 'Hello', 'שלום {0}!': 'Hello {0}!' }. A text that has no translation stays in Hebrew
// (tests/lang.mjs finds those). The language is chosen once, when the page loads: a change loads it again.
// A new language: lang/<code>.js, a line in LANGS and in WORDS, HAVE in boot.js, a legal page, and FILES in sw.js.
import en from './lang/en.js';

export const LANGS = { he: { name: 'עברית', dir: 'rtl', speech: 'he-IL', voices: /^(he|iw)/i, woman: /hila|הילה|carmit|כרמית|female/i, man: /asaf|אסף|avri|אברי|\bmale/i }, en: { name: 'English', dir: 'ltr', speech: 'en-US', voices: /^en/i, woman: /aria|jenny|michelle|emma|ava\b|samantha|zira|libby|sonia|karen|moira|google us english|female/i, man: /guy|andrew|brian|christopher|eric|roger|steffan|david|mark|ryan|george|daniel|fred|alex|albert|\bmale/i } };

const WORDS = { en }, KEY = 'omiland.lang', page = typeof document !== 'undefined' && !!document.documentElement;
// boot.js, which runs before this, has chosen the language. The tests have no page: Hebrew.
export const lang = page && LANGS[document.documentElement.lang] ? document.documentElement.lang : 'he';
export const L = LANGS[lang], rtl = L.dir === 'rtl';
export function setLang(code) { try { localStorage.setItem(KEY, code); } catch { /* only until the page closes */ } const u = new URL(location.href); u.searchParams.delete('lang'); if (u.href === location.href) location.reload(); else location.replace(u); }

// Small links to the other languages (main.js listens to data-lang).
export const otherLangs = () => Object.entries(LANGS).filter(([c]) => c !== lang).map(([c, l]) => `<button class="lang-link" data-lang="${c}" data-nohand lang="${c}">${l.name}</button>`).join(' ');

const words = WORDS[lang];
export const fill = (text, values) => text.replace(/\{(\d)\}/g, (_, i) => values[i]);
export function t(text, ...values) {
  const key = typeof text === 'string' ? text : text.reduce((a, part, i) => `${a}{${i - 1}}${part}`);
  return fill(words?.[key] ?? key, values);
}

export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1); // "star" in a sentence, "Star" alone

// The texts that are written in index.html.
const HE = /[\u0590-\u05ff]/, NAMES = ['title', 'data-making', 'aria-label', 'placeholder', 'content'];
export function translatePage(root = document) {
  document.documentElement.classList.remove('wait');
  if (!words) return;
  for (const el of root.querySelectorAll('*')) {
    for (const a of NAMES) { const v = el.getAttribute(a); if (v && HE.test(v)) el.setAttribute(a, t(v)); }
    for (const n of el.childNodes) if (n.nodeType === 3 && HE.test(n.data)) { const s = n.data.trim(); n.data = n.data.replace(s, () => t(s)); }
  }
}
if (page) translatePage();
