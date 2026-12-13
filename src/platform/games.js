// The games of OmeriLand, in the order they appear on the home screen.
//
// To add a game: build its screens as states in S (see main.js), then add it here with
// `start` = the state that opens when it is chosen. The camera, body detection, on-screen
// character, hand cursor, players (the 'menu' lobby), sounds and TV settings are shared by all games.
// go = the text of the start button, how = one line in the lobby, back = said after a pause.
export const PLATFORM = 'OmeriLand';

export const GAMES = [
  { id: 'runner', name: 'Runner', icon: '🏃', color: '#ff7a00', about: 'ריצה, קפיצות, התכופפות ותנוחות', start: 'menu', go: '▶ קדימה, לדרך!' },
  { id: 'garden', name: 'הגן הקסום', icon: '🌳', color: '#3a9d6e', about: 'נשימה, שקט וגן שצומח – לאחד או לשניים', start: 'menu', go: '🌱 לתוך הגן' },
  { id: 'giant', name: 'הענק הישן', icon: '🗿', color: '#5a55c9', about: 'צעדים בשקט, ופתאום – פסל! לאחד או לשניים', start: 'menu', go: '🌙 אל היער', how: '🤫 צעדים קטנים במקום כשהוא ישן · 🗿 פסל כשהוא מתעורר' },
  { id: 'moon', name: 'מגיני הירח', icon: '🌙', color: '#b8437f', about: 'בועות, מטאורים וחרב אור – לאחד או לשניים', start: 'menu', go: '🌙 אל הירח', how: '🤲 נגיעה בבועות · 🛡️ עצירת מטאורים · ⚔️ חיתוך ענני סערה', back: 'להמשיך לשמור!' },
  { id: 'wings', name: 'כנפיים', icon: '🕊️', color: '#1f8fc4', about: 'נפנוף ותעופה בין איים – לאחד או לשניים', start: 'menu', go: '🕊️ לשמיים', how: '⬆️ נפנוף – למעלה · ↔️ הטיה – פנייה · ⬇️ כפיפה – צלילה', back: 'להמשיך לעוף!' },
  { id: 'kitchen', name: 'המטבח המשוגע', icon: '🍲', color: '#d9483b', about: 'מבשלים מרק לדרקון רעב – לאחד או לשניים', start: 'menu', go: '🍲 לבשל!', how: '🍲 לתפוס · 🥄 לערבב · 🧂 לנער · 🥞 לקפוץ', back: 'ממשיכים לבשל!' },
  { id: 'climb', name: 'מטפסים לעננים', icon: '🌱', color: '#2f9e4f', about: 'יד אחרי יד, עד הטירה בשמיים – לאחד או לשניים', start: 'menu', go: '🌱 למעלה!', how: '🙌 למשוך יד אחרי יד · ↔️ לזוז מעלה גדול · 🐦 להתכופף', back: 'ממשיכים למעלה!' },
  { id: 'band', name: 'להקת המפלצות', icon: '🥁', color: '#8a4fd0', about: 'המפלצות מראות, אנחנו רוקדים – לאחד או לשניים', start: 'menu', go: '🥁 לבמה!', how: '👀 מפלצת מראה תנועה · 👏 עונים לה · 🎵 כלי חדש מצטרף', back: 'חוזרים לקצב!' },
  { id: 'snow', name: 'כדורי שלג', icon: '⛄', color: '#2f86c9', about: 'זורקים, מתחמקים ומפילים ענק', start: 'menu', go: '⛄ לשלג!', how: '✋ יד למעלה ולזרוק · ↔️ לזוז מכדורים · ⬇️ להתכופף ולאסוף שלג', back: 'חוזרים לשלג!' },
  { id: 'paint', name: 'ציירי האור', icon: '🎨', color: '#5b48c8', about: 'מציירים באוויר, והציור מתעורר', start: 'menu', go: '🎨 לצייר!', how: '✋ יד למעלה מציירת · ✨ לעבור על הנקודות · 👀 הציור פוקח עיניים', back: 'ממשיכים לצייר!' },
  { id: 'rescue', name: 'צוות החילוץ', icon: '🚒', color: '#d8452f', about: 'עוזרים לחיות קטנות', start: 'menu', go: '🚒 לחילוץ!', how: '🙌 למשוך בחבל · ↕️ לשאוב מים · 🚶 לצעוד ולהתכופף · 🧺 לשאת בעדינות', back: 'חוזרים לחילוץ!' },
  { id: 'keeper', name: 'שוער בשער', icon: '🥅', color: '#23924a', about: 'עוצרים כדורים משוגעים, ובועטים ברגל אמיתית', start: 'menu', go: '⚽ לשער!', how: '🧤 לשים ידיים בעיגול · ↔️ לזוז בשער · 🦵 בשניים: אחד בועט באמת, ומתחלפים', back: 'חוזרים לשער!' },
  { id: 'hunt', name: 'ציד צבעים', icon: '🦎', color: '#d1397f', about: 'מוצאים בבית צבעים ומחזירים אותם לזיקית', start: 'menu', go: '🔍 לציד!', how: '🔍 למצוא בבית משהו בצבע · 📷 להראות למצלמה מקרוב · 🌈 בסוף: כל הצבעים', back: 'חוזרים לחפש!' },
  { id: 'blink', name: 'מי מצמץ ראשון?', short: 'מי מצמץ?', icon: '🦉', color: '#7a4fb5', about: 'תחרות מבטים מול ינשוף מצחיק', start: 'menu', go: '👀 לינשוף!', how: '👀 לעמוד קרוב, ולא למצמץ · 🤣 הינשוף מנסה להצחיק · ✨ בסוף: כל מצמוץ מדליק גחלילית', back: 'חוזרים לינשוף!' },
];
