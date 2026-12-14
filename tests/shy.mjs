// node tests/shy.mjs — the rules of the shy friend, with simple pretend players.
import assert from 'node:assert/strict';
import { SHY, SHY_AGES, byAges } from '../src/config.js';
import { ShyRules } from '../src/shy/rules.js';

function play(ages, { kind = 'good', visits = 0, away = null } = {}) {
  const d = byAges(SHY_AGES, ages), r = new ShyRules(SHY, d, ages.length, { visits }), n = {}, dt = 1 / 30, beat = ages.map((_, i) => i * 0.3); let t = 0, near = 0;
  for (; t < 600 && !r.done; t += dt) {
    const k = r.kind, go = r.phase === 'do' && r.t > 0.8;
    const inputs = ages.map((_, i) => {
      if (away === i) return null; const idle = { steps: 0, moved: false, low: false, wave: false, raised: 0, sways: 0, shakes: 0, hug: false }; if (kind === 'lazy') return idle;
      beat[i] += dt * (kind === 'runner' ? 6.5 : 1.8); const hit = beat[i] > 1 ? ((beat[i] -= 1), 1) : 0, wild = kind === 'wild' && k === 'wait' && r.frights < 6 && r.t > 0.5;
      return { steps: go && k === 'come' ? hit : 0, moved: wild, low: go && k === 'low', wave: go && k === 'wave', raised: go && k === 'up' ? hit : 0, sways: k === 'sway' ? hit : 0, shakes: k === 'shake' ? hit * 2 : 0, hug: go && k === 'open' };
    });
    for (const e of r.update(dt, inputs)) { n[e.type] = (n[e.type] ?? 0) + 1; }
    assert.ok(r.near >= near - 1e-9 && r.near <= 1.0001, 'he is never farther than before'); near = r.near; assert.ok(Number.isFinite(r.progress));
  }
  return { r, t, n };
}
for (const ages of [[4], [8], [13], [6, 13], [4, 4]]) {
  const a = play(ages), lazy = play(ages, { kind: 'lazy' }), wild = play(ages, { kind: 'wild' }), fast = play(ages, { kind: 'runner' }), next = play(ages, { visits: 2 });
  console.log(ages.join('+'), `${a.t.toFixed(0)} s stars ${a.r.stars} signs ${a.r.list.length} | lazy ${lazy.t.toFixed(0)} s stars ${lazy.r.stars} | wild ${wild.t.toFixed(0)} s frights ${wild.r.frights} | running ${fast.t.toFixed(0)} s frights ${fast.r.frights} | again ${next.t.toFixed(0)} s`);
  assert.ok(a.r.done && a.r.near > 0.99 && !a.r.frights && a.t > 70 && a.t < 180, `${a.t}`); assert.ok(lazy.r.done && lazy.t < 300 && lazy.r.stars < a.r.stars); assert.ok(wild.r.done && wild.r.frights === 6); assert.ok(fast.r.done && fast.r.frights >= 1 && fast.r.frights < 9 && fast.t < 220); assert.ok(next.r.done && next.t < a.t);
}
assert.ok(play([6, 8], { away: 1 }).r.done, 'one of two went away'); console.log('ok');
