// 影片頁：按章節從那一秒開始播。網址帶 ?t=秒數 時先設好起點,一樣要按了才連到 YouTube
(function () {
  var host = 'https://www.youtube-nocookie.com';
  function go(t, play) {
    var f = document.querySelector('.yt iframe'), a = document.querySelector('a.yt');
    if (f) {
      f.contentWindow.postMessage(JSON.stringify({event: 'command', func: 'seekTo', args: [t, true]}), host);
      f.contentWindow.postMessage(JSON.stringify({event: 'command', func: 'playVideo', args: []}), host);
    } else if (a) {
      a.dataset.start = t;
      if (play) a.click();
    }
  }
  var m = location.search.match(/[?&]t=(\d+)/);
  if (m) go(Number(m[1]), false);
  document.querySelectorAll('.chapters a').forEach(function (c) {
    c.addEventListener('click', function (ev) {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
      ev.preventDefault();
      go(Number(c.dataset.t), true);
      document.querySelector('.yt').scrollIntoView({block: 'center', behavior: 'smooth'});
    });
  });
})();
