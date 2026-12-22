// 統計 JSON → 畫面。畫法和 TutorLedger/tools/usage_dashboard_html.py 一致(test/stats.test.js 會比對)。
(function (root) {
  'use strict';
  const GUIDE = {
    attend: '簽到與扣堂', leave: '請假、老師取消與缺席', card: '課後回報卡', pending: '待確認', makeup: '補課與加課',
    move: '調課', remind: '課前提醒', calendar: '月曆', package: '堂數包與收據', class: '團班', teacher: '外聘老師',
    trial: '體驗課', ledger: '對帳', backup: '備份與還原', past: '教過的學生',
  };
  const FEATURE = {
    'reconcile_viewed|': '打開對帳頁', 'calendar_viewed|': '切到月曆',
    'lesson_attended|individual': '簽到(個別)', 'lesson_attended|class': '簽到(團班)',
    'report_exported|': '匯出報表', 'report_exported|blocked': '免費版點匯出(被擋)', 'ai_polish|ai': 'AI 整理回報', 'ai_polish|template': '範本整理回報',
    'student_added|': '新增學生', 'student_added|quick': '新增學生(精簡表單)', 'share_card_sent|report': '傳上課回報卡', 'share_card_sent|reminder': '傳課前提醒',
    'share_card_sent|schedule': '傳老師課表', 'share_card_sent|receipt': '傳收據', 'leave_recorded|leave': '記請假',
    'leave_recorded|teacher_cancel': '記老師停課', 'leave_recorded|absent': '記缺席',
    'package_added|package': '新增堂數包', 'package_added|material': '新增教材費', 'voice_note|': '語音記重點',
    'signature|report': '回報卡簽名', 'signature|receipt': '收據簽名',
    'extra_scheduled|makeup': '排補課', 'extra_scheduled|extra': '排加課',
    'lesson_moved|student': '調課(個別)', 'lesson_moved|class': '調課(團班)',
    'trial_converted|': '體驗課轉正式', 'student_ended|': '結束學生', 'refund|': '退費',
    'class_created|': '新增團班', 'teacher_added|': '新增外聘老師', 'teacher_paid|': '付外聘老師',
    'restore_done|': '還原備份',
  };
  const DEVICE = { iPhone: 'iPhone', iPad: 'iPad', android_phone: 'Android 手機', android_tablet: 'Android 平板' };
  const PLAN = { full: '完整版', free: '免費版' };
  const PLATFORM = { ios: 'iOS', android: 'Android' };
  const get = (o, k, d) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : d);

  const featureLabel = (f, k) => f === 'guide_topic' ? '看教學:' + get(GUIDE, k, k)
    : get(FEATURE, f + '|' + k, f + (k ? `(${k})` : ''));
  const studentsLabel = v => v === '0' ? '還沒有學生' : `${v} 位學生`;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
  const num = v => Number(v) || 0;

  // 一律用台灣時間(UTC+8,沒有夏令時間)
  const tw = iso => new Date(Date.parse(iso) + 8 * 3600e3).toISOString();
  const twMin = iso => { const t = tw(iso); return { y: t.slice(0, 4), md: t.slice(5, 7) + '/' + t.slice(8, 10), hm: t.slice(11, 16), day: t.slice(0, 10) }; };
  const md = day => `${+day.slice(5, 7)}/${+day.slice(8, 10)}`;
  const addDays = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

  function niceMax(v) {
    for (const s of [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000]) if (v <= s * 4) return [s * 4, s];
    return [v, Math.floor(v / 4) || 1];
  }

  function barChart(rows, key, unit) {
    const W = 340, H = 170, L = 26, R = 6, T = 14, B = 22, pw = W - L - R, ph = H - T - B;
    const vals = rows.map(r => num(r[key])), n = rows.length;
    const [top, step] = niceMax(Math.max(...vals) || 1);
    const slot = pw / n, bw = Math.max(slot - 2, 1), f = x => x.toFixed(1);
    let out = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="每天${esc(unit)}數">`;
    for (let t = 0; t <= top; t += step) {
      const y = T + ph - ph * t / top;
      out += `<line class="grid" x1="${L}" x2="${W - R}" y1="${f(y)}" y2="${f(y)}"/>`
        + `<text class="tick" x="${L - 4}" y="${f(y + 3.5)}" text-anchor="end">${t}</text>`;
    }
    let imax = 0;
    vals.forEach((v, i) => { if (v >= vals[imax]) imax = i; });
    rows.forEach((r, i) => {
      const v = vals[i], x = L + i * slot + 1;
      if (v <= 0) return;
      const h = ph * v / top, y = T + ph - h, rr = Math.min(3, bw / 2, h);
      out += `<path class="bar" d="M${f(x)},${T + ph} V${f(y + rr)} Q${f(x)},${f(y)} ${f(x + rr)},${f(y)} `
        + `H${f(x + bw - rr)} Q${f(x + bw)},${f(y)} ${f(x + bw)},${f(y + rr)} V${T + ph} Z"><title>${esc(`${md(r.day)}:${v} ${unit}`)}</title></path>`;
      if (i === imax || i === n - 1) out += `<text class="val" x="${f(x + bw / 2)}" y="${f(y - 4)}" text-anchor="middle">${v}</text>`;
    });
    out += `<line class="axis" x1="${L}" x2="${W - R}" y1="${T + ph}" y2="${T + ph}"/>`;
    for (const i of [0, Math.floor(n / 2), n - 1]) {
      const anchor = i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle';
      const x = L + i * slot + (i === 0 ? 0 : i === n - 1 ? slot : slot / 2);
      out += `<text class="tick" x="${f(x)}" y="${H - 6}" text-anchor="${anchor}">${md(rows[i].day)}</text>`;
    }
    return out + '</svg>';
  }

  function hbars(items, unit = '人') {
    if (!items.length) return '<p class="muted">還沒有資料</p>';
    const m = Math.max(...items.map(i => i[1])) || 1;
    return items.map(([name, v, extra]) =>
      `<div class="hb"><div class="hb-top"><span>${esc(name)}</span>`
      + `<span class="num">${v} ${unit}${extra ? ' · ' + esc(extra) : ''}</span></div>`
      + `<div class="hb-track"><div class="hb-fill" style="width:${(100 * v / m).toFixed(1)}%"></div></div></div>`).join('');
  }

  function compareTable(blocks) {
    const rows = [['近 7 天活躍', 'active_7d'], ['前 7 天活躍', 'active_prev7d'], ['近 30 天活躍', 'active_30d'],
      ['累計安裝', 'installs'], ['近 7 天新安裝', 'new_7d'], ['近 7 天開啟', 'opens_7d']];
    const head = blocks.map(b => `<th class="n">${esc(get(PLATFORM, b.platform, b.platform))}</th>`).join('');
    const body = rows.map(([label, key]) => `<tr><td>${esc(label)}</td>`
      + blocks.map(b => `<td class="n">${num(b.summary[0][key])}</td>`).join('')
      + `<td class="n muted">${blocks.reduce((a, b) => a + num(b.summary[0][key]), 0)}</td></tr>`).join('');
    return '<div class="card"><h2>iOS 與 Android 比較</h2>'
      + '<p class="hint">各平台分開計算;人數、台數以使用統計識別碼為準</p>'
      + `<table><tr><th>項目</th>${head}<th class="n">合計</th></tr>${body}</table></div>`;
  }

  function section(b, today) {
    const s = b.summary[0], daily = b.daily || [];
    const d = num(s.active_7d) - num(s.active_prev7d);
    const delta = `前 7 天 ${num(s.active_prev7d)} 人(${d >= 0 ? '+' : '−'}${Math.abs(d)})`;
    const tiles = [['近 7 天活躍', s.active_7d, '人', delta], ['近 30 天活躍', s.active_30d, '人'],
      ['累計安裝', s.installs, '台', '按過「好」的裝置'], ['近 7 天新安裝', s.new_7d, '台'],
      ['近 7 天開啟', s.opens_7d, '次'], ['累計事件', s.events_total, '筆']]
      .map(([a, v, u, t]) => `<div class="tile"><div class="tl">${esc(a)}</div><div class="tv">${num(v)}<span class="tu">${u}</span></div>`
        + (t ? `<div class="td">${esc(t)}</div>` : '') + '</div>').join('');

    const feats = b.features || [], topN = 15;
    const items = feats.slice(0, topN).map(f => [featureLabel(f.feature, f.kind), num(f.times), `${num(f.users)} 人`]);
    if (feats.length > topN) items.push([`其他 ${feats.length - topN} 項`, feats.slice(topN).reduce((a, f) => a + num(f.times), 0), null]);

    const dim = (name, label) => hbars((b.profile || []).filter(p => p.dimension === name)
      .sort((x, y) => y.users - x.users).map(p => [label(p.value), num(p.users), null]));
    const retCell = (week, days, pct) => today >= addDays(week, days) ? `${num(pct)}%` : '<span class="muted">還沒到</span>';
    const retRows = [...(b.retention || [])].sort((x, y) => x.cohort_week < y.cohort_week ? 1 : -1).map(r =>
      `<tr><td>${md(r.cohort_week)} 那週</td><td class="n">${num(r.installs)}</td>`
      + `<td class="n">${retCell(r.cohort_week, 8, r.day1_pct)}</td><td class="n">${retCell(r.cohort_week, 14, r.week2_pct)}</td>`
      + `<td class="n">${retCell(r.cohort_week, 37, r.day30_pct)}</td></tr>`).join('');
    const dayRows = [...daily].reverse().filter(r => r.active || r.opens || r.new_installs).map(r =>
      `<tr><td>${md(r.day)}</td><td class="n">${num(r.active)}</td><td class="n">${num(r.opens)}</td><td class="n">${num(r.new_installs)}</td></tr>`).join('');

    return `<div class="tiles">${tiles}</div>

<div class="card"><h2>每天活躍人數</h2><p class="hint">近 30 天,當天有打開或使用 App 的裝置數</p>
${barChart(daily, 'active', '人')}</div>

<div class="card"><h2>每天新安裝</h2><p class="hint">近 30 天,第一次出現的裝置數</p>
${barChart(daily, 'new_installs', '台')}</div>

<div class="card"><h2>功能使用</h2><p class="hint">近 30 天,用了幾次 · 幾個人用過</p>
${hbars(items, '次')}</div>

<div class="card"><h2>使用者輪廓</h2><p class="hint">近 30 天有使用的裝置,以最後一筆紀錄為準</p>
<h3>裝置</h3>${dim('device', v => get(DEVICE, v, v))}
<h3>方案</h3>${dim('plan', v => get(PLAN, v, v))}
<h3>學生數</h3>${dim('students', studentsLabel)}
<h3>App 版本</h3>${hbars((b.versions || []).map(v => [v.app_version, num(v.users), null]))}</div>

<div class="card"><h2>留存</h2><p class="hint">每週新安裝的人,之後還有回來用的比例</p>
<table><tr><th>安裝週</th><th class="n">人數</th><th class="n">隔天</th><th class="n">第二週</th><th class="n">第 30 天</th></tr>
${retRows}</table></div>

<div class="card"><details><summary>每天明細(表格)</summary>
<table><tr><th>日期</th><th class="n">活躍</th><th class="n">開啟</th><th class="n">新安裝</th></tr>${dayRows}</table>
</details></div>
`;
  }

  const REASON = { listed: '在排除名單裡(自己的手機)', before_release: '上架前就用過那一版(測試、審查)', unreleased_build: '用過沒公開的版本(測試、審查)' };

  // 排除了幾台、為什麼。舊版資料庫函式沒有 excluded,就不畫
  function excludedCard(snap) {
    if (!snap.excluded) return '';
    const sum = list => list.reduce((a, r) => a + num(r.installs), 0);
    const total = sum(snap.excluded);
    const rows = Object.keys(REASON).map(k => [k, ['ios', 'android'].map(p => sum(snap.excluded.filter(r => r.reason === k && r.platform === p)))])
      .filter(([, v]) => v[0] + v[1] > 0)
      .map(([k, v]) => `<tr><td>${esc(REASON[k])}</td><td class="n">${v[0]}</td><td class="n">${v[1]}</td></tr>`).join('');
    const newer = (snap.unregistered || []).map(r => `${get(PLATFORM, r.platform, r.platform)} ${r.app_version}`);
    return `<div class="card"><h2>${snap.include_all ? `這裡包含 ${total} 台測試和審查裝置` : `已排除 ${total} 台測試和審查裝置`}</h2>`
      + '<p class="hint">依版本和上架時間判斷,不是百分之百準</p>'
      + (rows ? `<table><tr><th>原因</th><th class="n">iOS</th><th class="n">Android</th></tr>${rows}</table>` : '')
      + (newer.length ? `<p class="hint note">還沒登記上架時間:${esc(newer.join('、'))}。上架後要登記,新用戶才會算進來。</p>` : '')
      + '</div>\n';
  }

  function render(snap) {
    const g = twMin(snap.generated_at), last = snap.summary[0].last_event_at;
    const l = last && twMin(last);
    const sub = `資料時間 ${g.y}/${g.md} ${g.hm}(台灣時間)` + (l ? ` · 最後一筆紀錄 ${l.md} ${l.hm}` : '');
    const blocks = snap.platforms || [];
    const body = blocks.length
      ? [compareTable(blocks), ...blocks.flatMap(b => [
        `<h2 class="plat" id="${esc(b.platform)}">${esc(get(PLATFORM, b.platform, b.platform))}</h2>`, section(b, g.day)])].join('\n')
      : section(snap, g.day);
    return { sub, body: excludedCard(snap) + body };
  }

  if (typeof module === 'object' && module.exports) module.exports = { render };
  else root.StatsRender = { render };
})(this);
