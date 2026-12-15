import { stanceOf, worst, StanceCoach } from '../src/platform/stance.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
// a body standing at mirror-x = mx, shoulders at y = top, hips at y = hip; hide = points not seen
const body = ({ mx = 0.5, top = 0.3, hip = 0.55, hide = [] } = {}) => {
  const a = new Float32Array(33 * 4);
  for (let i = 0; i < 33; i++) {
    const y = i <= 10 ? top - 0.1 : i <= 22 ? top : i <= 26 ? hip : hip + 0.35;
    a[i * 4] = 1 - mx + (i % 2 ? 0.03 : -0.03); a[i * 4 + 1] = Math.min(y, 1.2); a[i * 4 + 3] = hide.includes(i) ? 0.1 : 0.9;
  }
  return a;
};
ok(stanceOf(null) === 'none', 'nobody');
ok(stanceOf(body()) === 'good', 'good');
ok(stanceOf(body({ hide: [23, 24, 25, 26, 27, 28] })) === 'close', 'too close');
ok(stanceOf(body({ hide: [27, 28] })) === 'feet', 'feet cut');
ok(stanceOf(body({ top: 0.45, hip: 0.52 })) === 'far', 'too far');
ok(stanceOf(body({ mx: 0.85 })) === 'left', 'on the right of the screen: go left');
ok(stanceOf(body({ mx: 0.15 })) === 'right', 'on the left: go right');
ok(stanceOf(body({ mx: 0.85 }), true) === 'good', 'two players may stand at the side');
ok(stanceOf(body({ mx: 0.96 }), true) === 'left', 'but not at the edge');
ok(worst(['good', 'far', 'close']) === 'close', 'most urgent first');
const c = new StanceCoach();
ok(c.update('close', 0) === 'close', 'first advice at once');
ok(c.update('good', 100) === 'close' && c.update('good', 800) === 'good', 'no flicker');
ok(c.speak(900, true) === null, 'praise needs an advice said before');
c.update('feet', 1000); c.update('feet', 1700);
ok(c.speak(2000, true) === null && c.speak(3600, true)?.includes('רגליים'), 'said after a while');
ok(c.speak(3700, true) === null, 'not twice');
c.update('good', 4000); c.update('good', 4700);
ok(c.speak(6600, true)?.includes('מצוין'), 'praise after the advice');
ok(c.speak(9000, false) === null, 'quiet screens');
console.log(bad ? `${bad} failed` : 'ok, stance');
process.exit(bad ? 1 : 0);
