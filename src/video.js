// 按了封面才把它換成 YouTube 的播放器。沒有 JavaScript 時,封面就是連到 YouTube 的連結
document.querySelectorAll('.yt[data-id]').forEach(function (a) {
  a.addEventListener('click', function (ev) {
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
    ev.preventDefault();
    var box = document.createElement('div'), f = document.createElement('iframe');
    box.className = 'yt';
    f.src = 'https://www.youtube-nocookie.com/embed/' + a.dataset.id + '?autoplay=1&rel=0&playsinline=1&enablejsapi=1' + (a.dataset.start ? '&start=' + a.dataset.start : '') + '&origin=' + encodeURIComponent(location.origin);
    f.title = a.dataset.title;
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    // 影片畫面裡已經有字幕,把 YouTube 自己的字幕關掉,才不會疊在一起
    var host = 'https://www.youtube-nocookie.com', off = false;
    function tell(m) { f.contentWindow.postMessage(JSON.stringify(m), host); }
    f.addEventListener('load', function () { tell({event: 'listening', id: 1}); });
    window.addEventListener('message', function (ev) {
      if (off || ev.source !== f.contentWindow || ev.origin !== host) return;
      if (/"playerState":1\b/.test(ev.data) || /"onStateChange","info":1\b/.test(ev.data)) {
        off = true;
        tell({event: 'command', func: 'unloadModule', args: ['captions']});
      }
    });
    box.appendChild(f);
    a.replaceWith(box);
    f.focus();
  });
});
