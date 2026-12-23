// "Welcome, parents": one page that says what Omi Land is, how it works and what children get
// from it. Opens from the opening and from the library.
import { t as tr, otherLangs } from '../i18n.js';
import { omi } from '../omi/omi.js';
import { supportBox, supportButton } from './support.js';

const HOW = [
  ['stand', tr('המצלמה היא השלט'), tr('המשחק רואה את תנועות הגוף, והדמות על המסך עושה אותן יחד עם הילדים.')],
  ['wave', tr('מתרחקים קצת'), tr('מחברים לטלוויזיה, ועומדים במרחק של כ־2.5 מטרים, כך שרואים את כל הגוף.')],
  ['up', tr('בוחרים בתנועה'), tr('יד הצידה: עוד משחקים. שתי ידיים למעלה: משחקים! אין צורך לקרוא, יש ציורים וקול.')],
  ['cross', tr('עוצרים בידיים מוצלבות'), tr('מצליבים ידיים על החזה, והמשחק עוצר. משם אפשר להמשיך או לחזור לספרייה.')],
];
const GOOD = [
  ['🏃', tr('זמן מסך בתנועה'), tr('ריצה, קפיצות ומתיחות במקום ישיבה')],
  ['🤸', tr('קואורדינציה ושיווי משקל'), tr('תרגול של הגוף מול מטרה ברורה')],
  ['🧘', tr('ריכוז ורוגע'), tr('נשימות, תנוחות, ולעצור בזמן')],
  ['🤝', tr('ביחד'), tr('אחים, חברים והורים משחקים יחד, בלי מפסידים')],
];
const SAFE = [
  ['🔒', tr('<b>פרטיות:</b> התמונה מהמצלמה נשארת במכשיר. היא לא נשמרת ולא נשלחת לשום מקום.')],
  ['🧹', tr('<b>בטיחות:</b> לפנות שטח של 2×2 מטרים, ולהשאיר מבוגר בסביבה.')],
  ['⏱️', tr('<b>זמן:</b> כל משחק נמשך דקה עד שלוש. אחרי כמה משחקים כדאי לעשות הפסקה ולשתות מים.')],
];

export function welcomeHtml() {
  return tr`
    <h1>ברוכים הבאים ל־Omi Land</h1>
    <p class="lead">משחקי תנועה לכל המשפחה, מגיל 4. הגוף הוא השלט, והסלון הוא המגרש.</p>
    <p class="legal-links"><a href="legal.html#privacy">פרטיות</a> <a href="legal.html#terms">תנאי שימוש</a> <a href="legal.html#safety">בטיחות</a> <a href="legal.html#access">נגישות</a> <a href="legal.html#credits">רישיונות</a> ${otherLangs()}</p>
    <div class="welcome-how">${HOW.map(([p, t, d]) => `<div>${omi(p, { shadow: false })}<b>${t}</b><small>${d}</small></div>`).join('')}</div>
    <div class="welcome-cols">
      <div><h3>מה זה נותן לילדים?</h3><ul class="good">${GOOD.map(([i, t, d]) => `<li><span>${i}</span><div><b>${t}</b><small>${d}</small></div></li>`).join('')}</ul></div>
      <div><h3>טוב לדעת</h3><ul>${SAFE.map(([i, t]) => `<li><span>${i}</span><div>${t}</div></li>`).join('')}</ul></div>
    </div>
    <p class="rights">© 2026 Omi Land. כל הזכויות שמורות: אין להעתיק, לשנות או לפרסם מחדש את המשחקים, הדמויות או הקוד.</p>
    <nav class="navbar"><button id="welcome-go" class="big-btn">הבנתי</button><button id="welcome-tv" class="nav-btn">חיבור לטלוויזיה</button>${supportButton()}</nav>${supportBox()}`;
}
