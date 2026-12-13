// node tests/live.mjs [address] — after an upload: is every file on the site exactly the one in the
// last commit? (Once GitHub Pages published 30 empty files and still said "success".)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const site = process.argv[2] ?? 'https://idoidan-stack.github.io/kooftzim/', git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1e8 });
const files = git('ls-tree', '-r', 'HEAD').trim().split(/\r?\n/).map((l) => { const [meta, name] = l.split('\t'); return { name, hash: meta.split(' ')[2] }; }).filter((f) => !f.name.startsWith('.')), bad = [];
async function check(f, again = 2) {
  try { const r = await fetch(`${site}${f.name}?check=${Date.now()}`, { cache: 'no-store' }), b = Buffer.from(await r.arrayBuffer()), h = createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex'); if (r.ok && h === f.hash) return; if (again) return check(f, again - 1); bad.push(`${f.name}: ${r.status}, ${b.length} bytes`); }
  catch (err) { if (again) return check(f, again - 1); bad.push(`${f.name}: ${err.message}`); }
}
const queue = [...files]; await Promise.all(Array.from({ length: 8 }, async () => { while (queue.length) await check(queue.shift()); }));
console.log(bad.length ? `BAD ${bad.length} of ${files.length}\n${bad.join('\n')}` : `ok, all ${files.length} files`); process.exitCode = bad.length ? 1 : 0;
