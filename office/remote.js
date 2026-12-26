// 手機版：登入 Supabase → 讀 office_read()。金鑰是公開金鑰，跟使用統計同一把；
// 沒登入、或不在 dashboard_viewers 名單裡，資料庫都不給資料。登入狀態跟使用統計共用。
(function () {
  'use strict';
  const URL_ = 'https://bmlmzobzusrcfhazvtbh.supabase.co';
  const KEY = 'sb_publishable_7sj4vHYCr9AV4t-2Y2lU9w_aGVrWdDp';
  const STORE = 'tutorledger-stats-session';
  const $ = id => document.getElementById(id);
  const TEXT = {
    network: '連不上伺服器，請檢查網路。',
    credentials: 'Email 或密碼不對，請再試一次。',
    busy: '試太多次了，請過幾分鐘再試。',
    expired: '登入過期了，請重新登入。',
    denied: '這個帳號沒有看辦公室的權限。',
    many: '一小時內交代太多則了，請晚點再送。',
    server: '伺服器暫時沒有回應，請稍後再試。',
  };
  class Fail extends Error { constructor(kind) { super(kind); this.kind = kind; } }

  const load = () => { try { return JSON.parse(localStorage.getItem(STORE)); } catch (e) { return null; } };
  const save = s => localStorage.setItem(STORE, JSON.stringify({
    access: s.access_token, refresh: s.refresh_token, exp: Date.now() + (s.expires_in - 60) * 1000 }));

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
    if (!r.ok) {
      const now = load();                       // 另一個分頁可能剛換過新的
      if (now && now.refresh !== s.refresh) return now;
      throw new Fail('expired');
    }
    save(await r.json());
    return load();
  }

  let state = null, stamp = null;
  async function rpc(name, body) {
    let s = load();
    if (!s) throw new Fail('expired');
    if (Date.now() >= s.exp) s = await refresh(s);
    let r = await post('/rest/v1/rpc/' + name, body, s.access);
    if (r.status === 401) { s = await refresh(s); r = await post('/rest/v1/rpc/' + name, body, s.access); }
    if (r.status === 401) throw new Fail('expired');
    if (r.status === 403) throw new Fail('denied');
    if (!r.ok) throw new Fail(name === 'office_send' && r.status < 500 ? 'many' : 'server');
    return r.json();
  }
  async function pull() {
    const o = await rpc('office_read', { seen: stamp });                   // state 是 null 代表跟上次一樣
    if (o.state) { state = o.state; stamp = o.at; }
    if (!state || !state.agents) return null;   // Mac 還沒送過
    const age = o.now - o.beat;
    return Object.assign({}, state, { now: o.now, stale: age > 180 ? Math.floor(age / 60) : 0,
      orders: o.orders, deaf: !o.inbox || o.now - o.inbox > 180 });
  }

  function message(kind) { $('msg').hidden = !kind; $('msg').textContent = kind ? TEXT[kind] || TEXT.server : ''; }
  function show(on) { $('login').hidden = on; $('app').hidden = !on; if (on) dispatchEvent(new Event('resize')); }
  function out() { localStorage.removeItem(STORE); state = stamp = null; show(false); }

  window.OfficeRemote = {
    every: 4000,
    send: body => rpc('office_send', { body }),
    why: e => TEXT[e && e.kind],
    async read() {
      if (document.hidden || !load()) { if (!load() && !$('app').hidden) show(false); return null; }
      try { const s = await pull(); $('wait').hidden = !!s; return s; }
      catch (e) {
        if (e.kind === 'expired' || e.kind === 'denied') { out(); message(e.kind); return null; }
        throw e;
      }
    },
  };

  $('login').addEventListener('submit', async ev => {
    ev.preventDefault();
    $('submit').disabled = true; message(null);
    try { await signIn($('email').value.trim(), $('password').value); $('password').value = ''; show(true); }
    catch (e) { message(e.kind || 'server'); }
    $('submit').disabled = false;
  });
  $('logout').addEventListener('click', () => {
    const s = load(); out(); message(null);
    if (s) post('/auth/v1/logout?scope=local', {}, s.access).catch(() => {});
  });
  show(!!load());
})();
