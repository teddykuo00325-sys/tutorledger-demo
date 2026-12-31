// 規則層測試。用 macOS 內建的 JavaScriptCore 跑(不需要 node):
//   /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc src/rules.js test/rules.test.js
var pass = 0, fail = 0;
function eq(label, actual, expected) {
  var ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (ok) pass++; else { fail++; print("✗ " + label + "\n    實際:" + JSON.stringify(actual) + "\n    預期:" + JSON.stringify(expected)); }
}

var T = R.sod(new Date(2026, 10, 10));          // 週二
function day(n) { return R.addDays(T, n); }
function base() {
  return {
    students: [
      { id: "an", name: "小安", subject: "鋼琴", price: 800, guardianTitle: "媽媽" },
      { id: "kai", name: "阿凱", subject: "小提琴", price: 900, guardianTitle: "" },
      { id: "you", name: "宥宥", subject: "鋼琴", price: 600, guardianTitle: "" },
      { id: "yu", name: "家瑜", subject: "鋼琴", price: 600, guardianTitle: "" },
      { id: "qing", name: "小晴", subject: "鋼琴", price: 800, isTrial: true, trialPrice: 400, guardianTitle: "" }
    ],
    teachers: [
      { id: "me", name: "我", isSelf: true },
      { id: "chen", name: "陳老師", mode: "share", sharePct: 50 },
      { id: "lin", name: "林老師", mode: "hourly", hourly: 500 }
    ],
    classes: [{ id: "kids", name: "兒童鋼琴班", price: 600, teacherId: "chen",
      members: [{ studentId: "you", joinedAt: day(-60) }, { studentId: "yu", joinedAt: day(-60) }] }],
    slots: [], packages: [], sessions: [], payments: []
  };
}
function pkg(id, sid, total, paid, extra) {
  var p = { id: id, studentId: sid, total: total, paid: paid, expires: null, purchasedAt: day(-30),
    receivedAt: null, feeKind: "tuition", classId: null, refundedAt: null, refundedAmount: 0 };
  for (var k in extra || {}) p[k] = extra[k];
  return p;
}
function spec(sid, start, end, extra) {
  var s = { slotId: null, studentId: sid, name: sid, start: R.fromMin(start), startMin: start, endMin: end,
    classId: null, className: "", price: 800, teacherId: null };
  for (var k in extra || {}) s[k] = extra[k];
  return s;
}

// ---- 選包 ----
(function () {
  var S = base();
  S.packages = [
    pkg("generic", "you", 10, 6000),
    pkg("bound", "you", 10, 6000, { classId: "kids" }),
    pkg("other", "you", 10, 6000, { classId: "violin" })
  ];
  eq("團班課先扣綁這個班的包", R.pickPackage(S, "you", "kids", T).id, "bound");
  eq("個別課不扣綁班的包", R.pickPackage(S, "you", null, T).id, "generic");
  S.packages = [pkg("other", "you", 10, 6000, { classId: "violin" })];
  eq("綁別的班的包一律不能動", R.pickPackage(S, "you", "kids", T), null);

  S.packages = [pkg("late", "an", 10, 8000, { expires: day(60) }), pkg("soon", "an", 10, 8000, { expires: day(10) }),
                pkg("none", "an", 10, 8000)];
  eq("最早到期先扣", R.pickPackage(S, "an", null, T).id, "soon");
  S.packages = [pkg("gone", "an", 10, 8000, { expires: day(-1) }), pkg("ok", "an", 10, 8000)];
  eq("過期的包不扣", R.pickPackage(S, "an", null, T).id, "ok");
  S.packages = [pkg("back", "an", 10, 8000, { refundedAt: day(-1), refundedAmount: 8000 })];
  eq("已退費的包不扣", R.pickPackage(S, "an", null, T), null);
})();

// ---- 金額 ----
(function () {
  var S = base();
  var p = pkg("p", "an", 10, 8000);
  S.packages = [p];
  for (var i = 0; i < 4; i++) S.sessions.push({ packageId: "p", status: "attended", studentId: "an", at: day(-i - 1) });
  eq("按比例:8000 用 4/10 = 3200", R.consumedAmount(S, p), 3200);
  eq("教材費當下就消耗完", R.consumedAmount(S, pkg("m", "an", 0, 500, { feeKind: "material" })), 500);
  S.packages = [pkg("q", "an", 3, 1000)];
  S.sessions = [{ packageId: "q", status: "attended", studentId: "an", at: day(-1) }];
  eq("除不盡四捨五入:1000 × 1/3 = 333", R.consumedAmount(S, S.packages[0]), 333);
  eq("負數不印成 NT$-100", R.money(-100), "−NT$100");
  eq("千分位", R.money(12800), "NT$12,800");
})();

// ---- 簽到 ----
(function () {
  var S = base();
  S.packages = [pkg("p", "an", 10, 8000)];
  R.attend(S, spec("an", 960, 1020, { price: 800 }), R.atTime(T, "16:00"));
  eq("簽到扣一堂", R.balance(S, "an", T).net, 9);
  eq("同一時段不能簽兩次", R.attend(S, spec("an", 960, 1020), R.atTime(T, "16:00")), null);

  R.mark(S, spec("an", 960, 1020), R.atTime(day(7), "16:00"), "leave");
  eq("請假不扣堂", R.balance(S, "an", T).net, 9);

  // 給她一個包:沒有包的話「扣不扣」都是 null,這條會因為錯的理由而通過
  S.packages.push(pkg("qp", "qing", 10, 8000));
  var tr = R.attend(S, spec("qing", 1020, 1080), R.atTime(T, "17:00"));
  eq("體驗課不扣堂(有包也不扣)", [tr.packageId, R.remaining(S, S.packages[1])], [null, 10]);
  eq("體驗課用體驗價認列", tr.price, 400);
  eq("體驗課不算欠堂", R.balance(S, "qing", T).owed, 0);

  var owe = R.attend(S, spec("kai", 1140, 1200, { price: 900 }), R.atTime(T, "19:00"));
  eq("沒包可扣就是欠堂", R.balance(S, "kai", T).net, -1);
  eq("欠堂的文字", R.balanceText(R.balance(S, "kai", T)), "欠 1 堂");
  eq("欠堂一樣認列", owe.price, 900);

  var cls = R.attend(S, spec("you", 1020, 1080, { classId: "kids", price: 600, teacherId: "chen" }), R.atTime(T, "17:00"));
  eq("價格跟著班走", cls.price, 600);
  eq("拆帳 50%:600 → 300", cls.payout, 300);
  var hr = R.attend(S, spec("yu", 1140, 1200, { price: 900, teacherId: "lin" }), R.atTime(T, "19:00"));
  eq("鐘點制照鐘點付", hr.payout, 500);
  eq("我自己不產生應付", R.attend(S, spec("an", 600, 660), R.atTime(T, "10:00")).payout, 0);
})();

// ---- 某一天的課 ----
(function () {
  var S = base();
  S.slots = [
    { id: "s1", dow: 2, start: "16:00", minutes: 60, studentId: "an", classId: null, teacherId: null },
    { id: "s2", dow: 2, start: "17:00", minutes: 60, studentId: null, classId: "kids", teacherId: null },
    { id: "s3", dow: 3, start: "19:00", minutes: 60, studentId: "kai", classId: null, teacherId: "lin" }
  ];
  var specs = R.daySpecs(S, T);
  eq("週二:小安 + 團班兩人", specs.map(function (s) { return s.studentId; }).sort(), ["an", "you", "yu"]);
  eq("團班的老師讀班上的", specs.filter(function (s) { return s.classId; })[0].teacherId, "chen");
  S.classes[0].members[1].leftAt = day(-1);
  eq("退出後的日子不再排課", R.daySpecs(S, T).length, 2);
  S.students[0].archivedAt = day(-1);
  eq("封存的學生不排課", R.daySpecs(S, T).length, 1);
})();

// ---- 分組與衝突 ----
(function () {
  var g = R.groupLessons([spec("a", 960, 1020), spec("b", 960, 1020)]);
  eq("同時段的個別課併成一組(一起上)", g.length, 1);
  g = R.groupLessons([spec("a", 960, 1020, { classId: "x", className: "X" }), spec("b", 960, 1020)]);
  eq("班與個別課同時段分開", g.length, 2);

  eq("同時段的個別課不是衝突", R.conflicts([spec("a", 960, 1020), spec("b", 960, 1020)]).length, 0);
  eq("同堂不同價(兩班完全同時段)不是衝突",
    R.conflicts([spec("a", 960, 1020, { classId: "x", className: "X" }),
                 spec("b", 960, 1020, { classId: "y", className: "Y" })]).length, 0);
  eq("首尾相接不算重疊", R.conflicts([spec("a", 960, 1020), spec("b", 1020, 1080)]).length, 0);
  var c = R.conflicts([spec("a", 960, 1020, { classId: "x", className: "X" }),
                       spec("b", 990, 1050, { classId: "y", className: "Y" })]);
  eq("部分重疊是衝突", c.map(function (x) { return x.kind; }), ["teacher"]);
  eq("不同老師重疊無所謂",
    R.conflicts([spec("a", 960, 1020, { teacherId: "chen" }), spec("b", 990, 1050, { teacherId: "lin" })]).length, 0);
  c = R.conflicts([spec("you", 960, 1020, { classId: "x", className: "X" }),
                   spec("you", 960, 1020, { classId: "y", className: "Y" })]);
  eq("同一位學生在兩班:時間相同也要報", c.map(function (x) { return x.kind; }), ["student"]);
})();

// ---- 待確認、到期、課表 ----
(function () {
  var S = base();
  S.slots = [{ id: "s1", dow: 1, start: "16:00", minutes: 60, studentId: "an", classId: null, teacherId: null }];
  var now = R.atTime(T, "12:00");
  var p = R.pending(S, now);
  eq("昨天(週一)排了沒登記 → 待確認", p.length >= 1 && R.sod(p[0].at).getTime() === day(-1).getTime(), true);
  R.mark(S, R.daySpecs(S, day(-1))[0], R.atTime(day(-1), "16:00"), "leave");
  eq("登記過(請假也算)就不再待確認", R.pending(S, now).filter(function (x) { return R.sod(x.at).getTime() === day(-1).getTime(); }).length, 0);

  S.packages = [pkg("a", "an", 10, 8000, { expires: day(10) }), pkg("b", "an", 10, 8000, { expires: day(31) }),
                pkg("c", "an", 10, 8000, { expires: day(-5) }), pkg("d", "an", 10, 8000, { expires: day(3), refundedAt: day(-1) })];
  var e = R.expiring(S, T);
  eq("到期提示:過期的排最前,31 天後與已退費的不報", e.map(function (x) { return x.pkg.id; }), ["c", "a"]);
  eq("過期幾天", e[0].daysLeft, -5);

  S = base();
  S.slots = [
    { id: "s1", dow: 2, start: "17:00", minutes: 60, studentId: null, classId: "kids", teacherId: null },
    { id: "s2", dow: 2, start: "16:00", minutes: 60, studentId: "an", classId: null, teacherId: null },
    { id: "s3", dow: 4, start: "17:00", minutes: 60, studentId: null, classId: "kids", teacherId: null }
  ];
  var ts = R.teacherSchedule(S, "chen", T, 7);
  eq("陳老師一週兩天", ts.length, 2);
  eq("團班算一堂、列出成員", [ts[0].lines.length, ts[0].lines[0].names.length], [1, 2]);
  eq("只有他自己的課", ts[0].lines.map(function (l) { return l.title; }), ["兒童鋼琴班"]);
  eq("我自己的課表(nil = 我)", R.teacherSchedule(S, null, T, 7)[0].lines[0].title, "小安");
})();

// ---- 對帳、收據、文案 ----
(function () {
  var S = base();
  S.packages = [pkg("p", "you", 10, 6000, { purchasedAt: day(-3), classId: "kids" }),
                pkg("m", "an", 0, 500, { purchasedAt: day(-2), feeKind: "material" })];
  R.attend(S, spec("you", 1020, 1080, { classId: "kids", price: 600, teacherId: "chen" }), R.atTime(T, "17:00"));
  S.payments = [{ teacherId: "chen", amount: 100, month: R.monthKey(T) }];
  var m = R.monthSummary(S, T);
  eq("收款含教材", m.collected, 6500);
  eq("認列 = 上課 600 + 教材 500", m.recognized, 1100);
  eq("應付陳老師 300、已付 100、未付 200", [m.teachers[0].payable, m.teachers[0].paid, m.teachers[0].unpaid], [300, 100, 200]);
  eq("淨收入 = 認列 − 應付", m.net, 800);
  eq("預收未消耗 = 6000 − 600", m.liability, 5400);
  eq("收據編號", R.receiptNumber(S, S.packages[0]), "202611-001");

  var st = { name: "小安", guardianTitle: "媽媽", subject: "鋼琴" };
  eq("稱謂", R.salutation(st), "小安媽媽");
  eq("沒有稱謂", R.salutation({ name: "阿凱", guardianTitle: "" }), "阿凱的家長");
  eq("署名", R.signature("王", ""), "— 王 老師");
  eq("課前提醒:剩 2 堂要提醒續費",
    R.reminderText(st, "16:00", "", 2, "王", ""),
    "小安媽媽您好：提醒今天 16:00 有鋼琴課，請準時上課。上完這堂後剩 1 堂，快到期了再麻煩您安排續費。— 王 老師");
  eq("課前提醒不含電話", /09\d{8}/.test(R.reminderText(st, "16:00", "", 5, "王", "")), false);
})();

// ---- 月曆格、外聘結算、報表摘要 ----
(function () {
  var S = base();
  S.slots = [{ id: "s1", dow: 2, start: "16:00", minutes: 60, studentId: "an", classId: null, teacherId: null },
             { id: "s2", dow: 2, start: "17:00", minutes: 60, studentId: null, classId: "kids", teacherId: null }];
  S.packages = [pkg("p", "an", 10, 8000)];
  eq("月曆格:三堂都待處理", R.dayLoad(S, T), { scheduled: 3, recorded: 0, total: 3, pending: 3 });
  R.attend(S, R.daySpecs(S, T)[0], R.atTime(T, "16:00"));
  eq("處理一堂後待處理 2", R.dayLoad(S, T).pending, 2);
  R.attend(S, spec("an", 1200, 1260, { price: 800 }), R.atTime(T, "20:00"));   // 臨時加的課
  // 臨時加的課也是當天的一堂:3 堂每週時段 + 1 堂臨時課 = 4。
  // (原本取 max(排定, 紀錄) 得 3——臨時課把還沒登記的正課「吃掉」了)
  eq("臨時加的課算進當天總數", R.dayLoad(S, T).total, 4);

  S = base();
  S.packages = [pkg("p", "you", 10, 6000, { purchasedAt: day(-1), classId: "kids" })];
  R.attend(S, spec("you", 1020, 1080, { classId: "kids", price: 600, teacherId: "chen" }), R.atTime(T, "17:00"));
  R.attend(S, spec("yu", 1020, 1080, { classId: "kids", price: 600, teacherId: "chen" }), R.atTime(T, "17:00"));
  var m = R.monthSummary(S, T), c = m.teachers[0];
  eq("帶進 1200、應付 600、價差 600", [c.lessons, c.revenue, c.payable, c.margin], [2, 1200, 600, 600]);
  eq("沒付清不算結清", c.isSettled, false);
  // 1.10.0 改算法:家瑜沒有堂數包,那堂 600 還沒收到,不能從宥宥先付的錢裡扣(舊算法是 6000 − 1200 = 4800)
  eq("新增預收只算宥宥先付的;家瑜那堂另列沒收到", [m.deferredChange, m.lessonsUnpaid, m.lessonsPaidLate], [6000 - 600, 600, 0]);
  eq("這個月教了幾位", m.studentsTaught, 2);
  eq("林老師這個月沒課就不列", m.teachers.length, 1);

  S = base();
  var hr = { id: "x", name: "貴老師", mode: "hourly", hourly: 800 };
  S.teachers.push(hr);
  R.attend(S, spec("you", 1020, 1080, { classId: "kids", price: 600, teacherId: "x" }), R.atTime(T, "17:00"));
  eq("班價低於鐘點費 → 價差是負的", R.monthSummary(S, T).teachers[0].margin, -200);

  S = base();
  S.packages = [pkg("a", "an", 10, 8000, { expires: day(10) }), pkg("b", "kai", 10, 9000, { expires: day(-3) }),
                pkg("m", "an", 0, 500, { feeKind: "material" })];
  var rs = R.reportSummary(S, T);
  eq("累計收款含教材", rs.totalCollected, 17500);
  eq("30 天內到期:10 堂、8000", [rs.expiringSoonLessons, rs.expiringSoonAmount], [10, 8000]);
  eq("已作廢:10 堂、9000(不算負債)", [rs.forfeitedLessons, rs.forfeitedAmount, rs.liability], [10, 9000, 8000]);
})();

// ---------- 臨時課(補課、加課) ----------
(function () {
  var S = base();
  S.slots = [{ id: "sl1", dow: T.getDay(), start: "18:00", minutes: 60, studentId: "an", classId: null, teacherId: null }];
  S.packages = [pkg("a", "an", 10, 8000)];
  var at15 = R.atTime(T, "15:00");
  var r = R.scheduleExtra(S, { studentId: "an", at: at15, minutes: 45, kind: "makeup" });
  eq("排好一堂補課", !!r.session, true);
  var specs = R.daySpecs(S, T).filter(function (s) { return s.studentId === "an"; });
  eq("當天兩堂", specs.length, 2);
  var x = specs.filter(function (s) { return s.extraId; })[0];
  eq("臨時課時間與時長", [x.startMin, x.endMin], [900, 945]);
  eq("排課不扣堂", R.balance(S, "an", T).net, 10);
  eq("撞到每週時段", R.scheduleExtra(S, { studentId: "an", at: R.atTime(T, "18:00") }).error, "slotTaken");
  eq("撞到另一堂臨時課", R.scheduleExtra(S, { studentId: "an", at: at15 }).error, "slotTaken");
  eq("時間過了還沒登記 → 待確認", R.pending(S, R.atTime(T, "16:00"))
    .filter(function (p) { return p.spec.extraId; }).length, 1);
  var s = R.attend(S, x, at15);
  eq("簽到就地改那一筆,不多一筆", [S.sessions.length, s.status, s.kind], [1, "attended", "makeup"]);
  eq("補課扣一堂", R.balance(S, "an", T).net, 9);
  eq("本月補課 1 堂", R.studentMonth(S, "an", T).makeups, 1);
  eq("已上課的不能刪", R.cancelExtra(S, s.id), false);
  R.undo(S, s.id);
  eq("撤銷後退回預定,這堂還排著", [S.sessions.length, s.status, R.balance(S, "an", T).net], [1, "planned", 10]);
  eq("預定的可以刪", R.cancelExtra(S, s.id), true);
  eq("刪掉後當天只剩每週那堂", R.daySpecs(S, T).length, 1);

  // 算在班上:班價、班的包、班上的老師
  S = base();
  S.packages = [pkg("g", "you", 10, 6000), pkg("k", "you", 10, 6000, { classId: "kids" })];
  r = R.scheduleExtra(S, { studentId: "you", at: R.atTime(T, "10:00"), kind: "makeup", classId: "kids" });
  x = R.daySpecs(S, T).filter(function (s) { return s.extraId; })[0];
  eq("臨時課不併進班的那一組", x.classId, null);
  eq("單價與老師跟著班", [x.price, x.teacherId], [600, "chen"]);
  s = R.attend(S, x, R.atTime(T, "10:00"));
  eq("扣班的包、付陳老師五成", [s.packageId, s.payout, s.classId], ["k", 300, "kids"]);

  // 體驗生
  S = base();
  r = R.scheduleExtra(S, { studentId: "qing", at: R.atTime(T, "10:00"), kind: "makeup" });
  eq("體驗生排的是體驗課", r.session.kind, "trial");
  s = R.attend(S, R.daySpecs(S, T)[0], R.atTime(T, "10:00"));
  eq("以體驗價計、不扣堂", [s.price, s.packageId, R.balance(S, "qing", T).net], [400, null, 0]);

  // 請假後的臨時課可改成請假
  S = base();
  r = R.scheduleExtra(S, { studentId: "an", at: R.atTime(T, "10:00"), kind: "regular" });
  R.mark(S, R.daySpecs(S, T)[0], R.atTime(T, "10:00"), "leave");
  eq("預定的臨時課可記請假", [S.sessions.length, S.sessions[0].status], [1, "leave"]);
  eq("記了請假就不在待確認", R.pending(S, R.atTime(T, "12:00")).length, 0);
})();

(function () {
  var S = base();
  S.sessions = [{ id: "s9999", studentId: "an", at: T, status: "leave" }];
  R.reserveIds(S);
  eq("還原後新編號不撞備份裡的編號", R.newId("s") === "s9999", false);
  eq("新編號在備份之後", +R.newId("s").slice(1) > 9999, true);
})();

(function () {
  // 缺席:扣堂、認列、外聘老師照領,只是標成缺席;改請假回補
  var S = base();
  S.packages = [pkg("p1", "an", 10, 8000)];
  var sp = spec("an", 960, 1020, { teacherId: "lin" }), at = R.atTime(day(-1), "16:00");
  var s = R.attend(S, sp, at, true);
  eq("缺席扣堂", [s.status, s.noShow, s.packageId, R.balance(S, "an", T).net], ["attended", true, "p1", 9]);
  eq("缺席照收、林老師照領", [s.price, s.payout], [800, 500]);
  eq("本月統計算進上課、另記缺席", [R.studentMonth(S, "an", day(-1)).attended, R.studentMonth(S, "an", day(-1)).noShows], [1, 1]);
  eq("已記缺席不能再簽到", R.attend(S, sp, at), null);
  R.mark(S, sp, at, "leave");
  eq("缺席改請假:同一筆、回補", [S.sessions.length, s.status, s.noShow, R.balance(S, "an", T).net], [1, "leave", false, 10]);
  eq("改請假後不認列、不付老師", [s.price, s.payout], [0, 0]);
  eq("一般簽到不是缺席", R.attend(S, sp, R.atTime(day(-8), "16:00")).noShow, false);
  eq("體驗課不能記缺席", R.attend(S, spec("qing", 960, 1020), at, true), null);
  eq("體驗課沒有留下紀錄", S.sessions.filter(function (x) { return x.studentId === "qing"; }).length, 0);
})();

(function () {
  // 單堂調課:原本那一堂 rescheduled,新的時間一堂預定的臨時課,互相指向
  var S = base();
  S.packages = [pkg("p1", "an", 10, 8000)];
  S.slots = [{ id: "sl1", dow: T.getDay(), start: "16:00", minutes: 60, studentId: "an", classId: null, teacherId: null }];
  var from = R.atTime(T, "16:00"), to = R.atTime(day(1), "10:30");
  var r = R.reschedule(S, { studentId: "an", from: from, at: to, minutes: 45 });
  eq("調課成功", !!r.session, true);
  eq("原本那一堂", [r.original.status, r.original.linkId], ["rescheduled", r.session.id]);
  eq("新的那一堂", [r.session.status, r.session.linkId, r.session.kind, r.session.minutes], ["planned", r.original.id, "regular", 45]);
  eq("不扣堂", R.balance(S, "an", T).net, 10);
  eq("原本那天:今日頁仍列出、實際要上的課沒有它", [R.daySpecs(S, T).length, R.activeSpecs(S, T).length], [1, 0]);
  eq("原本那天的課量", R.dayLoad(S, T).total, 0);
  eq("新的那天多一堂", R.dayLoad(S, day(1)).total, 1);
  eq("不能簽到調走的課", R.attend(S, R.daySpecs(S, T)[0], from), null);
  eq("同一堂不能再調", R.reschedule(S, { studentId: "an", from: from, at: R.atTime(day(2), "10:00") }).error, "alreadyMoved");
  eq("撞到已排的課", R.reschedule(S, { studentId: "an", from: R.atTime(day(7), "16:00"), at: to }).error, "slotTaken");
  var s = R.attend(S, R.daySpecs(S, day(1))[0], to);
  eq("新的那一堂簽到扣堂", [s.status, R.balance(S, "an", T).net], ["attended", 9]);
  eq("已上課不能取消調課", R.cancelReschedule(S, r.original.id), false);
  R.undo(S, s.id);
  eq("從原本那一堂取消:兩筆都收回", [R.cancelReschedule(S, r.original.id), S.sessions.length], [true, 0]);
  r = R.reschedule(S, { studentId: "an", from: from, at: to });
  eq("從新的那一堂刪除:原本那一堂也回來", [R.cancelExtra(S, r.session.id), S.sessions.length], [true, 0]);
  R.attend(S, R.daySpecs(S, T)[0], from);
  eq("已簽到的課不能調", R.reschedule(S, { studentId: "an", from: from, at: to }).error, "attendedCannotMove");
})();

(function () {
  // 授課項目:同一位老師不同項目各自拆帳;項目不屬於他就照預設
  var S = base();
  S.teachers[2].items = [{ id: "vn", name: "小提琴", mode: "hourly", hourly: 700 }, { id: "th", name: "樂理", mode: "share", sharePct: 40 }];
  S.packages = [pkg("p1", "kai", 10, 9000)];
  var sp = spec("kai", 960, 1020, { teacherId: "lin", teacherItemId: "vn", price: 900 });
  var s = R.attend(S, sp, R.atTime(day(-1), "16:00"));
  eq("小提琴項目:鐘點 700", [s.payout, s.teacherItemId], [700, "vn"]);
  s = R.attend(S, spec("kai", 960, 1020, { teacherId: "lin", teacherItemId: "th", price: 900 }), R.atTime(day(-2), "16:00"));
  eq("樂理項目:抽 40%", s.payout, 360);
  s = R.attend(S, spec("kai", 960, 1020, { teacherId: "lin", price: 900 }), R.atTime(day(-3), "16:00"));
  eq("沒指定:老師預設鐘點 500", [s.payout, s.teacherItemId], [500, null]);
  s = R.attend(S, spec("kai", 960, 1020, { teacherId: "lin", teacherItemId: "nope", price: 900 }), R.atTime(day(-4), "16:00"));
  eq("不屬於他的項目:照預設", [s.payout, s.teacherItemId], [500, null]);
  S.slots = [{ id: "sl", dow: T.getDay(), start: "19:00", minutes: 60, studentId: "kai", classId: null, teacherId: "lin", teacherItemId: "vn" }];
  eq("排課規格帶著時段的項目", R.daySpecs(S, T)[0].teacherItemId, "vn");
  var r = R.scheduleExtra(S, { studentId: "kai", at: R.atTime(day(1), "10:00"), kind: "regular", teacherId: "lin", teacherItemId: "th" });
  eq("臨時課記下項目", r.session.teacherItemId, "th");
})();

(function () {
  // 推薦空檔:一天一個、習慣時間優先、避開學生與老師
  var S = base();
  S.slots = [{ id: "a", dow: day(1).getDay(), start: "16:00", minutes: 60, studentId: "an", classId: null, teacherId: null },
             { id: "b", dow: day(1).getDay(), start: "17:00", minutes: 60, studentId: "you", classId: null, teacherId: null }];
  var now = R.atTime(T, "08:00"), list = R.suggest(S, "an", null, 60, day(1), now);
  eq("推薦三個", list.length, 3);
  eq("明天 16–18 排滿(小安自己、我教宥宥),跳過明天", R.sod(list[0]).getTime() === day(1).getTime(), false);
  eq("後天推小安習慣的 16:00", [R.sod(list[0]).getTime() === day(2).getTime(), list[0].getHours()], [true, 16]);
  var lin = R.suggest(S, "kai", "lin", 60, day(1), now);
  eq("林老師上的課不受我的課影響:明天 16:00", [R.sod(lin[0]).getTime() === day(1).getTime(), lin[0].getHours()], [true, 16]);
})();

(function () {
  // 整班調課:全班一起移、算在班上;從任一位取消全班收回;有人沒空就整個不做
  var S = base();
  S.packages = [pkg("k1", "you", 8, 4800, { classId: "kids" }), pkg("k2", "yu", 8, 4800, { classId: "kids" })];
  S.slots = [{ id: "ks", dow: T.getDay(), start: "17:00", minutes: 60, studentId: null, classId: "kids", teacherId: null }];
  var from = R.atTime(T, "17:00"), to = R.atTime(day(1), "11:00");
  var r = R.rescheduleClass(S, { classId: "kids", from: from, at: to, minutes: 60 });
  eq("兩位各排一堂、算在班上", [r.sessions.length, r.sessions[0].classId, r.sessions[1].classId], [2, "kids", "kids"]);
  eq("原本那堂全班調走", [R.recordAt(S, "you", from).status, R.recordAt(S, "yu", from).status], ["rescheduled", "rescheduled"]);
  eq("原本那天這班不算課", R.activeSpecs(S, T).length, 0);
  var s = R.attend(S, R.daySpecs(S, day(1)).filter(function (x) { return x.studentId === "you"; })[0], to);
  eq("新的那堂用班價、付陳老師五成", [s.price, s.payout, s.packageId], [600, 300, "k1"]);
  eq("有人上過就不能整班收回", R.cancelReschedule(S, R.recordAt(S, "yu", from).id), false);
  R.undo(S, s.id);
  eq("從任一位取消:全班收回", [R.cancelReschedule(S, R.recordAt(S, "yu", from).id), S.sessions.length], [true, 0]);
  R.scheduleExtra(S, { studentId: "yu", at: to, kind: "regular" });
  var bad = R.rescheduleClass(S, { classId: "kids", from: from, at: to, minutes: 60 });
  eq("家瑜沒空:擋下並說是誰,沒留下東西", [bad.error, bad.name, S.sessions.length], ["memberBusy", "家瑜", 1]);
})();

(function () {
  // 月費(1.2.0):T = 2026/11/10 週二。11 月有 4 個週二(3、10、17、24),12 月有 5 個
  function feeBase() {
    var S = base();
    S.students.push({ id: "le", name: "小樂", subject: "英文", price: 800, guardianTitle: "爸爸",
      fee: { amount: 3200, lessons: 4, start: new Date(2026, 9, 1), makeupMonths: 1 } });
    S.slots = [{ id: "sl", dow: 2, start: "16:00", minutes: 60, studentId: "le", classId: null, teacherId: null }];
    S.packages = [pkg("f10", "le", 4, 3200, { feeKind: "monthlyFee", billMonth: new Date(2026, 9, 1), purchasedAt: new Date(2026, 9, 5) }),
                  pkg("f11", "le", 4, 3200, { feeKind: "monthlyFee", billMonth: new Date(2026, 10, 1), purchasedAt: new Date(2026, 10, 1), awaiting: true })];
    return S;
  }
  function at(m, d) { return new Date(2026, m - 1, d, 16, 0); }
  function spec(S, m, d) { return R.daySpecs(S, new Date(2026, m - 1, d)).filter(function (x) { return x.studentId === "le"; })[0]; }
  var S = feeBase(), le = S.students[S.students.length - 1], now = at(11, 10);
  var s = R.attend(S, spec(S, 11, 3), at(11, 3));
  eq("月費的課掛在那個月的月費上,單價 0,不算欠堂", [s.packageId, s.price, R.balance(S, "le", now).owed], ["f11", 0, 0]);
  R.attend(S, spec(S, 11, 10), at(11, 10));
  eq("本月第 2 堂", [R.feeText(R.feeStanding(S, le, now)), R.feeText(R.feeStanding(S, le, now), true)], ["本月 2／4 堂", "本月第 2 堂，共 4 堂"]);
  eq("看 11/3 那張卡是第 1 堂", R.feeStanding(S, le, at(11, 3)).lessons, 1);
  eq("收月費的不用催續費", R.needsRenewal(S, le, now), false);
  var m = R.monthSummary(S, now);
  eq("還沒收到:收款 0、認列照月份算、差額列在月費", [m.collected, m.recognized, m.feeIncome, m.feeGap, m.deferredChange], [0, 3200, 3200, 3200, 0]);
  eq("還沒收的有一筆", R.unpaidFees(S).map(function (p) { return p.id; }), ["f11"]);
  S.packages[1].awaiting = false; S.packages[1].receivedAt = T;
  m = R.monthSummary(S, now);
  eq("收到之後", [m.collected, m.recognized, m.feeGap, m.deferredChange, R.unpaidFees(S).length], [3200, 3200, 0, 0, 0]);
  eq("學生這個月消耗的是月費", R.studentMonth(S, "le", now).consumed, 3200);
  eq("沒請假就沒有補課額度", R.makeups(S, le, now).count, 0);
  R.mark(S, spec(S, 11, 17), at(11, 17), "leave");
  var k = R.makeups(S, le, now);
  eq("請假一次多一次額度,到下個月底", [k.count, R.makeupText(k)], [1, "1 次（到 12/31）"]);
  var x = R.scheduleExtra(S, { studentId: "le", at: at(11, 20), kind: "makeup" });
  k = R.makeups(S, le, now);
  eq("排好補課就用掉", [k.count, k.scheduled, R.makeupText(k)], [0, 1, "沒有"]);
  R.attend(S, spec(S, 11, 20), at(11, 20));
  k = R.makeups(S, le, at(11, 21));
  eq("上完補課一樣用掉,不算這個月第幾堂", [k.count, k.scheduled, R.feeStanding(S, le, at(11, 21)).lessons, x.session.packageId], [0, 0, 2, "f11"]);
  eq("過了期限就沒有", (function () {
    var Z = feeBase(), z = Z.students[Z.students.length - 1];
    R.attend(Z, spec(Z, 10, 6), at(10, 6)); R.attend(Z, spec(Z, 10, 13), at(10, 13)); R.attend(Z, spec(Z, 10, 20), at(10, 20));
    R.mark(Z, spec(Z, 10, 27), at(10, 27), "leave");
    var a = R.makeups(Z, z, at(11, 30)), b = R.makeups(Z, z, at(12, 1));
    return [a.count, R.makeupText(a), b.count, b.expired];
  })(), [1, "1 次（到 11/30）", 0, 1]);
  eq("五個星期的月份請假一次,還是上了 4 堂,不用補", (function () {
    var Z = feeBase(), z = Z.students[Z.students.length - 1];
    Z.packages.push(pkg("f12", "le", 4, 3200, { feeKind: "monthlyFee", billMonth: new Date(2026, 11, 1) }));
    R.mark(Z, spec(Z, 12, 1), at(12, 1), "leave");
    return R.makeups(Z, z, at(12, 1)).left.filter(function (c) { return c.at.getMonth() === 11; }).length;
  })(), 0);
  eq("還沒收到的月費不佔收據編號", (function () {
    var Z = feeBase();
    Z.packages.push(pkg("t1", "an", 10, 8000, { purchasedAt: new Date(2026, 10, 2) }));
    return R.receiptNumber(Z, Z.packages[2]);
  })(), "202611-001");
})();

(function () {
  // 1.10.0 新增預收算法、收到學費(案例與數字同 App 的 prepaid_change_test.dart)
  function d(y, m, day, h, mi) { return new Date(y, m - 1, day, h === undefined ? 18 : h, mi || 0); }
  var nov = d(2026, 11, 10), dec = d(2026, 12, 10), jan = d(2027, 1, 10);
  function taught(at, from, price, extra) {
    var s = { id: "t" + at.getTime(), studentId: "an", at: at, status: "attended", kind: "regular", classId: null,
      price: price === undefined ? 800 : price, packageId: from || null, payout: 0 };
    for (var k in extra || {}) s[k] = extra[k];
    return s;
  }
  function row(S, at) { var m = R.monthSummary(S, at); return [m.collected, m.recognized, m.deferredChange, m.lessonsUnpaid, m.lessonsPaidLate]; }
  function book(packages, sessions) { var S = base(); S.packages = packages; S.sessions = sessions; return S; }
  function buy(at, n, amount, extra) { return pkg("n", "an", n, amount, Object.assign({ purchasedAt: at }, extra || {})); }

  eq("A 只有沒付的課:不是消化預收", row(book([], [taught(d(2026, 12, 5))]), dec), [0, 800, 0, 800, 0]);

  var S = book([], [taught(d(2026, 11, 20))]);
  eq("B 還沒買:11 月那堂沒收到", row(S, nov), [0, 800, 0, 800, 0]);
  S.packages.push(buy(d(2026, 12, 3), 8, 5600));
  eq("B 買了就自動扣掉之前多上的 1 堂", [R.settleWith(S, S.packages[0], dec), R.balance(S, "an", dec).net, S.sessions[0].price], [1, 7, 700]);
  eq("B 11 月", row(S, nov), [0, 700, 0, 700, 0]);
  eq("B 12 月", row(S, dec), [5600, 0, 4900, 0, 700]);
  eq("B 1 月", row(S, jan), [0, 0, 0, 0, 0]);
  eq("B 預收未消耗", R.monthSummary(S, dec).liability, 4900);

  S = book([buy(d(2026, 12, 3), 2, 1400)], [taught(d(2026, 11, 20)), taught(d(2026, 11, 6)), taught(d(2026, 11, 13))]);
  eq("上 3 堂只買 2 堂:早的先扣,剩一堂", [R.settleWith(S, S.packages[0], dec), S.sessions.map(function (x) { return !!x.packageId; })], [2, [false, true, true]]);
  eq("剩下那堂留在 11 月", [row(S, nov), row(S, dec)], [[0, 2200, 0, 2200, 0], [1400, 0, 0, 0, 1400]]);

  S = book([buy(d(2026, 12, 3), 10, 8000)], [taught(d(2026, 11, 30, 23, 59), "n"), taught(d(2026, 12, 1, 0), "n")]);
  eq("月底最後一分鐘和下個月第一分鐘", [row(S, nov), row(S, dec)], [[0, 800, 0, 800, 0], [8000, 800, 6400, 0, 800]]);
  S = book([buy(d(2026, 12, 3), 10, 8000, { receivedAt: d(2026, 11, 28) })], [taught(d(2026, 11, 20), "n")]);
  eq("收費日期填 11 月:算 11 月收到", [row(S, nov), row(S, dec)], [[8000, 800, 7200, 0, 0], [0, 0, 0, 0, 0]]);
  S = book([buy(d(2026, 12, 20), 8, 5600)], [taught(d(2026, 12, 5), "n", 700)]);
  eq("C 同一個月先上課後買:兩列都不出現", row(S, dec), [5600, 700, 4900, 0, 0]);
  S = book([buy(d(2026, 12, 3), 10, 8000)], [taught(d(2026, 12, 1), null, 400, { kind: "trial" })]);
  eq("體驗課不算進預收,也不寫成沒收到", row(S, dec), [8000, 400, 8000, 0, 0]);
  eq("體驗課不會被補扣", R.settleWith(S, S.packages[0], dec), 0);

  S = book([buy(d(2026, 12, 3), 3, 5000)], []);
  var got = [1, 2, 3].map(function (n) {
    return R.attend(S, spec("an", 1080, 1140, { price: 1800 }), d(2026, 12, 3 + n)).price;
  });
  eq("除不盡:5,000 買 3 堂,每一堂照實付價,加起來剛好 5,000", [got, got[0] + got[1] + got[2]], [[1667, 1666, 1667], 5000]);
  eq("第 4 堂沒有包:照單堂價格,算欠堂", [R.attend(S, spec("an", 1080, 1140, { price: 1800 }), d(2026, 12, 9)).price, R.balance(S, "an", dec).owed], [1800, 1]);

  S = book([buy(d(2026, 12, 3), 5, 3000, { classId: "kids" })], [taught(d(2026, 11, 20)), taught(d(2026, 11, 21), null, 600, { classId: "kids" })]);
  eq("綁班的包只補扣那個班的課", [R.settleWith(S, S.packages[0], dec), S.sessions[0].packageId], [1, null]);
  S = book([buy(d(2026, 12, 3), 5, 3000, { expires: d(2026, 12, 5) })], [taught(d(2026, 11, 20))]);
  eq("過期的包不補扣", R.settleWith(S, S.packages[0], dec), 0);
  S = base(); S.packages = [pkg("p", "kai", 10, 7000)];
  R.attend(S, spec("kai", 1080, 1140, { price: 900, teacherId: "chen" }), d(2026, 11, 9));
  eq("給家長優惠價,外聘老師的抽成照定價算", [S.sessions[0].price, S.sessions[0].payout], [700, 450]);

  var an = base().students[0];
  S = base();
  eq("沒買過也沒提醒過:沒有上一次", R.renewalPlan(S, an), null);
  S.packages = [pkg("a", "an", 10, 8000, { purchasedAt: day(-60) }), pkg("b", "an", 8, 6000, { purchasedAt: day(-20), classId: "kids" }),
                pkg("c", "an", 4, 3200, { purchasedAt: day(-5), refundedAt: day(-1) }), pkg("m", "an", 0, 500, { purchasedAt: day(-1), feeKind: "material" })];
  eq("帶上一次買的,退費和教材不算", R.renewalPlan(S, an), { lessons: 8, amount: 6000, classId: "kids" });
  an.renewal = { lessons: 12, amount: 9000 };
  eq("傳過續費提醒就帶那一份", R.renewalPlan(S, an), { lessons: 12, amount: 9000, classId: "kids" });
  eq("沒填科目", [1, 0, -2, null].map(function (n) { return R.renewalHeadline("", n); }),
    ["還剩 1 堂", "這一期的課上完了", "這一期的課上完了，多上的 2 堂會從下一期扣", "下一期的學費"]);
  eq("續費提醒的四種寫法", [1, 0, -2, null].map(function (n) { return R.renewalHeadline("數學", n); }),
    ["數學課還剩 1 堂", "數學課這一期上完了", "數學課這一期上完了，多上的 2 堂會從下一期扣", "數學課下一期的學費"]);
})();

print("\n" + pass + " 通過," + fail + " 失敗");
if (fail > 0) throw new Error(fail + " 項失敗");
