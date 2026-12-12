// Two players at the same time: who is who.
//
// Each player has a side. The first player stands on the right side of the (mirrored)
// picture, the second on the left, the same order as their cards in the lobby.
import { readBody } from '../motion.js';

export class Seats {
  constructor() { this.x = [0.7, 0.3]; } // last known place of each player (mirrored, 0 = left edge)
  reset() { this.x = [0.7, 0.3]; }

  // people = [{ landmarks, world }] in any order → [person | null, person | null]
  assign(people) {
    const seen = [];
    for (const p of people ?? []) {
      const b = readBody(p.landmarks);
      if (!b) continue;
      // the detector sometimes finds the same person twice: keep one
      if (seen.some((q) => Math.abs(q.b.hipX - b.hipX) < b.torso * 0.35 && Math.abs(q.b.shY - b.shY) < b.torso * 0.5)) continue;
      seen.push({ p, b });
    }
    const out = [null, null];
    if (seen.length >= 2) {
      seen.sort((q, r) => r.b.torso - q.b.torso).splice(2); // the two nearest people
      seen.sort((q, r) => r.b.hipX - q.b.hipX);
      seen.forEach((q, k) => { out[k] = q.p; this.x[k] = q.b.hipX; });
    } else if (seen.length) {
      const { p, b } = seen[0], k = Math.abs(b.hipX - this.x[0]) <= Math.abs(b.hipX - this.x[1]) ? 0 : 1;
      out[k] = p; this.x[k] = b.hipX;
    }
    return out;
  }
}

// Which of the players is using the screen now: the highest raised hand, or crossed arms.
export class HandPicker {
  constructor() { this.who = 0; }
  pick(people) {
    const score = (p) => {
      const lm = p?.landmarks; if (!lm) return -9;
      const y = (i) => lm[i * 4 + 1], x = (i) => lm[i * 4], sh = (y(11) + y(12)) / 2, torso = Math.max(0.03, (y(23) + y(24)) / 2 - sh);
      const crossed = x(15) < x(16) && [15, 16].every((w) => y(w) > sh - torso * 0.25 && y(w) < sh + torso * 0.95); // wrists on the opposite sides
      return (sh - Math.min(y(15), y(16))) / torso + (crossed ? 5 : 0);
    };
    const s = people.map(score), other = 1 - this.who;
    const changed = s[other] > s[this.who] + 0.4;
    if (changed) this.who = other;
    return { person: people[this.who], changed };
  }
}
