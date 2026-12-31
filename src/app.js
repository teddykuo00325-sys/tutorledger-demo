// 畫面與互動。所有計算都呼叫 R(規則層),這裡只負責取資料與排版——
// 跟 iOS 版「規則在 LedgerCore,App 只做映射」同一個原則。
//
// 每個畫面都對照 iOS 版的 SwiftUI 原始碼排:區塊順序、標題、說明文字、按鈕位置、
// 長按與滑動動作。對應的 View 名稱寫在每段開頭,iOS 版改了畫面要同步這裡時從那裡找。
(function () {
  "use strict";

  var NOW = new Date();
  var T = R.sod(NOW);
  var S, ui;
  var WEEK = ["週日", "週一", "週二", "週三", "週四", "週五", "週六"];
  var TRIAL_PCT = 50;   // 體驗價預設為單堂價的 50%(Entitlement.defaultTrialDiscountPercent)

  // =====================================================================
  // 種子資料(相對於今天產生,任何一天打開都有內容)
  // =====================================================================
  function seed() {
    var dow = T.getDay();
    function D(n) { return R.addDays(T, n); }
    function wd(n) { return ((dow + n) % 7 + 7) % 7; }
    function inMonth(n) { return R.addDays(T, -Math.min(n, T.getDate() - 1)); }   // 一定落在本月
    function P(id, sid, total, paid, purchasedAt, extra) {
      var p = { id: id, studentId: sid, total: total, paid: paid, expires: null, purchasedAt: purchasedAt,
        receivedAt: null, declaredPaidAt: null, feeKind: "tuition", itemName: "", classId: null,
        method: "cash", last5: "", refundedAt: null, refundedAmount: 0, receiptSignature: null, receiptSigner: "" };
      for (var k in extra || {}) p[k] = extra[k];
      return p;
    }
    function St(id, name, subject, price, title, phone, extra) {
      var s = { id: id, name: name, subject: subject, price: price, guardianTitle: title, phone: phone,
        note: "", statusNote: "", isTrial: false, trialPrice: 0, archivedAt: null };
      for (var k in extra || {}) s[k] = extra[k];
      return s;
    }
    var s = {
      teachers: [
        { id: "me", name: "我", isSelf: true },
        { id: "chen", name: "陳老師", mode: "share", sharePct: 50 },
        { id: "lin", name: "林老師", mode: "hourly", hourly: 500,
          items: [{ id: "lin-vn", name: "小提琴", mode: "hourly", hourly: 600 }, { id: "lin-th", name: "樂理", mode: "hourly", hourly: 400 }] }
      ],
      students: [
        St("an", "小明", "鋼琴", 800, "媽媽", "0912-345-678",
          { statusNote: "拜爾 60 首。左手還需要放鬆,節奏穩定。", note: "週三由外婆接送" }),
        St("kai", "阿凱", "小提琴", 900, "爸爸", "0933-222-111"),
        St("you", "宥宥", "鋼琴", 600, "媽媽", "0955-666-777"),
        St("yu", "家瑜", "鋼琴", 600, "媽媽", "0966-888-999"),
        St("bo", "小柏", "鋼琴", 800, "媽媽", "0977-111-222"),
        St("le", "小樂", "英文", 800, "爸爸", "0922-333-555",
          { fee: { amount: 3200, lessons: 4, start: R.monthStart(T, -1), makeupMonths: 1 } }),
        St("qing", "小晴", "鋼琴", 800, "媽媽", "0988-333-444", { isTrial: true, trialPrice: 400 }),
        St("zhe", "阿哲", "鋼琴", 800, "爸爸", "0910-000-111", { archivedAt: D(-20) })
      ],
      classes: [{ id: "kids", name: "兒童鋼琴班", subject: "鋼琴", price: 600, teacherId: "chen",
        members: [{ studentId: "you", joinedAt: D(-90), leftAt: null }, { studentId: "yu", joinedAt: D(-90), leftAt: null }] }],
      slots: [
        { id: "sl-an", dow: wd(0), start: "16:00", minutes: 60, studentId: "an", classId: null, teacherId: null },
        { id: "sl-kids1", dow: wd(0), start: "17:00", minutes: 60, studentId: null, classId: "kids", teacherId: null },
        { id: "sl-kai", dow: wd(0), start: "19:00", minutes: 60, studentId: "kai", classId: null, teacherId: "lin", teacherItemId: "lin-vn" },
        { id: "sl-le", dow: wd(0), start: "20:00", minutes: 60, studentId: "le", classId: null, teacherId: null },
        { id: "sl-kids2", dow: wd(2), start: "17:00", minutes: 60, studentId: null, classId: "kids", teacherId: null },
        { id: "sl-bo", dow: wd(-1), start: "18:00", minutes: 60, studentId: "bo", classId: null, teacherId: null },
        { id: "sl-qing", dow: wd(1), start: "17:00", minutes: 60, studentId: "qing", classId: null, teacherId: null }
      ],
      packages: [
        P("p-an", "an", 10, 8000, D(-40), { expires: D(45), method: "transfer", last5: "12345", declaredPaidAt: D(-41) }),
        P("p-an-m", "an", 0, 500, inMonth(3), { feeKind: "material", itemName: "小奏鳴曲集" }),
        P("p-kai", "kai", 10, 9000, D(-30), { expires: D(18), method: "transfer", last5: "54321" }),
        P("p-you", "you", 8, 4800, D(-20), { classId: "kids", receivedAt: inMonth(5) }),
        P("p-yu", "yu", 5, 3000, D(-50), { classId: "kids", method: "transfer", last5: "67890" }),
        P("p-bo", "bo", 10, 8000, D(-70), { expires: D(-5) }),
        P("p-zhe", "zhe", 8, 6400, D(-120)),
        // 月費:上個月收到了,這個月還沒
        P("f-le-1", "le", 4, 3200, R.addDays(R.monthStart(T, -1), 4), { feeKind: "monthlyFee", billMonth: R.monthStart(T, -1),
          itemName: (R.monthStart(T, -1).getMonth() + 1) + "月月費", method: "transfer", last5: "24680" }),
        P("f-le-2", "le", 4, 3200, R.monthStart(T), { feeKind: "monthlyFee", billMonth: R.monthStart(T),
          itemName: (T.getMonth() + 1) + "月月費", method: "transfer", awaiting: true })
      ],
      sessions: [], payments: []
    };
    for (var k = 0; k < 8; k++) {   // 阿哲:上完、結束上課的學生
      R.attend(s, { studentId: "zhe", price: 800, classId: null, teacherId: null, slotId: null },
        R.atTime(D(-100 + k * 7), "16:00"));
    }
    // 更早的兩個月:對帳頁往回翻才有東西看。各用一包剛好上完的舊堂數包,不影響現在的剩餘堂數
    var old = {}, leAt = [];
    [["an", 800], ["kai", 900], ["you", 600], ["yu", 600], ["bo", 800]].forEach(function (o) {
      old[o[0]] = P("old-" + o[0], o[0], 99, 99 * o[1], D(o[0] === "bo" ? -80 : -75),
        { expires: D(-16), classId: o[0] === "you" || o[0] === "yu" ? "kids" : null });
      s.packages.push(old[o[0]]);
    });
    for (var j = 70; j >= 1; j--) {
      var od = D(-j);
      R.daySpecs(s, od).forEach(function (sp) {
        var oat = R.atTime(od, sp.start);
        if (sp.studentId === "le") { if (R.feeCovers(student0("le"), oat)) leAt.push([sp, oat]); }
        else if (j >= 16 && old[sp.studentId]) R.attend(s, sp, oat);
      });
    }
    Object.keys(old).forEach(function (id) {
      var p = old[id], each = p.paid / p.total; p.total = R.usedLessons(s, p); p.paid = p.total * each; p.expires = null;
    });
    // 小樂:上個月上了 3 堂、其餘請假,所以還有一次補課額度(到這個月底)
    var nLast = 0;
    leAt.forEach(function (x) {
      if (R.monthKey(x[1]) !== R.monthKey(T) && ++nLast > 3) R.mark(s, x[0], x[1], "leave"); else R.attend(s, x[0], x[1]);
    });
    function student0(id) { return R.byId(s.students, id); }
    // 過去兩週的紀錄用同一套規則產生,堂數包的剩餘因此自然一致
    var special = { "bo@-1": "skip", "an@-7": "leave", "you@-5": "teacherCancel",
                    "yu@-5": "teacherCancel", "qing@-13": "leave" };
    for (var i = 15; i >= 1; i--) {
      var d = D(-i);
      R.daySpecs(s, d).forEach(function (sp) {
        var how = special[sp.studentId + "@-" + i], at = R.atTime(d, sp.start);
        if (how === "skip" || sp.studentId === "le") return;   // 留一堂沒登記 → 待確認;小樂上面記過了
        if (how) R.mark(s, sp, at, how); else R.attend(s, sp, at);
      });
    }
    // 以前幾個月的外聘老師都付清了
    for (var b = 1; b <= 3; b++) {
      var last = R.addDays(R.monthStart(T, 1 - b), -1);
      R.monthSummary(s, last).teachers.forEach(function (t) {
        s.payments.push({ id: "pay-" + b + t.teacher.id, teacherId: t.teacher.id, amount: t.payable,
          paidAt: R.monthStart(T, 1 - b), month: R.monthKey(last) });
      });
    }
    return s;
  }

  // =====================================================================
  // 小工具
  // =====================================================================
  function $(id) { return document.getElementById(id); }
  function esc(x) {
    return String(x === undefined || x === null ? "" : x).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  var money = R.money;
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function dateText(d) { return d.getFullYear() + "年" + (d.getMonth() + 1) + "月" + d.getDate() + "日"; }
  function dateTimeText(d) { return (d.getMonth() + 1) + "月" + d.getDate() + "日 " + hm(d); }
  function dayTitle(d) { return (d.getMonth() + 1) + "月" + d.getDate() + "日 " + WEEK[d.getDay()]; }
  function hm(d) { return pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  function range(a, b) { return R.fromMin(a) + "–" + R.fromMin(b); }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function fromIso(s) { if (!s) return null; var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function isToday(d) { return R.sod(d).getTime() === T.getTime(); }
  function student(id) { return R.byId(S.students, id); }
  function klass(id) { return R.byId(S.classes, id); }
  function teacher(id) { return R.teacherFor(S, id); }
  function sig() { return R.signature(ui.teacherName, ui.studio); }
  function attention(b) { return b.net <= 2; }
  /** 收月費的看「本月上了幾堂」,其他看「剩幾堂」。只給老師看的才寫「月費未收」 */
  function onFee(st) { return !st.isTrial && R.feeCovers(st, NOW); }
  function ownerText(st) {
    if (!onFee(st)) return R.balanceText(R.balance(S, st.id, NOW));
    var f = R.feeStanding(S, st, monthEnd(NOW));
    return R.feeText(f) + (f.unpaid.length ? " · 月費未收" : "");
  }
  function needsEye(st) { return !st.isTrial && !onFee(st) && attention(R.balance(S, st.id, NOW)); }
  function monthEnd(d) { return new Date(R.monthStart(d, 1).getTime() - 1); }
  function monthLabel(d) { return d.getFullYear() + "年" + (d.getMonth() + 1) + "月"; }
  function methodText(p) { return p.method === "transfer" ? "轉帳" + (p.last5 ? "(後五碼 " + p.last5 + ")" : "") : "現金"; }
  function itemName(p, st) { return p.itemName || (p.feeKind === "material" ? "教材" : st.subject + "堂數包"); }

  var toastTimer = null;
  function toast(text) {
    $("toastHost").innerHTML = '<div class="toast">' + esc(text) + "</div>";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { $("toastHost").innerHTML = ""; }, 2600);
  }
  function copy(text, selectEl) {
    function fallback() {
      if (selectEl) {
        var r = document.createRange(); r.selectNodeContents(selectEl);
        var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
      }
      toast("已選取文字,請手動複製");
    }
    try { navigator.clipboard.writeText(text).then(function () { toast("已複製,貼到你慣用的通訊軟體就好"); }, fallback); }
    catch (e) { fallback(); }
  }
  /** 分享。手機瀏覽器會叫出系統分享(可以直接選通訊軟體),不支援時改成複製。
   *  iOS 版分享的是卡片的圖片;網頁版分享文字。 */
  function share(text, selectEl) {
    if (navigator.share) {
      navigator.share({ text: text }).then(function () {}, function (err) {
        if (err && err.name === "AbortError") return;
        copy(text, selectEl);
      });
    } else copy(text, selectEl);
  }

  // ---- 圖示(對應 iOS 版的 SF Symbols) ----
  var ICON = {
    bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    question: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.4"/><path d="M12 17h.01"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    more: '<g fill="currentColor" stroke="none"><circle cx="5.500" cy="12" r="1.800"/><circle cx="12" cy="12" r="1.800"/><circle cx="18.500" cy="12" r="1.800"/></g>',
    person3: '<circle cx="12" cy="8" r="2.8"/><path d="M7 19c0-2.8 2.2-4.8 5-4.8s5 2 5 4.8"/><circle cx="5.5" cy="9.5" r="2.1"/><path d="M2 18c0-2.1 1.4-3.6 3.5-3.6"/><circle cx="18.5" cy="9.5" r="2.1"/><path d="M22 18c0-2.1-1.4-3.6-3.5-3.6"/>',
    personClock: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c0-3.3 2.7-5.6 6-5.6 1.2 0 2.3.3 3.2.8"/><circle cx="17.5" cy="16.5" r="4"/><path d="M17.5 14.5v2l1.4 1"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1.2"/><path d="M5 9v9.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V9"/><path d="M10 13h4"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    share: '<path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>',
    book: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19"/>',
    sign: '<path d="M3 17c3-4 5-9 7-9 1.6 0-1 8 1 8 1.4 0 2.2-3 3.6-3 1.2 0 .8 2 2 2 .8 0 1.6-.6 2.4-1.4"/><path d="M3 21h18"/>',
    phone: '<path d="M6.5 3.5l3 3-2 2.2a12 12 0 0 0 7.8 7.8l2.2-2 3 3-2.2 2.5A2 2 0 0 1 16.5 21 15 15 0 0 1 3 7.5a2 2 0 0 1 1-1.8z"/>',
    cup: '<path d="M4 9h12v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3v3M12 3v3"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 9.8"/>',
    seal: '<path d="M12 2.8l2.2 1.6 2.7-.1.9 2.5 2.2 1.6-.8 2.6.8 2.6-2.2 1.6-.9 2.5-2.7-.1L12 21.2l-2.2-1.6-2.7.1-.9-2.5-2.2-1.6.8-2.6-.8-2.6 2.2-1.6.9-2.5 2.7.1z"/><path d="M8.6 12.2l2.3 2.3 4.5-4.6"/>',
    belBadge: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/><circle cx="18" cy="6" r="2.4" fill="currentColor"/>',
    personPlus: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c0-3.3 2.7-5.6 6-5.6s6 2.3 6 5.6"/><path d="M19 8v6M16 11h6"/>',
    warn: '<path d="M12 3.5L2.5 20h19z"/><path d="M12 10v4.5M12 17.2h.01"/>',
    undo: '<path d="M9 7L4 12l5 5"/><path d="M4 12h10a5 5 0 0 1 0 10h-2"/>',
    checklist: '<path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17"/><path d="M11 6.5h9M11 12.5h9M11 18.5h9"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    drive: '<rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 16.5h.01M12 4v8M8.5 8.5L12 12l3.5-3.5"/>',
    calplus: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M12 12.5v5.5M9.25 15.25h5.5"/>',
    hand: '<path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11V5a1.5 1.5 0 0 1 3 0v6M14 11V6.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-.5a6 6 0 0 1-5-2.7L3 15.5a1.5 1.5 0 0 1 2.4-1.8L8 16"/>',
    card: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 9v6M17.5 9v6"/>',
    chart: '<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8 9h8M8 13h8M8 17h5"/>',
    alarm: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M4 5.500l3-2.500M20 5.500l-3-2.500"/>',
    store: '<path d="M4 10l1.500-6h13L20 10"/><path d="M4 10a2.700 2.700 0 0 0 5.300 0 2.700 2.700 0 0 0 5.400 0A2.700 2.700 0 0 0 20 10"/><path d="M5.500 12.500V20h13v-7.500"/>',
    receipt: '<path d="M6 3.500l2 1.500 2-1.500 2 1.500 2-1.500 2 1.500 2-1.500v17l-2-1.500-2 1.500-2-1.500-2 1.500-2-1.500-2 1.500z"/><path d="M9 9.500h6M9 13.500h6"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
    price: '<path d="M12.800 7.200c-.5-1.400-1.900-2.200-3.500-2.200-2 0-3.500 1-3.500 2.600 0 3.500 7.200 1.700 7.200 5.200 0 1.700-1.600 2.700-3.700 2.700-1.800 0-3.300-.8-3.800-2.300M9.300 3v2M9.300 15.500v2"/><path d="M13 18.500l2.500 2.500 5.500-5.500"/>',
    article: '<rect x="4" y="4" width="16" height="16" rx="1.800"/><path d="M8 8.500h8M8 12h8M8 15.500h5"/>',
    search: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500L20.500 20.500"/>',
    lines: '<path d="M4 7h16M4 12h16M4 17h10"/>',
    bubble: '<path d="M4 5.5h16a1 1 0 0 1 1 1V16a1 1 0 0 1-1 1h-9l-4.5 3.5V17H4a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1z"/><path d="M7.5 10h9M7.5 13h6"/>'
  };
  function icon(n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + ICON[n] + "</svg>"; }
  function iconBtn(n, label, act, data) {
    return '<button type="button" class="glass icon-btn" aria-label="' + esc(label) + '" title="' + esc(label) +
      '" data-act="' + act + '"' + (data || "") + ">" + icon(n) + "</button>";
  }
  function textBtn(label, act, data) {
    return '<button type="button" class="glass text-btn" data-act="' + act + '"' + (data || "") + ">" + esc(label) + "</button>";
  }

  // ---- iOS 清單的積木 ----
  /** 一個 Section:header(小字) + 卡片 + footer(小字說明)。 */
  function group(header, inner, footer) {
    return '<section class="grp">' + (header ? '<div class="grp-h">' + header + "</div>" : "") +
      '<div class="card">' + inner + "</div>" + (footer ? '<p class="grp-f">' + footer + "</p>" : "") + "</section>";
  }
  /** LabeledContent:左標籤、右值。 */
  function lc(label, value, opts) {
    opts = opts || {};
    return '<div class="row lc' + (opts.dim ? " dim" : "") + '"><span class="k">' + label +
      (opts.note ? '<span class="note">' + opts.note + "</span>" : "") + '</span><span class="v ' + (opts.cls || "") + '">' +
      value + "</span></div>";
  }
  function navRow(left, right, act, data) {
    return '<button type="button" class="row link" data-act="' + act + '"' + (data || "") + '><span class="grow">' + left +
      "</span>" + (right ? '<span class="trail">' + right + "</span>" : "") + '<span class="chev">' + icon("chev") + "</span></button>";
  }
  /** 清單裡的按鈕列(「新增堂數包」這種)。 */
  function rowBtn(label, ic, act, data, cls) {
    return '<button type="button" class="row tbtn ' + (cls || "") + '" data-act="' + act + '"' + (data || "") + ">" +
      (ic ? icon(ic) : "") + "<span>" + label + "</span></button>";
  }
  /** 可以左右滑動叫出動作的列。lead = 右滑出現(左側),trail = 左滑出現(右側)。 */
  function swipeRow(body, lead, trail) {
    return '<div class="swipe">' + (lead ? '<div class="sw-act lead">' + lead + "</div>" : "") +
      (trail ? '<div class="sw-act trail">' + trail + "</div>" : "") + '<div class="sw-body">' + body + "</div></div>";
  }
  function swBtn(label, cls, act, data) {
    return '<button type="button" class="sw-btn ' + cls + '" data-act="' + act + '"' + (data || "") + ">" + label + "</button>";
  }
  function unavailable(ic, title, desc) {
    return '<div class="unavail">' + icon(ic) + "<b>" + esc(title) + "</b><span>" + desc + "</span></div>";
  }
  function seg(items, value, act, extra) {
    return '<div class="seg" role="group">' + items.map(function (it) {
      return '<button type="button" data-act="' + act + '" data-v="' + it[0] + '"' + (extra || "") +
        ' aria-pressed="' + (String(it[0]) === String(value)) + '">' + esc(it[1]) + "</button>";
    }).join("") + "</div>";
  }

  // =====================================================================
  // 導覽
  // =====================================================================
  function newUi() {
    return { tab: "today",
      stack: { today: [{ v: "today" }], students: [{ v: "students" }], ledger: [{ v: "ledger" }], settings: [{ v: "settings" }] },
      mode: "today", calMonth: new Date(T.getFullYear(), T.getMonth(), 1), calDay: T,
      monthsBack: 0, find: "", payFilter: "", billNote: "", cardColor: (ui && ui.cardColor) || "original", notify: false, calendar: false,
      teacherName: (ui && ui.teacherName !== undefined) ? ui.teacherName : "雅婷", studio: (ui && ui.studio) || "" };
  }
  function cur() { var s = ui.stack[ui.tab]; return s[s.length - 1]; }
  function push(v, arg) { closeSheet(); ui.payFilter = ""; ui.stack[ui.tab].push({ v: v, arg: arg }); render(true); }
  function back() { if (ui.stack[ui.tab].length > 1) ui.stack[ui.tab].pop(); render(true); }

  // =====================================================================
  // 今日課(TodayView、DayLessonsList、MonthCalendarView)
  // =====================================================================
  function vToday() {
    return {
      title: null,
      left: iconBtn("checklist", "待確認", "pending") + iconBtn("question", "功能教學", "guide"),
      center: seg([["today", "今日"], ["month", "月曆"]], ui.mode, "mode"),
      right: iconBtn("bell", "今日提醒", "reminders") + iconBtn("calplus", "補課或加課", "extra"),
      html: ui.mode === "month" ? monthView()
        : group("", '<div class="row lc"><span class="k b">' + dateText(T) + '</span><span class="v b accent">' +
            WEEK[T.getDay()] + "</span></div>") + dayLessons(T)
    };
  }

  function monthView() {
    var m = ui.calMonth, first = new Date(m.getFullYear(), m.getMonth(), 1);
    var days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    var h = '<div class="cal-head"><button type="button" class="plain-icon" data-act="calmove" data-v="-1" aria-label="上個月">‹</button>' +
      "<b>" + m.getFullYear() + "年" + (m.getMonth() + 1) + "月</b>" +
      '<button type="button" class="plain-icon" data-act="calmove" data-v="1" aria-label="下個月">›</button></div>' +
      '<div class="cal-grid">' + ["日", "一", "二", "三", "四", "五", "六"].map(function (w) {
        return '<span class="cal-w">' + w + "</span>"; }).join("");
    for (var b = 0; b < first.getDay(); b++) h += "<span></span>";
    for (var d = 1; d <= days; d++) {
      var day = new Date(m.getFullYear(), m.getMonth(), d), load = R.dayLoad(S, day);
      var sel = R.sod(ui.calDay).getTime() === day.getTime();
      h += '<button type="button" class="cal-cell" data-act="calday" data-day="' + iso(day) + '" aria-label="' + d +
        (load.total ? " 日," + load.total + " 堂,待處理 " + load.pending + " 堂" : " 日,沒有課") + '">' +
        '<span class="cal-d' + (sel ? " sel" : isToday(day) ? " today" : "") + '">' + d + "</span>" +
        (load.total ? '<span class="cal-badge' + (load.pending ? " on" : "") + '">' + load.total + "</span>"
                    : '<span class="cal-badge empty"></span>') + "</button>";
    }
    h += "</div>";
    return group("", '<div class="cal">' + h + "</div>", '<span class="cal-foot-row"><b class="cal-foot">' + dayTitle(ui.calDay) +
      '</b><button type="button" class="hdr-btn" data-act="extra" data-day="' + iso(ui.calDay) + '">＋ 這天加課</button></span>') +
      dayLessons(ui.calDay);
  }

  function dayLessons(day) {
    var specs = R.daySpecs(S, day), allows = R.sod(day) <= T;
    if (!specs.length) return unavailable("cup", "這天沒有排課", "到「學生」頁為學生設定每週時段");
    var h = "";
    var cf = R.conflicts(specs.filter(function (sp) { return !R.movedAway(S, sp, day); }));
    if (cf.length) {
      h += group('<span class="warn-h">' + icon("warn") + "排課衝突</span>", cf.map(function (c) {
        var t = c.kind === "student" ? esc(c.name) + " 同時被排了兩堂,簽到會扣兩堂"
          : (c.teacherId ? "同一位老師被排了兩堂,時間重疊" : "你同時有兩堂課,時間重疊");
        var a = range(c.first.startMin, c.first.endMin), b = range(c.second.startMin, c.second.endMin);
        var detail = a === b ? a + " " + esc(c.first.label) + "、" + esc(c.second.label)
          : a + " " + esc(c.first.label) + "　" + b + " " + esc(c.second.label);
        return '<div class="row stack"><b class="sm-b">' + t + '</b><span class="cap">' + detail + "</span></div>";
      }).join(""));
    }
    R.groupLessons(specs).forEach(function (g) {
      var header = "<span>" + R.fromMin(g.startMin) +
        (g.classId ? ' <span class="accent">· ' + esc(g.className) + "</span>" : "") +
        (g.entries.length > 1 ? " · " + g.entries.length + " 位一起上" : "") + "</span>" +
        (g.entries.length > 1 && allows ? '<button type="button" class="hdr-btn" data-act="attendAll" data-day="' + iso(day) +
          '" data-key="' + esc(g.key) + '">全部簽到</button>' : "");
      h += group(header, g.entries.map(function (sp) { return lessonRow(day, sp, allows); }).join(""));
    });
    return h;
  }

  /** 一堂課。右邊只有一顆按鈕:沒上 → 簽到;已上 → 回報卡。請假與老師取消在長按選單裡。 */
  function lessonRow(day, sp, allows) {
    var st = student(sp.studentId), at = R.atTime(day, sp.start), rec = R.recordAt(S, sp.studentId, at);
    // 「預定」(排好的臨時課)跟沒登記一樣:還要簽到或請假
    var open = !rec || rec.status === "planned";
    var moved = rec && rec.status === "rescheduled";
    var status = !open ? (rec.status === "attended" ? (rec.noShow ? (onFee(st) ? "缺席" : "缺席(扣堂)") : rec.kind === "trial" ? "試上 ✓" : "已上課 ✓")
      : moved ? movedText(rec) : rec.status === "leave" ? "請假" : "老師取消") : (allows ? "" : "預定");
    var data = ' data-day="' + iso(day) + '" data-slot="' + sp.slotId + '" data-sid="' + sp.studentId + '"';
    // 缺席沒有回報卡可傳(卡上寫的是「今天上課了」)
    var right = rec && (rec.noShow || moved) ? ""
      : rec && rec.status === "attended"
      ? '<button type="button" class="bordered sm" data-act="card" data-sess="' + rec.id + '">回報卡</button>'
      : (open && allows ? '<button type="button" class="sm" data-act="attend"' + data + ">簽到</button>" : "");
    // 體驗生還沒買包,堂數必然是 0——紅字「剩 0 堂」會讓人以為該催續費
    var line = st.isTrial ? "體驗課試上中" : ownerText(st), warn = needsEye(st);
    var absent = rec && (rec.status === "leave" || rec.status === "teacherCancel");
    // 長按:沒登記 → 請假/取消;請假後 → 安排補課;臨時課還沒上 → 刪除
    var lp = (open && allows) || (absent && !sp.extraId) || (sp.extraId && rec && rec.status !== "attended") || (rec && rec.noShow)
      || moved || (!sp.extraId && !sp.classId && !(rec && rec.status === "attended"));
    var badge = sp.extraId && rec ? ' <span class="cap-pill">' + extraLabel(rec) + "</span>" : "";
    return '<div class="row lesson"' + (lp ? ' data-lp="1"' + data : "") + '><div class="grow">' +
      '<div class="nm hl">' + esc(st.name) + badge + '</div><div class="sub' + (warn ? " red" : "") + '">' +
      range(sp.startMin, sp.endMin) + " · " + line + "</div>" +
      (status ? '<div class="cap">' + status + "</div>" : "") + "</div>" + right + "</div>";
  }

  /** 「補課」「加課」,算在班上的再加班名(DayLessonsList.extraLabel) */
  /** 原本那一堂調到哪裡去了 */
  function movedText(rec) {
    var to = rec.linkId ? R.byId(S.sessions, rec.linkId) : null;
    return to ? "已調到 " + (to.at.getMonth() + 1) + "月" + to.at.getDate() + "日 " + hm(to.at) : "已調課";
  }
  function extraLabel(rec) {
    if (rec.linkId) { var mc = rec.classId ? R.byId(S.classes, rec.classId) : null; return esc(mc ? "調課 · " + mc.name : "調課"); }
    var k = rec.kind === "makeup" ? "補課" : rec.kind === "trial" ? "臨時體驗課" : "加課";
    var c = rec.classId ? R.byId(S.classes, rec.classId) : null;
    return esc(c ? k + " · " + c.name : k);
  }

  function findSpec(dayIso, slotId, sid) {
    var day = fromIso(dayIso);
    var list = R.daySpecs(S, day).filter(function (s) { return s.slotId === slotId && s.studentId === sid; });
    return list.length ? { day: day, spec: list[0], at: R.atTime(day, list[0].start) } : null;
  }

  // =====================================================================
  // 學生(StudentsView、StudentDetailView)
  // =====================================================================
  function active() { return S.students.filter(function (s) { return !s.archivedAt; }); }
  function trialPill() { return ' <span class="cap-pill">體驗中</span>'; }

  function vStudents() {
    var none = !active().length;
    return {
      title: "學生",
      right: iconBtn("more", "團班、外聘老師和教過的學生", "more", ' aria-haspopup="menu"') + iconBtn("plus", "新增", "form", ' data-v="addStudent"'),
      html: none ? unavailable("person3", "還沒有學生", "按右上角的「+」新增第一位學生。想先看看怎麼用,可以載入示範資料。") +
          (isEmptyLedger() ? group("", rowBtn("載入示範資料", "sparkle", "demoLoad")) : "")
        : '<div class="find">' + icon("search") + '<input type="search" id="find" value="' + esc(ui.find) +
          '" placeholder="搜尋姓名、科目或家長電話" aria-label="搜尋姓名、科目或家長電話" autocomplete="off"></div><div id="stuList">' + studentRows() + "</div>"
    };
  }
  /** 名冊那一塊。打字搜尋時只換這裡,游標才不會跳掉 */
  function studentRows() {
    var q = ui.find.trim(), low = q.toLowerCase();
    var list = active().filter(function (st) {
      return !q || st.name.toLowerCase().indexOf(low) >= 0 || (st.subject || "").toLowerCase().indexOf(low) >= 0 ||
        (st.guardianTitle || "").indexOf(q) >= 0 || (st.phone || "").indexOf(q) >= 0;
    }).sort(function (a, b) { return a.name < b.name ? -1 : 1; });
    if (!list.length) return '<p class="nofind">找不到「' + esc(q) + "」</p>";
    return group("", list.map(function (st) {
      return navRow('<span class="nm">' + esc(st.name) + (st.isTrial ? trialPill() : "") + "</span>",
        '<span class="' + (needsEye(st) ? "red" : "dim") + '">' + (st.isTrial ? "—" : ownerText(st)) + "</span>",
        "push", ' data-v="student" data-arg="' + st.id + '" data-lpe="' + st.id + '"');
    }).join(""), "長按學生可以直接編輯姓名、價格、聯絡方式與上課時段。");
  }

  /** 學生頁右上的「⋯」(App 1.9.0)。App 裡還有「合作教室」,示範頁沒有做 */
  function openMore() {
    $("sheetHost").innerHTML = '<div class="menu-back" data-backdrop="1"><div class="menu" role="menu" aria-label="團班、外聘老師和教過的學生">' +
      [["person3", "團班", "classes"], ["personClock", "外聘老師", "teachers"], ["archive", "教過的學生", "archived"]].map(function (m) {
        return '<button type="button" role="menuitem" data-act="push" data-v="' + m[2] + '">' + icon(m[0]) + "<span>" + m[1] + "</span></button>";
      }).join("") + "</div></div>";
    $("sheetHost").querySelector("button").focus();
  }

  /** 帳本是空的(教過的學生也算資料)才能載入示範資料 */
  function isEmptyLedger() { return !S.students.length && !S.classes.length; }

  function myClasses(sid) {
    return S.classes.filter(function (c) {
      return !c.archivedAt && c.members.some(function (m) { return m.studentId === sid && !m.leftAt; });
    });
  }

  function vStudent(sid) {
    var st = student(sid), b = R.balance(S, sid, NOW), h = actionBar(st);
    // 長按這幾區直接開「編輯學生」,跟 App 一樣
    function editable(html) { return '<div data-lpe="' + sid + '">' + html + "</div>"; }
    if (onFee(st)) h += feeGroup(st);
    else h += group("餘額", lc("可用堂數", '<b class="bignum' + (b.spendable ? "" : " zero") + '">' + b.spendable + "</b>") +
      (b.owed > 0 ? lc("欠堂", String(b.owed), { cls: "red" }) : "") +
      (b.forfeited > 0 ? lc("已過期作廢", String(b.forfeited)) : ""));

    // 堂數包提到前面:這是「堂數帳本」最常看也最常改的東西
    var pk = S.packages.filter(function (p) { return p.studentId === sid; });
    // 月費每個月一筆,會越來越長:最近的放前面
    if (pk.some(function (p) { return p.billMonth; })) pk.sort(function (a, c) { return (c.billMonth || R.cashDate(c)) - (a.billMonth || R.cashDate(a)); });
    h += group("收費紀錄", pk.map(function (p) {
      var line, sub;
      if (p.feeKind === "monthlyFee") {
        line = esc(p.itemName) + " · " + money(p.paid);
        sub = p.awaiting ? '<span class="cap orange">還沒收到</span>' : '<span class="cap">' + dateText(R.cashDate(p)) + " 收到</span>";
        return navRow('<span class="nm">' + line + "</span>" + sub, "", p.awaiting ? "feeAsk" : "receipt", ' data-pkg="' + p.id + '"');
      }
      if (p.feeKind === "material") {
        line = "教材 · " + money(p.paid);
        sub = '<span class="cap">' + esc(itemName(p, st)) + " · " + dateText(R.cashDate(p)) + "</span>";
      } else {
        line = p.total + " 堂 · " + money(p.paid) + (p.refundedAt ? "" : " · 剩 " + R.remaining(S, p));
        sub = p.refundedAt ? '<span class="cap orange">已退費 ' + money(p.refundedAmount) + " · " + dateText(p.refundedAt) + "</span>"
          : p.expires ? '<span class="cap' + (R.isExpired(p, NOW) ? " red" : "") + '">' + (R.isExpired(p, NOW) ? "已過期 · " : "效期至 ") +
            dateText(p.expires) + "</span>" : "";
      }
      var body = navRow('<span class="nm">' + line + "</span>" + sub,
        p.receiptSignature ? '<span class="accent">' + icon("sign") + "</span>" : "", "form", ' data-v="editPackage" data-arg="' + p.id + '"');
      return swipeRow(body, swBtn("收據", "teal", "receipt", ' data-pkg="' + p.id + '"'), "");
    }).join("") + (st.fee ? "" : rowBtn("新增堂數包", "plus", "form", ' data-v="addPackage" data-arg="' + sid + '"')) +
      rowBtn("新增教材費", "book", "form", ' data-v="addMaterial" data-arg="' + sid + '"') +
      (pk.length ? rowBtn("看繳費紀錄", "receipt", "push", ' data-v="payments" data-arg="' + sid + '"') : ""));

    var joined = myClasses(sid);
    if (joined.length) {
      h += group("所屬團班", joined.map(function (c) {
        return lc(esc(c.name), "單堂 " + money(c.price), { cls: "dimv" });
      }).join(""), "團班課用班級單價,不用上面的個別單堂價格;有買堂數包的照實付價認列。");
    }
    if (st.isTrial) {
      h += group("", lc("狀態", "體驗中") + lc("體驗價", money(st.trialPrice)) +
        rowBtn("轉為正式學生", "personPlus", "convertTrial", ' data-arg="' + sid + '"'),
        "體驗中的課以體驗價計費且不扣堂數包。決定報名後轉為正式。");
    }
    h += editable(group("學生狀況", st.statusNote ? '<div class="row"><span class="pre">' + esc(st.statusNote) + "</span></div>"
      : '<div class="row dim">尚未填寫</div>'));

    var contact = "";
    if (!st.guardianTitle && !st.phone && !st.note) contact += '<div class="row dim">尚未填寫</div>';
    else {
      if (st.guardianTitle) contact += lc("稱謂", esc(st.guardianTitle));
      if (st.phone) contact += '<div class="row lc"><span class="k">電話</span><a class="v accent tel" href="tel:' +
        esc(st.phone.replace(/[^\d+]/g, "")) + '">' + esc(st.phone) + icon("phone") + "</a></div>";
      if (st.note) contact += '<div class="row stack"><span class="cap">聯絡備註</span><span>' + esc(st.note) + "</span></div>";
    }
    contact += lc("回報開頭", esc(R.salutation(st)) + "您好", { dim: true });
    h += editable(group("常用聯絡人", contact));

    h += editable(group("基本資料", lc("科目", esc(st.subject)) +
      (st.fee ? lc("收費方式", "月費 " + money(st.fee.amount) + " · " + st.fee.lessons + " 堂")
        : lc("單堂價格", money(st.price)) + lc("收費方式", "預收扣堂"))));

    var slots = S.slots.filter(function (s) { return s.studentId === sid; })
      .sort(function (a, c) { return (a.dow - c.dow) || (R.toMin(a.start) - R.toMin(c.start)); });
    h += editable(group("每週時段", slots.length ? slots.map(function (s) {
      var a = R.toMin(s.start), t = s.teacherId ? teacher(s.teacherId) : null;
      return lc(WEEK[s.dow], range(a, a + s.minutes) + (t ? " · " + esc(t.name) : "")); }).join("")
      : '<div class="row dim">尚未設定</div>', "長按學生狀況、聯絡人、基本資料或時段,可以直接編輯。"));

    var ss = S.sessions.filter(function (s) { return s.studentId === sid; }).sort(function (a, c) { return c.at - a.at; });
    h += group("上課紀錄", ss.length ? ss.map(function (s) {
      var onF = s.packageId && (R.byId(S.packages, s.packageId) || {}).feeKind === "monthlyFee";
      var label = s.status === "attended" ? (s.noShow ? (onF ? "缺席" : s.packageId ? "缺席(扣堂)" : "缺席(欠堂)") : s.kind === "trial" ? "試上" : s.kind === "makeup" ? "補課 ✓"
          : (s.packageId ? "已上課 ✓" : "已上課(欠堂)"))
        : s.status === "planned" ? (s.at > NOW ? (s.kind === "makeup" ? "預定補課" : "預定") : "未上")
        : s.status === "rescheduled" ? "調課(改到別天)" : s.status === "leave" ? "請假" : "老師取消";
      var body = '<div class="row"><span class="grow">' + dateTimeText(s.at) + "</span>" +
        (s.signature ? '<span class="accent">' + icon("sign") + "</span>" : "") +
        '<span class="cap' + (s.status === "attended" ? " strong" : "") + '">' + label + "</span></div>";
      return s.status === "attended" ? swipeRow(body, "", swBtn("撤銷", "orange", "undo", ' data-sess="' + s.id + '"')) : body;
    }).join("") : '<div class="row dim">還沒有紀錄</div>');

    h += group("", rowBtn("結束上課(移至教過的學生)", "archive", "endTeaching", ' data-arg="' + sid + '"', "coral"),
      "學生會從名冊與今日頁移到「教過的學生」,堂數包與上課紀錄全部保留,報表仍會計入。真正的刪除只能在「教過的學生」裡執行。");
    return { title: st.name, right: textBtn("編輯", "form", ' data-v="editStudent" data-arg="' + sid + '"'), html: h };
  }

  // ---- 學生頁最上面的三個按鈕(StudentActionBar,1.9.0) ----
  /** 體驗中的學生沒有「提醒繳費」 */
  function actionBar(st) {
    return '<div class="s-acts">' + [["remind", "bell", "提醒繳費", "y"], ["collect", "price", "收到學費", "g"], ["latest", "article", "上課回報", "p"]]
      .slice(st.isTrial ? 1 : 0).map(function (a) {
        return '<button type="button" class="s-act ' + a[3] + '" data-act="' + a[0] + '" data-arg="' + st.id + '">' + icon(a[1]) + "<span>" + a[2] + "</span></button>";
      }).join("") + "</div>";
  }
  function owedFees(st) { return R.unpaidFees(S).filter(function (p) { return p.studentId === st.id; }); }
  /** 提醒繳費:先買堂數開續費提醒,月費開學費通知。只是通知,不記帳 */
  function remindPayment(sid) {
    var st = student(sid);
    if (!st.fee) return openRenewal(st);
    var due = owedFees(st);
    if (due.length) return openBill(due[0]);
    openNotice("現在沒有要收的學費", st.name + "目前沒有還沒收的月費。");
  }
  /** 收到學費:有還沒收到的月費就確認那一筆;先買堂數的新增一筆,堂數和金額先帶上一次的 */
  function collectPayment(sid) {
    var st = student(sid);
    if (!st.fee) return packageForm(sid, "tuition", { title: "收到學費", plan: R.renewalPlan(S, st) });
    var due = owedFees(st);
    if (due.length) return askFee(due[0].id);
    openNotice("現在沒有要確認的學費", st.name + "目前沒有還沒收的月費。");
  }
  /** 上課回報:最近一堂已簽到的回報卡。缺席的不算,那張卡寫的是上課了 */
  function openLatest(sid) {
    var s = S.sessions.filter(function (x) { return x.studentId === sid && x.status === "attended" && !x.noShow; })
      .sort(function (a, b) { return b.at - a.at; })[0];
    if (s) return openCard(s.id);
    openNotice("還沒有可以回報的課", student(sid).name + "還沒有到課的紀錄。在「今日」簽到之後，就能從這裡打開回報卡。");
  }

  // 看繳費紀錄(PaymentHistoryScreen):退費不從收款扣,另外寫,跟對帳頁同一套
  function vPayments(sid) {
    var st = student(sid), all = S.packages.filter(function (p) { return p.studentId === sid; })
      .sort(function (a, b) { return (R.cashDate(b) - R.cashDate(a)) || (b.purchasedAt - a.purchasedAt); });
    var ways = [["cash", "現金"], ["transfer", "轉帳"]].filter(function (w) { return all.some(function (p) { return p.method === w[0]; }); });
    var way = ways.length > 1 ? ui.payFilter : "", shown = all.filter(function (p) { return !way || p.method === way; });
    var h = ways.length > 1 ? '<div class="chips flat">' + [["", "全部"]].concat(ways).map(function (w) {
      return '<button type="button" class="chip" data-act="payFilter" data-v="' + w[0] + '" aria-pressed="' + (way === w[0]) + '">' + w[1] + "</button>"; }).join("") + "</div>" : "";
    h += group("", shown.map(function (p) {
      var left = '<span class="nm">' + esc(itemName(p, st)) + (p.feeKind === "tuition" ? " " + p.total + " 堂" : "") + "</span>" +
        (p.awaiting ? '<span class="cap orange">待確認收款</span>' : '<span class="cap">' + dateText(R.cashDate(p)) + " · " + esc(methodText(p)) + "</span>") +
        (p.refundedAt ? '<span class="cap orange">已退費 ' + money(p.refundedAmount) + " · " + dateText(p.refundedAt) + "</span>" : "");
      return p.awaiting ? '<div class="row"><span class="grow">' + left + '</span><span class="trail">' + money(p.paid) + "</span></div>"
        : navRow(left, money(p.paid), "receipt", ' data-pkg="' + p.id + '"');
    }).join(""));
    var got = shown.reduce(function (n, p) { return n + (p.awaiting ? 0 : p.paid); }, 0),
      back = shown.reduce(function (n, p) { return n + (p.refundedAt && !p.awaiting ? p.refundedAmount : 0); }, 0);
    h += group("", lc("合計", '<b class="sum">' + money(got) + "</b>") +
      (back ? lc("退費", "−" + money(back), { cls: "orange" }) + lc("扣掉退費", money(got - back)) : ""),
      shown.some(function (p) { return p.awaiting; }) ? "待確認和已取消的不算進合計。" : "");
    return { title: st.name + "的繳費紀錄", html: h };
  }

  /** 收月費的學生:這個月上了幾堂、月費收到沒、還可以補幾堂(_FeeSection) */
  function feeGroup(st) {
    var f = R.feeStanding(S, st, monthEnd(NOW)), m = R.makeups(S, st, NOW), slot = S.slots.filter(function (x) { return x.studentId === st.id; })[0];
    var fees = S.packages.filter(function (p) {
      return p.studentId === st.id && p.feeKind === "monthlyFee" && (p.awaiting || R.monthKey(p.billMonth) === R.monthKey(NOW));
    });
    return group("月費", lc("這個月上課", f.lessons + "／" + f.planned + " 堂", { cls: "b accent" }) +
      fees.map(function (p) {
        return navRow("<span>" + esc(p.itemName) + "</span>", '<span class="' + (p.awaiting ? "orange" : "dim") + '">' + money(p.paid) +
          (p.awaiting ? " 還沒收到" : " 收到了") + "</span>", p.awaiting ? "feeAsk" : "receipt", ' data-pkg="' + p.id + '"');
      }).join("") + lc("可以補課", R.makeupText(m)) + (m.scheduled ? lc("已經排好的補課", m.scheduled + " 堂") : "") +
      (m.expired ? lc("過期沒補", m.expired + " 次") : "") +
      (m.count ? rowBtn("安排補課…", "calplus", "extra", ' data-sid="' + st.id + '" data-day="' + iso(R.addDays(T, 1)) + '"' +
        (slot ? ' data-start="' + slot.start + '" data-min="' + slot.minutes + '"' : "")) : ""),
      "每個月收固定的金額,上幾堂都一樣。請假或老師取消,會多一次補課額度。沒說就沒來的不算。");
  }

  // 教過的學生(PastStudentsView):依「最後上課年份」分組——老師的記憶錨點是教學發生的時間
  function vArchived() {
    var list = S.students.filter(function (s) { return s.archivedAt; });
    if (!list.length) return { title: "教過的學生", html: unavailable("archive", "還沒有教過的學生", "在學生詳情頁選「結束上課」,學生會移到這裡") };
    var groups = {};
    list.forEach(function (st) {
      var att = S.sessions.filter(function (s) { return s.studentId === st.id && s.status === "attended"; });
      var last = att.reduce(function (a, s) { return !a || s.at > a ? s.at : a; }, null);
      var y = last ? last.getFullYear() : 0;
      (groups[y] = groups[y] || []).push({ st: st, n: att.length, last: last,
        collected: S.packages.filter(function (p) { return p.studentId === st.id; }).reduce(function (a, p) { return a + p.paid; }, 0) });
    });
    var h = Object.keys(groups).sort(function (a, b) { return b - a; }).map(function (y) {
      return group((+y ? y + " 年" : "年份不明") + " · " + groups[y].length + " 位", groups[y].map(function (x) {
        var body = '<div class="row stack"><span class="nm hl">' + esc(x.st.name) + '</span><span class="cap">上過 ' + x.n +
          " 堂 · 累計收款 " + money(x.collected) + '</span><span class="cap">' +
          (x.last ? "最後上課 " + dateText(x.last) : "從未上課 · 結束於 " + dateText(x.st.archivedAt)) + "</span></div>";
        return swipeRow(body, "", swBtn("永久刪除", "coral", "deleteStudent", ' data-arg="' + x.st.id + '"') +
          swBtn("恢復", "blue", "restore", ' data-arg="' + x.st.id + '"'));
      }).join(""));
    }).join("");
    return { title: "教過的學生", html: h };
  }

  // =====================================================================
  // 團班(ClassesView)與授課老師(TeachersView)
  // =====================================================================
  function classSlots(cid) {
    return S.slots.filter(function (s) { return s.classId === cid; })
      .sort(function (a, b) { return (a.dow - b.dow) || (R.toMin(a.start) - R.toMin(b.start)); });
  }
  function vClasses() {
    var list = S.classes.filter(function (c) { return !c.archivedAt; });
    var rows = list.map(function (c) {
      var time = classSlots(c.id).map(function (s) { return WEEK[s.dow] + " " + s.start; }).join("、");
      var n = c.members.filter(function (m) { return !m.leftAt; }).length;
      return navRow('<span class="nm hl">' + esc(c.name) + '</span><span class="cap">' + (time || "尚未排時段") + " · " + n +
        " 位 · 單堂 " + money(c.price) + "</span>", "", "push", ' data-v="class" data-arg="' + c.id + '"');
    }).join("");
    var h = list.length ? "" : unavailable("person3", "還沒有團班", "同一個時段多位學生一起上課時,建一個班比逐一設定時段好管理——價格也統一跟著班走");
    return { title: "團班", right: iconBtn("archive", "教過的團班", "push", ' data-v="pastClasses"'),
      html: h + group("", rows + rowBtn("新增團班", "plus", "form", ' data-v="addClass"')) };
  }

  function vClass(cid) {
    var c = klass(cid), t = teacher(c.teacherId);
    var h = group("班級資料", lc("科目", esc(c.subject || "—")) + lc("單堂價格", money(c.price)) +
      lc("授課老師", esc(t.isSelf ? "我自己" : t.name)) + (t.isSelf ? "" : lc("拆帳", esc(R.rateText(t)))),
      "這一班每位學生每堂都用這個價認列,與學生自己的個別單價無關。改價只影響之後的課——已上過的課保留當時的價格。");
    var sl = classSlots(cid);
    h += group("每週時段", sl.length ? sl.map(function (s) {
      var a = R.toMin(s.start); return '<div class="row">' + WEEK[s.dow] + " " + range(a, a + s.minutes) + "</div>"; }).join("")
      : '<div class="row dim">尚未排時段</div>', "要改時間、加一個時段或刪掉,按右上角「編輯」。");
    var members = c.members.slice().sort(function (a, b) { return student(a.studentId).name < student(b.studentId).name ? -1 : 1; });
    h += group("成員", members.map(function (m) {
      var st = student(m.studentId);
      var body = '<div class="row stack"><span class="nm' + (m.leftAt ? " dim" : "") + '">' + esc(st.name) + '</span><span class="cap">' +
        (m.leftAt ? "已退班 · " + dateText(m.leftAt) : "加入 " + dateText(m.joinedAt)) + "</span></div>";
      return swipeRow(body, "", m.leftAt ? swBtn("回班", "blue", "rejoin", ' data-arg="' + cid + '" data-sid="' + st.id + '"')
        : swBtn("退班", "orange", "leaveClass", ' data-arg="' + cid + '" data-sid="' + st.id + '"'));
    }).join("") + rowBtn("加入學生", "personPlus", "form", ' data-v="addMember" data-arg="' + cid + '"'),
      "退班不會刪除任何資料——退班前上掉的課與收款都留著,只是從那天之後不再排課。");
    h += group("", rowBtn("結束這個團班", "archive", "endClass", ' data-arg="' + cid + '"', "coral"),
      "班會從團班列表與今日頁移到「教過的團班」,時段、成員名單、上課紀錄與收款全部保留,之後可以恢復。真正的刪除只能在「教過的團班」裡執行。");
    return { title: c.name, right: textBtn("編輯", "form", ' data-v="editClass" data-arg="' + cid + '"'), html: h };
  }

  // 教過的團班(PastClassesView):與教過的學生同一套兩階段刪除的第二站
  function classAttended(cid) {
    return S.sessions.filter(function (x) { return x.classId === cid && x.status === "attended"; });
  }
  function vPastClasses() {
    var list = S.classes.filter(function (c) { return c.archivedAt; })
      .sort(function (a, b) { return a.name < b.name ? -1 : 1; });
    if (!list.length) return { title: "教過的團班", html: unavailable("archive", "還沒有教過的團班", "在團班裡按「結束這個團班」,班會移到這裡") };
    return { title: "教過的團班", html: group("", list.map(function (c) {
      var done = classAttended(c.id);
      var last = done.reduce(function (a, x) { return !a || x.at > a ? x.at : a; }, null);
      var body = '<div class="row stack"><span class="nm hl">' + esc(c.name) + ' <span class="cap-inline">' + esc(c.subject) +
        '</span></span><span class="cap">上過 ' + done.length + " 人次 · " + c.members.length + " 位學生待過 · 單堂 " + money(c.price) +
        '</span><span class="cap">' + (last ? "最後上課 " + dateText(last) : "從未上課 · 結束於 " + dateText(c.archivedAt)) + "</span></div>";
      return swipeRow(body, "", swBtn("永久刪除", "coral", "deleteClass", ' data-arg="' + c.id + '"') +
        swBtn("恢復", "blue", "restoreClass", ' data-arg="' + c.id + '"'));
    }).join("")) };
  }

  function vTeachers() {
    var rows = S.teachers.map(function (t) {
      var body = '<div class="row stack"><span class="nm">' + esc(t.isSelf ? "我自己" : t.name) +
        (t.isSelf ? ' <span class="cap-pill blue">我</span>' : "") + '</span><span class="cap">' + (t.items && t.items.length
          ? t.items.map(function (it) { return esc(it.name + " " + R.rateText(it)); }).join("<br>")
          : esc(R.rateText(t))) + "</span></div>";
      return swipeRow(body, "", swBtn("課表", "blue", "tcard", ' data-tid="' + t.id + '"'));
    }).join("");
    return { title: "外聘老師", html: group("", rows + rowBtn("新增老師", "plus", "form", ' data-v="addTeacher"'),
      "只有實際上到的課才產生應付——請假與老師取消都不算,與「沒上課就沒認列收入」對稱。<br>左滑可以叫出課表,做成圖卡傳給老師——他不裝 App,課表就用這個方式給他。") };
  }

  // =====================================================================
  // 對帳(ReconcileView)
  // =====================================================================
  /** 對帳頁正在看的月份:本月算到現在,以前的月份算到月底 */
  function ledgerAt() { return ui.monthsBack ? monthEnd(R.monthStart(NOW, -ui.monthsBack)) : NOW; }
  function monthSwitch(at) {
    function arrow(v, label, on) {
      return '<button type="button" class="plain-icon" data-act="ledgerMove" data-v="' + v + '" aria-label="' + label + '"' + (on ? "" : " disabled") + ">" +
        (v > 0 ? "‹" : "›") + "</button>";
    }
    return '<div class="msw">' + arrow(1, "上個月", ui.monthsBack < 2) + "<div><b>" + monthLabel(at) + "</b>" +
      (ui.monthsBack ? '<button type="button" class="hdr-btn" data-act="ledgerMove" data-v="0">回到本月</button>' : "") + "</div>" +
      arrow(-1, "下個月", ui.monthsBack > 0) + "</div>";
  }
  /** 還沒收到的月費(UnpaidFeeSection) */
  function feeSection() {
    var fees = R.unpaidFees(S), who = {};
    if (!fees.length) return "";
    fees.forEach(function (p) { who[p.studentId] = true; });
    return group("月費還沒收（" + Object.keys(who).length + " 位 · " + money(fees.reduce(function (n, p) { return n + p.paid; }, 0)) + "）",
      fees.map(function (p) {
        return '<div class="row"><div class="grow"><div class="nm">' + esc(student(p.studentId).name) + "　" + money(p.paid) +
          '</div><div class="cap">' + esc(p.itemName) + '</div></div><button type="button" class="bordered sm" data-act="feeAsk" data-pkg="' + p.id + '">確認收到</button></div>';
      }).join(""), "每個月自動列出來的。收到就按「確認收到」。");
  }
  function vLedger() {
    var at = ledgerAt(), now = !ui.monthsBack, m = R.monthSummary(S, at), short = now ? "本月" : (at.getMonth() + 1) + "月";
    var h = monthSwitch(at) + (now ? feeSection() : "") + group("總計",
      lc("收款", money(m.collected), { note: "這個月收到的錢" }) +
      lc("認列收入", money(m.recognized), { note: m.feeIncome ? "這個月上掉的課,加上這個月的月費" : "這個月上掉的課,真正賺到的" }) +
      (m.deferredChange ? lc(m.deferredChange > 0 ? "新增預收" : "消化預收", money(Math.abs(m.deferredChange)), { dim: true }) : "") +
      (m.lessonsUnpaid ? lc("堂數學費,這個月沒收到", money(m.lessonsUnpaid), { dim: true }) : "") +
      (m.lessonsPaidLate ? lc("堂數學費,收到以前上的課", money(m.lessonsPaidLate), { dim: true }) : "") +
      (m.feeGap ? lc(m.feeGap > 0 ? "月費,這個月還沒收到" : "月費,收到其他月份的", money(Math.abs(m.feeGap)), { dim: true }) : "") +
      lc("上課", m.attended + " 堂 · " + m.studentsTaught + " 位學生") +
      (m.makeups ? lc("其中補課", m.makeups + " 堂") : "") +
      (m.trials ? lc("其中試上", m.trials + " 堂 · " + money(m.trialRevenue)) : "") +
      (m.feeIncome ? lc("其中月費", money(m.feeIncome)) : "") +
      (m.material ? lc("其中教材費", money(m.material)) : "") +
      (m.leaves || m.cancels ? lc("請假 / 老師取消", m.leaves + " / " + m.cancels, { dim: true }) : ""),
      m.deferredChange > 0 ? "「新增預收」是這個月增加的預收款。錢先收了、課還沒上,還不算賺到。"
        : "含已封存學生的收款。認列收入照堂數包的實付價算,沒有包的課照單堂價格。");

    if (m.teachers.length) {
      h += group("應付外聘老師", m.teachers.map(function (s) {
        return '<div class="row stack"><span class="split"><span class="nm">' + esc(s.teacher.name) + "</span>" +
          (s.isSettled ? '<span class="green cap">' + icon("check") + "已付清</span>" : '<span class="orange b">' + money(s.unpaid) + "</span>") +
          '</span><span class="cap">' + s.lessons + " 堂 · 帶進 " + money(s.revenue) + ' · 價差 <span class="' +
          (s.margin < 0 ? "red" : "") + '">' + money(s.margin) + "</span></span>" +
          (s.paid ? '<span class="cap">應付 ' + money(s.payable) + " · 已付 " + money(s.paid) + "</span>" : "") +
          payButtons(s) + "</div>";
      }).join("") + '<div class="row lc"><span class="k b">' + short + '淨收入</span><span class="v b' + (m.net < 0 ? " red" : "") + '">' +
        money(m.net) + "</span></div>",
        "認列收入是全額(與收據對得起來),外聘成本另外列。淨收入 = 認列收入 − 應付。只有實際上到的課才算。");
    }

    var ex = now ? R.expiring(S, NOW) : [];   // 到期與續費看的是現在,翻以前的月份時不列
    if (ex.length) {
      h += group("堂數包即將到期", ex.map(function (e) {
        var st = student(e.pkg.studentId);
        var badge = e.forfeited ? (e.daysLeft === 0 ? "已過期" : "過期 " + (-e.daysLeft) + " 天")
          : (e.daysLeft === 0 ? "今天到期" : "剩 " + e.daysLeft + " 天");
        return navRow('<span class="nm">' + esc(st.name) + '</span><span class="cap">剩 ' + e.remaining + " 堂 · " + money(e.deferred) +
          " · 效期至 " + dateText(e.pkg.expires) + "</span>",
          '<span class="b ' + (e.forfeited ? "red" : "orange") + '">' + badge + "</span>", "openStudent", ' data-arg="' + st.id + '"');
      }).join(""), "時間過了這些課就作廢。延期、續購或退費都可以,但總得有個了結。");
    }

    var ren = active().filter(function (st) { return R.needsRenewal(S, st, NOW); });
    if (now) h += group("需要提醒續費", ren.length ? ren.map(function (st) {
      return '<div class="row renew"><span class="split"><span class="nm">' + esc(st.name) + '</span><span class="red">' +
        R.balanceText(R.balance(S, st.id, NOW)) + '</span></span><button type="button" class="hdr-btn" data-act="remind" data-arg="' + st.id + '">' +
        icon("bell") + "提醒繳費</button></div>";
    }).join("") : '<div class="row dim">目前沒有</div>');

    var paid = {};
    S.packages.forEach(function (p) { if (!p.awaiting && R.monthKey(R.cashDate(p)) === R.monthKey(at)) paid[p.studentId] = true; });
    var rows = (now ? active() : S.students).filter(function (st) {
      var x = R.studentMonth(S, st.id, at);
      return now || x.attended || x.leaves || paid[st.id];
    });
    h += group(short, rows.map(function (st) {
      var x = R.studentMonth(S, st.id, at);
      return '<div class="row stack"><span class="nm hl">' + esc(st.name) + '</span><span class="cap">上課 ' + x.attended +
        "(含補課 " + x.makeups + (x.noShows ? "、缺席 " + x.noShows : "") + ")· 請假 " + x.leaves + " · 消耗 " + money(x.consumed) + "</span></div>";
    }).join(""));
    return { title: "對帳", right: iconBtn("share", "匯出報表", "summary"), html: h };
  }

  // =====================================================================
  // 設定(SettingsView)
  // =====================================================================
  /** 對帳頁外聘老師那一列的按鈕:還沒付清有「標記已付」,付過有「取消已付」(App 1.0.1) */
  function payButtons(s) {
    var b = (s.isSettled ? "" : '<button type="button" class="bordered xs" data-act="pay" data-tid="' + s.teacher.id + '">標記已付 ' +
      money(s.unpaid) + "</button> ") +
      (s.paid ? '<button type="button" class="bordered xs" data-act="unpay" data-tid="' + s.teacher.id + '">取消已付</button>' : "");
    return b ? "<span>" + b + "</span>" : "";
  }
  function flipRow(label, key) {
    return '<button type="button" class="row link" role="switch" aria-checked="' + !!ui[key] + '" data-act="flip" data-v="' + key +
      '"><span class="grow">' + label + '</span><span class="sw' + (ui[key] ? " on" : "") + '"></span></button>';
  }
  function vSettings() {
    var theme = document.documentElement.getAttribute("data-theme") || "system";
    var h = group("老師",
      '<div class="row frow"><input id="setName" data-input="teacherName" value="' + esc(ui.teacherName) +
      '" placeholder="姓氏或稱呼(例：王)" maxlength="12" aria-label="姓氏或稱呼"></div>' +
      '<div class="row frow"><input id="setStudio" data-input="studio" value="' + esc(ui.studio) +
      '" placeholder="教室名稱(選填)" maxlength="20" aria-label="教室名稱"></div>' +
      '<div class="row lc dim"><span class="k">回報署名</span><span class="v" id="sigPreview">' + esc(sig()) + "</span></div>");
    h += group("回報卡、通知與行事曆",
      navRow("回報卡樣式", '<span class="dim">' + CARD_COLORS.filter(function (c) { return c[0] === ui.cardColor; })[0][1] + "</span>", "styles") +
      flipRow("課前通知", "notify") + flipRow("把課表放進行事曆", "calendar"),
      "上課前手機會通知你是哪位學生的課;課表有變動,行事曆會自動更新。網頁上只能看設定,不會真的跳通知。");
    h += group("語言與幣別", lc("語言", "繁體中文") + lc("幣別", "台幣 NT$"),
      "App 可以換成英文或日文,幣別可以選美元或日圓。網頁上只有繁體中文和台幣。");
    h += group("完整版", lc("狀態", "完整版(示範版全部開放)"),
      "App 的免費版可以管理 5 位學生、1 個團班{{IF ios-1.10.0|android-1.10.0}}、1 間合作教室{{END}}。升級完整版(季訂、年訂或買斷)後學生與團班無上限,還有外聘師資與拆帳、匯出 Excel 報表。價格以 App Store 或 Google Play 為準。");
    h += group("AI 課後回報", lc("目前引擎", "範本模式(網頁示範)"),
      "iOS App 在支援 Apple Intelligence 的 iPhone 上,可以按麥克風說今天的重點,由手機上的 AI 整理成給家長的話;語音與 AI 都不離開手機。網頁示範版只有範本模式。");
    h += group("資料", rowBtn("備份到「檔案」", "drive", "backup") + rowBtn("從備份還原", "undo", "restorePick") +
      lc("最近一次備份", ui.lastBackupAt ? dateText(ui.lastBackupAt) + " " + hm(ui.lastBackupAt) : "還沒有備份過") +
      (isEmptyLedger() ? rowBtn("載入示範資料", "sparkle", "demoLoad")
        : rowBtn("清除示範資料", "undo", "demoClear", "", "red")) +
      '<input type="file" id="restoreFile" accept=".json,application/json" hidden>',
      "資料只存在這支手機裡。備份是一個檔案,存到你選的地方,不經過任何伺服器。網頁示範版會下載一個檔案,只能還原到示範版。");
    h += group("關於", rowBtn("功能教學", "question", "guide") + lc("版本", "網頁示範版") +
      '<a class="row link" href="../privacy.html" target="_blank" rel="noopener"><span class="grow">隱私權政策</span><span class="chev">' + icon("chev") + "</span></a>");
    h += group("網頁示範版", '<div class="row">' + seg([["system", "跟隨系統"], ["light", "淺色"], ["dark", "深色"]], theme, "theme") +
      "</div>" + rowBtn("重設示範資料", "undo", "reset"),
      "這一區只有網頁示範版有。App 在設定頁可以選淺色、自動(跟隨手機)或深色,預設淺色;分享出去的卡片一律是白紙。");
    return { title: "設定", html: h };
  }

  // =====================================================================
  // 繪製
  // =====================================================================
  var VIEWS = { today: vToday, students: vStudents, student: vStudent, payments: vPayments, archived: vArchived, classes: vClasses,
    "class": vClass, pastClasses: vPastClasses, teachers: vTeachers, ledger: vLedger, settings: vSettings };
  var BACK_TITLE = { students: "學生", classes: "團班", teachers: "外聘老師", archived: "教過的學生", pastClasses: "教過的團班" };

  function render(scrollTop) {
    var stack = ui.stack[ui.tab], c = cur(), view = VIEWS[c.v](c.arg);
    var prev = stack.length > 1 ? stack[stack.length - 2] : null;
    var prevTitle = prev ? (BACK_TITLE[prev.v] || (prev.v === "student" ? student(prev.arg).name
      : prev.v === "class" ? klass(prev.arg).name : "返回")) : "";
    $("navLeft").innerHTML = prev ? '<button type="button" class="glass back-btn" data-act="back" aria-label="返回' +
      esc(prevTitle) + '">‹ ' + esc(prevTitle) + "</button>" : (view.left || "");
    $("navCenter").innerHTML = view.center || "";
    $("navRight").innerHTML = view.right || "";
    var scr = $("screen"), y = scr.scrollTop;
    scr.innerHTML = (view.title ? '<h2 class="large-title">' + esc(view.title) + "</h2>" : "") + view.html;
    scr.scrollTop = scrollTop ? 0 : y;
    Array.prototype.forEach.call(document.querySelectorAll("#tabs button"), function (b) {
      b.setAttribute("aria-current", b.getAttribute("data-tab") === ui.tab ? "true" : "false");
    });
  }

  // =====================================================================
  // 面板(sheet)。iOS 的慣例:左上取消、正中標題、右上儲存/完成
  // =====================================================================
  function openSheet(o) {
    function btn(b) {
      if (!b) return "";
      return '<button type="' + (b.submit ? "submit" : "button") + '"' + (b.form ? ' form="' + b.form + '"' : "") +
        ' class="bar-btn' + (b.bold ? " b" : "") + (b.red ? " red" : "") + '"' + (b.act ? ' data-act="' + b.act + '"' : "") +
        (b.data || "") + ">" + esc(b.label) + "</button>";
    }
    $("sheetHost").innerHTML = '<div class="sheet-back" data-backdrop="1"><div class="sheet" role="dialog" aria-label="' + esc(o.title) + '">' +
      '<div class="sheet-bar"><div class="sb-l">' + btn(o.left) + '</div><div class="sb-t">' + esc(o.title) +
      '</div><div class="sb-r">' + btn(o.right) + '</div></div><div class="sheet-body">' + o.body + "</div></div></div>";
    var f = $("sheetHost").querySelector("form"); if (f) updateWhen(f);
  }
  function closeSheet() { $("sheetHost").innerHTML = ""; }
  var DONE = { label: "完成", act: "close", bold: true };
  var CANCEL = { label: "取消", act: "close" };
  function primaryBtn(label, act, data) {
    return '<button type="button" class="glass-pro wide" data-act="' + act + '"' + (data || "") + ">" + icon("share") + esc(label) + "</button>";
  }
  function fullBtn(label, ic, act, data, cls) {
    return '<button type="button" class="bordered wide ' + (cls || "") + '" data-act="' + act + '"' + (data || "") + ">" + icon(ic) + esc(label) + "</button>";
  }

  // ---- 課後回報卡(ShareCardView) ----
  /** 從現在往後找,最近一堂還沒處理的課。剛簽到完、已經請假的都跳過。(LedgerMath.nextLesson) */
  function nextLesson(sid) {
    var after = new Date();
    for (var i = 0; i <= 15; i++) {
      var day = R.addDays(R.sod(after), i);
      var hit = R.activeSpecs(S, day).filter(function (sp) {
        var at = R.atTime(day, sp.start), rec = R.recordAt(S, sid, at);
        return sp.studentId === sid && at > after && (!rec || rec.status === "planned"); })
        .sort(function (a, b) { return a.startMin - b.startMin; })[0];
      if (hit) return R.atTime(day, hit.start);
    }
    return null;
  }
  // 上課重點(ReportItemPresets):學科類、才藝類各一份,內容點一下就帶入
  var REPORT_ITEMS = {
    academic: [["進度", ["新單元", "複習", "小考", "檢討作業"]], ["作業", ["複習今天的內容", "寫完講義", "訂正錯題"]], ["考試", ["今天的範圍", "上次錯的題目"]]],
    talent: [["進度", ["新內容", "複習上次的", "修細節"]], ["回家練習", ["每天練 15 分鐘", "練今天的段落", "錄影給老師看"]], ["作品或曲目", []]]
  };
  function itemsFor(st) { return REPORT_ITEMS[/琴|吉他|鼓|音樂|美術|畫|舞|瑜伽|游泳|球|棋|書法/.test(st.subject) ? "talent" : "academic"]; }
  function filledItems(s) {
    return itemsFor(student(s.studentId)).map(function (x) { return [x[0], ((s.items || {})[x[0]] || "").trim()]; })
      .filter(function (x) { return x[1]; });
  }
  function chipsOn(text) { return text.split("、").map(function (v) { return v.trim(); }).filter(Boolean); }
  /** 卡片的主色(ReportCardColor)。「原本」是課約的五色,其他用同一色的深淺 */
  var CARD_COLORS = [["original", "原本", "#0f7a70"], ["berry", "莓紅", "#a8344a"], ["violet", "藤紫", "#6d4a94"],
    ["amber", "琥珀", "#8f560a"], ["navy", "深藍", "#2b4c7e"], ["ink", "墨黑", "#3a3530"]];
  function swatches() {
    return '<div class="swatches" role="group" aria-label="回報卡顏色">' + CARD_COLORS.map(function (c) {
      return '<button type="button" class="swatch" data-act="cardColor" data-v="' + c[0] + '" style="--c:' + c[2] + '" aria-label="' + c[1] +
        '" title="' + c[1] + '" aria-pressed="' + (c[0] === ui.cardColor) + '"></button>'; }).join("") + "</div>";
  }
  function paintColors() {
    Array.prototype.forEach.call(document.querySelectorAll(".swatch"), function (x) {
      x.setAttribute("aria-pressed", String(x.getAttribute("data-v") === ui.cardColor)); });
  }
  function openStyles() {
    var s = S.sessions.filter(function (x) { return x.status === "attended" && !x.noShow && x.kind !== "trial"; })
      .sort(function (x, y) { return y.at - x.at; })[0];
    openSheet({ title: "回報卡樣式", right: DONE, body: (s ? reportCardHtml(s) : "") + group("顏色", '<div class="row">' + swatches() + "</div>",
      "App 還可以改標題、固定結尾,以及卡片上要不要寫剩餘堂數。") });
    if (s) $("paper").setAttribute("data-sess", s.id);
  }
  /** 只換卡片那張紙,輸入框和捲動位置都不動 */
  function refreshCard() {
    var p = $("paper"); if (!p) return;
    var s = R.byId(S.sessions, p.getAttribute("data-sess")), h = p.offsetHeight, box = p.closest(".sheet-body"), msg = $("reportText");
    p.outerHTML = reportCardHtml(s);
    // 卡片長高多少就捲多少,手指下面的選項才不會跑掉
    if (box) box.closest(".sheet").scrollTop += $("paper").offsetHeight - h;
    if (msg && s.report === undefined) msg.value = defaultReport(s);
  }
  function toggleChip(b) {
    var s = R.byId(S.sessions, b.getAttribute("data-sess")), k = b.getAttribute("data-k"), v = b.textContent;
    s.items = s.items || {};
    var on = chipsOn(s.items[k] || ""), i = on.indexOf(v);
    if (i < 0) on.push(v); else on.splice(i, 1);
    s.items[k] = on.join("、");
    b.setAttribute("aria-pressed", String(i < 0));
    var inp = b.closest(".ritem").querySelector("input"); inp.value = s.items[k];
    refreshCard(); did("item");
  }
  function itemInputs(s) {
    return '<h3 class="ri-h">上課重點</h3><div class="field-card ritems">' + itemsFor(student(s.studentId)).map(function (x) {
      var v = (s.items || {})[x[0]] || "", on = chipsOn(v), id = ' data-sess="' + s.id + '" data-k="' + x[0] + '"';
      return '<div class="ritem"><span class="ri-l">' + x[0] + '</span><input data-item="1"' + id + ' value="' + esc(v) + '" placeholder="' + (x[1].length ? "點下面的,或自己打" : "自己打") + '" aria-label="' + x[0] + '" maxlength="40">' +
        (x[1].length ? '<div class="chips">' + x[1].map(function (c) {
          return '<button type="button" class="chip" data-act="chip"' + id + ' aria-pressed="' + (on.indexOf(c) >= 0) + '">' + c + "</button>"; }).join("") + "</div>" : "") + "</div>";
    }).join("") + "</div>";
  }
  /** 翻以前的卡來看時不寫補課額度:額度是現在的,跟那一堂沒關係 */
  function thisMonth(s) { return R.monthKey(s.at) === R.monthKey(NOW); }
  /** 文字版的回報(ShareText.report) */
  function reportText(s) {
    var st = student(s.studentId), b = R.balance(S, st.id, NOW), nx = nextLesson(st.id), trial = s.kind === "trial";
    function d(x) { return (x.getMonth() + 1) + "/" + x.getDate() + "（" + WEEK[x.getDay()].slice(1) + "）"; }
    var fee = onFee(st), mk = fee && thisMonth(s) ? R.makeups(S, st, NOW) : null, slot = s.slotId && R.byId(S.slots, s.slotId);
    var mins = s.minutes || (slot && slot.minutes) || 60;
    var facts = [trial ? "" : fee ? R.feeText(R.feeStanding(S, st, s.at)) : R.balanceText(b), mk && mk.count ? "可以補課 " + R.makeupText(mk) : "",
      nx ? "下次 " + d(nx) + hm(nx) : ""].filter(Boolean).join("，");
    var msg = (s.report === undefined ? defaultReport(s) : s.report).trim();
    return ["【課後回報】" + st.name + "・" + st.subject + (trial ? "・體驗課" : ""), d(s.at) + " " + hm(s.at) + "–" + R.fromMin(R.toMin(hm(s.at)) + mins)]
      .concat(filledItems(s).map(function (x) { return x[0] + "：" + x[1]; }), facts ? [facts] : [], msg ? ["\n" + msg] : []).join("\n");
  }
  /** 範本模式的回報(ReportTemplate.render 的「既定進度」版)。iOS 版另有語音 + 裝置端 AI(AppleFMPolisher)。 */
  function defaultReport(s) {
    var st = student(s.studentId);
    if (filledItems(s).length) return sig();   // 重點已經分項寫了,不必再說「練習了既定進度」
    return R.salutation(st) + "您好：今天" + (st.subject || "上") + "課練習了既定進度。" + sig();
  }
  function balLong(b) { return b.net >= 0 ? "剩餘 " + b.net + " 堂" : "欠 " + (-b.net) + " 堂"; }
  /** 體驗課看的是這一堂的紀錄,不是學生現在的狀態;體驗課不印堂數(還沒買包,必然是剩餘 0 堂)。 */
  function reportCardHtml(s) {
    var st = student(s.studentId), b = R.balance(S, st.id, NOW), nx = nextLesson(st.id), trial = s.kind === "trial";
    var slots = S.slots.filter(function (x) { return x.studentId === st.id; });
    var fee = !trial && onFee(st), fs = fee ? R.feeStanding(S, st, s.at) : null, mk = fee && thisMonth(s) ? R.makeups(S, st, NOW) : null, its = filledItems(s);
    var h = '<div class="sharecard" id="paper" data-sess="' + s.id + '" data-color="' + ui.cardColor + '"><div class="kicker">' + esc(st.subject) + "課後回報</div>" +
      '<div class="top"><span class="who">' + esc(st.name) + '</span><span class="when">' + dateText(s.at) + "</span></div>" +
      '<div class="okline">' + icon("seal") + (trial ? "本日體驗課試上" : "本日已上課") + "</div>" +
      (trial ? "" : fee ? '<div class="bigbal">' + R.feeText(fs, true) + "</div>"
        : '<div class="bigbal' + (attention(b) ? " low" : "") + '">' + balLong(b) + "</div>") +
      '<div class="stbl">' +
      "<div><span>每週時段</span><b>" + (slots.length ? slots.map(function (x) { var a = R.toMin(x.start);
        return WEEK[x.dow] + " " + range(a, a + x.minutes); }).join("、") : "—") + "</b></div>" +
      "<div><span>下次上課</span><b>" + (nx ? (nx.getMonth() + 1) + "月" + nx.getDate() + "日 " + hm(nx) : "—") + "</b></div>" +
      (mk && mk.count ? "<div><span>可以補課</span><b>" + R.makeupText(mk) + "</b></div>" : "") +
      (trial || fee ? "" : "<div><span>可用堂數</span><b>" + b.spendable + " 堂</b></div>" +
        (b.owed > 0 ? "<div><span>欠堂</span><b>" + b.owed + " 堂</b></div>" : "")) + "</div>" +
      (its.length ? '<table class="its">' + its.map(function (x) { return "<tr><th>" + esc(x[0]) + "</th><td>" + esc(x[1]) + "</td></tr>"; }).join("") + "</table>" : "") +
      (s.report !== "" ? '<p class="msg">' + esc(s.report === undefined ? defaultReport(s) : s.report) + "</p>" : "");
    if (s.signature) {
      h += '<div class="signed"><div><span class="lbl">簽收</span><img src="' + s.signature + '" alt="家長簽名"></div>' +
        '<div class="r"><span>' + esc(s.signer) + "</span><span>" + dateTimeText(s.signedAt) + "</span></div></div>";
    }
    return h + "</div>";
  }
  function openCard(sid) {
    var s = R.byId(S.sessions, sid);
    openSheet({ title: "課後回報", right: DONE, body: reportCardHtml(s) + swatches() + itemInputs(s) +
      '<h3 class="ri-h">給家長的話</h3><div class="field-card"><textarea id="reportText" data-sess="' + s.id + '" rows="3" aria-label="課後短評" placeholder="給家長的話">' +
      esc(s.report === undefined ? defaultReport(s) : s.report) + "</textarea></div>" +
      (s.signature ? fullBtn("清除簽名", "undo", "clearSig", ' data-sess="' + s.id + '"', "red")
        : fullBtn("請家長簽名", "sign", "sign", ' data-kind="session" data-id="' + s.id + '"')) +
      primaryBtn("分享給家長", "shareCard", ' data-sess="' + s.id + '"') +
      '<p class="grp-f">App 可以選傳圖片或傳文字,也可以用說的記下今天的重點。網頁上只能傳文字。</p>' });
  }

  // ---- 手寫簽名(SignatureCanvas)。回報卡與收據共用 ----
  function openSign(kind, id) {
    var target = kind === "receipt" ? R.byId(S.packages, id) : R.byId(S.sessions, id);
    var st = student(target.studentId);
    openSheet({ title: kind === "receipt" ? "簽收" : "家長簽名", left: { label: "取消", act: kind === "receipt" ? "receipt" : "card",
      data: kind === "receipt" ? ' data-pkg="' + id + '"' : ' data-sess="' + id + '"' },
      right: { label: "完成", act: "saveSig", bold: true, data: ' data-kind="' + kind + '" data-id="' + id + '"' },
      body: '<div class="field-card"><input id="signer" value="' + esc(R.salutation(st)) + '" placeholder="簽署人" maxlength="12" aria-label="簽署人"></div>' +
        '<canvas id="sigPad" class="sigpad" width="900" height="360" aria-label="簽名板"></canvas>' +
        '<button type="button" class="bordered wide" data-act="padClear">清除重簽</button>' +
        '<p class="grp-f">簽名板是白紙黑墨,不跟深色模式走:iOS 版修過「深色手機上簽的名,匯出後白紙白字」的問題。</p>' });
    var cv = $("sigPad"), ctx = cv.getContext("2d"), drawing = false;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = "#111"; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.lineJoin = "round";
    cv._drawn = false;
    function pt(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; }
    cv.addEventListener("pointerdown", function (e) { drawing = true; cv.setPointerCapture(e.pointerId); var p = pt(e); ctx.beginPath(); ctx.moveTo(p[0], p[1]); });
    cv.addEventListener("pointermove", function (e) { if (!drawing) return; var p = pt(e); ctx.lineTo(p[0], p[1]); ctx.stroke(); cv._drawn = true; });
    function end() { drawing = false; }
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
  }

  // ---- 今日提醒與課前提醒(ReminderCardView) ----
  function openReminders() {
    var seen = {}, list = [];
    R.activeSpecs(S, T).sort(function (a, b) { return a.startMin - b.startMin; }).forEach(function (sp) {
      if (seen[sp.studentId]) return; seen[sp.studentId] = true; list.push(sp);
    });
    openSheet({ title: "今日提醒", right: DONE, body: list.length ? group("", list.map(function (sp) {
      return navRow('<span class="nm">' + esc(sp.name) + '</span><span class="cap">' + range(sp.startMin, sp.endMin) +
        (sp.classId ? " · " + esc(sp.className) : "") + "</span>", "", "reminder", ' data-slot="' + sp.slotId + '" data-sid="' + sp.studentId + '"');
    }).join(""), "一位學生一張,不做全班總表——一張列出全班的卡送給任一位家長,等於把其他孩子的名字送出去。")
      : unavailable("bell", "今天沒有課", "沒有排課就不需要提醒") });
  }
  function reminderInfo(sid, slotId) {
    var f = findSpec(iso(T), slotId, sid), st = student(sid), b = R.balance(S, sid, NOW);
    return { f: f, st: st, b: b, text: R.reminderText(st, range(f.spec.startMin, f.spec.endMin), f.spec.className,
      st.isTrial || onFee(st) ? null : b.net, ui.teacherName, ui.studio) };
  }
  function openReminder(sid, slotId) {
    var x = reminderInfo(sid, slotId);
    var card = '<div class="sharecard" id="remCard"><div class="top"><span class="who xl">' + esc(x.st.name) + '</span><span class="when">' +
      dateText(T) + '</span></div><div class="accent-line">' + icon("belBadge") + "今天有課</div>" +
      '<div class="bigtime">' + range(x.f.spec.startMin, x.f.spec.endMin) + "</div>" +
      '<div class="stbl"><div><span>科目</span><b>' + esc(x.f.spec.className || x.st.subject) + "</b></div>" +
      (x.st.isTrial || onFee(x.st) ? "" : "<div><span>可用堂數</span><b>" + (x.b.net > 0 ? x.b.net + " 堂" : R.balanceText(x.b)) + "</b></div>") +
      '</div><p class="msg">' + esc(x.text) + "</p></div>";
    openSheet({ title: "課前提醒", left: { label: "‹ 今日提醒", act: "reminders" }, right: DONE,
      body: card + primaryBtn("分享給家長", "shareReminder", ' data-sid="' + sid + '" data-slot="' + slotId + '"') +
        '<p class="grp-f">只有這位學生的資訊:沒有電話,也沒有同班其他人的名字。</p>' });
  }

  // ---- 續費提醒(RenewalNoticeScreen)與學費通知(BillNoticeScreen)。只是通知:收到錢才記帳 ----
  var notice = null;
  function openRenewal(st) {
    var plan = R.renewalPlan(S, st), joined = myClasses(st.id);
    // 沒買過:先寫 4 堂。只上團班、沒有自己時段的學生用班級單價
    var each = joined.length === 1 && !S.slots.some(function (x) { return x.studentId === st.id; }) ? joined[0].price : st.price;
    var n = plan ? plan.lessons : 4, amount = plan ? plan.amount : each * 4;
    var bought = S.packages.some(function (p) { return p.studentId === st.id && p.feeKind === "tuition"; });
    notice = { title: "續費提醒", sid: st.id, renew: true, lessons: n, amount: amount, rate: { lessons: n, amount: amount },
      headline: R.renewalHeadline(st.subject, bought ? R.balance(S, st.id, NOW).net : null) };
    showNotice(group("下一期", stepper("nLessons", "堂數", n, 1, 200, 1, "", " 堂") + stepper("nAmount", "金額", amount, 0, 200000, 500, "NT$"),
      plan ? "先帶上一次的堂數和金額，可以改。" : "先照單堂價格算，堂數和金額都可以改。"),
      "寫在提醒的最後面，和學費通知共用，下次不用再打。", "傳提醒不會記帳，收到錢才記。");
  }
  function openBill(p) {
    var st = student(p.studentId);
    notice = { title: "學費通知", sid: st.id, amount: p.paid,
      headline: (p.billMonth.getMonth() + 1) + "月" + (st.subject ? st.subject + "課" : "") + "月費（" + p.total + " 堂）" };
    showNotice("", "寫在通知的最後面,會記住,下次不用再打。", "");
  }
  function showNotice(fields, noteFoot, foot) {
    openSheet({ title: notice.title, right: DONE, body: noticeHtml() + '<div class="nt-fields">' + fields +
      group("附註", areaField("billNote", "例:匯款帳號、什麼時候前繳", ui.billNote), noteFoot) + "</div>" +
      '<button type="button" class="glass-pro wide" data-act="shareNotice">' + icon("lines") + "傳文字</button>" +
      '<p class="grp-f">' + foot + "App 還可以傳圖片。</p>" });
  }
  function noticeHtml() {
    return '<div class="sharecard" id="noticeCard"><div class="kicker">' + notice.title + '</div><div class="who xl">' + esc(student(notice.sid).name) +
      '</div><div class="nt-h">' + esc(notice.headline) + "</div>" +
      (notice.renew ? '<div class="nt-row"><span>下一期</span><span>' + notice.lessons + " 堂</span></div>" : "") +
      '<div class="nt-row total"><b>合計</b><b>' + money(notice.amount) + "</b></div>" +
      (ui.billNote ? '<p class="msg pre">' + esc(ui.billNote) + "</p>" : "") + '<div class="nt-sig">' + esc(sig()) + "</div></div>";
  }
  function noticeText() {
    return "【" + notice.title + "】" + student(notice.sid).name + "\n" + notice.headline + "\n" +
      (notice.renew ? "下一期 " + notice.lessons + " 堂\n" : "") + "合計 " + money(notice.amount) + "\n" +
      (ui.billNote ? "\n" + ui.billNote + "\n" : "") + sig();
  }
  /** 改堂數時金額照比例跟著變;改過金額就用改過的比例 */
  function noticeStep(inp) {
    var v = +inp.value;
    if (inp.name === "nLessons") {
      notice.lessons = v; notice.amount = Math.round(notice.rate.amount * v / notice.rate.lessons);
      var a = document.querySelector('input[name="nAmount"]');
      a.value = notice.amount; a.closest("[data-stepper]").querySelector(".sv").textContent = stepText("NT$", notice.amount, "");
    } else { notice.amount = v; notice.rate = { lessons: notice.lessons, amount: v }; }
    $("noticeCard").outerHTML = noticeHtml();
  }

  // ---- 收據(ReceiptView) ----
  function payee() { return sig().replace("— ", ""); }
  function receiptText(p) {
    var st = student(p.studentId);
    return ["收款收據 " + R.receiptNumber(S, p), "學生:" + st.name, "類別:" + (p.feeKind === "material" ? "教材" : "學費"),
      "項目:" + itemName(p, st)].concat(p.feeKind === "tuition" ? ["堂數:" + p.total + " 堂", "單堂:" + money(Math.floor(p.paid / p.total))] : [])
      .concat(["實際收費日期:" + dateText(R.cashDate(p)), "收款方式:" + methodText(p), "費用:" + money(p.paid),
        "收款人:" + payee()]).join("\n");
  }
  function openReceipt(pid) {
    var p = R.byId(S.packages, pid), st = student(p.studentId);
    function line(k, v) { return "<div><span>" + k + "</span><b>" + v + "</b></div>"; }
    var h = '<div class="sharecard receipt" id="rcCard"><div class="top"><span><span class="who">收款收據</span>' +
      '<span class="rno">' + R.receiptNumber(S, p) + '</span></span><span class="when">' + dateText(R.cashDate(p)) + "</span></div>" +
      '<div class="stbl">' + line("學生", esc(st.name)) + line("類別", p.feeKind === "material" ? "教材" : "學費") +
      line("項目", esc(itemName(p, st))) +
      (p.feeKind === "tuition" ? line("堂數", p.total + " 堂") + line("單堂", money(Math.floor(p.paid / p.total))) +
        (p.expires ? line("效期至", dateText(p.expires)) : "") : "") + "</div>" +
      '<div class="stbl">' + (p.declaredPaidAt ? line("繳費日期", dateText(p.declaredPaidAt)) : "") +
      line("實際收費日期", dateText(R.cashDate(p))) + line("收款方式", esc(methodText(p))) + "</div>" +
      '<div class="fee"><span>費用</span><b>' + money(p.paid) + "</b></div>" +
      (p.refundedAt ? '<div class="refund"><span>已退費</span><span>' + money(p.refundedAmount) + " · " + dateText(p.refundedAt) + "</span></div>" : "") +
      '<div class="signed"><div><span class="lbl">簽收</span>' + (p.receiptSignature ? '<img src="' + p.receiptSignature + '" alt="簽收">' : '<span class="blank"></span>') +
      (p.receiptSigner ? '<span class="lbl">' + esc(p.receiptSigner) + "</span>" : "") + '</div><div class="r"><span class="lbl">收款人</span><span>' +
      esc(payee()) + "</span></div></div></div>";
    openSheet({ title: "收據", right: DONE, body: h +
      (p.receiptSignature ? fullBtn("清除簽收", "undo", "clearReceiptSig", ' data-pkg="' + p.id + '"', "red")
        : fullBtn("請學生或家長簽收", "sign", "sign", ' data-kind="receipt" data-id="' + p.id + '"')) +
      primaryBtn("分享收據", "shareReceipt", ' data-pkg="' + p.id + '"') +
      '<p class="grp-f">收款月份用實際收費日期:家長 8/31 轉帳、9/1 才入帳,那是九月的收款。繳費日期是家長說的,只是對帳時的線索。</p>' });
  }

  // ---- 外聘老師課表(TeacherScheduleCardView) ----
  function teacherCardText(tid, days) {
    var t = teacher(tid), sch = R.teacherSchedule(S, t.isSelf ? null : t.id, T, days), end = R.addDays(T, days - 1);
    var out = [(t.isSelf ? "老師" : t.name) + " 的課表(" + dateText(T) + " – " + dateText(end) + ")"];
    sch.forEach(function (d) {
      out.push(dayTitle(d.date) + (isToday(d.date) ? "(今天)" : ""));
      d.lines.forEach(function (l) { out.push("  " + range(l.startMin, l.endMin) + " " + l.title + (l.isClass ? "(" + l.names.join("、") + ")" : "")); });
    });
    if (!sch.length) out.push("這段期間沒有排給你的課");
    out.push("課表如有異動會再通知 " + sig());
    return out.join("\n");
  }
  function openTeacherCard(tid, days) {
    var t = teacher(tid), sch = R.teacherSchedule(S, t.isSelf ? null : t.id, T, days), end = R.addDays(T, days - 1);
    var h = '<div class="sharecard"><div class="top"><span class="who">' + esc(t.isSelf ? "老師" : t.name) + ' 的課表</span><span class="when">' +
      dateText(T) + " – " + dateText(end) + "</span></div>";
    if (!sch.length) h += '<p class="msg dimp">這段期間沒有排給你的課</p>';
    sch.forEach(function (d) {
      h += '<div class="sday"><div class="sday-h">' + (d.date.getMonth() + 1) + "/" + d.date.getDate() + " " + WEEK[d.date.getDay()] +
        (isToday(d.date) ? "(今天)" : "") + "</div>" + d.lines.map(function (l) {
          return '<div class="sline"><span class="t">' + range(l.startMin, l.endMin) + "</span><span><b>" + esc(l.title) + "</b>" +
            (l.isClass ? '<span class="m">' + l.names.map(esc).join("、") + "</span>" : "") + "</span></div>";
        }).join("") + "</div>";
    });
    h += '<div class="sfoot">課表如有異動會再通知 ' + esc(sig()) + "</div></div>";
    openSheet({ title: "課表", right: DONE, body: h + seg([["7", "7 天"], ["14", "14 天"]], String(days), "tdays", ' data-tid="' + tid + '"') +
      primaryBtn("分享給老師", "shareTeacher", ' data-tid="' + tid + '" data-days="' + days + '"') +
      '<p class="grp-f">這張卡可以列學生名字——外聘老師本來就要教這些人,這點和家長卡不同。但一樣不放電話,也不印拆帳金額:圖片會被轉傳。</p>' });
  }

  // ---- 功能教學。文字與 App 的 mobile/lib/ui/guide/guide_topic.dart(iPhone 用語)相同,改一邊要同步另一邊。
  //      「月費與補課額度」和「網頁示範版…」的註記只有這裡有 ----
  var GUIDE = [
    { id: "attend", icon: "check", title: "簽到與扣堂", sum: "下課按一下,就從堂數包扣掉一堂。",
      steps: ["今日頁每位學生右邊有「簽到」,按下去就扣一堂",
        "一對一的課會直接跳出課後回報卡,可以馬上傳給家長",
        "團班在時段標題右邊按「全部簽到」,一次簽完整班",
        "按錯了:到學生頁的「上課紀錄」,往左滑那一筆按「撤銷」"],
      where: "今日頁" },
    { id: "leave", icon: "hand", title: "請假、老師取消與缺席", sum: "長按學生就能記請假或老師取消(不扣堂),或學生缺席(扣堂)。",
      steps: ["在今日頁長按那位學生",
        "選「學生請假」或「老師取消」:不扣堂、不算收入,也不會產生外聘老師的應付",
        "學生沒請假也沒來,選「學生缺席」:跟上課一樣扣一堂、外聘老師照領,但不會跳回報卡",
        "記錯了:再長按一次改成請假,扣掉的那堂會補回來"],
      where: "今日頁,長按學生" },
    { id: "card", icon: "bubble", title: "課後回報卡", sum: "一張圖告訴家長:今天上了課、還剩幾堂、下次什麼時候。",
      steps: ["簽到後自動跳出,已上過的課按「回報卡」可以再打開",
        "「上課重點」點一下常用內容就帶入,也可以直接打字;常寫的會排在前面",
        "要加「上課表現」之類的項目按「加項目」,也可以自己新增",
        "英文、數學這些學科,和鋼琴、畫畫、舞蹈這些才藝,列的項目不一樣。App 看科目名稱分;分錯了,按「加項目」→「新增或管理項目」就能改",
        "其他要說的按麥克風用說的(或直接打字),再按「AI 整理成給家長的話」",
        "AI 在手機上改寫,稱呼與署名由 App 自己加;整理完還可以自己修改",
        "需要的話按「請家長簽名」,在手機上直接簽",
        "按「傳圖片」或「傳文字」,傳給家長"],
      where: "簽到後,或今日頁的「回報卡」",
      note: "卡片上不放電話,也不放其他學生的名字——圖片會被轉傳。語音辨識與 AI 都只在手機上執行,錄音和筆記不會傳出手機;不支援 Apple Intelligence 的手機用範本模式。網頁示範版沒有語音和 AI 整理。" },
    { id: "pending", icon: "checklist", title: "待確認", sum: "時間已經過了、卻還沒登記的課,會自動列在這裡。",
      steps: ["按左上角的清單圖示",
        "列出過去 14 天排過、但沒有簽到也沒有記請假的課",
        "每一筆可以補登:已上課、請假、老師取消或缺席"{{IF ios-1.10.0|android-1.10.0}},
        "先買堂數的學生,加進課約之前的課收在最下面,要補登再按開(網頁示範版沒有分開收)"{{END}}],
      where: "今日頁左上角",
      note: "外聘老師不裝 App,通常上完課傳訊息跟你說——就在這裡補登,漏掉的課不會安靜地不見。" },
    { id: "makeup", icon: "calplus", title: "補課與加課", sum: "不在每週時段上的課,{{IF ios-1.10.0|android-1.10.0}}排一堂臨時課;上完課照常簽到。{{ELSE}}排一堂臨時課;簽到時照樣扣堂。{{END}}",
      steps: ["學生請假後,在今日頁長按他,選「安排補課…」:學生和班級都已帶好",
        "或按今日頁右上角的「補課或加課」,自己選學生、日期與時間",
        "表單上的「推薦時間」會列出三個空檔:避開學生和老師當天的其他課,優先挑他平常的時間,點一下就填好",
        "那天它會出現在今日頁與月曆,{{IF ios-1.10.0|android-1.10.0}}標著「補課」或「加課」,上完課按「簽到」{{ELSE}}標著「補課」或「加課」,按「簽到」扣一堂{{END}}",
        "學生在上團班的話,{{IF ios-1.10.0|android-1.10.0}}可以選「算在」那個班:費用跟平常的團班課一樣{{ELSE}}可以選「算在」那個班:用班級單價、扣班的堂數包{{END}}",
        "不上了:長按那一堂,選「刪除這堂臨時課」"],
      where: "今日頁右上角,或長按請假的學生",
      note: "{{IF ios-1.10.0|android-1.10.0}}補課與加課分開記,對帳頁才看得出「其中補課」有幾堂。{{ELSE}}補課與加課都扣堂,分開記是為了對帳頁的「其中補課」。{{END}}時間過了還沒登記,會進「待確認」。" },
    { id: "move", icon: "calplus", title: "調課", sum: "只把某一堂移到別的時間,每週時段不變。",
      steps: ["在今日頁(或月曆的那一天)長按學生,選「調課…」",
        "選要改到的日期與時間(或點「推薦時間」),按「儲存」",
        "{{IF ios-1.10.0|android-1.10.0}}原本那一堂會寫「已調到…」:不算上課,也不算請假{{ELSE}}原本那一堂會寫「已調到…」:不扣堂、不算請假{{END}}",
        "新的時間那天會出現一堂{{IF ios-1.10.0|android-1.10.0}}標著「調課」的課,照常簽到{{ELSE}}標著「調課」的課,照常簽到扣堂{{END}}",
        "不調了:長按任一堂,選「取消調課」,回到原本的時間",
        "團班的課:長按班上任一位,選「整班調課…」,全班一起移;{{IF ios-1.10.0|android-1.10.0}}新的那堂仍算在班上,老師也不變{{ELSE}}新的那堂仍算在班上(班級單價、班的堂數包、班上的老師){{END}}"],
      where: "今日頁或月曆,長按學生",
      note: "要長期換時間(例如以後都改週五),到學生頁或團班的「編輯」改每週時段。" },
    { id: "remind", icon: "bell", title: "課前提醒", sum: "上課前傳一張提醒小卡給家長。",
      steps: ["按今日頁右上角的鈴鐺",
        "選一位學生,看到他自己的提醒卡",
        "按「分享給家長」"],
      where: "今日頁右上角",
      note: "一位學生一張,不做全班總表:列出全班的卡送給任一位家長,等於把其他孩子的名字送出去。" },
    { id: "notify", icon: "alarm", title: "課前通知", sum: "上課前,手機先通知你是哪位學生的課。",
      steps: ["到「設定」→「課前通知」打開「上課前通知我」",
        "選上課前多久通知,10 分鐘到 2 小時",
        "某位學生要不一樣:到學生頁的「編輯」,在「課前通知」選時間或「不通知」"],
      where: "設定 → 課前通知",
      note: "只通知你自己,不會傳給家長。請假、取消和已經簽到的課不通知。網頁示範版沒有做這一項,要在 App 裡才能用。" },
    { id: "calendar", icon: "calendar", title: "月曆", sum: "看整個月的課,也可以補登過去的課。",
      steps: ["只看這一週:切換到「一週」,每天的課照時間排好;點一堂課,下面會寫時間、老師和狀態",
        "今日頁上方切換到「月曆」",
        "日期下面的數字是那天有幾堂課,綠色表示還有沒處理的",
        "點一個日期,下面列出那天的課,過去的日子可以直接簽到"],
      where: "今日頁上方的「月曆」",
      note: "網頁示範版沒有「一週」,要在 App 裡才能用。" },
    { id: "package", icon: "card", title: "堂數包與收據", sum: "家長買一包課,就新增一個堂數包;收據隨時可以開。",
      steps: ["學生頁點進學生,按「新增堂數包」,填堂數、金額與收款日期",
        "收款日期用實際入帳那天:8/31 轉帳、9/1 才入帳,算九月的收款",
        "堂數快用完:學生頁上面按「提醒繳費」,把堂數和金額傳給家長,這時還不會記帳",
        "收到錢:按「收到學費」,存好就會跳出收據",
        "堂數包往右滑出「收據」,可以請家長簽收後分享",
        "點堂數包可以改有效期,或辦理退費",
        "書本、教材另外用「新增教材費」,當月就算收入"],
      where: "學生頁 → 學生" },
    { id: "monthly", icon: "card", title: "月結", sum: "先上課,月底照上了幾堂跟家長收學費。",
      steps: ["新增或編輯學生時,「收費方式」選「月結」。之前買的堂數會先扣完",
        "上完課照常簽到。名冊與今日頁會顯示本月上了幾堂、多少錢",
        "月底到學生頁按「結算學費」,勾要結的課;每一堂的金額都可以改",
        "還沒收到錢就先把「學費通知」傳給家長,圖片或文字都可以",
        "收到之後,到對帳頁「待確認收款」按「確認收到」,才算進收款、開出收據",
        "結算錯了:在學生頁點那一筆,按「取消這次結算」,課會回到還沒結算"],
      where: "學生頁 → 學生",
      note: "請假與老師取消不算學費;學生缺席照算,結算時可以把那一堂改成 0。網頁示範版沒有做這一項,要在 App 裡才能用。" },
    { id: "fee", icon: "card", title: "月費與補課額度", sum: "每個月收固定金額的學生,不用算堂數。",
      steps: ["編輯學生時把收費方式改成月費,設定每個月的金額和說好上幾堂", "該收的月費每個月自動列在對帳頁,收到再按「確認收到」,收據也會開好",
        "學生請假或老師取消,少上的堂數會記成補課額度,寫著還能補幾次、補到什麼時候", "到學生頁按「安排補課…」,排好就用掉一次"],
      where: "對帳頁與學生頁", note: "網頁上用小樂示範,不能把其他學生改成月費;App 裡每位學生都可以改。" },
    { id: "class", icon: "person3", title: "團班", sum: "同一個時段好幾位學生一起上,建一個班最省事。",
      steps: ["學生頁右上按「⋯」→「團班」,新增團班",
        "價格跟著班走:這一班每位學生每堂都用班級單價",
        "在班裡「加入學生」;有人不上了,往左滑「退班」,以前的紀錄都留著",
        "要改上課時間或多加一個時段:在班裡按右上角「編輯」",
        "班不開了:按「結束這個團班」,移到「教過的團班」;真正刪除只能在那裡做,學生的上課紀錄與收款都會保留"],
      where: "學生頁右上「⋯」→ 團班" },
    { id: "teacher", icon: "personClock", title: "外聘老師", sum: "請別的老師來上課,拆帳與應付自動算。",
      steps: ["學生頁右上按「⋯」→「外聘老師」,新增老師並選鐘點費或比例拆帳",
        "同一位老師教不同科目、費用不同:按「新增授課項目」,每一項各設鐘點或抽成,可以加好幾項",
        "在團班的「編輯」,或學生的每週時段(新增或編輯學生)裡,把「授課老師」選成他,有項目的話再選「授課項目」",
        "團班用鐘點費時,在團班的「編輯」選「整班一份」或「每位學生一份」",
        "只有實際上到的課才產生應付,請假與老師取消都不算",
        "對帳頁看本月應付,付了之後按「標記已付」",
        "老師列往左滑出「課表」,做成圖卡傳給老師"],
      where: "學生頁右上「⋯」→ 外聘老師",
      note: "外聘師資是完整版功能。網頁示範版不能選「整班一份」。" },
    { id: "partner", icon: "store", title: "合作教室", sum: "去補習班或別人的教室上課、由他們付你薪資,記在這裡。",
      steps: ["學生頁右上按「⋯」→「合作教室」,新增教室,選教室怎麼付你:算一小時多少、每位學生抽幾成,或每位學生一堂固定多少",
        "填在那裡教的班和每週時段,課就會出現在今日頁和一週課表",
        "上完課在今日頁填來了幾位,按「上完了」。教室停課就按「沒上」",
        "補課、代課:點進教室,按「加一堂課（補課、代課）」",
        "月底點進教室,按那個月份,一堂一堂跟薪資單核對;填上薪資單寫的金額,就看得到差多少",
        "收到薪資就在同一頁按帶金額的「收到」按鈕,對帳頁的淨收入會用實際收到的金額"],
      where: "學生頁右上「⋯」→ 合作教室",
      note: "只記班名和人數，不用輸入教室學生的名字，也不佔學生人數。網頁示範版沒有做這一項,要在 App 裡才能用。" },
    { id: "trial", icon: "sparkle", title: "體驗課", sum: "還沒報名的學生先試上,不用先買堂數包。",
      steps: ["新增學生時打開「體驗中」,設定體驗價",
        "今日頁會顯示「體驗課試上中」;簽到不扣堂,以體驗價算收入",
        "決定報名後,到學生頁按「轉為正式學生」"],
      where: "新增學生" },
    { id: "ledger", icon: "chart", title: "對帳", sum: "月底看這一頁:收了多少、真正賺了多少、誰該續費。",
      steps: ["「收款」是這個月收到的錢;「認列收入」是這個月上掉的課",
        "「新增預收」是這個月增加的預收款。錢先收了、課還沒上,還不算賺到",
        "下面列出需要提醒續費的學生、快到期的堂數包",
        "右上角可以匯出報表"],
      where: "對帳頁",
      note: "匯出的是 Excel,最多九張工作表(含外聘老師結算、待確認收款)。網頁示範版匯出 CSV。" },
    { id: "expense", icon: "receipt", title: "支出", sum: "房租、教材、交通這些開銷記下來,對帳頁算淨收入時會扣掉。",
      steps: ["對帳頁右上角按單據圖示,再按「記一筆支出」",
        "選類別、填金額和日期,按「記下來」",
        "房租這種每個月都有的,打開「每個月自動記」(完整版功能)"],
      where: "對帳頁右上角",
      note: "付給外聘老師的錢已經在「應付外聘老師」，這裡不用再記。跟家長收的教材費照舊算在認列收入。網頁示範版沒有做這一項,要在 App 裡才能用。" },
    { id: "backup", icon: "drive", title: "備份與還原", sum: "資料只存在這支手機裡;按一下就備份到 iCloud 雲碟,手機遺失也救得回來。",
      steps: ["在設定頁的「資料」按「備份到 iCloud 雲碟」,看到「備份成功」就存好了",
        "手機要先登入 iCloud 並打開 iCloud 雲碟;沒有網路時會先留著,連上網路再自動上傳",
        "用了一週還沒備份過、上次備份超過兩週,或備份不在 iCloud 雲碟,今日頁上方會提醒你",
        "換手機或資料出問題:在設定頁按「從備份還原」,選要用哪一天的備份",
        "想存到別的地方,按「存到其他位置」;還原時按「選其他檔案」就能用那一份",
        "還原會換掉手機上現在的資料;換掉之前,App 會先自動留一份目前資料的備份"],
      where: "設定頁 →「資料」",
      note: "備份檔不經過我們的伺服器。裡面有家長的電話與收款紀錄,請存在只有你看得到的地方。網頁示範版的備份是下載一個檔案,只能還原到示範版。" },
    { id: "past", icon: "archive", title: "教過的學生", sum: "學生不上了就「結束上課」,資料全部保留。",
      steps: ["學生頁最下面按「結束上課」",
        "學生移到「教過的學生」,依最後上課的年份分組",
        "往左滑可以「恢復」;真正刪除也只能在這裡做"],
      where: "學生頁右上「⋯」→ 教過的學生" }
  ];
  function guideIcon(n) { return '<span class="arch-ic">' + icon(n) + "</span>"; }
  function openGuide() {
    openSheet({ title: "功能教學", right: DONE, body:
      '<div class="guide-hero">' + guideIcon("question") + "<b>課約怎麼用</b><span>每一項都是一個步驟清單。手勢:長按學生記請假,列表左右滑動叫出更多動作。</span></div>" +
      group("", GUIDE.map(function (g) {
        return navRow('<span class="g-row">' + icon(g.icon) + '<span><span class="nm">' + esc(g.title) + '</span><span class="cap">' + esc(g.sum) + "</span></span></span>",
          "", "guideTopic", ' data-arg="' + g.id + '"');
      }).join("")) });
  }
  function openGuideTopic(id) {
    var g = GUIDE.filter(function (x) { return x.id === id; })[0];
    openSheet({ title: g.title, left: { label: "‹ 功能教學", act: "guide" }, right: DONE, body:
      '<div class="guide-hero">' + guideIcon(g.icon) + "<b>" + esc(g.title) + "</b><span>" + esc(g.sum) + "</span></div>" +
      group("步驟", '<ol class="g-steps">' + g.steps.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ol>") +
      group("在哪裡", '<div class="row">' + esc(g.where) + "</div>", g.note ? esc(g.note) : "") });
  }

  // ---- 待確認(PendingConfirmView) ----
  function openPending() {
    var pd = R.pending(S, NOW);
    openSheet({ title: "待確認", right: DONE, body: pd.length ? group("", pd.map(function (p) {
      var data = ' data-day="' + iso(p.at) + '" data-slot="' + p.spec.slotId + '" data-sid="' + p.spec.studentId + '" data-from="pending"';
      return '<div class="row stack"><span class="split"><b class="hl">' + esc(p.spec.name) + '</b><span class="cap">' + dateTimeText(p.at) +
        '</span></span><span class="cap">' + range(p.spec.startMin, p.spec.endMin) + (p.spec.classId ? " · " + esc(p.spec.className) : "") +
        '</span><span class="btns"><button type="button" class="xs" data-act="attend"' + data + '>已上課</button>' +
        '<button type="button" class="bordered xs" data-act="leave"' + data + '>請假</button>' +
        '<button type="button" class="bordered xs" data-act="cancel"' + data + ">老師取消</button>" +
        (student(p.spec.studentId).isTrial ? "" : '<button type="button" class="bordered xs" data-act="noShow"' + data + ">缺席</button>") +
        "</span></div>";
    }).join(""), "外聘老師不裝 App,上完課傳訊息或口頭回報,再到這裡補登。沒有這份清單,漏登的那幾堂會安靜地不見——月底對帳才發現。")
      : unavailable("check", "沒有待確認的課", "過去 14 天排的課都已經處理過了") });
  }

  // ---- 長按選單與確認對話框 ----
  /** 只有一個「好」的訊息 */
  function openNotice(title, msg, act, data) { openActions(title, msg, [], { act: act || "close", data: data || "" }); }
  function askFee(pid) {
    var p = R.byId(S.packages, pid);
    openActions("確認收到 " + money(p.paid) + "?", student(p.studentId).name + "的" + p.itemName + "。確認後才算進收款,也會開出收據。",
      [{ label: "今天收到", act: "feeGot", data: ' data-pkg="' + pid + '"' }]);
  }
  function openActions(title, msg, items, ok) {
    $("sheetHost").innerHTML = '<div class="sheet-back"' + (ok && ok.act !== "close" ? "" : ' data-backdrop="1"') + '><div class="action-sheet" role="dialog" aria-label="' + esc(title) + '">' +
      '<div class="as-group">' + (title ? '<div class="as-title"><b>' + esc(title) + "</b>" + (msg ? "<span>" + esc(msg) + "</span>" : "") + "</div>" : "") +
      items.map(function (it) {
        return '<button type="button" class="as-btn' + (it.red ? " red" : "") + '" data-act="' + it.act + '"' + (it.data || "") + ">" + esc(it.label) + "</button>";
      }).join("") + '</div><button type="button" class="as-btn as-cancel" data-act="' + (ok ? ok.act + '"' + ok.data : 'close"') + ">" + (ok ? "好" : "取消") + "</button></div></div>";
  }
  function openLessonMenu(row) {
    var f = findSpec(row.getAttribute("data-day"), row.getAttribute("data-slot"), row.getAttribute("data-sid"));
    if (!f) return;
    var data = ' data-day="' + row.getAttribute("data-day") + '" data-slot="' + row.getAttribute("data-slot") + '" data-sid="' + row.getAttribute("data-sid") + '"';
    var rec = R.recordAt(S, f.spec.studentId, f.at), items = [];
    var fee = onFee(student(f.spec.studentId));
    if (rec && rec.status === "rescheduled") {
      // 已經調走的課:只能整個取消調課,回到原本的時間
      items.push({ label: rec.classId ? "取消整班調課(回到原本時間)" : "取消調課(回到原本時間)", act: "cancelMove",
        data: ' data-sess="' + rec.id + '"' });
      return openActions(f.spec.name + " · " + range(f.spec.startMin, f.spec.endMin), movedText(rec), items);
    }
    if (!rec || rec.status === "planned" || rec.noShow) {
      items.push({ label: fee ? "學生請假(可以補課)" : "學生請假(不扣堂)", act: "leave", data: data },
                 { label: fee ? "老師取消(可以補課)" : "老師取消(不扣堂)", act: "cancel", data: data });
    }
    // 缺席:帳上等同上課(扣堂)。體驗課不收費,沒有這一項;未來的課還沒發生,也沒有
    if ((!rec || rec.status === "planned") && !student(f.spec.studentId).isTrial && R.sod(f.day) <= T) {
      items.push({ label: fee ? "學生缺席(不補課)" : "學生缺席(扣堂)", act: "noShow", data: data });
    }
    if (rec && (rec.status === "leave" || rec.status === "teacherCancel") && !f.spec.extraId) {
      // 預設排在隔天、同一時間:同一天同一時間就是請假的那一堂,一打開就會撞課
      var next = R.addDays(R.sod(f.day) > T ? R.sod(f.day) : T, 1);
      items.push({ label: "安排補課…", act: "extra", data: ' data-sid="' + f.spec.studentId + '" data-day="' + iso(next) +
        '" data-start="' + f.spec.start + '" data-min="' + (f.spec.endMin - f.spec.startMin) + '" data-cls="' + (f.spec.classId || "") + '"' });
    }
    // 整班調課:團班的一堂全班一起移
    if (!f.spec.extraId && f.spec.classId && !(rec && rec.status === "attended")) {
      var cnx = R.addDays(R.sod(f.day) > T ? R.sod(f.day) : T, 1);
      items.push({ label: "整班調課…", act: "moveClass", data: ' data-cid="' + f.spec.classId + '" data-day="' + iso(cnx) +
        '" data-start="' + f.spec.start + '" data-min="' + (f.spec.endMin - f.spec.startMin) + '" data-from="' + iso(f.day) + '"' });
    }
    // 調課:每週時段上的個別課,還沒上
    if (!f.spec.extraId && !f.spec.classId && !(rec && rec.status === "attended")) {
      var nx = R.addDays(R.sod(f.day) > T ? R.sod(f.day) : T, 1);
      items.push({ label: "調課…", act: "move", data: ' data-sid="' + f.spec.studentId + '" data-day="' + iso(nx) +
        '" data-start="' + f.spec.start + '" data-min="' + (f.spec.endMin - f.spec.startMin) + '" data-from="' + iso(f.day) +
        '" data-teacher="' + (f.spec.teacherId || "") + '" data-item="' + (f.spec.teacherItemId || "") + '" data-slot="' + f.spec.slotId + '"' });
    }
    if (f.spec.extraId && rec && rec.status !== "attended") {
      items.push(rec.linkId ? { label: "取消調課(回到原本時間)", act: "cancelMove", data: ' data-sess="' + rec.id + '"' }
        : { label: "刪除這堂臨時課", act: "cancelExtra", red: true, data: ' data-sess="' + rec.id + '"' });
    }
    openActions(f.spec.name + " · " + range(f.spec.startMin, f.spec.endMin), "", items);
  }

  // ---- 補課與加課(ExtraLessonSheet) ----
  function openExtra(d) {
    var studs = active(), mine = d.studentId ? classesOf(d.studentId) : S.classes.filter(function (c) { return !c.archivedAt; });
    var trial = d.studentId && student(d.studentId).isTrial;
    formSheet("extra", d.kind === "regular" ? "加一堂課" : "安排補課",
      group("", picker("sid", "學生", [["", "請選擇"]].concat(studs.map(function (x) { return [x.id, x.name]; })), d.studentId || "") +
        (trial ? lc("類型", "體驗課") : segField("kind", [["makeup", "補課"], ["regular", "加課"]], d.kind || "makeup")),
        trial ? "體驗中的學生上的是體驗課:不扣堂,以體驗價算收入。" : d.studentId && onFee(student(d.studentId)) ? "排好補課就用掉一次補課額度,先用最快到期的。"
          : "{{IF ios-1.10.0|android-1.10.0}}補課與加課都跟平常上課一樣,算一堂。分開記{{ELSE}}補課與加課都會扣一堂。分開記{{END}},對帳頁才看得出這個月補了幾堂。") +
      group("", dateField("date", "日期", iso(d.day || T)) + timeField("start", "開始時間", d.start) +
        picker("min", "單堂時長", durOpts(), d.minutes || 60)) +
      (mine.length ? group("", picker("cls", "算在", [["", "個別課"]].concat(mine.map(function (c) { return [c.id, c.name]; })), d.classId || ""),
        "{{IF ios-1.10.0|android-1.10.0}}算在班上:費用跟平常的團班課一樣,由班上的老師授課。{{ELSE}}算在班上:用班級單價、扣這個班的堂數包、由班上的老師授課。{{END}}") : "") +
      when("cls=", group("", picker("teacher", "授課老師", teacherOpts(), "me") + itemPickers("teacher", "", null, null))) +
      studs.map(function (x) { return when("sid=" + x.id, suggestGroup(x.id, null, d.minutes || 60, d.day || T)); }).join(""));
  }
  /** 推薦時間(三個空檔,點一下填進日期與時間)。規則在 R.suggest */
  function suggestGroup(sid, teacherId, minutes, from, cls) {
    var ids = cls ? cls.members.filter(function (m) { return !m.leftAt; }).map(function (m) { return m.studentId; }) : [sid];
    var list = R.suggest(S, ids, teacherId, minutes, from, NOW, cls ? cls.id : null);
    if (!list.length) return "";
    return group('<span class="warn-h">' + icon("calplus") + "推薦時間</span>", list.map(function (at) {
      var rel = R.sod(at).getTime() === T.getTime() ? "今天" : R.sod(at).getTime() === R.addDays(T, 1).getTime() ? "明天" : WEEK[at.getDay()];
      return rowBtn((at.getMonth() + 1) + "月" + at.getDate() + "日(" + rel + ") " + hm(at), "", "pickSuggest",
        ' data-date="' + iso(at) + '" data-start="' + hm(at) + '"');
    }).join(""), cls ? "避開全班每一位與班上老師當天的其他課,優先挑這個班平常的時間。點一下就填好,也可以自己改。"
      : "避開" + esc(student(sid).name) + "與授課老師當天的其他課,優先挑他平常上課的時間。點一下就填好,也可以自己改。");
  }
  /** 調課:只移這一堂,每週時段不變(ExtraLessonSheet 的調課模式) */
  function openMove(d) {
    var st = student(d.studentId);
    formSheet("move", "調課",
      '<input type="hidden" name="sid" value="' + d.studentId + '"><input type="hidden" name="from" value="' + d.from +
        '"><input type="hidden" name="fromStart" value="' + d.start + '"><input type="hidden" name="slot" value="' + d.slotId + '">' +
      group("", lc("學生", esc(st.name)) + lc("原本", dateText(d.fromDay) + " " + d.start),
        "只移這一堂,每週時段不變。{{IF ios-1.10.0|android-1.10.0}}原本那一堂不算上課,也不算請假;新的時間照常簽到。{{ELSE}}原本那一堂不扣堂、不算請假;新的時間照常簽到扣堂。{{END}}") +
      group("", dateField("date", "改到", iso(d.day)) + timeField("start", "開始時間", d.start) +
        picker("min", "單堂時長", durOpts(), d.minutes || 60)) +
      group("", picker("teacher", "授課老師", teacherOpts(), d.teacherId || "me") +
        itemPickers("teacher", "", d.teacherId || null, d.teacherItemId || null)) +
      suggestGroup(d.studentId, d.teacherId || null, d.minutes || 60, d.day));
  }
  /** 整班調課(ExtraLessonSheet 的整班模式) */
  function openMoveClass(d) {
    var c = klass(d.cid), n = c.members.filter(function (m) { return R.isMember(m, d.fromDay); }).length;
    formSheet("moveClass", "整班調課",
      '<input type="hidden" name="cid" value="' + d.cid + '"><input type="hidden" name="from" value="' + d.from +
        '"><input type="hidden" name="fromStart" value="' + d.start + '">' +
      group("", lc("團班", esc(c.name)) + lc("成員", n + " 位") + lc("原本", dateText(d.fromDay) + " " + d.start),
        "全班一起移到新的時間,每週時段不變。{{IF ios-1.10.0|android-1.10.0}}原本那一堂不算上課,也不算請假;新的那一堂跟平常的團班課一樣算,老師也不變。{{ELSE}}原本那一堂不扣堂、不算請假;新的時間照常算在班上:班級單價、扣班的堂數包、由班上的老師上。{{END}}") +
      group("", dateField("date", "改到", iso(d.day)) + timeField("start", "開始時間", d.start) +
        picker("min", "單堂時長", durOpts(), d.minutes || 60)) +
      suggestGroup(null, c.teacherId || null, d.minutes || 60, d.day, c));
  }
  /** 學生目前在上的班 */
  function classesOf(sid) {
    return S.classes.filter(function (c) {
      return !c.archivedAt && c.members.some(function (m) { return m.studentId === sid && !m.leftAt; });
    });
  }
  function nextWholeHour() { return R.fromMin(Math.min(new Date().getHours() + 1, 22) * 60); }

  // ---- 報表摘要(ReportSummarySheet)與匯出 ----
  function csv() {
    var rows = [["日期", "時間", "學生", "班級", "狀態", "認列", "授課老師", "應付外聘"]];
    S.sessions.slice().sort(function (a, b) { return a.at - b.at; }).forEach(function (s) {
      var st = student(s.studentId), c = s.classId ? klass(s.classId) : null, t = s.teacherId ? teacher(s.teacherId) : null;
      var status = s.status === "attended" ? (s.noShow ? "缺席(扣堂)" : s.kind === "trial" ? "試上" : s.kind === "makeup" ? "補課" : "已上課")
        : s.status === "planned" ? "未上" : s.status === "rescheduled" ? "調課(改到別天)" : s.status === "leave" ? "請假" : "老師取消";
      rows.push([iso(s.at), hm(s.at), st.name, c ? c.name : (s.classId ? "(已刪除的團班)" : ""), status, s.price, t ? t.name : "我", s.payout]);
    });
    return rows.map(function (r) { return r.map(function (x) {
      var v = String(x); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(","); }).join("\r\n");
  }
  function openSummary() {
    var m = R.monthSummary(S, NOW), r = R.reportSummary(S, NOW), label = NOW.getFullYear() + "年" + (NOW.getMonth() + 1) + "月";
    var h = group("本月(" + label + ")", lc("收款", money(m.collected), { note: "這個月收到的錢" }) +
      lc("認列收入", money(m.recognized), { note: "這個月上掉的課,加上這個月的月費" }) + lc("上課堂數", m.attended + " 堂"));
    h += group("目前狀況", lc("在籍學生", r.activeStudents + " 位") + lc("尚未上堂數", r.spendable + " 堂") +
      (r.owed ? lc("欠堂", r.owed + " 堂", { cls: "red" }) : "") + lc("累計收款", money(r.totalCollected)) +
      lc("預收未消耗", money(r.liability), { note: "已收錢但課還沒上,這是負債" }));
    if (r.expiringSoonLessons || r.renewalAlerts) {
      h += group("要處理", (r.expiringSoonLessons ? lc("30 天內到期", r.expiringSoonLessons + " 堂 · " + money(r.expiringSoonAmount),
        { cls: "red", note: "這些課沒上完就會作廢,建議主動通知家長" }) : "") +
        (r.renewalAlerts ? lc("需提醒續費", r.renewalAlerts + " 位", { cls: "red" }) : ""));
    }
    if (r.forfeitedLessons) h += group("", lc("已作廢", money(r.forfeitedAmount), { note: r.forfeitedLessons + " 堂因包過期而作廢" }));
    h += '<textarea class="csv" id="csvText" readonly rows="5" aria-label="CSV 內容">' + esc(csv()) + "</textarea>" +
      primaryBtn("下載報表(CSV)", "download") + fullBtn("複製 CSV", "book", "copyCsv") +
      '<p class="grp-f">iOS 版匯出的是 Excel,八張工作表(含外聘老師結算)。網頁版先給 CSV,Excel 也打得開。</p>';
    openSheet({ title: "報表", right: DONE, body: h });
  }

  // =====================================================================
  // 表單(全部是 sheet:左上取消、右上儲存)
  // =====================================================================
  function frow(inner) { return '<div class="row frow">' + inner + "</div>"; }
  function textField(name, ph, value, attrs) {
    return frow('<input name="' + name + '" placeholder="' + esc(ph) + '" aria-label="' + esc(ph) + '" value="' +
      esc(value === undefined ? "" : value) + '"' + (attrs || "") + ">");
  }
  function areaField(name, ph, value) {
    return frow('<textarea name="' + name + '" rows="2" placeholder="' + esc(ph) + '" aria-label="' + esc(ph) + '">' + esc(value || "") + "</textarea>");
  }
  function stepText(prefix, n, suffix) {
    return (prefix || "") + (prefix === "NT$" ? Number(n).toLocaleString("en-US") : n) + (suffix || "");
  }
  /** Stepper(NumberRow):iOS 的「− ＋」。 */
  function stepper(name, label, value, min, max, step, prefix, suffix) {
    return '<div class="row frow stepper" data-stepper="1" data-min="' + min + '" data-max="' + max + '" data-step="' + (step || 1) +
      '" data-prefix="' + esc(prefix || "") + '" data-suffix="' + esc(suffix || "") + '"><span class="k">' + label +
      '</span><b class="sv">' + esc(stepText(prefix, value, suffix)) + '</b><input type="hidden" name="' + name + '" value="' + value + '">' +
      '<span class="steps"><button type="button" data-act="step" data-d="-1" aria-label="' + esc(label) + '減少">−</button>' +
      '<button type="button" data-act="step" data-d="1" aria-label="' + esc(label) + '增加">＋</button></span></div>';
  }
  function toggle(name, label, on) {
    return '<label class="row frow tog"><span>' + label + '</span><input type="checkbox" role="switch" name="' + name + '"' + (on ? " checked" : "") + "></label>";
  }
  function picker(name, label, opts, value) {
    return '<label class="row frow pick"><span>' + label + '</span><select name="' + name + '">' + opts.map(function (o) {
      return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(value) ? " selected" : "") + ">" + esc(o[1]) + "</option>";
    }).join("") + "</select></label>";
  }
  function dateField(name, label, value) { return '<label class="row frow pick"><span>' + label + '</span><input type="date" name="' + name + '" value="' + value + '"></label>'; }
  function timeField(name, label, value) { return '<label class="row frow pick"><span>' + label + '</span><input type="time" name="' + name + '" value="' + value + '"></label>'; }
  function segField(name, opts, value) {
    return '<div class="row frow">' + seg(opts, value, "radio", ' data-name="' + name + '"') + '<input type="hidden" name="' + name + '" value="' + value + '"></div>';
  }
  /** 依其他欄位顯示 / 隱藏:data-when="欄位" 或 data-when="欄位=值"。 */
  function when(cond, inner) { return '<div data-when="' + cond + '">' + inner + "</div>"; }
  function updateWhen(form) {
    if (!form) return;
    Array.prototype.forEach.call(form.querySelectorAll("[data-when]"), function (el) {
      var c = el.getAttribute("data-when").split("="), f = form.elements[c[0]];
      if (!f) return;
      var v = f.type === "checkbox" ? f.checked : f.value;
      el.hidden = c.length > 1 ? String(v) !== c[1] : !v;
    });
    var per = form.querySelector("[data-per]");
    if (per && form.elements.total && form.elements.paid) {
      var t = +form.elements.total.value, p = +form.elements.paid.value;
      per.textContent = money(t > 0 ? Math.floor(p / t) : 0);
    }
  }
  function formSheet(id, title, body, saveLabel, left) {
    openSheet({ title: title, left: left || CANCEL, right: { label: saveLabel || "儲存", submit: true, form: id, bold: true },
      body: '<form id="' + id + '" data-form="' + id + '" novalidate>' + body + "</form>" });
  }
  function weekdayOpts() { return WEEK.map(function (w, i) { return [i, w]; }); }
  function durOpts() { return [[30, "30 分鐘"], [45, "45 分鐘"], [60, "60 分鐘"], [90, "90 分鐘"], [120, "120 分鐘"]]; }
  function teacherOpts() { return S.teachers.map(function (t) { return [t.id, t.isSelf ? "我自己" : t.name]; }); }
  function slotEditor(prefix, sl, withTeacher) {
    return picker(prefix + "dow", "每週", weekdayOpts(), sl.dow) + timeField(prefix + "start", "開始時間", sl.start) +
      picker(prefix + "min", "單堂時長", durOpts(), sl.minutes) + (withTeacher ? slotTeacher(prefix, sl) : "");
  }
  /** 個別時段的授課老師(SlotTeacherPicker)。還沒有外聘老師時不顯示;團班的老師在班上設定 */
  function slotTeacher(prefix, sl) {
    var hired = S.teachers.filter(function (t) { return !t.isSelf && (!t.archivedAt || t.id === sl.teacherId); });
    if (!hired.length) return "";
    return picker(prefix + "teacher", "授課老師", [["me", "我自己"]].concat(hired.map(function (t) { return [t.id, t.name]; })),
      sl.teacherId || "me") + itemPickers(prefix + "teacher", prefix, sl.teacherId, sl.teacherItemId);
  }
  function teacherOf(v) { return v && v !== "me" ? v : null; }
  /** 授課項目選單(TeacherItemPicker):每位有項目的老師各一份,只在選了那位老師時顯示 */
  function itemPickers(teacherField, prefix, teacherId, itemId) {
    return S.teachers.filter(function (t) { return !t.isSelf && t.items && t.items.length; }).map(function (t) {
      return when(teacherField + "=" + t.id, picker(prefix + "item_" + t.id, "授課項目",
        [["", "不指定(" + R.rateText(t) + ")"]].concat(t.items.map(function (it) { return [it.id, it.name + "・" + R.rateText(it)]; })),
        t.id === teacherId ? (itemId || "") : ""));
    }).join("");
  }
  /** 讀回選的項目(選了哪位老師,就讀那位老師的那一份) */
  function itemOfForm(v, teacherField, prefix) {
    var t = teacherOf(v[teacherField]);
    return t ? (v[prefix + "item_" + t] || null) : null;
  }
  function guardianEditor(st) {
    return textField("guardian", "稱謂(例：媽媽)", st.guardianTitle) + textField("phone", "電話", st.phone, ' inputmode="tel"') +
      areaField("note", "備註", st.note);
  }
  function paymentEditor(p) {
    return segField("method", [["cash", "現金"], ["transfer", "轉帳"]], p.method) +
      when("method=transfer", '<div class="row frow"><span class="k">轉帳後五碼</span><input class="right" name="last5" placeholder="末五碼" aria-label="轉帳後五碼" maxlength="5" inputmode="numeric" value="' +
        esc(p.last5) + '"></div>') +
      dateField("received", "實際收費日期", iso(p.receivedAt)) + toggle("hasDeclared", "家長回報繳費日期", !!p.declaredPaidAt) +
      when("hasDeclared", dateField("declared", "繳費日期", iso(p.declaredPaidAt || T)));
  }

  var FORMS = {
    addStudent: function () {
      formSheet("addStudent", "新增學生",
        group("基本資料", textField("name", "姓名", "", ' maxlength="12"') + textField("subject", "科目(例：英文、數學)", "") +
          stepper("price", "單堂價格", 800, 100, 5000, 50, "NT$")) +
        group("", toggle("trial", "體驗中", false) + when("trial", stepper("trialPrice", "體驗價", 400, 0, 5000, 50, "NT$")),
          "體驗課以體驗價計費且不扣堂數包。預設為單堂價的 " + TRIAL_PCT + "%,可自訂。") +
        group("常用聯絡人", guardianEditor({ guardianTitle: "", phone: "", note: "" })) +
        group("學生狀況", areaField("statusNote", "程度、進度、要注意的地方", "")) +
        group("每週時段", slotEditor("", { dow: 1, start: "18:00", minutes: 60 }, true),
          "外聘老師上的課,簽到時依他的拆帳方式算出應付,列在對帳頁。"));
    },
    editStudent: function (sid) {
      var st = student(sid), slots = S.slots.filter(function (s) { return s.studentId === sid; });
      formSheet("editStudent", "編輯學生",
        '<input type="hidden" name="sid" value="' + sid + '">' +
        group("基本資料", textField("name", "姓名", st.name, ' maxlength="12"') + textField("subject", "科目", st.subject) +
          stepper("price", "單堂價格", st.price, 100, 5000, 50, "NT$"),
          "改價格只影響之後扣的堂。已上過的課保留當時的價格,過去月份的對帳金額不會變動。") +
        group("學生狀況", areaField("statusNote", "程度、進度、要注意的地方", st.statusNote)) +
        group("常用聯絡人", guardianEditor(st)) +
        slots.map(function (sl, i) {
          return group("時段 " + (i + 1), slotEditor("s" + i, sl, true) + toggle("s" + i + "del", "刪除這個時段", false));
        }).join("") +
        group("", toggle("addSlot", "新增時段", slots.length === 0) + when("addSlot", slotEditor("n", { dow: 1, start: "18:00", minutes: 60 }, true)),
          "沒有時段的學生不會出現在「今日」頁,但上課紀錄與堂數包都會保留。"));
    },
    addPackage: function (sid) { packageForm(sid, "tuition"); },
    addMaterial: function (sid) { packageForm(sid, "material"); },
    editPackage: function (pid) {
      var p = R.byId(S.packages, pid), used = R.usedLessons(S, p);
      var six = new Date(T); six.setMonth(six.getMonth() + 6);
      var body = '<input type="hidden" name="pid" value="' + pid + '">';
      if (p.feeKind === "material") {
        body += group("教材", textField("item", "品名(例：小奏鳴曲集)", p.itemName) + stepper("paid", "費用", p.paid, 0, 200000, 100, "NT$"));
      } else {
        body += group("學費", stepper("total", "堂數", p.total, Math.max(1, used), 200, 1, "", " 堂") +
          (used ? '<div class="row cap">已上 ' + used + " 堂,不能改到少於 " + Math.max(1, used) + " 堂</div>" : "") +
          stepper("paid", "金額", p.paid, 0, 200000, 500, "NT$") +
          '<div class="row lc dim"><span class="k">換算單堂</span><span class="v" data-per="1"></span></div>' +
          toggle("hasExpiry", "有效期", !!p.expires) + when("hasExpiry", dateField("expires", "到期日", iso(p.expires || six))));
        body += group("", lc("購買日", dateText(p.purchasedAt)) + lc("目前剩餘", R.remaining(S, p) + " 堂"));
        body += p.refundedAt
          ? group("", lc("退費日", dateText(p.refundedAt)) + lc("退還金額", money(p.refundedAmount)) +
              rowBtn("取消退費", "undo", "unrefund", ' data-pkg="' + pid + '"'), "這個包的剩餘堂數不可用。上課紀錄與已認列的收入不受影響。")
          : group("", rowBtn("退費", "undo", "form", ' data-v="refund" data-arg="' + pid + '"', "red"),
              "退還未上完的堂數。金額可自訂——扣手續費或折讓都直接填實際退還的數字。");
      }
      formSheet("editPackage", p.feeKind === "material" ? "編輯教材費" : "編輯堂數包", body);
    },
    refund: function (pid) {
      var p = R.byId(S.packages, pid), rem = R.remaining(S, p), sug = p.paid - R.consumedAmount(S, p);
      formSheet("refund", "退費", '<input type="hidden" name="pid" value="' + pid + '">' +
        group("", stepper("amount", "退還金額", sug, 0, p.paid, 100, "NT$"),
          "未上完 " + rem + " 堂,未消耗金額 " + money(sug) + "。實際退多少由你決定——扣手續費或折讓都直接填實際退還的數字。") +
        group("", toggle("endTeaching", "一併結束上課", false), "把學生移到「教過的學生」。資料保留,之後可恢復。") +
        group("", lc("累計收款", "不變") + lc("已認列收入", "不變") + lc("預收未消耗", "減少"),
          "錢確實收過,已教的課也確實賺到;退費只結清還沒教的部分。"),
        "確認退費", { label: "取消", act: "form", data: ' data-v="editPackage" data-arg="' + pid + '"' });
    },
    addClass: function () {
      formSheet("addClass", "新增團班",
        group("班級資料", textField("name", "班名(例：週三國中英文班)", "", ' maxlength="16"') + textField("subject", "科目(例：英文、數學)", "") +
          stepper("price", "單堂價格", 600, 100, 5000, 50, "NT$"), "價格跟著班走:這一班每位學生每堂都用這個價。") +
        group("每週時段", slotEditor("", { dow: T.getDay(), start: "18:00", minutes: 60 })) +
        group("", picker("teacher", "授課老師", teacherOpts(), "me") + itemPickers("teacher", "", null, null),
          "指定外聘老師後,這個班的每一堂都會依他的拆帳方式算出應付,並在對帳頁列出。"));
    },
    editClass: function (cid) {
      var c = klass(cid), slots = classSlots(cid);
      formSheet("editClass", "編輯團班", '<input type="hidden" name="cid" value="' + cid + '">' +
        group("班級資料", textField("name", "班名", c.name, ' maxlength="16"') + textField("subject", "科目", c.subject) +
          stepper("price", "單堂價格", c.price, 100, 5000, 50, "NT$"), "改價只影響之後的課。已上掉的課記的是當時的單價,不會被改寫。") +
        group("", picker("teacher", "授課老師", teacherOpts(), c.teacherId || "me") +
          itemPickers("teacher", "", c.teacherId, c.teacherItemId),
          "指定外聘老師後,這個班的每一堂都會依他的拆帳方式算出應付,並在對帳頁列出。改費率只影響之後的課。") +
        slots.map(function (sl, i) {
          return group("時段 " + (i + 1), slotEditor("s" + i, sl) + toggle("s" + i + "del", "刪除這個時段", false));
        }).join("") +
        group("", toggle("addSlot", "新增時段", slots.length === 0) + when("addSlot", slotEditor("n", { dow: 0, start: "18:00", minutes: 60 })),
          "改時段只影響之後的課。已上掉的課記在學生身上,不會因為刪掉時段而消失。"));
    },
    addMember: function (cid) {
      var c = klass(cid), cand = active().filter(function (st) { return !c.members.some(function (m) { return m.studentId === st.id && !m.leftAt; }); });
      if (!cand.length) {
        return openSheet({ title: "加入學生", left: CANCEL, body: unavailable("person3", "沒有可加入的學生", "名冊上的學生都已經在這個班裡了") });
      }
      // 同 App 1.0.1:可以一次勾選好幾位
      formSheet("addMember", "加入學生", '<input type="hidden" name="cid" value="' + esc(cid) + '">' +
        group("", cand.map(function (st) { return toggle("m_" + st.id, esc(st.name), false); }).join(""),
          "可以一次勾選好幾位,再按右上角的「加入」。"), "加入");
    },
    addTeacher: function () {
      var itemGroup = function (n) {
        return group("授課項目 " + n, textField("i" + n + "name", "項目名稱(例：英文、數學)", "", ' maxlength="10"') +
          segField("i" + n + "mode", [["hourly", "鐘點費"], ["share", "比例"]], "hourly") +
          when("i" + n + "mode=hourly", stepper("i" + n + "hourly", "鐘點費", 600, 0, 5000, 50, "NT$", " / 堂")) +
          when("i" + n + "mode=share", stepper("i" + n + "share", "比例", 50, 0, 100, 5, "", "%")));
      };
      formSheet("addTeacher", "新增老師",
        group("", textField("name", "姓名(例：陳老師)", "", ' maxlength="10"')) +
        group("預設拆帳(沒指定項目的課)", segField("mode", [["hourly", "鐘點費"], ["share", "比例"]], "hourly") +
          when("mode=hourly", stepper("hourly", "鐘點費", 600, 0, 5000, 50, "NT$", " / 堂")) +
          when("mode=share", stepper("share", "比例", 50, 0, 100, 5, "", "%")),
          "外聘老師是成年人,姓名留在老師手機即可——不做帳號、不做第二個使用者。") +
        itemGroup(1) + itemGroup(2) + itemGroup(3) +
        '<p class="foot">同一位老師教不同科目、談不同費用時填(例:英文鐘點 600、數學鐘點 400),沒填名字的項目不會存。排課時選他上哪一項,應付就照那一項算。App 版可以加更多項。</p>');
    }
  };

  /** o.title、o.plan:從「收到學費」進來的,堂數、金額和班級先帶好 */
  function packageForm(sid, kind, o) {
    var mat = kind === "material", joined = myClasses(sid), plan = (o && o.plan) || { lessons: 10, amount: 8000, classId: null };
    var title = (o && o.title) || (mat ? "新增教材費" : "新增堂數包");
    var six = new Date(T); six.setMonth(six.getMonth() + 6);
    var body = '<input type="hidden" name="sid" value="' + sid + '"><input type="hidden" name="kind" value="' + kind + '"><input type="hidden" name="title" value="' + title + '">';
    body += mat
      ? group("教材", textField("item", "品名(例：小奏鳴曲集)", "", ' maxlength="20"') + stepper("paid", "費用", 300, 0, 200000, 100, "NT$"))
      : group("學費", stepper("total", "堂數", plan.lessons, 1, 200, 1, "", " 堂") + stepper("paid", "金額", plan.amount, 0, 200000, 500, "NT$") +
          '<div class="row lc dim"><span class="k">換算單堂</span><span class="v" data-per="1"></span></div>' +
          toggle("hasExpiry", "有效期", false) + when("hasExpiry", dateField("expires", "到期日", iso(six))));
    if (!mat && joined.length) {
      body += group("", picker("classId", "用於", [["", "個別課(通用)"]].concat(joined.map(function (c) { return [c.id, c.name]; })), plan.classId || ""),
        "綁定班級後,這個包只會被那個班的課扣掉。同時上個別課與團班時,不綁定的話團班課會扣到個別課的包。");
    }
    body += group("收款", paymentEditor({ method: "cash", last5: "", receivedAt: T, declaredPaidAt: null }),
      mat ? "教材費當月直接認列收入,不算預收——書給出去就結清了。" : "學費是預收:收款當下還沒賺到,上完課才逐堂認列。");
    formSheet("pkg", title, body);
  }

  function readForm(form) {
    var v = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name) return;
      v[el.name] = el.type === "checkbox" ? el.checked : (el.value || "").trim();
    });
    return v;
  }
  function num(x) { var n = Number(x); return isFinite(n) ? n : 0; }

  function submitForm(form) {
    var f = form.getAttribute("data-form"), v = readForm(form);
    if (f === "extra") {
      if (!v.sid) return toast("請選擇學生");
      var xd = fromIso(v.date) || T, xs = R.toMin(v.start || "18:00");
      xd.setHours(Math.floor(xs / 60), xs % 60, 0, 0);
      if (v.cls && !classesOf(v.sid).some(function (c) { return c.id === v.cls; })) return toast(student(v.sid).name + " 不在這個班");
      var r = R.scheduleExtra(S, { studentId: v.sid, at: xd, minutes: num(v.min) || 60, kind: v.kind || "makeup",
        classId: v.cls || null, teacherId: v.cls || v.teacher === "me" ? null : v.teacher,
        teacherItemId: v.cls ? null : itemOfForm(v, "teacher", "") });
      if (r.error) return toast(student(v.sid).name + "這個時間已經有一堂課了,請換個時間");
      closeSheet(); render();
      return toast("已排好 " + (xd.getMonth() + 1) + "月" + xd.getDate() + "日 " + hm(xd) + " 的" + extraLabel(r.session));
    }
    if (f === "move") {
      var md = fromIso(v.date) || T, ms = R.toMin(v.start || "18:00"), mf = fromIso(v.from), mfs = R.toMin(v.fromStart);
      md.setHours(Math.floor(ms / 60), ms % 60, 0, 0);
      mf.setHours(Math.floor(mfs / 60), mfs % 60, 0, 0);
      var mr = R.reschedule(S, { studentId: v.sid, from: mf, at: md, minutes: num(v.min) || 60, slotId: v.slot,
        teacherId: v.teacher === "me" ? null : v.teacher, teacherItemId: itemOfForm(v, "teacher", "") });
      if (mr.error) return toast(mr.error === "slotTaken" ? student(v.sid).name + "這個時間已經有一堂課了,請換個時間"
        : mr.error === "attendedCannotMove" ? "這一堂已經簽到了,要先撤銷簽到才能調課" : "這一堂已經調過了");
      closeSheet(); render();
      return toast("已調到 " + (md.getMonth() + 1) + "月" + md.getDate() + "日 " + hm(md));
    }
    if (f === "moveClass") {
      var cd = fromIso(v.date) || T, cs = R.toMin(v.start || "18:00"), cf = fromIso(v.from), cfs = R.toMin(v.fromStart);
      cd.setHours(Math.floor(cs / 60), cs % 60, 0, 0);
      cf.setHours(Math.floor(cfs / 60), cfs % 60, 0, 0);
      var cr = R.rescheduleClass(S, { classId: v.cid, from: cf, at: cd, minutes: num(v.min) || 60 });
      if (cr.error) return toast(cr.error === "memberBusy" ? cr.name + "這個時間已經有課了,整班沒辦法移過去"
        : cr.error === "memberAttended" ? cr.name + "這一堂已經簽到了,要先撤銷簽到" : "這一堂已經調過了");
      closeSheet(); render();
      return toast("全班已調到 " + (cd.getMonth() + 1) + "月" + cd.getDate() + "日 " + hm(cd));
    }
    if (f === "addMember") {
      var mc = klass(v.cid), picked = Object.keys(v).filter(function (k) { return k.indexOf("m_") === 0 && v[k]; });
      if (!picked.length) return toast("請勾選要加入的學生");
      picked.forEach(function (k) { mc.members.push({ studentId: k.slice(2), joinedAt: T, leftAt: null }); });
      closeSheet(); render();
      return toast("已加入 " + picked.length + " 位");
    }
    if (f === "addStudent") {
      if (!v.name) return toast("請輸入姓名");
      var id = R.newId("st");
      S.students.push({ id: id, name: v.name, subject: v.subject || "", price: num(v.price), guardianTitle: v.guardian,
        phone: v.phone, note: v.note, statusNote: v.statusNote, isTrial: !!v.trial, trialPrice: num(v.trialPrice), archivedAt: null });
      S.slots.push({ id: R.newId("sl"), dow: num(v.dow), start: v.start || "18:00", minutes: num(v.min) || 60,
        studentId: id, classId: null, teacherId: teacherOf(v.teacher), teacherItemId: itemOfForm(v, "teacher", "") });
      closeSheet(); ui.stack.students = [{ v: "students" }, { v: "student", arg: id }]; ui.tab = "students"; render(true);
      toast("已新增 " + v.name);
    } else if (f === "editStudent") {
      var st = student(v.sid);
      if (!v.name) return toast("請輸入姓名");
      st.name = v.name; st.subject = v.subject; st.price = num(v.price); st.statusNote = v.statusNote;
      st.guardianTitle = v.guardian; st.phone = v.phone; st.note = v.note;
      S.slots.filter(function (s) { return s.studentId === v.sid; }).forEach(function (sl, i) {
        if (v["s" + i + "del"]) { S.slots = S.slots.filter(function (x) { return x !== sl; }); return; }
        sl.dow = num(v["s" + i + "dow"]); sl.start = v["s" + i + "start"] || sl.start; sl.minutes = num(v["s" + i + "min"]) || sl.minutes;
        if (v["s" + i + "teacher"] !== undefined) {
          sl.teacherId = teacherOf(v["s" + i + "teacher"]);
          sl.teacherItemId = itemOfForm(v, "s" + i + "teacher", "s" + i);
        }
      });
      if (v.addSlot) S.slots.push({ id: R.newId("sl"), dow: num(v.ndow), start: v.nstart || "18:00", minutes: num(v.nmin) || 60,
        studentId: v.sid, classId: null, teacherId: teacherOf(v.nteacher), teacherItemId: itemOfForm(v, "nteacher", "n") });
      closeSheet(); render(); toast("已儲存");
    } else if (f === "pkg") {
      var mat = v.kind === "material";
      if (mat && !v.item) return toast("請輸入品名");
      if (mat && !num(v.paid)) return toast("請輸入費用");
      var p = { id: R.newId("p"), studentId: v.sid, total: mat ? 0 : Math.max(1, num(v.total)), paid: num(v.paid),
        expires: !mat && v.hasExpiry && v.expires ? fromIso(v.expires) : null, purchasedAt: fromIso(v.received) || T,
        receivedAt: fromIso(v.received) || T, declaredPaidAt: v.hasDeclared ? fromIso(v.declared) : null,
        feeKind: mat ? "material" : "tuition", itemName: mat ? v.item : "", classId: v.classId || null,
        method: v.method || "cash", last5: v.method === "transfer" ? v.last5 : "", refundedAt: null, refundedAmount: 0,
        receiptSignature: null, receiptSigner: "" };
      S.packages.push(p);
      var ps = student(v.sid), had = mat || ps.fee ? 0 : R.settleWith(S, p, NOW);
      if (!mat) ps.renewal = null;
      render();
      // 之前多上的已經從這包扣掉:不說的話,會以為少了幾堂
      if (had) return openNotice(v.title, "之前多上的 " + had + " 堂，已經從這次買的堂數扣掉，現在剩 " + R.remaining(S, p) + " 堂。", "receipt", ' data-pkg="' + p.id + '"');
      openReceipt(p.id);   // 剛收錢就把收據給出來,不必再去翻
    } else if (f === "editPackage") {
      var ep = R.byId(S.packages, v.pid);
      if (ep.feeKind === "material") { ep.itemName = v.item; ep.paid = num(v.paid); }
      else {
        ep.total = Math.max(R.usedLessons(S, ep), num(v.total)); ep.paid = num(v.paid);
        ep.expires = v.hasExpiry && v.expires ? fromIso(v.expires) : null;
      }
      closeSheet(); render(); toast("已儲存");
    } else if (f === "refund") {
      var rp = R.byId(S.packages, v.pid);
      rp.refundedAt = T; rp.refundedAmount = num(v.amount);
      if (v.endTeaching) { student(rp.studentId).archivedAt = T; ui.stack.students = [{ v: "students" }]; }
      closeSheet(); render(true); toast("已退費 " + money(rp.refundedAmount) + (v.endTeaching ? ",並結束上課" : ""));
    } else if (f === "addClass" || f === "editClass") {
      if (!v.name) return toast("請輸入班名");
      var tid = v.teacher === "me" ? null : v.teacher;
      if (f === "addClass") {
        var cid = R.newId("c");
        S.classes.push({ id: cid, name: v.name, subject: v.subject, price: num(v.price), teacherId: tid,
          teacherItemId: itemOfForm(v, "teacher", ""), members: [] });
        S.slots.push({ id: R.newId("sl"), dow: num(v.dow), start: v.start || "18:00", minutes: num(v.min) || 60,
          studentId: null, classId: cid, teacherId: null });
        closeSheet(); ui.stack.students = [{ v: "students" }, { v: "classes" }, { v: "class", arg: cid }]; render(true);
        toast("已建立 " + v.name);
      } else {
        var c = klass(v.cid); c.name = v.name; c.subject = v.subject; c.price = num(v.price); c.teacherId = tid;
        c.teacherItemId = itemOfForm(v, "teacher", "");
        classSlots(v.cid).forEach(function (sl, i) {
          if (v["s" + i + "del"]) { S.slots = S.slots.filter(function (x) { return x !== sl; }); return; }
          sl.dow = num(v["s" + i + "dow"]); sl.start = v["s" + i + "start"] || sl.start; sl.minutes = num(v["s" + i + "min"]) || sl.minutes;
        });
        if (v.addSlot) S.slots.push({ id: R.newId("sl"), dow: num(v.ndow), start: v.nstart || "18:00", minutes: num(v.nmin) || 60,
          studentId: null, classId: v.cid, teacherId: null });
        closeSheet(); render(); toast("已儲存");
      }
    } else if (f === "addTeacher") {
      if (!v.name) return toast("請輸入姓名");
      var items = [1, 2, 3].filter(function (n) { return v["i" + n + "name"]; }).map(function (n) {
        return { id: R.newId("ti"), name: v["i" + n + "name"], mode: v["i" + n + "mode"] || "hourly",
          hourly: num(v["i" + n + "hourly"]), sharePct: num(v["i" + n + "share"]) };
      });
      S.teachers.push({ id: R.newId("t"), name: v.name, mode: v.mode, hourly: num(v.hourly), sharePct: num(v.share), items: items });
      closeSheet(); render(); toast("已新增 " + v.name);
    }
  }

  // =====================================================================
  // 互動
  // =====================================================================
  function doAttend(el, after) {
    var f = findSpec(el.getAttribute("data-day"), el.getAttribute("data-slot"), el.getAttribute("data-sid"));
    if (!f) return;
    var s = R.attend(S, f.spec, f.at);
    if (!s) return toast("這堂已經登記過了");
    did("attend");
    if (s.kind !== "trial" && !s.packageId) toast(student(s.studentId).name + " 沒有可用的堂數包,這堂記為欠堂");
    render();
    if (after === "pending") return openPending();
    // 一對一:點 = 扣堂 + 跳出分享卡。團課用「全部簽到」後再逐一開卡,免得連續彈出多張。
    if (!f.spec.classId) openCard(s.id);
  }
  /** 缺席:扣堂,但不跳回報卡 */
  function doNoShow(el, after) {
    var f = findSpec(el.getAttribute("data-day"), el.getAttribute("data-slot"), el.getAttribute("data-sid"));
    if (!f) return;
    var s = R.attend(S, f.spec, f.at, true);
    if (!s) return toast("這堂已經登記過了");
    render();
    if (after === "pending") openPending(); else closeSheet();
    if (onFee(student(s.studentId))) return toast("已記為缺席,月費照收,不補課");
    toast(s.packageId ? "已記為缺席,扣一堂" : "已記為缺席,沒有可用的堂數包,記為欠堂");
  }
  function doMark(el, status, after) {
    var f = findSpec(el.getAttribute("data-day"), el.getAttribute("data-slot"), el.getAttribute("data-sid"));
    if (!f) return;
    var st = student(f.spec.studentId), fee = onFee(st), had = fee ? R.makeups(S, st, NOW).count : 0;
    R.mark(S, f.spec, f.at, status);
    render();
    if (after === "pending") openPending(); else closeSheet();
    if (fee) {
      var mk = R.makeups(S, st, NOW), what = status === "leave" ? "已記為請假" : "已記為老師取消";
      return toast(mk.count > had ? what + ",可以補課 " + R.makeupText(mk)
        : what + "。這個月還是上得到 " + st.fee.lessons + " 堂,不用補");
    }
    toast(status === "leave" ? "已記為請假,不扣堂" : "已記為老師取消,不扣堂");
  }

  // ---- 滑動列(swipeActions)與長按(contextMenu) ----
  // 手勢結束後瀏覽器還會補一個 click;用旗標吞掉,不然放開手指會誤點到下面的東西。
  // 旗標在下一次按下時清掉,所以就算那個 click 沒有出現也不會卡住。
  var drag = null, lp = null, suppressClick = false;
  function closeSwipes(except) {
    Array.prototype.forEach.call(document.querySelectorAll(".sw-body"), function (b) {
      if (b !== except && b._open) { b.style.transform = ""; b._open = 0; }
    });
  }
  document.addEventListener("pointerdown", function (e) {
    suppressClick = false;
    var t = e.target.closest ? e.target : null;
    if (!t) return;
    var body = t.closest(".sw-body");
    if (!t.closest(".sw-act")) closeSwipes(body);
    if (body && body._open) {          // 點已經滑開的列 = 收回去,不觸發列本身
      body.style.transform = ""; body._open = 0; suppressClick = true; return;
    }
    if (body) drag = { body: body, x: e.clientX, y: e.clientY, dx: 0, active: false, id: e.pointerId };
    var ed = t.closest("[data-lpe]");
    if (ed) {
      lp = { x: e.clientX, y: e.clientY, t: setTimeout(function () {
        lp = null; suppressClick = true; FORMS.editStudent(ed.getAttribute("data-lpe"));
      }, 550) };
      return;
    }
    var row = t.closest("[data-lp]");
    if (row && !t.closest("button")) {
      lp = { x: e.clientX, y: e.clientY, t: setTimeout(function () {
        lp = null; suppressClick = true; openLessonMenu(row);
      }, 550) };
    }
  });
  document.addEventListener("pointermove", function (e) {
    if (lp && (Math.abs(e.clientX - lp.x) > 8 || Math.abs(e.clientY - lp.y) > 8)) { clearTimeout(lp.t); lp = null; }
    if (!drag || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.active) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) { drag.active = true; drag.body.style.transition = "none"; }
      else if (Math.abs(dy) > 8) { drag = null; return; }
      else return;
    }
    var sw = drag.body.parentNode, lead = sw.querySelector(".sw-act.lead"), trail = sw.querySelector(".sw-act.trail");
    var x = Math.max(trail ? -trail.offsetWidth : 0, Math.min(lead ? lead.offsetWidth : 0, dx));
    drag.body.style.transform = x ? "translateX(" + x + "px)" : "";
    drag.dx = x;
  });
  function endDrag() {
    if (lp) { clearTimeout(lp.t); lp = null; }
    if (!drag) return;
    var d = drag; drag = null;
    if (!d.active) return;
    d.body.style.transition = "";
    var sw = d.body.parentNode, lead = sw.querySelector(".sw-act.lead"), trail = sw.querySelector(".sw-act.trail"), snap = 0;
    if (d.dx > 0 && lead && d.dx > lead.offsetWidth / 2) snap = lead.offsetWidth;
    if (d.dx < 0 && trail && -d.dx > trail.offsetWidth / 2) snap = -trail.offsetWidth;
    d.body.style.transform = snap ? "translateX(" + snap + "px)" : "";
    d.body._open = snap;
    suppressClick = true;
  }
  document.addEventListener("pointerup", endDrag);
  document.addEventListener("pointercancel", endDrag);
  document.addEventListener("contextmenu", function (e) {
    var row = e.target.closest && e.target.closest("[data-lp]");
    if (row) { e.preventDefault(); if (lp) { clearTimeout(lp.t); lp = null; } suppressClick = true; openLessonMenu(row); }
    var ed = e.target.closest && e.target.closest("[data-lpe]");
    if (ed) { e.preventDefault(); if (lp) { clearTimeout(lp.t); lp = null; } suppressClick = true; FORMS.editStudent(ed.getAttribute("data-lpe")); }
  });

  document.addEventListener("click", function (e) {
    if (suppressClick) { suppressClick = false; e.preventDefault(); e.stopPropagation(); return; }
    var tab = e.target.closest && e.target.closest("#tabs button");
    if (tab) {
      var t = tab.getAttribute("data-tab");
      if (t === ui.tab) ui.stack[t] = ui.stack[t].slice(0, 1);   // 再點一次目前的分頁 → 回到最上層
      ui.tab = t; closeSheet(); render(true); return;
    }
    if (e.target.getAttribute && e.target.getAttribute("data-backdrop")) { closeSheet(); return; }
    var b = e.target.closest && e.target.closest("[data-act]");
    if (!b) return;
    var act = b.getAttribute("data-act"), arg = b.getAttribute("data-arg");
    if (b.closest(".sw-act")) closeSwipes(null);
    switch (act) {
      case "back": back(); break;
      case "more": openMore(); break;
      case "push": push(b.getAttribute("data-v"), arg); break;
      case "openStudent": ui.tab = "students"; ui.stack.students = [{ v: "students" }, { v: "student", arg: arg }]; render(true); break;
      case "mode": ui.mode = b.getAttribute("data-v"); render(true); break;
      case "calmove": ui.calMonth = new Date(ui.calMonth.getFullYear(), ui.calMonth.getMonth() + Number(b.getAttribute("data-v")), 1); render(); break;
      case "calday": ui.calDay = fromIso(b.getAttribute("data-day")); render(); break;
      case "attend": doAttend(b, b.getAttribute("data-from")); break;
      case "leave": doMark(b, "leave", b.getAttribute("data-from")); break;
      case "cancel": doMark(b, "teacherCancel", b.getAttribute("data-from")); break;
      case "noShow": doNoShow(b, b.getAttribute("data-from")); break;
      case "attendAll":
        var day = fromIso(b.getAttribute("data-day")), key = b.getAttribute("data-key"), n = 0;
        R.daySpecs(S, day).forEach(function (sp) { if (R.groupKey(sp) === key && R.attend(S, sp, R.atTime(day, sp.start))) n++; });
        render(); toast(n ? "已簽到 " + n + " 位" : "這一組都已經登記過了"); break;
      case "undo": R.undo(S, b.getAttribute("data-sess")); render(); toast("已撤銷"); break;
      case "extra":
        openExtra({ studentId: b.getAttribute("data-sid") || "", day: fromIso(b.getAttribute("data-day")) || T,
          start: b.getAttribute("data-start") || nextWholeHour(), minutes: num(b.getAttribute("data-min")) || 60,
          kind: "makeup", classId: b.getAttribute("data-cls") || "" });
        break;
      case "move":
        closeSheet();
        openMove({ studentId: b.getAttribute("data-sid"), day: fromIso(b.getAttribute("data-day")) || T,
          fromDay: fromIso(b.getAttribute("data-from")), from: b.getAttribute("data-from"),
          start: b.getAttribute("data-start"), minutes: num(b.getAttribute("data-min")) || 60,
          teacherId: b.getAttribute("data-teacher") || "", teacherItemId: b.getAttribute("data-item") || "",
          slotId: b.getAttribute("data-slot") });
        break;
      case "pickSuggest":
        var sf = b.closest("form");
        if (sf) {
          sf.elements.date.value = b.getAttribute("data-date"); sf.elements.start.value = b.getAttribute("data-start");
          Array.prototype.forEach.call(sf.querySelectorAll('[data-act="pickSuggest"]'), function (x) { x.classList.toggle("picked", x === b); });
        }
        break;
      case "moveClass":
        closeSheet();
        openMoveClass({ cid: b.getAttribute("data-cid"), day: fromIso(b.getAttribute("data-day")) || T,
          fromDay: fromIso(b.getAttribute("data-from")), from: b.getAttribute("data-from"),
          start: b.getAttribute("data-start"), minutes: num(b.getAttribute("data-min")) || 60 });
        break;
      case "cancelMove":
        closeSheet();
        if (R.cancelReschedule(S, b.getAttribute("data-sess"))) { render(); toast("已取消調課,回到原本的時間"); }
        else toast("新的那一堂已經上過了,要先到學生頁撤銷簽到");
        break;
      case "cancelExtra":
        closeSheet();
        if (R.cancelExtra(S, b.getAttribute("data-sess"))) { render(); toast("已刪除這堂臨時課"); }
        else toast("已上課的不能刪除,要先到學生頁撤銷簽到");
        break;
      case "card": openCard(b.getAttribute("data-sess")); break;
      case "sign": openSign(b.getAttribute("data-kind"), b.getAttribute("data-id")); break;
      case "padClear":
        var cv = $("sigPad"), cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height); cv._drawn = false; break;
      case "saveSig":
        var pad = $("sigPad"), kind = b.getAttribute("data-kind"), sid = b.getAttribute("data-id");
        if (!pad._drawn) return toast("請先在白色區域簽名");
        var signer = $("signer").value.trim();
        if (kind === "receipt") {
          var rp = R.byId(S.packages, sid); rp.receiptSignature = pad.toDataURL("image/png"); rp.receiptSigner = signer;
          render(); openReceipt(sid);
        } else {
          var ss = R.byId(S.sessions, sid);
          ss.signature = pad.toDataURL("image/png"); ss.signer = signer || R.salutation(student(ss.studentId)); ss.signedAt = new Date();
          render(); openCard(sid);
        }
        toast("已簽名"); break;
      case "clearSig": var cs = R.byId(S.sessions, b.getAttribute("data-sess")); cs.signature = null; cs.signer = ""; render(); openCard(cs.id); break;
      case "clearReceiptSig": var cr = R.byId(S.packages, b.getAttribute("data-pkg")); cr.receiptSignature = null; cr.receiptSigner = ""; render(); openReceipt(cr.id); break;
      case "shareCard":
        share(reportText(R.byId(S.sessions, b.getAttribute("data-sess"))), $("paper")); break;
      case "reminders": openReminders(); break;
      case "reminder": openReminder(b.getAttribute("data-sid"), b.getAttribute("data-slot")); break;
      case "shareReminder": share(reminderInfo(b.getAttribute("data-sid"), b.getAttribute("data-slot")).text, $("remCard")); break;
      case "receipt": openReceipt(b.getAttribute("data-pkg")); break;
      case "shareReceipt": share(receiptText(R.byId(S.packages, b.getAttribute("data-pkg"))), $("rcCard")); break;
      case "tcard": openTeacherCard(b.getAttribute("data-tid"), 7); break;
      case "tdays": openTeacherCard(b.getAttribute("data-tid"), Number(b.getAttribute("data-v"))); break;
      case "shareTeacher": share(teacherCardText(b.getAttribute("data-tid"), Number(b.getAttribute("data-days")))); break;
      case "pending": openPending(); break;
      case "guide": openGuide(); break;
      case "guideTopic": openGuideTopic(arg); break;
      case "ledgerMove":
        var mv = Number(b.getAttribute("data-v"));
        ui.monthsBack = mv ? Math.min(2, Math.max(0, ui.monthsBack + mv)) : 0;   // 示範資料只有這幾個月
        render(true); if (mv > 0) did("back"); break;
      case "feeAsk":
        askFee(b.getAttribute("data-pkg")); break;
      case "remind": remindPayment(arg); break;
      case "collect": collectPayment(arg); break;
      case "latest": openLatest(arg); break;
      case "payFilter": ui.payFilter = b.getAttribute("data-v"); render(); break;
      case "shareNotice":
        // 傳出去的堂數和金額記下來,之後按「收到學費」會先帶這一份
        if (notice.renew) student(notice.sid).renewal = { lessons: notice.lessons, amount: notice.amount };
        share(noticeText(), $("noticeCard")); break;
      case "feeGot":
        var fg = R.byId(S.packages, b.getAttribute("data-pkg"));
        fg.awaiting = false; fg.receivedAt = T; render(); openReceipt(fg.id); did("fee"); break;
      case "chip":
        toggleChip(b); break;
      case "cardColor":
        ui.cardColor = b.getAttribute("data-v"); paintColors(); refreshCard();
        if (!$("paper")) render();
        break;
      case "styles": openStyles(); break;
      case "flip":
        var fk = b.getAttribute("data-v"); ui[fk] = !ui[fk]; render();
        toast(ui[fk] ? (fk === "notify" ? "App 會在上課前 30 分鐘通知你" : "App 會把未來 8 週的課放進手機行事曆") : "已關閉"); break;
      case "tour": goTour(b.getAttribute("data-v")); break;
      case "pay":
        var tid = b.getAttribute("data-tid"), row = R.monthSummary(S, ledgerAt()).teachers.filter(function (x) { return x.teacher.id === tid; })[0];
        if (!row) break;
        S.payments.push({ id: R.newId("pay"), teacherId: tid, amount: row.unpaid, paidAt: NOW, month: R.monthKey(ledgerAt()) });
        render(); toast("已記錄付給" + row.teacher.name + " " + money(row.unpaid)); break;
      case "unpay":
        // 同 App 1.0.1:按錯「標記已付」可以取消,一次撤回本月最近一筆
        var ut = b.getAttribute("data-tid"), mk = R.monthKey(ledgerAt()),
          ups = S.payments.filter(function (p) { return p.teacherId === ut && p.month === mk; });
        if (!ups.length) break;
        var last = ups.reduce(function (a, p) { return p.paidAt > a.paidAt ? p : a; });
        var tn = R.byId(S.teachers, ut).name;
        openActions("取消已付?", "取消付給" + tn + "的 " + money(last.amount) + "(" + (last.paidAt.getMonth() + 1) + "/" + last.paidAt.getDate() +
          " 標記)。取消後這筆會回到未付,報表也會跟著改。",
          [{ label: "取消已付", act: "confirmUnpay", red: true, data: ' data-pid="' + last.id + '"' }]);
        break;
      case "confirmUnpay":
        var upid = b.getAttribute("data-pid");
        S.payments = S.payments.filter(function (p) { return p.id !== upid; });
        closeSheet(); render(); toast("已取消,這筆回到未付"); break;
      case "convertTrial": var tr = student(arg); tr.isTrial = false; render(); toast(tr.name + " 已轉為正式學生"); break;
      case "endTeaching":
        openActions("結束上課", "移至「教過的學生」。資料不會刪除,之後可以恢復,也能依年份查回來。",
          [{ label: "結束上課", act: "confirmEnd", data: ' data-arg="' + arg + '"' }]); break;
      case "confirmEnd": student(arg).archivedAt = T; ui.stack.students = [{ v: "students" }]; closeSheet(); render(true); toast("已移至「教過的學生」"); break;
      case "restore": student(arg).archivedAt = null; render(); toast("已恢復"); break;
      case "deleteStudent":
        var ds = student(arg);
        openActions("永久刪除「" + ds.name + "」?", "將一併刪除 " + S.packages.filter(function (p) { return p.studentId === arg; }).length +
          " 個堂數包、" + S.sessions.filter(function (s) { return s.studentId === arg; }).length + " 筆上課紀錄,以及累計的收款紀錄。無法復原。",
          [{ label: "永久刪除", act: "confirmDelete", red: true, data: ' data-arg="' + arg + '"' }]); break;
      case "confirmDelete":
        S.students = S.students.filter(function (s) { return s.id !== arg; });
        S.packages = S.packages.filter(function (p) { return p.studentId !== arg; });
        S.sessions = S.sessions.filter(function (s) { return s.studentId !== arg; });
        S.slots = S.slots.filter(function (s) { return s.studentId !== arg; });
        S.classes.forEach(function (c) { c.members = c.members.filter(function (m) { return m.studentId !== arg; }); });
        closeSheet(); render(); toast("已永久刪除"); break;
      case "endClass":
        openActions("結束「" + klass(arg).name + "」?", "移到「教過的團班」。資料不會刪除,之後可以恢復。",
          [{ label: "結束團班", act: "confirmEndClass", data: ' data-arg="' + arg + '"' }]); break;
      case "confirmEndClass":
        klass(arg).archivedAt = T; ui.stack.students = [{ v: "students" }, { v: "classes" }];
        closeSheet(); render(true); toast("已移至「教過的團班」"); break;
      case "restoreClass": klass(arg).archivedAt = null; render(); toast("已恢復"); break;
      case "deleteClass":
        var dc = klass(arg), bound = S.packages.filter(function (p) { return p.classId === arg; }).length;
        openActions("永久刪除「" + dc.name + "」?", "班級資料、每週時段與成員名單會刪除,無法復原。學生在這班上過的 " +
          classAttended(arg).length + " 人次課與收款屬於學生,全部保留,報表照常計入。" +
          (bound ? "綁定這班的 " + bound + " 筆收費會改成通用,剩下的堂數個別課也能扣。" : ""),
          [{ label: "永久刪除", act: "confirmDeleteClass", red: true, data: ' data-arg="' + arg + '"' }]); break;
      case "confirmDeleteClass":
        S.packages.forEach(function (p) { if (p.classId === arg) p.classId = null; });
        S.slots = S.slots.filter(function (x) { return x.classId !== arg; });
        S.classes = S.classes.filter(function (c) { return c.id !== arg; });
        closeSheet(); render(); toast("已永久刪除"); break;
      case "leaveClass": klass(arg).members.forEach(function (m) { if (m.studentId === b.getAttribute("data-sid") && !m.leftAt) m.leftAt = T; });
        render(); toast("已退班,退班前的紀錄都留著"); break;
      case "rejoin": klass(arg).members.forEach(function (m) { if (m.studentId === b.getAttribute("data-sid")) m.leftAt = null; });
        render(); toast("已回班"); break;
      case "joinClass": klass(arg).members.push({ studentId: b.getAttribute("data-sid"), joinedAt: T, leftAt: null });
        closeSheet(); render(); toast(student(b.getAttribute("data-sid")).name + " 已加入"); break;
      case "unrefund": var ur = R.byId(S.packages, b.getAttribute("data-pkg")); ur.refundedAt = null; ur.refundedAmount = 0;
        closeSheet(); render(); toast("已取消退費"); break;
      case "form": FORMS[b.getAttribute("data-v")](arg); break;
      case "step":
        var stp = b.closest("[data-stepper]"), inp = stp.querySelector("input"), step = +stp.getAttribute("data-step");
        var nv = Math.max(+stp.getAttribute("data-min"), Math.min(+stp.getAttribute("data-max"), +inp.value + step * Number(b.getAttribute("data-d"))));
        inp.value = nv; stp.querySelector(".sv").textContent = stepText(stp.getAttribute("data-prefix"), nv, stp.getAttribute("data-suffix"));
        updateWhen(stp.closest("form"));
        if (inp.name === "nLessons" || inp.name === "nAmount") noticeStep(inp);
        break;
      case "radio":
        var grp = b.closest(".seg"), hid = b.closest(".frow").querySelector('input[type="hidden"]');
        hid.value = b.getAttribute("data-v");
        Array.prototype.forEach.call(grp.querySelectorAll("button"), function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        updateWhen(b.closest("form")); break;
      case "summary": openSummary(); break;
      case "download":
        try {
          var blob = new Blob(["﻿" + csv()], { type: "text/csv;charset=utf-8" });
          var a = document.createElement("a"); a.href = URL.createObjectURL(blob);
          a.download = "課約_上課紀錄_" + R.monthKey(NOW) + ".csv"; document.body.appendChild(a); a.click(); a.remove();
          toast("如果瀏覽器沒有開始下載,請改用「複製 CSV」");   // 不宣稱成功:有些檢視器不允許網頁下載
        } catch (err) { toast("這個瀏覽器不允許下載,請改用「複製 CSV」"); }
        break;
      case "copyCsv": copy(csv(), $("csvText")); break;
      case "backup":
        try {
          var bk = new Blob([JSON.stringify({ format: BACKUP_FORMAT, version: 1, exportedAt: new Date(),
            settings: { teacherName: ui.teacherName, studio: ui.studio }, data: S }, null, 1)], { type: "application/json" });
          var ba = document.createElement("a"); ba.href = URL.createObjectURL(bk);
          ba.download = "課約示範版備份_" + iso(NOW) + ".json"; document.body.appendChild(ba); ba.click(); ba.remove();
          ui.lastBackupAt = new Date(); render();
          toast("如果瀏覽器沒有開始下載,表示這個檢視器不允許網頁下載");
        } catch (err) { toast("這個瀏覽器不允許下載"); }
        break;
      case "restorePick": $("restoreFile").click(); break;
      // 示範資料(DemoData):空的帳本才能載入;清除後回到空的(App 版只刪示範的那些,
      // 網頁版全部都是示範資料,所以直接清空)
      case "demoLoad":
        if (!isEmptyLedger()) { toast("已經有資料了,示範資料只能載入到空的帳本"); break; }
        S = seed(); render(true); openActions("已載入示範資料",
          "8 位學生、1 個團班、2 位外聘老師,以及過去兩個月的上課紀錄。試完之後,到「設定」→「資料」按「清除示範資料」就會全部拿掉。",
          [{ label: "好", act: "close" }]);
        break;
      case "demoClear":
        openActions("清除示範資料?", "網頁示範版會清空全部資料,回到空的帳本。(App 版只刪示範的那些,你自己新增的會留著。)",
          [{ label: "全部清除", act: "demoClearGo", red: true }]);
        break;
      case "demoClearGo":
        S = { students: [], teachers: [{ id: "me", name: "我", isSelf: true }], classes: [], slots: [],
              packages: [], sessions: [], payments: [] };
        closeSheet(); render(true); toast("已清除示範資料");
        break;
      case "restoreGo":
        if (pendingRestore) {
          S = pendingRestore.data; R.reserveIds(S); ui.teacherName = pendingRestore.settings.teacherName || "";
          ui.studio = pendingRestore.settings.studio || ""; pendingRestore = null;
          closeSheet(); render(true); toast("已還原");
        }
        break;
      case "theme":
        var th = b.getAttribute("data-v");
        if (th === "system") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", th);
        render(); break;
      case "reset": S = seed(); ui = newUi(); closeSheet(); render(true); toast("已重設示範資料"); break;
      case "close": closeSheet(); break;
    }
  });

  document.addEventListener("submit", function (e) {
    var form = e.target.closest && e.target.closest("form[data-form]");
    if (!form) return;
    e.preventDefault();
    submitForm(form);
  });
  document.addEventListener("change", function (e) {
    if (e.target.id === "restoreFile") return readBackup(e.target);
    var f = e.target.closest && e.target.closest("form"); if (f) updateWhen(f);
  });

  // ---- 備份與還原(BackupService)。網頁版:下載 / 讀回一個 JSON 檔 ----
  var BACKUP_FORMAT = "tutorledger-web-demo-backup", pendingRestore = null;
  var ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
  /** 讀檔、驗證,通過才問要不要換掉。壞檔案一律在動資料之前擋下。 */
  function readBackup(input) {
    var file = input.files && input.files[0];
    input.value = "";
    if (!file) return;
    file.text().then(function (text) {
      var o;
      try { o = JSON.parse(text, function (k, v) { return typeof v === "string" && ISO_DATE.test(v) ? new Date(v) : v; }); }
      catch (err) { return toast("這不是課約的備份檔"); }
      if (!o || o.format !== BACKUP_FORMAT) return toast(o && o.format === "tutorledger-backup"
        ? "這是 App 的備份檔,示範版讀不了" : "這不是課約示範版的備份檔");
      if (o.version > 1) return toast("這個備份檔比示範版新,讀不了");
      var d = o.data, keys = ["students", "teachers", "classes", "slots", "packages", "sessions", "payments"];
      if (!d || keys.some(function (k) { return !Array.isArray(d[k]); })) return toast("備份檔不完整,沒有還原");
      pendingRestore = { data: d, settings: o.settings || {} };
      var when = o.exportedAt instanceof Date ? dateText(o.exportedAt) + " " + hm(o.exportedAt) : "";
      openActions("用這份備份換掉目前的資料?", (when ? "備份時間 " + when + "," : "") + d.students.length + " 位學生、" +
        d.sessions.length + " 筆上課紀錄。目前的資料會被換掉。",
        [{ label: "還原", act: "restoreGo", red: true }]);
    }, function () { toast("讀不到這個檔案"); });
  }
  document.addEventListener("input", function (e) {
    var el = e.target;
    if (el.id === "find") { ui.find = el.value; $("stuList").innerHTML = studentRows(); }
    else if (el.name === "billNote") { ui.billNote = el.value.trim(); $("noticeCard").outerHTML = noticeHtml(); }
    else if (el.id === "reportText") {
      var s = R.byId(S.sessions, el.getAttribute("data-sess"));
      s.report = el.value;
      var paper = $("paper"); if (paper) paper.outerHTML = reportCardHtml(s);
    } else if (el.getAttribute && el.getAttribute("data-item")) {
      var rs = R.byId(S.sessions, el.getAttribute("data-sess")); rs.items = rs.items || {};
      rs.items[el.getAttribute("data-k")] = el.value;
      var now = chipsOn(el.value);
      Array.prototype.forEach.call(el.parentNode.querySelectorAll(".chip"), function (c) { c.setAttribute("aria-pressed", String(now.indexOf(c.textContent) >= 0)); });
      refreshCard(); if (el.value.trim()) did("item");
    } else if (el.getAttribute && el.getAttribute("data-input")) {
      ui[el.getAttribute("data-input")] = el.value.trim();
      var p = $("sigPreview"); if (p) p.textContent = sig();
    } else {
      var f = el.closest && el.closest("form"); if (f) updateWhen(f);
    }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSheet(); });

  // =====================================================================
  // 頁面旁邊的「照這四步按一遍」:按了就打勾,「帶我去」會切到那一頁並圈出要按的地方
  // =====================================================================
  var TOUR = ["attend", "item", "fee", "back"], tourDone = {};
  function did(k) {
    if (tourDone[k]) return;
    tourDone[k] = true; paintTour();
  }
  function paintTour() {
    var box = $("tour"); if (!box) return;
    var next = TOUR.filter(function (k) { return !tourDone[k]; })[0];
    TOUR.forEach(function (k) {
      var li = $("t-" + k);
      li.className = (tourDone[k] ? "done" : "") + (k === next ? " now" : "");
    });
    $("tourCount").textContent = TOUR.filter(function (k) { return tourDone[k]; }).length + "／" + TOUR.length;
    box.classList.toggle("all", !next);
  }
  function hint(sel) {
    var el = document.querySelector(sel); if (!el) return;
    // 只捲手機裡面。用 scrollIntoView 會連外面的頁面(和嵌著它的首頁)一起捲走
    var box = el.closest(".sheet") || $("screen"), e = el.getBoundingClientRect(), b = box.getBoundingClientRect();
    if (e.top < b.top + 60 || e.bottom > b.bottom - 90) box.scrollTop += e.top - b.top - b.height * .4;
    el.classList.add("ring");
  }
  function goTour(k) {
    closeSheet();
    if (k === "attend" || k === "item") {
      ui.tab = "today"; ui.stack.today = [{ v: "today" }]; ui.mode = "today"; render(true);
      var done = S.sessions.filter(function (s) { return s.studentId === "an" && s.status === "attended" && isToday(s.at); })[0];
      if (k === "item" && done) { openCard(done.id); hint(".ritem .chip"); }
      else hint(done ? '[data-act="card"]' : '[data-act="attend"][data-sid="an"]');
    } else {
      ui.tab = "ledger"; ui.stack.ledger = [{ v: "ledger" }]; ui.monthsBack = 0; render(true);
      hint(k === "fee" ? '#screen [data-act="feeAsk"]' : '[data-act="ledgerMove"][data-v="1"]');
    }
    // 窄的畫面:讓目前這一步和手機一起留在畫面上。寬的時候手機本來就固定在旁邊
    if (matchMedia("(max-width: 900px)").matches) scrollTo({ top: scrollY + $("stage").getBoundingClientRect().top - 8,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  // 配色取自一間音樂教室(對方同意參考):薄荷綠、奶油白、芥末黃、珊瑚粉、色塊條、金線。
  // 樣式都掛在 data-skin="studio" 底下,原本的藍色是沒有這個屬性時的樣子。
  document.documentElement.setAttribute("data-skin", "studio");
  S = seed();
  ui = newUi();
  render(true);
  paintTour();
  hint('[data-act="attend"][data-sid="an"]');
})();
