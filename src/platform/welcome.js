// "Welcome, parents": one page that says what OmeriLand is, how it works and what children get
// from it. Opens once before the first game, and from the "for parents" button at home.
const HOW = [
  ['📷', 'המצלמה היא השלט', 'המשחק רואה את תנועות הגוף, והדמות על המסך עושה אותן יחד עם הילדים.'],
  ['📺', 'מחברים ומתרחקים', 'מחברים את המחשב או הטלפון לטלוויזיה, ועומדים במרחק של כ־2.5 מטרים.'],
  ['✋', 'בוחרים ביד', 'יד למעלה, ולהחזיק על כפתור עד שהעיגול מתמלא. אין צורך לקרוא: יש ציורים וקול.'],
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

export function welcomeHtml(first) {
  return `
    <h1>👋 ברוכים הבאים לאומרילנד!</h1>
    <p class="lead">משחקי תנועה לכל המשפחה, מגיל 4. הגוף הוא השלט, והסלון הוא המגרש.</p>
    <h3>איך זה עובד?</h3>
    <div class="welcome-how">${HOW.map(([i, t, d], k) => `<div><span class="ic">${i}</span><b>${k + 1}. ${t}</b><small>${d}</small></div>`).join('')}</div>
    <div class="welcome-cols">
      <div><h3>מה זה נותן לילדים?</h3><ul class="good">${GOOD.map(([i, t, d]) => `<li><span>${i}</span><div><b>${t}</b><small>${d}</small></div></li>`).join('')}</ul></div>
      <div><h3>טוב לדעת</h3><ul>${SAFE.map(([i, t]) => `<li><span>${i}</span><div>${t}</div></li>`).join('')}</ul></div>
    </div>
    <nav class="navbar"><button id="welcome-go" class="big-btn">${first ? 'להתחיל ←' : '✔ הבנתי'}</button></nav>`;
}
