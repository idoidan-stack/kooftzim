// Omi, the host of Omi Land, drawn from a few simple shapes (SVG text).
// A letter O with a face in it, and big yellow hands: the hand is the remote.
export const C = { ring: '#12a594', ringHi: '#2cc9b3', ringLo: '#0b7f74', face: '#c9f7ea', faceLo: '#9fe9d8', hand: '#ffc629', handLo: '#f0a400', palm: '#ffe08a', ink: '#17303a', cheek: '#ff8d7a', mouth: '#7a1f3a', tongue: '#ff7d8a' };
let uid = 0;
const n = (v) => +v.toFixed(1);

// one hand: 3 fingers and a thumb. side: 1 = thumb on the left. fist: closed
export function hand(x, y, rot, side, s, o, kind = 'open') {
  const f = kind === 'open' ? [[-24, -30, -30, -58], [0, -36, 0, -70], [24, -30, 30, -58]] : [];
  const w = 21, t = [[-30 * side, 6, -56 * side, -14]];
  const line = (l, c, k) => `<line x1="${l[0]}" y1="${l[1]}" x2="${l[2]}" y2="${l[3]}" stroke="${c}" stroke-width="${k}" stroke-linecap="round"/>`;
  const g = `transform="translate(${n(x)} ${n(y)}) rotate(${rot}) scale(${s})"`;
  if (o) return `<g ${g}>${[...f, ...t].map((l) => line(l, o.c, w + o.w * 2 / s)).join('')}<ellipse rx="${38 + o.w / s}" ry="${38 + o.w / s}" fill="${o.c}"/></g>`;
  return `<g ${g}>${[...f, ...t].map((l) => line(l, C.hand, w)).join('')}<ellipse rx="38" ry="38" fill="${C.hand}"/>${kind === 'open' ? `<ellipse cy="5" rx="23" ry="21" fill="${C.palm}"/>` : `<path d="M-14 -20v16M2 -23v16M18 -19v14" stroke="${C.handLo}" stroke-width="5" stroke-linecap="round" fill="none"/>`}</g>`;
}
// arms: [elbow x, elbow y, hand x, hand y, hand rotation, kind]
export const POSE = {
  wave: { L: [58, 250, 74, 330, 190, 'open'], R: [372, 190, 372, 78, 14, 'open'], mouth: 'big' },
  up: { L: [52, 250, 78, 326, 188, 'open'], R: [345, 150, 330, 34, 0, 'open'], mouth: 'big' },
  cheer: { L: [28, 190, 28, 72, -16, 'open'], R: [372, 190, 372, 72, 16, 'open'], mouth: 'big', legs: 'jump' },
  side: { L: [50, 260, 72, 336, 190, 'open'], R: [350, 236, 438, 214, 80, 'open'], mouth: 'big', look: [8, 0] },
  stand: { L: [50, 260, 72, 336, 190, 'open'], R: [350, 260, 328, 336, 170, 'open'], mouth: 'smile' },
  peek: { L: [60, 250, 70, 300, 0, 'open'], R: [340, 250, 330, 300, 0, 'open'], mouth: 'smile', look: [0, 6] },
  cross: { L: [66, 352, 300, 250, 42, 'open', 1], R: [334, 352, 100, 250, -42, 'open', 1], mouth: 'smile', x: true },
};
export function omi(pose, { sticker = 0, stickerColor = '#fff', crop = '', style = '', cls = '', look, shadow = true, label = '' } = {}) {
  const P = POSE[pose], k = `o${++uid}`, e = look ?? P.look ?? [0, 0];
  const legs = P.legs === 'jump' ? [[158, 318, 118, 372, 128, 412, -24], [242, 318, 286, 366, 296, 404, 26]] : P.legs === 'sit' ? [[150, 322, 40, 392, 226, 398, 0], [250, 322, 360, 392, 174, 398, 0]] : [[164, 318, 160, 370, 158, 404, 0], [236, 318, 240, 370, 242, 404, 0]];
  const limbs = (o) => {
    const c = o ? o.c : C.ring, w = (v) => v + (o ? o.w * 2 : 0); let s = '';
    for (const l of legs) s += `<path d="M${l[0]} ${l[1]}Q${l[2]} ${l[3]} ${l[4]} ${l[5]}" stroke="${o ? c : C.ringLo}" stroke-width="${w(36)}" fill="none" stroke-linecap="round"/>`;
    legs.forEach((l, i) => { const x = l[4] + (P.legs === 'sit' ? 0 : i ? 12 : -12), y = l[5] + 8; s += `<g transform="rotate(${P.legs === 'sit' ? 0 : l[6]} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="${40 + (o?.w ?? 0)}" ry="${24 + (o?.w ?? 0)}" fill="${o ? c : C.hand}"/>${o ? '' : `<path d="M${x - 37} ${y + 8}Q${x} ${y + 26} ${x + 37} ${y + 8}" stroke="${C.handLo}" stroke-width="6" fill="none" stroke-linecap="round"/>`}</g>`; });
    return s;
  };
  const arm = (A, sx, side, o) => { const c = o ? o.c : C.ring; if (P.x) { const d = `M${sx} 236Q${A[0] - side * -8} 300 ${A[0]} ${A[1]}L${A[2]} ${A[3]}`, l = (k, w) => `<path d="${d}" stroke="${k}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`; const H = () => hand(A[2], A[3], A[4], -side, A[6], o, A[5]); if (o === 'hand') return hand(A[2], A[3], A[4], -side, A[6], null, A[5]); return (o ? l(c, 34 + o.w * 2) : l(C.ink, 50) + l(C.ringHi, 36)) + (o ? H() : ''); } return `<path d="M${sx} 214Q${A[0]} ${A[1]} ${A[2]} ${A[3]}" stroke="${c}" stroke-width="${34 + (o ? o.w * 2 : 0)}" fill="none" stroke-linecap="round"/>${hand(A[2], A[3], A[4], side, A[6] ?? 1.12, o, A[5])}`; };
  const arms = (o) => `<g class="arm-l">${arm(P.L, 86, -1, o)}</g><g class="arm-r">${arm(P.R, 314, 1, o)}</g>${P.x && !o ? arm(P.L, 86, -1, 'hand') + arm(P.R, 314, 1, 'hand') : ''}`;
  const curl = (o) => `<path d="M198 86C186 52 214 26 238 40C256 51 246 76 228 70" stroke="${o ? o.c : C.ring}" stroke-width="${22 + (o ? o.w * 2 : 0)}" fill="none" stroke-linecap="round"/>`;
  const front = P.legs === 'sit';
  const out = sticker ? (() => { const o = { c: stickerColor, w: sticker }; return `<g>${curl(o)}${limbs(o)}${arms(o)}<circle cx="200" cy="204" r="${130 + sticker}" fill="${stickerColor}"/></g>`; })() : '';
  const eyes = P.eyes === 'shut'
    ? `<path d="M138 196q18 18 36 0M226 196q18 18 36 0" stroke="${C.ink}" stroke-width="9" fill="none" stroke-linecap="round"/>`
    : `<g class="eyes"><ellipse cx="163" cy="188" rx="27" ry="33" fill="#fff"/><ellipse cx="237" cy="188" rx="27" ry="33" fill="#fff"/><circle cx="${167 + e[0]}" cy="${191 + e[1]}" r="17" fill="${C.ink}"/><circle cx="${233 + e[0]}" cy="${191 + e[1]}" r="17" fill="${C.ink}"/><circle cx="${173 + e[0]}" cy="${184 + e[1]}" r="6" fill="#fff"/><circle cx="${239 + e[0]}" cy="${184 + e[1]}" r="6" fill="#fff"/></g>`;
  const mouth = P.mouth === 'big' ? `<clipPath id="${k}m"><path d="M158 234Q200 246 242 234Q238 286 200 286Q162 286 158 234Z"/></clipPath><g clip-path="url(#${k}m)"><rect x="150" y="226" width="100" height="70" fill="${C.mouth}"/><ellipse cx="200" cy="284" rx="26" ry="19" fill="${C.tongue}"/></g>`
    : P.mouth === 'calm' ? `<path d="M180 240q20 14 40 0" stroke="${C.ink}" stroke-width="9" fill="none" stroke-linecap="round"/>` : `<path d="M162 236q38 34 76 0" stroke="${C.ink}" stroke-width="10" fill="none" stroke-linecap="round"/>`;
  return `<svg class="omi ${cls}" viewBox="${crop || '-60 -30 520 480'}" style="overflow:visible;${style}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'} xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="${k}b" cx=".38" cy=".28" r=".85"><stop offset="0" stop-color="${C.ringHi}"/><stop offset=".62" stop-color="${C.ring}"/><stop offset="1" stop-color="${C.ringLo}"/></radialGradient><radialGradient id="${k}f" cx=".45" cy=".35" r=".75"><stop offset=".4" stop-color="${C.face}"/><stop offset="1" stop-color="${C.faceLo}"/></radialGradient></defs>${shadow && P.legs !== 'jump' ? '<ellipse cx="200" cy="434" rx="120" ry="13" fill="#000" opacity=".16"/>' : ''}${out}${curl()}${front ? '' : limbs()}<circle cx="200" cy="204" r="130" fill="url(#${k}b)"/>${front ? limbs() : ''}<circle cx="200" cy="210" r="97" fill="url(#${k}f)"/>${eyes}<ellipse cx="128" cy="234" rx="15" ry="10" fill="${C.cheek}" opacity=".75"/><ellipse cx="272" cy="234" rx="15" ry="10" fill="${C.cheek}" opacity=".75"/>${mouth}${arms()}</svg>`;
}
// Omi's head alone (the O of the logo). Sized by the text around it.
export function headOnly() {
  const s = omi('stand', { shadow: false }), body = s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  const defs = body.match(/<defs>[\s\S]*?<\/defs>/)[0], curl = body.match(/<path d="M198 86[^>]*>/)[0], from = body.indexOf('<circle cx="200" cy="204"'), to = body.indexOf('<g class="arm-l">');
  return `<svg class="omi-head" viewBox="62 16 276 326" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${defs}${curl}${body.slice(from, to)}</svg>`;
}
// Omi Land: the O is Omi.
export const logo = () => `${headOnly()}<span>mi</span><span class="land">Land</span>`;
// Omi without arms, to look over something; the hands are drawn separately, in front of it.
export const peekBody = () => omi('peek', { shadow: false }).replace(/<g class="arm-l">[\s\S]*(?=<\/svg>)/, '');
export const peekHands = () => `<svg viewBox="-60 -30 520 480" aria-hidden="true">${hand(96, 330, -8, -1, 1.15)}${hand(304, 330, 8, 1, 1.15)}</svg>`;
// One yellow hand with a white edge (the cursor).
export const oneHand = () => `<svg viewBox="28 22 144 144" aria-hidden="true">${hand(100, 112, 0, 1, 0.95, { c: '#fff', w: 6 })}${hand(100, 112, 0, 1, 0.95)}</svg>`;

// Line icons, all drawn the same way. In the page: <i data-ic="shelf"></i>
const I = {
  gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.8"/><circle cx="8" cy="17" r="2.8"/>',
  heart: '<path d="M12 20S3.5 14.8 3.5 8.9A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 8.5 1.7C20.5 14.8 12 20 12 20Z"/>',
  tv: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M8 21h8M9 2.5l3 3.5 3-3.5"/>',
  shelf: '<rect x="3" y="4" width="5" height="16" rx="1.2"/><rect x="9.5" y="4" width="5" height="16" rx="1.2"/><path d="m17 5.2 3.8 14.3"/>',
  again: '<path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4M19.5 3.5v4h-4"/>',
  play: '<path d="M16 5.2v13.6a1 1 0 0 1-1.5.8L3.9 12.8a1 1 0 0 1 0-1.6L14.5 4.4A1 1 0 0 1 16 5.2Z" fill="currentColor" stroke="none" transform="translate(2)"/>',
  left: '<path d="M15 4.5 7.5 12l7.5 7.5"/>', right: '<path d="M9 4.5 16.5 12 9 19.5"/>',
  people: '<circle cx="8" cy="8" r="3.4"/><circle cx="17" cy="9.5" r="2.6"/><path d="M2.5 20c0-4 2.4-6.5 5.5-6.5s5.5 2.5 5.5 6.5M15 14.2c3.5-.8 6.5 1.5 6.5 5.8"/>',
  one: '<circle cx="12" cy="7.5" r="3.6"/><path d="M5.5 20.5c0-4.4 2.8-7 6.5-7s6.5 2.6 6.5 7"/>',
  pencil: '<path d="m4 20 1-4.5L16.5 4a1.8 1.8 0 0 1 2.5 0l1 1a1.8 1.8 0 0 1 0 2.5L8.5 19Z"/>',
  note: '<path d="M9 18V6l11-2.5v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="15.5" r="2.5"/>',
  full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>', small: '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>',
  check: '<path d="m4.5 12.5 5 5L19.5 7"/>', bin: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>', clock: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/>',
  skip: '<path d="M13 5 6 12l7 7M19 5l-7 7 7 7"/>',
};
export const ic = (k) => `<svg class="ic-line ic-${k}" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;

// Fills the drawn parts of the page: data-omi="pose", data-ic="icon", data-logo.
export function drawPage(root = document) {
  for (const el of root.querySelectorAll('[data-omi]')) el.innerHTML = omi(el.dataset.omi, { shadow: false, sticker: +el.dataset.sticker || 0, crop: el.dataset.crop || '' });
  for (const el of root.querySelectorAll('[data-ic]')) el.innerHTML = ic(el.dataset.ic);
  for (const el of root.querySelectorAll('[data-logo]')) el.innerHTML = logo();
}
