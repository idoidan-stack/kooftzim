// node tests/lang.mjs — is every text of the game translated? No Hebrew left outside t(), no missing or unused key, the same {0} {1}.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { LANGS, fill, t } from '../src/i18n.js';
import { keyOf } from '../src/storage.js';
import en from '../src/lang/en.js';
if (!process.execArgv.includes('--expose-internals')) { process.stdout.write(execFileSync(process.execPath, ['--expose-internals', new URL(import.meta.url).pathname.replace(/^\/(?=[A-Z]:)/, '').replaceAll('%20', ' ')])); process.exit(0); }
const { createRequire } = await import('node:module'), need = createRequire(import.meta.url);
const acorn = need('internal/deps/acorn/acorn/dist/acorn'), walk = need('internal/deps/acorn/acorn-walk/dist/walk'); // Node's own copy: nothing to install
const root = new URL('../', import.meta.url), read = (f) => readFileSync(new URL(f, root), 'utf8'), HE = /[\u0590-\u05ff]/;
const files = []; (function dir(d) { for (const n of readdirSync(new URL(d, root))) { const p = `${d}/${n}`; if (statSync(new URL(p, root)).isDirectory()) dir(p); else if (/\.js$/.test(n)) files.push(p); } })('src');
const keys = new Map(), bare = [], add = (k, f) => { if (HE.test(k)) keys.set(k, f); };
for (const f of files.filter((x) => !/src\/(lang\/|i18n\.js|boot\.js|storage\.js|perf\.js|blink\/check\.js)/.test(x))) {
  walk.fullAncestor(acorn.parse(read(f), { ecmaVersion: 'latest', sourceType: 'module' }), (x, _, up) => {
    const by = up[up.length - 2], T = (n) => n && ['t', 'tr'].includes(n.name);
    if (x.type === 'Literal' && typeof x.value === 'string' && HE.test(x.value) && x.value.length > 1) { if (by.type === 'CallExpression' && T(by.callee)) add(x.value, f); else bare.push(`${f}: ${x.raw.slice(0, 60)}`); }
    if (x.type === 'TemplateLiteral' && x.quasis.some((q) => HE.test(q.value.cooked))) { if (by.type === 'TaggedTemplateExpression' && T(by.tag)) add(x.quasis.map((q, i) => (i ? `{${i - 1}}` : '') + q.value.cooked).join(''), f); else bare.push(`${f}: ${x.quasis[0].value.cooked.slice(0, 60)}`); }
  });
}
const html = read('index.html').replace(/<!--[\s\S]*?-->/g, '');
for (const [, a, b] of html.matchAll(/>([^<]+)<|(?:title|data-making|aria-label|placeholder|content)="([^"]*)"/g)) add((a ?? b).trim(), 'index.html');
assert.deepEqual(bare, [], 'Hebrew outside t()');
for (const f of files.concat('src/omi/omi.css')) if (/\.css$/.test(f)) assert.doesNotMatch(read(f).replace(/\/\*[\s\S]*?\*\//g, ''), HE, f);
const holes = (s) => [...new Set(s.match(/\{\d\}/g) ?? [])].sort().join();
for (const [k, f] of keys) { assert.ok(en[k], `not translated (${f}): ${k}`); assert.equal(holes(en[k]), holes(k), k); assert.doesNotMatch(en[k], HE, k); }
for (const k of Object.keys(en)) assert.ok(keys.has(k), `not used any more: ${k}`);
const have = read('src/boot.js').match(/HAVE = \[([^\]]+)\]/)[1].match(/\w+/g); assert.deepEqual(have, Object.keys(LANGS), 'boot.js and i18n.js know the same languages');
assert.equal(fill('{1} and {0}', ['a', '{1}']), '{1} and a'); assert.equal(t`שלום ${3}!`, 'שלום 3!');
assert.equal(keyOf('Player 2'), 'שחקן 2'); assert.equal(keyOf('שחקן 2'), 'שחקן 2'); assert.equal(keyOf('Player 22'), 'Player 22');
// which language is chosen on the first visit
const boot = read('src/boot.js');
const first = (languages, zone, { kept = null, q = '' } = {}) => {
  const el = { classList: { add() {} } }, doc = { documentElement: el, getElementById: () => null, createElement: () => ({ getContext: () => ({ getExtension: () => null }) }) };
  new Function('document', 'navigator', 'location', 'localStorage', 'Intl', 'addEventListener', 'URLSearchParams', boot)(doc, { languages }, { search: q, protocol: 'http:', hostname: 'x' }, { getItem: () => kept }, { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: zone }) }) }, () => {}, URLSearchParams); return el.lang;
};
assert.equal(first(['he-IL'], 'Europe/Paris'), 'he'); assert.equal(first(['iw'], ''), 'he'); assert.equal(first(['en-US', 'he'], 'America/New_York'), 'he'); assert.equal(first(['en-US'], 'Asia/Jerusalem'), 'he');
assert.equal(first(['en-GB'], 'Europe/London'), 'en'); assert.equal(first(['fr-FR', 'en'], 'Europe/Paris'), 'en'); assert.equal(first(['ja'], 'Asia/Tokyo'), 'en');
assert.equal(first(['he'], 'Asia/Jerusalem', { kept: 'en' }), 'en'); assert.equal(first(['he'], '', { q: '?lang=en' }), 'en'); assert.equal(first(['en'], '', { kept: 'xx' }), 'en');
console.log(`ok: ${keys.size} texts`);
