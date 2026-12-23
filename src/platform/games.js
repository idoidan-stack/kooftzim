// The games of Omi Land, in the order they stand on the shelf.
//
// To add a game: build its screens as states in S (see main.js), then add it here with
// `start` = the state that opens when it is chosen, and put two pictures in assets/games:
// <id>.webp (1280×720) and <id>-poster.webp (336×460). The camera, body detection, on-screen
// character, hand cursor, players (the 'menu' lobby), sounds and TV settings are shared by all games.
// about = one line in the library, how = one line in the lobby, back = said after a pause,
// color = the bottom of the poster (white text stands on it).
export const GAMES = [
  { id: 'runner', name: 'Runner', icon: '🏃', color: '#b8450a', about: 'רצים במקום, קופצים ומתכופפים.', start: 'menu', how: '🏃 לרוץ במקום · ⬆️ לקפוץ · ⬇️ להתכופף · 🤸 להעתיק תנוחה' },
  { id: 'garden', name: 'הגן הקסום', icon: '🌳', color: '#256f49', about: 'נושמים לאט, עומדים בשקט, והגן צומח.', start: 'menu', how: '🌬️ לנשום לאט · 🧘 לעמוד בשקט · 🌱 והגן צומח' },
  { id: 'giant', name: 'הענק הישן', icon: '🗿', color: '#4b46b8', about: 'הולכים על קצות האצבעות, ופתאום: פסל!', start: 'menu', how: '🤫 צעדים קטנים במקום כשהוא ישן · 🗿 פסל כשהוא מתעורר' },
  { id: 'moon', name: 'מגיני הירח', icon: '🌙', color: '#a8326f', about: 'תופסים בועות, עוצרים מטאורים וחותכים ענני סערה.', start: 'menu', how: '🤲 נגיעה בבועות · 🛡️ עצירת מטאורים · ⚔️ חיתוך ענני סערה', back: 'להמשיך לשמור!' },
  { id: 'wings', name: 'כנפיים', icon: '🕊️', color: '#14688f', about: 'מנפנפים בידיים ועפים בין איים.', start: 'menu', how: '⬆️ נפנוף – למעלה · ↔️ הטיה – פנייה · ⬇️ כפיפה – צלילה', back: 'להמשיך לעוף!' },
  { id: 'kitchen', name: 'המטבח המשוגע', icon: '🍲', color: '#b93527', about: 'מבשלים מרק לדרקון רעב, ומהר!', start: 'menu', how: '🍲 לתפוס · 🥄 לערבב · 🧂 לנער · 🥞 לקפוץ', back: 'ממשיכים לבשל!' },
  { id: 'climb', name: 'מטפסים לעננים', icon: '🌱', color: '#1f7034', about: 'יד אחרי יד, עד הטירה שבשמיים.', start: 'menu', how: '🙌 למשוך יד אחרי יד · ↔️ לזוז מעלה גדול · 🐦 להתכופף', back: 'ממשיכים למעלה!' },
  { id: 'band', name: 'להקת המפלצות', icon: '🥁', color: '#7b2fc9', about: 'המפלצות מראות תנועה, ואתם עונים להן.', start: 'menu', how: '👀 מפלצת מראה תנועה · 👏 עונים לה · 🎵 כלי חדש מצטרף', back: 'חוזרים לקצב!' },
  { id: 'snow', name: 'כדורי שלג', icon: '⛄', color: '#2470b0', about: 'זורקים, מתחמקים ומפילים ענק משלג.', start: 'menu', how: '✋ יד למעלה ולזרוק · ↔️ לזוז מכדורים · ⬇️ להתכופף ולאסוף שלג', back: 'חוזרים לשלג!' },
  { id: 'paint', name: 'ציירי האור', icon: '🎨', color: '#3c2ba0', about: 'מציירים באוויר, והציור מתעורר.', start: 'menu', how: '✋ יד למעלה מציירת · ✨ לעבור על הנקודות · 👀 הציור פוקח עיניים', back: 'ממשיכים לצייר!' },
  { id: 'rescue', name: 'צוות החילוץ', icon: '🚒', color: '#b83720', about: 'עוזרים לחיות קטנות שצריכות אתכם.', start: 'menu', how: '🙌 למשוך בחבל · ↕️ לשאוב מים · 🚶 לצעוד ולהתכופף · 🧺 לשאת בעדינות', back: 'חוזרים לחילוץ!' },
  { id: 'keeper', name: 'שוער בשער', icon: '🥅', color: '#1c7a3c', about: 'עוצרים כדורים משוגעים, ובועטים ברגל אמיתית.', start: 'menu', how: '🧤 לשים ידיים בעיגול · ↔️ לזוז בשער · 🦵 בשניים: אחד בועט באמת, ומתחלפים', back: 'חוזרים לשער!' },
  { id: 'hunt', name: 'ציד צבעים', icon: '🦎', color: '#b82c6b', about: 'מוצאים צבעים בבית, ומחזירים אותם לזיקית.', start: 'menu', how: '🔍 למצוא בבית משהו בצבע · 📷 להראות למצלמה מקרוב · 🌈 בסוף: כל הצבעים', back: 'חוזרים לחפש!' },
  { id: 'blink', name: 'מי מצמץ ראשון?', icon: '🦉', color: '#57359a', about: 'תחרות מבטים מול ינשוף מצחיק.', start: 'menu', how: '👀 לעמוד קרוב, ולא למצמץ · 🤣 הינשוף מנסה להצחיק · ✨ בסוף: כל מצמוץ מדליק גחלילית', back: 'חוזרים לינשוף!' },
  { id: 'shy', name: 'החבר הביישן', icon: '🌰', color: '#8a3f5c', about: 'האוזניים שלו מספרות איך הוא מרגיש.', start: 'menu', how: '👂 אוזניים למעלה – להתקרב · ✋ אוזניים למטה – לחכות · 🔁 להעתיק אותו · 🤗 ובסוף: חיבוק', back: 'חוזרים לחבר הביישן. לאט לאט' },
  { id: 'duet', name: 'אני ואני', icon: '🎭', color: '#6a2c8f', about: 'מקליטים ריקוד, ורוקדים עם עצמנו על הבמה.', start: 'menu', how: '🔴 להקליט ריקוד · ✨ ההד רוקד אותו · 👯 לרקוד איתו ביחד · ✨ קסמים', back: 'חוזרים לבמה!' },
  { id: 'laser', name: 'שודדי הלייזר', icon: '🔦', color: '#b3203a', about: 'עוברים בין קרני לייזר ומחזירים את היהלום.', start: 'menu', how: '⬆️ לקפוץ מעל · ⬇️ להתכופף מתחת · ↔️ צעד הצידה · 🙌 תנוחה פותחת כספת', back: 'חוזרים למוזיאון!' },
  { id: 'guest', name: 'אורח בסלון', icon: '🥚', color: '#8a63e8', about: 'פוף קופץ מהמסך אל היד שלנו, בסלון האמיתי.', start: 'menu', how: '🤲 להושיט יד · 🍓 להאכיל · 🤚 ללטף לאט · 🙈 למצוא · 🙌 סלטה', back: 'פוף חיכה לנו!' },
  { id: 'mirrors', name: 'בית המראות', icon: '🎈', color: '#d9488f', about: 'המראה משתגעת: ידיים נמתחות, ראש מתנפח וגוף מג׳לי.', start: 'menu', how: '⭐ להצביע · 🎈 לזוז · 🦒 ידיים למעלה · 🐜 להתכופף · 🍮 לרעוד', back: 'המראות התגעגעו!' },
];
