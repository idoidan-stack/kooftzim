// The games of Omi Land, in the order they stand on the shelf.
//
// To add a game: build its screens as states in S (see main.js), then add it here with
// `start` = the state that opens when it is chosen, and put two pictures in assets/games:
// <id>.webp (1280×720) and <id>-poster.webp (336×460). The camera, body detection, on-screen
// character, hand cursor, players (the 'menu' lobby), sounds and TV settings are shared by all games.
// about = one line in the library, how = one line in the lobby, back = said after a pause,
// color = the bottom of the poster (white text stands on it).
import { t } from '../i18n.js';
export const GAMES = [
  { id: 'runner', name: 'Runner', icon: '🏃', color: '#b8450a', about: t('רצים במקום, קופצים ומתכופפים.'), start: 'menu', how: t('🏃 לרוץ במקום · ⬆️ לקפוץ · ⬇️ להתכופף · 🤸 להעתיק תנוחה') },
  { id: 'garden', name: t('הגן הקסום'), icon: '🌳', color: '#256f49', about: t('נושמים לאט, עומדים בשקט, והגן צומח.'), start: 'menu', how: t('🌬️ לנשום לאט · 🧘 לעמוד בשקט · 🌱 והגן צומח') },
  { id: 'giant', name: t('הענק הישן'), icon: '🗿', color: '#4b46b8', about: t('הולכים על קצות האצבעות, ופתאום: פסל!'), start: 'menu', how: t('🤫 צעדים קטנים במקום כשהוא ישן · 🗿 פסל כשהוא מתעורר') },
  { id: 'moon', name: t('מגיני הירח'), icon: '🌙', color: '#a8326f', about: t('תופסים בועות, עוצרים מטאורים וחותכים ענני סערה.'), start: 'menu', how: t('🤲 נגיעה בבועות · 🛡️ עצירת מטאורים · ⚔️ חיתוך ענני סערה'), back: t('להמשיך לשמור!') },
  { id: 'wings', name: t('כנפיים'), icon: '🕊️', color: '#14688f', about: t('מנפנפים בידיים ועפים בין איים.'), start: 'menu', how: t('⬆️ נפנוף – למעלה · ↔️ הטיה – פנייה · ⬇️ כפיפה – צלילה'), back: t('להמשיך לעוף!') },
  { id: 'kitchen', name: t('המטבח המשוגע'), icon: '🍲', color: '#b93527', about: t('מבשלים מרק לדרקון רעב, ומהר!'), start: 'menu', how: t('🍲 לתפוס · 🥄 לערבב · 🧂 לנער · 🥞 לקפוץ'), back: t('ממשיכים לבשל!') },
  { id: 'climb', name: t('מטפסים לעננים'), icon: '🌱', color: '#1f7034', about: t('יד אחרי יד, עד הטירה שבשמיים.'), start: 'menu', how: t('🙌 למשוך יד אחרי יד · ↔️ לזוז מעלה גדול · 🐦 להתכופף'), back: t('ממשיכים למעלה!') },
  { id: 'band', name: t('להקת המפלצות'), icon: '🥁', color: '#7b2fc9', about: t('המפלצות מראות תנועה, ואתם עונים להן.'), start: 'menu', how: t('👀 מפלצת מראה תנועה · 👏 עונים לה · 🎵 כלי חדש מצטרף'), back: t('חוזרים לקצב!') },
  { id: 'snow', name: t('כדורי שלג'), icon: '⛄', color: '#2470b0', about: t('זורקים, מתחמקים ומפילים ענק משלג.'), start: 'menu', how: t('✋ יד למעלה ולזרוק · ↔️ לזוז מכדורים · ⬇️ להתכופף ולאסוף שלג'), back: t('חוזרים לשלג!') },
  { id: 'paint', name: t('ציירי האור'), icon: '🎨', color: '#3c2ba0', about: t('מציירים באוויר, והציור מתעורר.'), start: 'menu', how: t('✋ יד למעלה מציירת · ✨ לעבור על הנקודות · 👀 הציור פוקח עיניים'), back: t('ממשיכים לצייר!') },
  { id: 'rescue', name: t('צוות החילוץ'), icon: '🚒', color: '#b83720', about: t('עוזרים לחיות קטנות שצריכות אתכם.'), start: 'menu', how: t('🙌 למשוך בחבל · ↕️ לשאוב מים · 🚶 לצעוד ולהתכופף · 🧺 לשאת בעדינות'), back: t('חוזרים לחילוץ!') },
  { id: 'keeper', name: t('שוער בשער'), icon: '🥅', color: '#1c7a3c', about: t('עוצרים כדורים משוגעים, ובועטים ברגל אמיתית.'), start: 'menu', how: t('🧤 לשים ידיים בעיגול · ↔️ לזוז בשער · 🦵 בשניים: אחד בועט באמת, ומתחלפים'), back: t('חוזרים לשער!') },
  { id: 'hunt', name: t('ציד צבעים'), icon: '🦎', color: '#b82c6b', about: t('מוצאים צבעים בבית, ומחזירים אותם לזיקית.'), start: 'menu', how: t('🔍 למצוא בבית משהו בצבע · 📷 להראות למצלמה מקרוב · 🌈 בסוף: כל הצבעים'), back: t('חוזרים לחפש!') },
  { id: 'blink', name: t('מי מצמץ ראשון?'), icon: '🦉', color: '#57359a', about: t('תחרות מבטים מול ינשוף מצחיק.'), start: 'menu', how: t('👀 לעמוד קרוב, ולא למצמץ · 🤣 הינשוף מנסה להצחיק · ✨ בסוף: כל מצמוץ מדליק גחלילית'), back: t('חוזרים לינשוף!') },
  { id: 'shy', name: t('החבר הביישן'), icon: '🌰', color: '#8a3f5c', about: t('האוזניים שלו מספרות איך הוא מרגיש.'), start: 'menu', how: t('👂 אוזניים למעלה – להתקרב · ✋ אוזניים למטה – לחכות · 🔁 להעתיק אותו · 🤗 ובסוף: חיבוק'), back: t('חוזרים לחבר הביישן. לאט לאט') },
  { id: 'duet', name: t('אני ואני'), icon: '🎭', color: '#6a2c8f', about: t('מקליטים ריקוד, ורוקדים עם עצמנו על הבמה.'), start: 'menu', how: t('🔴 להקליט ריקוד · ✨ ההד רוקד אותו · 👯 לרקוד איתו ביחד · ✨ קסמים'), back: t('חוזרים לבמה!') },
  { id: 'laser', name: t('שודדי הלייזר'), icon: '🔦', color: '#b3203a', about: t('עוברים בין קרני לייזר ומחזירים את היהלום.'), start: 'menu', how: t('⬆️ לקפוץ מעל · ⬇️ להתכופף מתחת · ↔️ צעד הצידה · 🙌 תנוחה פותחת כספת'), back: t('חוזרים למוזיאון!') },
  { id: 'guest', name: t('אורח בסלון'), icon: '🥚', color: '#8a63e8', about: t('פוף קופץ מהמסך אל היד שלנו, בסלון האמיתי.'), start: 'menu', how: t('🤲 להושיט יד · 🍓 להאכיל · 🤚 ללטף לאט · 🙈 למצוא · 🙌 סלטה'), back: t('פוף חיכה לנו!') },
  { id: 'mirrors', name: t('בית המראות'), icon: '🎈', color: '#d9488f', about: t('המראה משתגעת: ידיים נמתחות, ראש מתנפח וגוף מג׳לי.'), start: 'menu', how: t('⭐ להצביע · 🎈 לזוז · 🦒 ידיים למעלה · 🐜 להתכופף · 🍮 לרעוד'), back: t('המראות התגעגעו!') },
  { id: 'city', name: t('הענק הטוב'), icon: '🏙️', color: '#2f8fd0', about: t('עיר קטנטנה צומחת בסלון, ואנחנו הענקים ששומרים עליה.'), start: 'menu', how: t('✈️ יד ישרה · 🌧️ לתפוס ענן · 🏖️ להדוף · 🚂 להעביר לאט · 🌕 להרים בשתי ידיים'), back: t('העיר חיכתה לענקים!') },
];
