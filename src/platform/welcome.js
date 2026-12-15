// "Welcome, parents": one page that says what Omi Land is, how it works and what children get
// from it. Opens from the opening and from the library.
import { omi } from '../omi/omi.js';
import { supportBox, supportButton } from './support.js';

const HOW = [
  ['stand', 'המצלמה היא השלט', 'המשחק רואה את תנועות הגוף, והדמות על המסך עושה אותן יחד עם הילדים.'],
  ['wave', 'מתרחקים קצת', 'מחברים לטלוויזיה, ועומדים במרחק של כ־2.5 מטרים, כך שרואים את כל הגוף.'],
  ['up', 'בוחרים ביד', 'יד למעלה, ולהחזיק עד שהעיגול מתמלא. אין צורך לקרוא: יש ציורים וקול.'],
  ['cross', 'עוצרים בידיים מוצלבות', 'מצליבים ידיים על החזה, והמשחק עוצר. משם אפשר להמשיך או לחזור לספרייה.'],
];
const GOOD = [
  ['🏃', 'זמן מסך בתנועה', 'ריצה, קפיצות ומתיחות במקום ישיבה'],
  ['🤸', 'קואורדינציה ושיווי משקל', 'תרגול של הגוף מול מטרה ברורה'],
  ['🧘', 'ריכוז ורוגע', 'נשימות, תנוחות, ולעצור בזמן'],
  ['🤝', 'ביחד', 'אחים, חברים והורים משחקים יחד, בלי מפסידים'],
];
const SAFE = [
  ['🔒', '<b>פרטיות:</b> התמונה מהמצלמה נשארת במכשיר. היא לא נשמרת ולא נשלחת לשום מקום.'],
  ['🧹', '<b>בטיחות:</b> לפנות שטח של 2×2 מטרים, ולהשאיר מבוגר בסביבה.'],
  ['⏱️', '<b>זמן:</b> כל משחק נמשך דקה עד שלוש. אחרי כמה משחקים כדאי לעשות הפסקה ולשתות מים.'],
];

export function welcomeHtml() {
  return `
    <h1>ברוכים הבאים ל־Omi Land</h1>
    <p class="lead">משחקי תנועה לכל המשפחה, מגיל 4. הגוף הוא השלט, והסלון הוא המגרש.</p>
    <div class="welcome-how">${HOW.map(([p, t, d]) => `<div>${omi(p, { shadow: false })}<b>${t}</b><small>${d}</small></div>`).join('')}</div>
    <div class="welcome-cols">
      <div><h3>מה זה נותן לילדים?</h3><ul class="good">${GOOD.map(([i, t, d]) => `<li><span>${i}</span><div><b>${t}</b><small>${d}</small></div></li>`).join('')}</ul></div>
      <div><h3>טוב לדעת</h3><ul>${SAFE.map(([i, t]) => `<li><span>${i}</span><div>${t}</div></li>`).join('')}</ul></div>
    </div>
    <p class="rights">© 2026 Omi Land. כל הזכויות שמורות: אין להעתיק, לשנות או לפרסם מחדש את המשחקים, הדמויות או הקוד.</p>
    <nav class="navbar"><button id="welcome-go" class="big-btn">הבנתי</button><button id="welcome-tv" class="nav-btn">חיבור לטלוויזיה</button>${supportButton()}</nav>${supportBox()}`;
}
