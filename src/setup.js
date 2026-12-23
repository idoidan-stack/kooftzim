// Parent setup guide: which device, how to connect it to the TV, and tips for the best
// experience. Shown on the first visit and from the menu ("📺 הגדרת טלוויזיה").
import { t as tr } from './i18n.js';

const DEVICES = [
  { id: 'android', icon: '📱', name: tr('טלפון / טאבלט אנדרואיד'), sub: tr('סמסונג, שיאומי, פיקסל…') },
  { id: 'iphone', icon: '🍎', name: tr('אייפון / אייפד'), sub: tr('נפתח בדפדפן Safari') },
  { id: 'computer', icon: '💻', name: tr('מחשב'), sub: tr('נייד או שולחני, עם מצלמה') },
];

// For every device: the connection options, best first.
const CONNECTIONS = {
  android: [
    { id: 'cable', icon: '🔌', name: tr('כבל USB-C ל-HDMI'), best: true, display: 'hdmi',
      why: tr('בלי השהיה – התנועה על המסך מדויקת. עובד בטלפונים שתומכים ביציאת וידאו (לדוגמה: גלקסי S8 ומעלה, Note, טאבלטים Tab S, פיקסל 8 ומעלה).'),
      steps: [
        tr('מחברים כבל USB-C ל-HDMI (או מתאם + כבל HDMI) מהטלפון לטלוויזיה.'),
        tr('בטלוויזיה בוחרים את כניסת ה-HDMI (Source / Input).'),
        tr('בסמסונג ייתכן שייפתח DeX: בוחרים "שיקוף מסך" (Screen mirroring) או מכבים את DeX מהחלונית העליונה.'),
        tr('מסובבים את הטלפון לרוחב ומעמידים אותו מתחת לטלוויזיה, המצלמה הקדמית מול השחקנים.'),
      ] },
    { id: 'wireless', icon: '📡', name: tr('שיקוף מסך אלחוטי'), display: 'wireless',
      why: tr('בלי כבלים. יש השהיה קטנה – המשחק מפצה עליה אחרי "בדיקת סנכרון".'),
      steps: [
        tr('הטלפון והטלוויזיה באותה רשת Wi-Fi.'),
        tr('סמסונג: מושכים את החלונית העליונה למטה ← Smart View ← בוחרים את הטלוויזיה.'),
        tr('טלפונים אחרים: חלונית עליונה ← "העברה" / "שיקוף מסך" (Cast / Screen cast). לכרומקאסט / Google TV: אפליקציית Google Home ← "העברת המסך".'),
        tr('מסובבים את הטלפון לרוחב, מעמידים אותו מתחת לטלוויזיה – ואחר כך עושים "⏱️ בדיקת סנכרון".'),
      ] },
    { id: 'none', icon: '📱', name: tr('בלי טלוויזיה'), display: 'hdmi',
      why: tr('משחקים על מסך הטלפון – קטן, אבל טוב לניסיון ראשון.'), steps: [tr('מעמידים את הטלפון לרוחב, במרחק 2–3 מטרים, ומשחקים.')] },
  ],
  iphone: [
    { id: 'cable', icon: '🔌', name: tr('מתאם ל-HDMI'), best: true, display: 'hdmi',
      why: tr('בלי השהיה. אייפון 15 ומעלה: USB-C ל-HDMI. דגמים קודמים: מתאם Lightning Digital AV + כבל HDMI.'),
      steps: [
        tr('מחברים את המתאם לאייפון ואת כבל ה-HDMI לטלוויזיה.'),
        tr('בטלוויזיה בוחרים את כניסת ה-HDMI – המסך משתקף לבד.'),
        tr('מסובבים לרוחב ומעמידים מתחת לטלוויזיה, המצלמה הקדמית מול השחקנים.'),
      ] },
    { id: 'wireless', icon: '📡', name: tr('AirPlay (שיקוף מסך)'), display: 'wireless',
      why: tr('ל-Apple TV או לטלוויזיה שתומכת ב-AirPlay (סמסונג, LG, סוני חדשות). השהיה קטנה – עושים "בדיקת סנכרון".'),
      steps: [
        tr('האייפון והטלוויזיה באותה רשת Wi-Fi.'),
        tr('פותחים את מרכז הבקרה ← "שיקוף מסך" ← בוחרים את הטלוויזיה.'),
        tr('מסובבים לרוחב, מעמידים מתחת לטלוויזיה, ועושים "⏱️ בדיקת סנכרון".'),
      ] },
    { id: 'none', icon: '📱', name: tr('בלי טלוויזיה'), display: 'hdmi',
      why: tr('משחקים על מסך האייפון – טוב לניסיון ראשון.'), steps: [tr('מעמידים לרוחב, במרחק 2–3 מטרים, ומשחקים.')] },
  ],
  computer: [
    { id: 'cable', icon: '🔌', name: tr('כבל HDMI'), best: true, display: 'hdmi',
      why: tr('בלי השהיה ובלי עומס על המחשב – הכי טוב.'),
      steps: [
        tr('מחברים כבל HDMI מהמחשב לטלוויזיה (בנייד קטן ייתכן שצריך micro-HDMI או מתאם USB-C).'),
        tr('Windows: לוחצים Win+P ← "מסך שני בלבד". מק: הגדרות ← מסכים ← שיקוף.'),
        tr('מעמידים את המחשב מתחת לטלוויזיה, המצלמה מול השחקנים.'),
        tr('ב-Windows מומלץ לפתוח בדפדפן Edge: יש בו קול נשי טבעי בעברית.'),
      ] },
    { id: 'wireless', icon: '📡', name: tr('אלחוטי (Miracast / AirPlay)'), display: 'wireless',
      why: tr('Windows: Win+K לטלוויזיה שתומכת ב-Miracast. מק: AirPlay. יש השהיה קטנה – עושים "בדיקת סנכרון". (העברה מ-Chrome לכרומקאסט לא מומלצת – איטית ומכבידה.)'),
      steps: [
        tr('Windows: לוחצים Win+K ← בוחרים את הטלוויזיה ← אחר כך Win+P ← "מסך שני בלבד".'),
        tr('מק: מרכז הבקרה ← "שיקוף מסך" ← בוחרים את הטלוויזיה.'),
        tr('בהגדרות עושים "⏱️ בדיקת סנכרון".'),
      ] },
    { id: 'none', icon: '💻', name: tr('בלי טלוויזיה'), display: 'hdmi',
      why: tr('משחקים מול מסך המחשב.'), steps: [tr('מעמידים את המחשב כך שהמצלמה רואה את השחקן מהראש עד הרגליים.')] },
  ],
};

const TIPS = [
  ['📏', tr('מרחק 2.5–3 מטרים מהמסך – המצלמה צריכה לראות את כל הגוף, מהראש עד כפות הרגליים.')],
  ['📍', tr('את המכשיר מעמידים במרכז, מתחת לטלוויזיה (או מעליה), בגובה הבטן בערך, לרוחב.')],
  ['💡', tr('חדר מואר. לא לעמוד מול חלון או מנורה – אור מאחורי השחקן מבלבל את המצלמה.')],
  ['🧹', tr('שטח פנוי של 2×2 מטרים לפחות, בלי רהיטים ושולחנות. רצפה לא חלקה – עדיף נעלי בית או יחפים.')],
  ['🎮', tr('בטלוויזיה: להפעיל "מצב משחק" (Game Mode) – מקטין השהיה. הצליל יוצא מהטלוויזיה.')],
  ['🔋', tr('טלפון: מחובר למטען, ובמצב "נא לא להפריע" כדי שהודעות לא יקפצו באמצע.')],
  ['👀', tr('מבוגר בסביבה – במיוחד עם ילדים קטנים.')],
];

export function guessDevice() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iphone';
  if (/Android/i.test(ua)) return 'android';
  return 'computer';
}

// Renders the guide into `root`. onDone({ device, connection, display, syncNow }).
export function showSetup(root, onDone, current = {}) {
  let device = current.device || guessDevice();
  let conn = null;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function step1() {
    root.innerHTML = tr`
      <div class="setup-step">שלב 1 מתוך 3 · להורים</div>
      <h2>באיזה מכשיר משחקים?</h2>
      <div class="setup-cards">${DEVICES.map((d) => `
        <button class="setup-card ${d.id === device ? 'on' : ''}" data-d="${d.id}">
          <span class="ic">${d.icon}</span><b>${d.name}</b><small>${d.sub}</small>
          ${d.id === guessDevice() ? tr('<em>המכשיר הזה</em>') : ''}
        </button>`).join('')}</div>
      <div class="setup-nav"><button class="big-btn" data-next>הבא</button><button class="nav-btn" data-skip>דילוג</button></div>`;
    root.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => { device = b.dataset.d; step1(); }));
    root.querySelector('[data-next]').addEventListener('click', step2);
    root.querySelector('[data-skip]').addEventListener('click', () => onDone(null));
  }

  function step2() {
    const list = CONNECTIONS[device];
    conn ??= list[0].id;
    root.innerHTML = tr`
      <div class="setup-step">שלב 2 מתוך 3</div>
      <h2>איך תחברו לטלוויזיה?</h2>
      <div class="setup-cards">${list.map((c) => `
        <button class="setup-card wide ${c.id === conn ? 'on' : ''}" data-c="${c.id}">
          <span class="ic">${c.icon}</span><b>${c.name}</b>${c.best ? tr('<em>⭐ מומלץ</em>') : ''}<small>${esc(c.why)}</small>
        </button>`).join('')}</div>
      <div class="setup-nav"><button class="big-btn" data-next>הבא</button><button class="nav-btn" data-back>חזרה</button></div>`;
    root.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => { conn = b.dataset.c; step2(); }));
    root.querySelector('[data-next]').addEventListener('click', step3);
    root.querySelector('[data-back]').addEventListener('click', step1);
  }

  function step3() {
    const c = CONNECTIONS[device].find((x) => x.id === conn);
    root.innerHTML = tr`
      <div class="setup-step">שלב 3 מתוך 3</div>
      <h2>${c.icon} ${c.name}</h2>
      <div class="setup-cols">
        <div><h3>איך מחברים</h3><ol>${c.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>
        <div><h3>לחוויה הכי טובה</h3><ul class="tips">${TIPS.map(([i, t]) => `<li><span>${i}</span>${esc(t)}</li>`).join('')}</ul></div>
      </div>
      <div class="setup-nav">
        ${c.display === 'wireless' ? tr('<button class="big-btn" data-sync>בדיקת סנכרון</button>') : ''}
        <button class="big-btn ${c.display === 'wireless' ? 'secondary' : ''}" data-done>מוכנים!</button>
        <button class="nav-btn" data-back>חזרה</button>
      </div>`;
    const finish = (syncNow) => onDone({ device, connection: conn, display: c.display, syncNow });
    root.querySelector('[data-done]').addEventListener('click', () => finish(false));
    root.querySelector('[data-sync]')?.addEventListener('click', () => finish(true));
    root.querySelector('[data-back]').addEventListener('click', step2);
  }

  step1();
}
