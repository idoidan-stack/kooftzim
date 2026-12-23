// node tests/legal.mjs — is the site ready for the public? Nothing left to fill in, links that exist, and no way out for data.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), has = (f) => existsSync(new URL(`../${f}`, import.meta.url));
const pages = ['legal.html', 'legal-en.html'], index = read('index.html'), idsOf = (f) => new Set([...read(f).matchAll(/id="([^"]+)"/g)].map((m) => m[1])), ids = idsOf(pages[0]);
for (const p of pages) {
  assert.deepEqual([...idsOf(p)], [...ids], `${p}: the same parts`); assert.equal(read(p).match(/<(li|p|h3)[ >]/g).length - (p === 'legal-en.html' ? 1 : 0), read(pages[0]).match(/<(li|p|h3)[ >]/g).length, `${p}: the same number of paragraphs (and one line about which text applies)`);
  for (const [, href] of read(p).matchAll(/href="([^"]+)"/g)) assert.ok(/^(https|mailto):/.test(href) || (href[0] === '#' ? ids.has(href.slice(1)) : has(href)), href);
}
const js = []; (function walk(d) { for (const n of readdirSync(new URL(`../${d}`, import.meta.url))) { const p = `${d}/${n}`; if (statSync(new URL(`../${p}`, import.meta.url)).isDirectory()) walk(p); else if (/\.js$/.test(n)) js.push(p); } })('src');
for (const f of js) for (const [, id] of read(f).matchAll(/legal(?:-en)?\.html#(\w+)/g)) assert.ok(ids.has(id), `${f}: ${id}`);
assert.match(index, /connect-src 'self' data: blob:;/); assert.doesNotMatch(index, /<script>/);
assert.match(read('vendor/mediapipe/vision_bundle.mjs'), /async send\(t,e,r\)\{return void/, 'the usage reports of the body detection must stay off');
for (const f of js) for (const [, key] of read(f).matchAll(/'((?:[a-z]+)\.[a-z]+)';/g)) if (/localStorage/.test(read(f))) assert.match(key, /^(kooftzim|omeriland|omiland)\./, `${f}: ${key} would survive "delete all"`);
const { FILES } = { FILES: [...read('sw.js').matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]) };
for (const f of FILES) assert.ok(!f || has(f), `sw.js: ${f}`);
for (const f of js.filter((x) => !/perf|blink\/check/.test(x))) assert.ok(FILES.includes(f), `not saved for offline: ${f}`);
const left = pages.flatMap((p) => read(p).match(/\[(?:להשלמה|to be completed)[^\]]*\]/g) ?? []);
if (left.length) { console.log(`NOT READY for the public: ${left.length} places wait for the owner's name and address in ${pages.join(' and ')}`); process.exitCode = 1; } else console.log('ok');
