// 登入 Supabase → 讀 dashboard_snapshot()。這裡的金鑰是公開金鑰(App 裡也是同一把),
// 沒登入、或登入了但不在名單裡,資料庫都不會給數字。
(function () {
  'use strict';
  const URL_ = 'https://bmlmzobzusrcfhazvtbh.supabase.co';
  const KEY = 'sb_publishable_7sj4vHYCr9AV4t-2Y2lU9w_aGVrWdDp';
  const STORE = 'tutorledger-stats-session';
  const $ = id => document.getElementById(id);
  let busy = false;
  let includeAll = false;   // 每次打開都先看排除測試後的數字

  const load = () => { try { return JSON.parse(localStorage.getItem(STORE)); } catch (e) { return null; } };
  const save = s => localStorage.setItem(STORE, JSON.stringify({
    access: s.access_token, refresh: s.refresh_token, exp: Date.now() + (s.expires_in - 60) * 1000 }));
  const clear = () => localStorage.removeItem(STORE);

  class Fail extends Error { constructor(kind) { super(kind); this.kind = kind; } }
  const TEXT = {
    network: '連不上伺服器,請檢查網路後再按「更新」。',
    credentials: 'Email 或密碼不對,請再試一次。',
    busy: '試太多次了,請過幾分鐘再試。',
    expired: '登入過期了,請重新登入。',
    denied: '這個帳號沒有看統計的權限。',
    server: '伺服器暫時沒有回應,請稍後再試。',
  };

  async function post(path, body, token) {
    const headers = { apikey: KEY, 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    try { return await fetch(URL_ + path, { method: 'POST', headers, body: JSON.stringify(body), cache: 'no-store' }); }
    catch (e) { throw new Fail('network'); }
  }

  async function signIn(email, password) {
    const r = await post('/auth/v1/token?grant_type=password', { email, password });
    if (r.status === 429) throw new Fail('busy');
    if (r.status >= 500) throw new Fail('server');
    if (!r.ok) throw new Fail('credentials');
    save(await r.json());
  }

  async function refresh(s) {
    const r = await post('/auth/v1/token?grant_type=refresh_token', { refresh_token: s.refresh });
    if (r.status === 429 || r.status >= 500) throw new Fail('server');
    if (!r.ok) throw new Fail('expired');
    save(await r.json());
    return load();
  }

  async function snapshot() {
    let s = load();
    if (!s) throw new Fail('expired');
    let fresh = false;
    if (Date.now() >= s.exp) { s = await refresh(s); fresh = true; }
    const body = { include_all: includeAll };
    let r = await post('/rest/v1/rpc/dashboard_snapshot', body, s.access);
    if (r.status === 401 && !fresh) { s = await refresh(s); r = await post('/rest/v1/rpc/dashboard_snapshot', body, s.access); }
    if (r.status === 401) throw new Fail('expired');
    if (r.status === 403) throw new Fail('denied');
    if (!r.ok) throw new Fail('server');
    return r.json();
  }

  function message(kind) { $('msg').hidden = !kind; $('msg').textContent = kind ? TEXT[kind] || TEXT.server : ''; }
  function showLogin() { $('login').hidden = false; $('actions').hidden = true; $('scope').hidden = true; $('content').innerHTML = ''; $('sub').textContent = ''; }

  async function update() {
    if (busy) return;
    busy = true;
    $('login').hidden = true; $('actions').hidden = false; $('scope').hidden = false; $('reload').disabled = true;
    message(null);
    const before = $('sub').textContent;
    $('sub').textContent = '讀取中…';
    try {
      const out = StatsRender.render(await snapshot());
      $('content').innerHTML = out.body;
      $('sub').textContent = out.sub;
    } catch (e) {
      $('sub').textContent = before;
      if (e.kind === 'expired' || e.kind === 'denied') { clear(); showLogin(); }
      message(e.kind || 'server');
    }
    $('reload').disabled = false;
    busy = false;
  }

  $('login').addEventListener('submit', async ev => {
    ev.preventDefault();
    $('submit').disabled = true;
    message(null);
    try {
      await signIn($('email').value.trim(), $('password').value);
      $('password').value = '';
      await update();
    } catch (e) { message(e.kind || 'server'); }
    $('submit').disabled = false;
  });
  $('reload').addEventListener('click', update);
  $('scope').addEventListener('click', ev => {
    const all = ev.target.dataset && ev.target.dataset.all;
    if (all === undefined || busy) return;
    includeAll = all === '1';
    for (const b of $('scope').children) b.setAttribute('aria-pressed', String((b.dataset.all === '1') === includeAll));
    $('content').innerHTML = '';   // 讀不到時不要留著另一種範圍的數字
    update();
  });
  $('logout').addEventListener('click', async () => {
    const s = load();
    clear(); showLogin(); message(null);
    if (s) post('/auth/v1/logout?scope=local', {}, s.access).catch(() => {});
  });
  // 從背景回到這一頁、而且畫面是 10 分鐘前的,就自動更新
  let shown = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { shown = Date.now(); return; }
    if (load() && Date.now() - shown > 600e3) update();
  });

  if (load()) update(); else showLogin();
})();
