// 官網的瀏覽統計(GA4)。按了「同意」才會載入 Google 的程式;沒按或按「不同意」,一個請求都不會送給 Google。
// 只有 keyueapp.com 會真的載入,本機預覽只看得到提示條。
(function () {
  var ID = '{{GA_ID}}', KEY = 'ga-consent', YEAR = 31536000, on = false, shut = false;
  var box = document.querySelector('.ga-ask'), open = document.querySelector('.ga-set');
  function choice(v) {
    try {
      if (v) { localStorage.setItem(KEY, v + ':' + Date.now()); return v; }
      var s = (localStorage.getItem(KEY) || '').split(':');
      return Date.now() - s[1] < YEAR * 1000 ? s[0] : '';  // 一年後再問一次
    } catch (e) { return v || ''; }
  }
  function show(yes) {
    box.hidden = !yes;
    var now = choice();
    box.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.ga === now)); });
    document.body.style.paddingBottom = yes ? box.offsetHeight + 24 + 'px' : '';  // 最下面的內容不會被蓋住
  }
  // 網址只留 utm 開頭的來源標記,其他參數都拿掉
  function clean(u) {
    var x = new URL(u), keep = new URLSearchParams();
    x.searchParams.forEach(function (v, k) { if (/^utm_/.test(k)) keep.append(k, v); });
    return x.origin + x.pathname + (String(keep) ? '?' + keep : '');
  }
  function start() {
    if (location.hostname !== 'keyueapp.com') return;
    if (shut) return location.reload();  // 剛擋掉的連線要重新整理才會恢復
    if (on) return;
    on = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
    // 一定要用 set 而且排在 js 前面。寫在 config 裡,Google 後台「忽略重複的網頁內設定」開著時會整個被忽略
    gtag('set', {
      allow_google_signals: false, allow_ad_personalization_signals: false,
      page_location: clean(location.href), page_referrer: document.referrer.split(/[?#]/)[0],
      cookie_expires: YEAR, cookie_flags: 'SameSite=Lax;Secure'
    });
    gtag('js', new Date());
    gtag('config', ID);
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
    document.head.appendChild(s);
  }
  function stop() {
    window['ga-disable-' + ID] = true;
    if (on && !shut) {  // Google 會攢幾秒才送,還沒送出的也要擋掉
      var m = document.createElement('meta');
      m.httpEquiv = 'Content-Security-Policy';
      m.content = "connect-src 'self'; img-src 'self' data:";
      document.head.appendChild(m);
      shut = true;
    }
    document.cookie.split('; ').forEach(function (c) {
      var n = c.split('=')[0];
      if (/^_ga/.test(n)) ['', '; domain=.keyueapp.com'].forEach(function (d) { document.cookie = n + '=; path=/; max-age=0' + d; });
    });
  }
  box.addEventListener('click', function (ev) {
    var v = ev.target.dataset.ga;
    if (!v) return;
    choice(v); show(false);
    if (v === 'yes') start(); else stop();
  });
  open.addEventListener('click', function () { show(true); box.querySelector('button').focus(); });

  // 只記這四個動作,還有是從哪一頁按的
  document.addEventListener('click', function (ev) {
    if (!on || shut) return;
    var a = ev.target.closest && ev.target.closest('a[href]'), u = navigator.userAgent, name = '';
    if (!a) return;
    if (a.matches('.yt[data-id]')) name = 'play_video';
    else if (a.hostname === 'apps.apple.com') name = 'click_app_store';
    else if (a.hostname === 'play.google.com') name = 'click_google_play';
    else if (/\/demo\/$/.test(a.pathname)) name = 'open_demo';
    else if (/\/get\/$/.test(a.pathname)) name = /android/i.test(u) ? 'click_google_play' : /iPhone|iPad|iPod/.test(u) ? 'click_app_store' : '';  // 手機按「下載」會直接轉到商店
    if (!name) return;
    var p = { /*DEBUG*/from_page: location.pathname };
    if (name === 'play_video') p.video_id = a.dataset.id;
    gtag('event', name, p);
  }, true);

  var c = choice();
  if (c === 'yes') start();
  if (!c) show(true);
})();
