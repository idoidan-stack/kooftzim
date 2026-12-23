// The first visit: an adult reads what the camera does and says yes. Only then is the camera asked for.
// When something here changes in a way that matters, CONSENT_VERSION goes up and everybody is asked again.
import { t, otherLangs } from '../i18n.js';
import { omi } from '../omi/omi.js';
export const CONSENT_VERSION = 1;
const KEY = 'omiland.consent';
export const consented = () => { try { return JSON.parse(localStorage.getItem(KEY))?.v === CONSENT_VERSION; } catch { return false; } };
export function saveConsent() { try { localStorage.setItem(KEY, JSON.stringify({ v: CONSENT_VERSION, at: new Date().toISOString().slice(0, 10) })); } catch { /* asked again next time */ } }

// Everything the game keeps is under these names, so "delete all" can't miss a game that is added later.
export const OURS = /^(kooftzim|omeriland|omiland)\./;
export async function deleteAll() {
  for (const store of [localStorage, sessionStorage]) for (const k of Object.keys(store)) if (OURS.test(k)) store.removeItem(k);
}

export const consentHtml = () => t`
  <div class="consent-omi">${omi('wave', { shadow: false })}</div>
  <div class="consent-text">
    <h1>רגע, מבוגר כאן?</h1>
    <p class="lead">Omi Land הוא משחק תנועה, והמצלמה היא השלט. לפני שמפעילים אותה:</p>
    <ul>
      <li><span>🔒</span><div><b>התמונה נשארת במכשיר.</b> היא לא נשמרת ולא נשלחת. אין הרשמה, אין פרסומות ואין מעקב.</div></li>
      <li><span>🧹</span><div><b>מפנים מקום.</b> שטח של 2×2 מטרים, ומבוגר בסביבה כל זמן המשחק.</div></li>
      <li><span>💛</span><div><b>לכל גוף הקצב שלו.</b> כואב או מסתחררים? עוצרים. במצב רפואי או ברגישות להבהובים, קודם מתייעצים.</div></li>
      <li><span>🗣️</span><div><b>הקול.</b> בחלק מהדפדפנים המשפטים של המשחק מוקראים דרך האינטרנט, בלי שמות. אפשר לשנות בהגדרות.</div></li>
    </ul>
    <button id="consent-yes" class="big-btn">אני מעל גיל 18, ומאשר/ת</button>
    <p class="consent-links"><a href="legal.html#privacy">פרטיות</a> <a href="legal.html#terms">תנאי שימוש</a> <a href="legal.html#safety">בטיחות</a> <a href="legal.html#access">נגישות</a> ${otherLangs()}</p>
  </div>`;
