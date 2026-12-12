// Players who play a turn together (one or two): who is here, who is missing.
// A crew is a list of { i: player number, motion, away }. `away` = left for good, so the
// others play on without waiting; a player who comes back joins in again.
export const present = (crew) => { const on = crew.filter((c) => !c.away); return on.length ? on : crew; };
export const missing = (crew, now, ms) => present(crew).filter((c) => c.motion.lostFor(now) > ms).map((c) => c.i);
export function welcomeBack(crew, now) { for (const c of crew) if (c.away && c.motion.presentFor(now) > 1000) c.away = false; }
// "Continue" was pressed although somebody is missing: the others go on without them.
export function goOnWithout(crew, now) {
  const gone = missing(crew, now, 1000);
  if (gone.length < present(crew).length) for (const c of crew) if (gone.includes(c.i)) c.away = true;
}
