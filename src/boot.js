// Before the game itself: a clear message when this browser can't play, and one repair of broken saved files.
(function () {
  // The language: what was chosen, else Hebrew for whoever reads it or plays in Israel, else the first language
  // of the browser that we have, else English. (Every language here is also in LANGS, in i18n.js.)
  var HAVE = ['he', 'en'], q = new URLSearchParams(location.search).get('lang'), kept = null, zone = '';
  try { kept = localStorage.getItem('omiland.lang'); } catch (e) { /* no */ }
  try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { /* no */ }
  var mine = (navigator.languages || [navigator.language || '']).map(function (l) { return l.toLowerCase().split('-')[0].replace('iw', 'he'); });
  var known = function (l) { return HAVE.indexOf(l) >= 0; };
  var lang = known(q) ? q : known(kept) ? kept : mine.indexOf('he') >= 0 || /Jerusalem|Tel_Aviv/.test(zone) ? 'he' : mine.filter(known)[0] || 'en';
  document.documentElement.lang = lang;
  if (lang !== 'he') { document.documentElement.dir = 'ltr'; document.documentElement.classList.add('wait'); } // no Hebrew is shown before i18n.js has translated the page
  var say = function (he, en) { return lang === 'he' ? he : en; };
  function cannot(title, text) {
    var box = document.getElementById('cannot'); if (!box || !box.hidden) return;
    box.innerHTML = '<div><h1></h1><p></p><button>' + say('לנסות שוב', 'Try again') + '</button></div>'; box.querySelector('h1').textContent = title; box.querySelector('p').textContent = text;
    box.querySelector('button').onclick = function () { location.reload(); }; box.hidden = false;
  }
  var gl = null; try { gl = document.createElement('canvas').getContext('webgl2'); } catch (e) { /* no */ }
  if (!gl) cannot(say('המשחק לא נפתח כאן', 'The game does not open here'), say('הדפדפן הזה לא מציג תלת־ממד. נסו לעדכן אותו, או לפתוח במחשב או בטלפון עם Chrome, Edge או Safari.', 'This browser cannot show 3D. Try to update it, or open the game on a computer or a phone with Chrome, Edge or Safari.'));
  else { var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); }
  // If the game could not start because of broken saved files: get the new version, then open again by itself (once).
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('./sw.js').catch(function () {});
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!window.kooftzim && !sessionStorage.getItem('omeriland.again')) { sessionStorage.setItem('omeriland.again', '1'); location.reload(); }
    });
  }
  addEventListener('load', function () { setTimeout(function () { if (!window.kooftzim) cannot(say('המשחק עוד לא נפתח', 'The game has not opened yet'), say('כדאי לבדוק את החיבור לאינטרנט ולנסות שוב. אם זה חוזר, עדכון של הדפדפן בדרך כלל עוזר.', 'Check the internet connection and try again. If it happens again, updating the browser usually helps.')); }, 12000); });
})();
