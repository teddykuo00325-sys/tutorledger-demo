// 規則層:純函式,不碰畫面。對照 iOS 版的 LedgerCore(括號內是對應的 Swift 函式)。
//
// 這是**簡化重寫**的示範,不是共用程式碼。真正的規則在 iOS 版,有 219 條測試守著;
// 這裡的測試(test/rules.test.js)只確保示範頁自己說的話是對的。
var R = (function () {
  "use strict";

  // ---------- 日期 ----------
  function sod(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function addDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
  function toMin(hhmm) { var p = hhmm.split(":"); return (+p[0]) * 60 + (+p[1]); }
  function fromMin(m) {
    m = ((m % 1440) + 1440) % 1440;
    var h = Math.floor(m / 60), mm = m % 60;
    return (h < 10 ? "0" : "") + h + ":" + (mm < 10 ? "0" : "") + mm;
  }
  function atTime(day, hhmm) { var x = sod(day); x.setHours(0, toMin(hhmm), 0, 0); return x; }
  function monthKey(d) { var m = d.getMonth() + 1; return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m; }
  function sameMinute(a, b) { return Math.floor(a.getTime() / 60000) === Math.floor(b.getTime() / 60000); }
  function daysBetween(a, b) { return Math.round((sod(b) - sod(a)) / 86400000); }

  function byId(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  // ---------- 堂數包 ----------
  function usedLessons(S, pkg) {
    var n = 0;
    S.sessions.forEach(function (s) { if (s.packageId === pkg.id && s.status === "attended") n++; });
    return n;
  }
  function remaining(S, pkg) { return Math.max(0, pkg.total - usedLessons(S, pkg)); }
  function isExpired(pkg, at) { return !!pkg.expires && pkg.expires < at; }
  function cashDate(pkg) { return pkg.receivedAt || pkg.purchasedAt; }

  /** 已消耗金額。教材費當下就消耗完(書已經給出去了),學費按比例四捨五入。
   *  (ReportBuilder.consumedAmount) */
  function consumedAmount(S, pkg) {
    if (pkg.feeKind === "material") return pkg.paid;
    return amountFor(pkg, usedLessons(S, pkg));
  }
  /** 上掉 used 堂值多少錢 */
  function amountFor(pkg, used) {
    if (pkg.total <= 0 || used <= 0) return 0;
    var capped = Math.min(used, pkg.total);
    return Math.floor((pkg.paid * capped + Math.floor(pkg.total / 2)) / pkg.total);
  }
  /** 從這個包再扣一堂,那一堂值多少:實付金額攤到每一堂,整包上完剛好等於實收。(packageLessonPrice) */
  function packageLessonPrice(S, pkg) {
    var used = usedLessons(S, pkg);
    return amountFor(pkg, used + 1) - amountFor(pkg, used);
  }
  /** 新買的包先扣掉之前多上的課,早的先扣;綁班的包只扣那個班的。(LedgerMath.settleWith) */
  function settleWith(S, pkg, now) {
    if (pkg.feeKind !== "tuition" || pkg.refundedAt || isExpired(pkg, now)) return 0;
    var owed = S.sessions.filter(function (s) {
      return s.studentId === pkg.studentId && s.status === "attended" && s.kind !== "trial" && !s.packageId
        && (pkg.classId === null || pkg.classId === s.classId);
    }).sort(function (a, b) { return a.at - b.at; }).slice(0, remaining(S, pkg));
    owed.forEach(function (s) { s.price = packageLessonPrice(S, pkg); s.packageId = pkg.id; });
    return owed.length;
  }
  /** 下一期先帶幾堂、多少錢:上次續費提醒寫的,不然就是上一次買的。都沒有是 null。(Renewal.plan) */
  function renewalPlan(S, st) {
    var last = null;
    S.packages.forEach(function (p) {
      if (p.studentId !== st.id || p.feeKind !== "tuition" || p.refundedAt || p.total <= 0) return;
      if (!last || p.purchasedAt > last.purchasedAt) last = p;
    });
    var sent = st.renewal;   // 買了新的一期就清掉,所以有就是比較新的
    if (sent) return { lessons: sent.lessons, amount: sent.amount, classId: last ? last.classId : null };
    return last ? { lessons: last.total, amount: last.paid, classId: last.classId } : null;
  }
  /** 續費提醒的第二行。(ShareText.renewalHeadline) */
  function renewalHeadline(subject, net) {
    var s = (subject || "").trim(), of = s ? s + "課" : "";
    if (net === null) return of + "下一期的學費";
    if (net > 0) return of + "還剩 " + net + " 堂";
    return (s ? of + "這一期上完了" : "這一期的課上完了") + (net < 0 ? "，多上的 " + (-net) + " 堂會從下一期扣" : "");
  }

  /** 餘額。已退費 → 結清;過期 → 作廢;其餘可用。沒包可扣的上課是欠堂。(LedgerMath.balance) */
  function balance(S, studentId, now) {
    var spendable = 0, forfeited = 0, refunded = 0, owed = 0;
    S.packages.forEach(function (p) {
      if (p.studentId !== studentId || p.feeKind !== "tuition") return;
      var rem = remaining(S, p);
      if (p.refundedAt) refunded += rem;
      else if (isExpired(p, now)) forfeited += rem;
      else spendable += rem;
    });
    S.sessions.forEach(function (s) {
      if (s.studentId === studentId && s.status === "attended" && !s.packageId && s.kind !== "trial") owed++;
    });
    return { spendable: spendable, forfeited: forfeited, refunded: refunded, owed: owed, net: spendable - owed };
  }
  function balanceText(b) { return b.net >= 0 ? "剩 " + b.net + " 堂" : "欠 " + (-b.net) + " 堂"; }
  /** 需要提醒續費:淨堂數 ≤ 2。體驗生還沒買包,不算。(LedgerMath.needsRenewalAlert) */
  function needsRenewal(S, st, now) { return !st.isTrial && !feeCovers(st, now) && balance(S, st.id, now).net <= 2; }

  // ---------- 月費(MonthlyFee,1.2.0) ----------
  // 每個月的月費就是一筆收費(feeKind "monthlyFee"),billMonth 是哪個月、total 是那個月說好上幾堂。
  // 收入照月份算,不照上了幾堂;沒上到的不會累積,只會變成補課額度。
  function monthStart(d, n) { return new Date(d.getFullYear(), d.getMonth() + (n || 0), 1); }
  /** 這一天的課算不算在月費裡 */
  function feeCovers(st, at) { return !!(st && st.fee) && monthStart(at) >= monthStart(st.fee.start); }
  function feesOf(S, studentId) {
    return S.packages.filter(function (p) { return p.feeKind === "monthlyFee" && p.studentId === studentId && !p.refundedAt; });
  }
  function feeOf(S, studentId, at) {
    return feesOf(S, studentId).filter(function (p) { return monthKey(p.billMonth) === monthKey(at); })[0] || null;
  }
  /** 這個月上了幾堂(算到 upTo 為止)、說好幾堂、哪幾個月還沒收。補課不算「第幾堂」 */
  function feeStanding(S, st, upTo) {
    var p = feeOf(S, st.id, upTo), mk = monthKey(upTo);
    return { lessons: S.sessions.filter(function (s) {
        return s.studentId === st.id && s.kind === "regular" && s.status === "attended" && monthKey(s.at) === mk && s.at <= upTo;
      }).length, planned: p ? p.total : st.fee.lessons,
      unpaid: feesOf(S, st.id).filter(function (x) { return x.awaiting; }) };
  }
  /** 「本月 2／4 堂」;long 是卡片上的大字「本月第 2 堂，共 4 堂」 */
  function feeText(f, long) {
    if (f.lessons > f.planned) return "本月已上 " + f.lessons + " 堂";
    return long && f.lessons > 0 ? "本月第 " + f.lessons + " 堂，共 " + f.planned + " 堂" : "本月 " + f.lessons + "／" + f.planned + " 堂";
  }
  /** 還沒收到的月費,舊的月份在前面 */
  function unpaidFees(S) {
    return S.packages.filter(function (p) { return p.feeKind === "monthlyFee" && p.awaiting && !p.refundedAt; })
      .sort(function (a, b) { return a.billMonth - b.billMonth; });
  }
  /** 補課額度:從請假、老師取消與補課紀錄算出來,不另外存。學生缺席不加。
   *  一個月最多補到說好的堂數——說好 4 堂、那個月有 5 個星期三,停掉一堂還是上了 4 堂,沒有東西要補。 */
  function makeups(S, st, now) {
    var today = sod(now), open = [], feeIds = {};
    feesOf(S, st.id).forEach(function (fee) {
      feeIds[fee.id] = true;
      var mk = monthKey(fee.billMonth), end = monthStart(fee.billMonth, 1), will = 0, absent = [];
      S.sessions.forEach(function (s) {
        if (s.studentId !== st.id || s.kind !== "regular" || monthKey(s.at) !== mk) return;
        if (s.status === "attended" || s.status === "planned") will++;
        if (s.status === "leave" || s.status === "teacherCancel") absent.push(s);
      });
      // 這個月接下來還會上的
      if (monthKey(now) === mk) for (var d = today; d < end; d = addDays(d, 1)) {
        daySpecs(S, d).forEach(function (sp) {
          if (sp.studentId === st.id && !sp.extraId && !recordAt(S, st.id, atTime(d, sp.start))) will++;
        });
      }
      var short = fee.total - will;
      if (short <= 0) return;
      absent.sort(function (a, b) { return a.at - b.at; }).slice(-short).forEach(function (s) {
        open.push({ at: s.at, expires: addDays(monthStart(fee.billMonth, st.fee.makeupMonths + 1), -1) });
      });
    });
    open.sort(function (a, b) { return (a.expires - b.expires) || (a.at - b.at); });
    var scheduled = 0;
    // 排好或上掉的補課,先用最快到期的那一次
    S.sessions.filter(function (s) {
      return s.studentId === st.id && s.kind === "makeup" && (s.status === "planned" || (s.status === "attended" && feeIds[s.packageId]));
    }).sort(function (a, b) { return a.at - b.at; }).forEach(function (s) {
      var day = sod(s.at), hit = open.filter(function (c) { return day >= monthStart(c.at, -1) && day <= c.expires; })[0];
      if (!hit) return;
      open.splice(open.indexOf(hit), 1);
      if (s.status === "planned") scheduled++;
    });
    var left = open.filter(function (c) { return c.expires >= today; });
    return { left: left, count: left.length, scheduled: scheduled, expired: open.length - left.length };
  }
  /** 「1 次（到 1/31）」;期限不只一個時寫最快的那個 */
  function makeupText(m) {
    if (!m.count) return "沒有";
    var by = m.left[0].expires, day = (by.getMonth() + 1) + "/" + by.getDate();
    return m.left.every(function (c) { return c.expires.getTime() === by.getTime(); })
      ? m.count + " 次（到 " + day + "）" : m.count + " 次，最快 " + day + " 到期";
  }

  /** 選要扣的包:未退費、未過期、有餘額。綁這個班的優先,其次通用;綁**別的班**的一律排除。
   *  同類之中最早到期先扣(無效期排最後),同到期日先買先扣。(selectPackageForDeduction) */
  function pickPackage(S, studentId, classId, at) {
    var c = S.packages.filter(function (p) {
      return p.studentId === studentId && p.feeKind === "tuition" && !p.refundedAt
        && !isExpired(p, at) && remaining(S, p) > 0
        && (p.classId === null || p.classId === classId);
    });
    c.sort(function (a, b) {
      var am = (a.classId !== null && a.classId === classId) ? 0 : 1;
      var bm = (b.classId !== null && b.classId === classId) ? 0 : 1;
      if (am !== bm) return am - bm;
      var ae = a.expires ? a.expires.getTime() : Infinity;
      var be = b.expires ? b.expires.getTime() : Infinity;
      if (ae !== be) return ae - be;
      return a.purchasedAt - b.purchasedAt;
    });
    return c[0] || null;
  }

  // ---------- 老師與拆帳 ----------
  /** 這一堂付老師多少。有指定授課項目(而且是這位老師的)就照那一項,否則照老師的預設拆帳。
   *  (SDTeacher.payout(itemID:)) */
  function payoutFor(teacher, price, itemId) {
    if (!teacher || teacher.isSelf) return 0;
    var r = itemOf(teacher, itemId) || teacher;
    if (r.mode === "share") return Math.round(price * r.sharePct / 100);
    return r.hourly;
  }
  /** 老師的某個授課項目;不屬於他(或被刪了)就是 null */
  function itemOf(teacher, itemId) {
    if (!teacher || !itemId || !teacher.items) return null;
    for (var i = 0; i < teacher.items.length; i++) if (teacher.items[i].id === itemId) return teacher.items[i];
    return null;
  }
  function rateText(t) {
    if (t.isSelf) return "我自己,不拆帳";
    return t.mode === "share" ? "拆帳 " + t.sharePct + "%" : "鐘點費 NT$" + t.hourly + " / 堂";
  }
  function teacherFor(S, teacherId) {
    if (teacherId) return byId(S.teachers, teacherId);
    for (var i = 0; i < S.teachers.length; i++) if (S.teachers[i].isSelf) return S.teachers[i];
    return null;
  }

  // ---------- 某一天的課 ----------
  function isMember(m, day) {
    var d = sod(day);
    if (d < sod(m.joinedAt)) return false;
    if (m.leftAt && d > sod(m.leftAt)) return false;
    return true;
  }

  /** 把一天攤平成每位學生一筆。團班 × 在籍成員;價格跟著班走;授課老師個別課讀時段、團班讀班。
   *  (LedgerService.daySpecs) */
  function daySpecs(S, day) {
    var dow = day.getDay(), out = [];
    S.slots.forEach(function (sl) {
      if (sl.dow !== dow) return;
      var startMin = toMin(sl.start), endMin = startMin + sl.minutes;
      if (sl.classId) {
        var c = byId(S.classes, sl.classId);
        if (!c || c.archivedAt) return;
        c.members.forEach(function (m) {
          if (!isMember(m, day)) return;
          var st = byId(S.students, m.studentId);
          if (!st || st.archivedAt) return;
          out.push({ slotId: sl.id, studentId: st.id, name: st.name, start: sl.start,
            startMin: startMin, endMin: endMin, classId: c.id, className: c.name,
            price: c.price, teacherId: c.teacherId || null, teacherItemId: c.teacherItemId || null });
        });
      } else {
        var st = byId(S.students, sl.studentId);
        if (!st || st.archivedAt) return;
        out.push({ slotId: sl.id, studentId: st.id, name: st.name, start: sl.start,
          startMin: startMin, endMin: endMin, classId: null, className: "",
          price: st.isTrial ? st.trialPrice : st.price, teacherId: sl.teacherId || null,
          teacherItemId: sl.teacherId ? (sl.teacherItemId || null) : null });
      }
    });
    return out.concat(extraSpecs(S, day, out));
  }

  /** 不在每週時段上的紀錄:臨時課(補課、加課),以及時段改過時間之後留下的舊紀錄。
   *  臨時課是單獨一位學生的一堂,不併進班的那一組;算在哪個班記在 chargeClassId,
   *  簽到時用它決定單價、扣哪個包、付哪位老師。(LedgerService.offSlotSessions) */
  function extraSpecs(S, day, weekly) {
    var d0 = sod(day).getTime(), taken = {};
    weekly.forEach(function (sp) { taken[sp.studentId + "|" + sp.startMin] = true; });
    var out = [];
    S.sessions.forEach(function (s) {
      if (sod(s.at).getTime() !== d0) return;
      var st = byId(S.students, s.studentId);
      if (!st || st.archivedAt) return;
      var startMin = s.at.getHours() * 60 + s.at.getMinutes();
      if (taken[s.studentId + "|" + startMin]) return;
      var c = s.classId ? byId(S.classes, s.classId) : null;
      out.push({ slotId: "x:" + s.id, extraId: s.id, studentId: st.id, name: st.name, start: fromMin(startMin),
        startMin: startMin, endMin: startMin + (s.minutes || 60), classId: null, className: "",
        chargeClassId: c ? c.id : null,
        price: st.isTrial ? st.trialPrice : (c ? c.price : st.price),
        teacherId: c ? (c.teacherId || null) : (s.teacherId || null),
        teacherItemId: c ? (c.teacherItemId || null) : (s.teacherItemId || null) });
    });
    return out;
  }

  /** 排一堂臨時課:一筆「預定」的紀錄。同一位學生同一分鐘已經有課(每週時段或另一堂)就不行——
   *  同一時刻的兩堂會落在同一筆紀錄上,第二堂永遠簽不到。(LedgerService.scheduleExtra) */
  function scheduleExtra(S, o) {
    var st = byId(S.students, o.studentId);
    if (!st) return { error: "noStudent" };
    var startMin = o.at.getHours() * 60 + o.at.getMinutes();
    var clash = daySpecs(S, o.at).some(function (sp) {
      return sp.studentId === o.studentId && sp.startMin === startMin;
    });
    if (clash || recordAt(S, o.studentId, o.at)) return { error: "slotTaken" };
    var c = o.classId ? byId(S.classes, o.classId) : null;
    var s = { id: newId("s"), studentId: st.id, at: o.at, slotId: null, classId: c ? c.id : null,
      status: "planned", extra: true, kind: st.isTrial ? "trial" : (o.kind || "makeup"), minutes: o.minutes || 60,
      price: 0, packageId: null, teacherId: c ? (c.teacherId || null) : (o.teacherId || null),
      teacherItemId: c ? (c.teacherItemId || null) : (o.teacherItemId || null),
      payout: 0, signature: null, signer: "" };
    S.sessions.push(s);
    return { session: s };
  }
  /** 取消臨時課:整筆刪掉。已上課的不行,要先撤銷簽到。調課排出來的那一堂連原本那一堂一起收回。 */
  function cancelExtra(S, id) {
    var s = byId(S.sessions, id);
    if (!s || s.status === "attended") return false;
    if (s.linkId) return cancelReschedule(S, id);
    S.sessions = S.sessions.filter(function (x) { return x.id !== id; });
    return true;
  }

  /** 單堂調課:原本那一堂記成 rescheduled(不扣、不算請假),新的時間排一堂預定的臨時課,兩筆互相指向。
   *  每週時段不動。只做個別課。(LedgerService.reschedule) */
  function reschedule(S, o) {
    var ex = recordAt(S, o.studentId, o.from);
    if (ex && ex.status === "attended") return { error: "attendedCannotMove" };
    if (ex && ex.status === "rescheduled") return { error: "alreadyMoved" };
    var r = scheduleExtra(S, { studentId: o.studentId, at: o.at, minutes: o.minutes, kind: "regular",
      teacherId: o.teacherId || null, teacherItemId: o.teacherItemId || null });
    if (r.error) return r;
    var orig = ex;
    if (!orig) {
      orig = { id: newId("s"), studentId: o.studentId, at: o.from, slotId: o.slotId || null, classId: null,
        kind: "regular", price: 0, packageId: null, teacherId: o.teacherId || null, payout: 0,
        signature: null, signer: "" };
      S.sessions.push(orig);
    }
    orig.status = "rescheduled"; orig.packageId = null; orig.price = 0; orig.payout = 0; orig.noShow = false;
    orig.linkId = r.session.id; r.session.linkId = orig.id;
    return { session: r.session, original: orig };
  }
  /** 取消調課:從哪一半都可以。新的那一堂已上課就不行。(LedgerService.cancelReschedule) */
  function cancelReschedule(S, id) {
    var s = byId(S.sessions, id);
    if (!s) return false;
    var other = s.linkId ? byId(S.sessions, s.linkId) : null;
    var orig = s.status === "rescheduled" ? s : other;
    var pairs = [[orig, s.status === "rescheduled" ? other : s]];
    // 整班調課:同一班、同一時刻調走的每一位一起收回
    if (orig && orig.classId) {
      S.sessions.forEach(function (x) {
        if (x !== orig && x.status === "rescheduled" && x.classId === orig.classId && sameMinute(x.at, orig.at)) {
          pairs.push([x, x.linkId ? byId(S.sessions, x.linkId) : null]);
        }
      });
    }
    if (pairs.some(function (p) { return p[1] && p[1].status === "attended"; })) return false;
    var drop = [];
    pairs.forEach(function (p) { if (p[0]) drop.push(p[0]); if (p[1]) drop.push(p[1]); });
    S.sessions = S.sessions.filter(function (x) { return drop.indexOf(x) < 0; });
    return true;
  }
  /** 整班調課:團班的一堂全班一起移,新的那堂算在班上(班級單價、班的包、班上的老師)。
   *  有人在新時間有課或已經簽到,整個不做。(LedgerService.rescheduleClass) */
  function rescheduleClass(S, o) {
    var c = byId(S.classes, o.classId);
    if (!c) return { error: "noClass" };
    var members = c.members.filter(function (m) {
      var st = byId(S.students, m.studentId);
      return st && !st.archivedAt && isMember(m, o.from);
    }).map(function (m) { return m.studentId; });
    for (var i = 0; i < members.length; i++) {
      var ex = recordAt(S, members[i], o.from);
      if (ex && ex.status === "attended") return { error: "memberAttended", name: byId(S.students, members[i]).name };
      if (ex && ex.status === "rescheduled") return { error: "alreadyMoved" };
    }
    var made = [];
    for (var j = 0; j < members.length; j++) {
      var r = scheduleExtra(S, { studentId: members[j], at: o.at, minutes: o.minutes, kind: "regular", classId: c.id });
      if (r.error) {
        S.sessions = S.sessions.filter(function (x) { return made.indexOf(x) < 0; });
        return { error: "memberBusy", name: byId(S.students, members[j]).name };
      }
      made.push(r.session);
    }
    made.forEach(function (n) {
      var orig = recordAt(S, n.studentId, o.from);
      if (!orig) {
        orig = { id: newId("s"), studentId: n.studentId, at: o.from, slotId: null, kind: "regular", price: 0,
          packageId: null, teacherId: c.teacherId || null, payout: 0, signature: null, signer: "" };
        S.sessions.push(orig);
      }
      orig.status = "rescheduled"; orig.classId = c.id; orig.packageId = null; orig.price = 0; orig.payout = 0;
      orig.noShow = false; orig.linkId = n.id; n.linkId = orig.id;
    });
    return { sessions: made };
  }
  /** 推薦空檔:避開這位學生與授課老師當天的其他課,學生平常的時間優先,在所有每週時段的範圍內,
   *  一天一個、由近到遠最多三個。(SlotSuggestion.suggest / LedgerService.suggestTimes) */
  function suggest(S, studentIds, teacherId, minutes, from, now, classId) {
    if (!Array.isArray(studentIds)) studentIds = [studentIds];
    var live = S.slots.filter(function (sl) {
      var st = sl.studentId ? byId(S.students, sl.studentId) : null, c = sl.classId ? byId(S.classes, sl.classId) : null;
      return (st && !st.archivedAt) || (c && !c.archivedAt);
    });
    var open = 9 * 60, close = 21 * 60;
    if (live.length) {
      open = Math.min.apply(null, live.map(function (sl) { return toMin(sl.start); }));
      close = Math.max.apply(null, live.map(function (sl) { return toMin(sl.start) + sl.minutes; }));
    }
    var mineClasses = S.classes.filter(function (c) {
      return c.members.some(function (m) { return m.studentId === studentIds[0] && !m.leftAt; });
    }).map(function (c) { return c.id; });
    var pref = [];
    // 整班:這個班平常的時間;個別:學生自己的時段與他上的班
    S.slots.filter(function (sl) {
      return classId ? sl.classId === classId : (sl.studentId === studentIds[0] || mineClasses.indexOf(sl.classId) >= 0);
    })
      .map(function (sl) { return toMin(sl.start); }).sort(function (a, b) { return a - b; })
      .forEach(function (m) { if (pref.indexOf(m) < 0) pref.push(m); });
    var out = [], start = sod(from > now ? from : now);
    for (var i = 0; i < 14 && out.length < 3; i++) {
      var day = addDays(start, i);
      var busy = activeSpecs(S, day).filter(function (sp) {
        return studentIds.indexOf(sp.studentId) >= 0 || (sp.teacherId || null) === (teacherId || null);
      });
      var free = function (s) {
        var e = s + minutes;
        if (s < open || e > close) return false;
        if (atTime(day, fromMin(s)) < now) return false;
        return !busy.some(function (b) { return Math.max(b.startMin, s) < Math.min(b.endMin, e); });
      };
      var pick = null;
      for (var k = 0; k < pref.length; k++) if (free(pref[k])) { pick = pref[k]; break; }
      if (pick === null) {
        var anchor = pref.length ? pref[0] : open, best = null;
        for (var m = open; m + minutes <= close; m += 30) {
          if (free(m) && (best === null || Math.abs(m - anchor) < Math.abs(best - anchor))) best = m;
        }
        pick = best;
      }
      if (pick !== null) out.push(atTime(day, fromMin(pick)));
    }
    return out;
  }

  /** 每週時段上的這一堂已經調到別天 */
  function movedAway(S, sp, day) {
    if (sp.extraId) return false;
    var r = recordAt(S, sp.studentId, atTime(day, sp.start));
    return !!(r && r.status === "rescheduled");
  }
  /** 這天真的要上的課:去掉調走的那幾堂(提醒卡、老師課表、月曆格、下次上課用) */
  function activeSpecs(S, day) {
    return daySpecs(S, day).filter(function (sp) { return !movedAway(S, sp, day); });
  }

  /** 正式的班依班分組;個別課依開始時間分組(同時段 = 一起上)。(LedgerMath.groupLessons) */
  function groupKey(sp) { return sp.classId ? "c:" + sp.classId : "i:" + sp.startMin; }
  function groupLessons(specs) {
    var buckets = {}, order = [];
    specs.forEach(function (s) {
      var k = groupKey(s);
      if (!buckets[k]) { buckets[k] = []; order.push(k); }
      buckets[k].push(s);
    });
    return order.map(function (k) {
      var e = buckets[k].slice().sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; });
      return { key: k, startMin: e[0].startMin, endMin: e[0].endMin, classId: e[0].classId,
        className: e[0].className, teacherId: e[0].teacherId, entries: e };
    }).sort(function (a, b) {
      if (a.startMin !== b.startMin) return a.startMin - b.startMin;
      return (b.classId ? 1 : 0) - (a.classId ? 1 : 0);
    });
  }

  /** 排課衝突。同時段是刻意的(同堂上課、同堂不同價),只抓:部分重疊,以及同一個人被排兩次。
   *  老師時間完全相同不報;學生即使完全相同也要報(兩堂都扣)。(LedgerMath.scheduleConflicts) */
  function conflicts(specs) {
    var v = specs.filter(function (s) { return s.endMin > s.startMin; });
    var found = {}, list = [];
    for (var i = 0; i < v.length; i++) {
      for (var j = i + 1; j < v.length; j++) {
        var a = v[i], b = v[j], ka = groupKey(a), kb = groupKey(b);
        if (ka === kb) continue;
        if (!(Math.max(a.startMin, b.startMin) < Math.min(a.endMin, b.endMin))) continue;
        var f = a.startMin <= b.startMin ? a : b, s2 = f === a ? b : a;
        var side = function (x) { return { key: groupKey(x), label: x.classId ? x.className : x.name,
          startMin: x.startMin, endMin: x.endMin }; };
        var c = null;
        if (a.studentId === b.studentId) {
          c = { kind: "student", studentId: a.studentId, name: a.name, first: side(f), second: side(s2) };
        } else if ((a.teacherId || null) === (b.teacherId || null)
                   && !(a.startMin === b.startMin && a.endMin === b.endMin)) {
          c = { kind: "teacher", teacherId: a.teacherId || null, first: side(f), second: side(s2) };
        }
        if (!c) continue;
        var id = c.kind + ":" + (c.studentId || c.teacherId || "me") + ":" + c.first.key + ":" + c.second.key;
        if (!found[id]) { found[id] = true; c.id = id; list.push(c); }
      }
    }
    return list.sort(function (x, y) {
      if (x.first.startMin !== y.first.startMin) return x.first.startMin - y.first.startMin;
      if (x.kind !== y.kind) return x.kind === "student" ? -1 : 1;
      return x.id < y.id ? -1 : 1;
    });
  }

  // ---------- 紀錄 ----------
  function recordAt(S, studentId, at) {
    for (var i = 0; i < S.sessions.length; i++) {
      var s = S.sessions[i];
      if (s.studentId === studentId && sameMinute(s.at, at)) return s;
    }
    return null;
  }
  var seq = 0;
  function newId(prefix) { seq += 1; return prefix + seq; }
  /** 還原備份之後呼叫:備份裡的編號可能比目前的流水號大,不往上推的話,新建的資料會撞號。 */
  function reserveIds(S) {
    ["students", "teachers", "classes", "slots", "packages", "sessions", "payments"].forEach(function (k) {
      (S[k] || []).forEach(function (x) {
        var m = /(\d+)$/.exec(String(x.id));
        if (m && +m[1] > seq) seq = +m[1];
      });
    });
  }

  /** 簽到。體驗生不扣堂、以體驗價認列;其餘扣一堂,記下當時的單價與應付外聘老師多少。
   *  noShow = 學生缺席:帳上與上課相同(扣堂、認列、外聘老師照領),只是標成缺席。
   *  體驗課沒有缺席扣堂(不收費),回傳 null。 */
  function attend(S, spec, at, noShow) {
    // 預定的那一筆(臨時課)就地改成已上課;其他已登記過的不重複簽
    var ex = recordAt(S, spec.studentId, at);
    if (ex && ex.status !== "planned") return null;
    var st = byId(S.students, spec.studentId);
    var trial = !!(st && st.isTrial);
    if (noShow && trial) return null;
    var classId = ex ? ex.classId : (spec.classId || null);
    // 收月費的:掛在那個月的月費上,收入照月份算,所以這一堂的單價是 0;外聘老師的抽成照平均一堂多少
    var fee = !trial && feeCovers(st, at);
    var pkg = trial ? null : fee ? feeOf(S, st.id, at) : pickPackage(S, spec.studentId, classId, at);
    // 有堂數包的照實付價算(10 堂收 7,000 → 每堂 700),沒有包的照單堂價格
    var list = trial ? st.trialPrice : spec.price;
    var price = fee ? 0 : pkg ? packageLessonPrice(S, pkg) : list;
    // 抽成照定價算:給家長的優惠是老師自己的決定,不會少付外聘老師
    var teacher = teacherFor(S, spec.teacherId), base = fee ? Math.round(st.fee.amount / st.fee.lessons) : list;
    if (ex) {
      ex.status = "attended"; ex.price = price; ex.packageId = pkg ? pkg.id : null;
      ex.teacherId = spec.teacherId || null; ex.payout = payoutFor(teacher, base, spec.teacherItemId);
      ex.teacherItemId = itemOf(teacher, spec.teacherItemId) ? spec.teacherItemId : null;
      ex.noShow = !!noShow;
      if (trial) ex.kind = "trial";
      return ex;
    }
    var s = { id: newId("s"), studentId: spec.studentId, at: at, slotId: spec.slotId || null,
      classId: classId, status: "attended", kind: trial ? "trial" : "regular",
      price: price, packageId: pkg ? pkg.id : null, teacherId: spec.teacherId || null,
      payout: payoutFor(teacher, base, spec.teacherItemId),
      teacherItemId: itemOf(teacher, spec.teacherItemId) ? spec.teacherItemId : null,
      signature: null, signer: "", noShow: !!noShow };
    S.sessions.push(s);
    return s;
  }
  /** 請假 / 老師取消:不扣堂、不認列、不產生應付。記成缺席的那一堂也能改過來(扣堂回補)。 */
  function mark(S, spec, at, status) {
    var ex = recordAt(S, spec.studentId, at);
    if (ex && ex.status === "planned") { ex.status = status; return ex; }
    if (ex && ex.noShow) {
      ex.status = status; ex.noShow = false; ex.packageId = null; ex.price = 0; ex.payout = 0;
      return ex;
    }
    if (ex) return null;
    var s = { id: newId("s"), studentId: spec.studentId, at: at, slotId: spec.slotId || null,
      classId: spec.classId || null, status: status, kind: "regular", price: 0, packageId: null,
      teacherId: spec.teacherId || null, payout: 0, signature: null, signer: "" };
    S.sessions.push(s);
    return s;
  }
  /** 撤銷簽到。臨時課退回「預定」(那一堂還排著);每週時段的課整筆拿掉,回到沒登記的樣子。 */
  function undo(S, sessionId) {
    var s = byId(S.sessions, sessionId);
    if (s && s.extra) {
      s.status = "planned"; s.packageId = null; s.price = 0; s.payout = 0; s.noShow = false;
      return;
    }
    S.sessions = S.sessions.filter(function (s) { return s.id !== sessionId; });
  }

  /** 已經過了時間、卻還沒有任何紀錄的課(近 14 天)。外聘老師不裝 App,
   *  沒有這份清單,漏登的那幾堂會安靜地不見。(LedgerMath.pendingConfirmations) */
  function pending(S, now) {
    var out = [], earliest = addDays(now, -14);
    for (var i = 0; i <= 14; i++) {
      var day = addDays(sod(now), -i);
      daySpecs(S, day).forEach(function (sp) {
        var at = atTime(day, sp.start);
        if (at > now || at < earliest) return;
        // 「預定」不算處理過:排好的補課,時間到了仍要有個結果
        var rec = recordAt(S, sp.studentId, at);
        if (!rec || rec.status === "planned") out.push({ spec: sp, at: at });
      });
    }
    return out.sort(function (a, b) { return b.at - a.at; });
  }

  /** 快到期或已過期、而且還有剩餘堂數的包。(LedgerMath.expiringPackages) */
  function expiring(S, now, within) {
    within = within === undefined ? 30 : within;
    var out = [];
    S.packages.forEach(function (p) {
      if (!p.expires || p.refundedAt || p.feeKind !== "tuition") return;
      var rem = remaining(S, p);
      if (rem <= 0) return;
      var forfeited = isExpired(p, now), daysLeft = daysBetween(now, p.expires);
      if (!forfeited && daysLeft > within) return;
      out.push({ pkg: p, remaining: rem, daysLeft: daysLeft, forfeited: forfeited,
        deferred: p.paid - consumedAmount(S, p) });
    });
    return out.sort(function (a, b) { return a.pkg.expires - b.pkg.expires; });
  }

  /** 一位老師的課表(nil 代表我自己)。團班算一堂,沒課的日子不出現。(LedgerMath.teacherSchedule) */
  function teacherSchedule(S, teacherId, from, nDays) {
    var out = [];
    for (var i = 0; i < nDays; i++) {
      var day = addDays(sod(from), i);
      var mine = activeSpecs(S, day).filter(function (sp) { return (sp.teacherId || null) === (teacherId || null); });
      if (!mine.length) continue;
      var lines = groupLessons(mine).map(function (g) {
        return { startMin: g.startMin, endMin: g.endMin, isClass: !!g.classId,
          title: g.classId ? g.className : g.entries[0].name,
          names: g.entries.map(function (e) { return e.name; }) };
      });
      out.push({ date: day, lines: lines });
    }
    return out;
  }

  /** 收據編號:年月 + 當月第幾張,例如 202611-003。(ReportBuilder.receiptNumber) */
  function receiptNumber(S, pkg) {
    var mk = monthKey(cashDate(pkg));
    var same = S.packages.filter(function (p) { return !p.awaiting && monthKey(cashDate(p)) === mk; })
      .sort(function (a, b) { return (cashDate(a) - cashDate(b)) || (a.id < b.id ? -1 : 1); });
    var n = same.indexOf(pkg) + 1, ns = String(n);
    while (ns.length < 3) ns = "0" + ns;
    return mk.replace("-", "") + "-" + ns;
  }

  /** 某一天的課量(月曆格)。total 取「應上」與「實際紀錄」較大者——臨時補課會讓紀錄多於預定;
   *  pending 是還沒處理的那幾堂,有的話徽章用強調色。(DayLoad) */
  function dayLoad(S, day) {
    var specs = activeSpecs(S, day), d0 = sod(day).getTime();
    var recorded = S.sessions.filter(function (s) { return sod(s.at).getTime() === d0 && s.status !== "rescheduled"; }).length;
    var pend = specs.filter(function (sp) {
      var r = recordAt(S, sp.studentId, atTime(day, sp.start));
      return !r || r.status === "planned";
    }).length;
    return { scheduled: specs.length, recorded: recorded, total: Math.max(specs.length, recorded), pending: pend };
  }

  /** 一位學生這個月:上課、請假、消耗了多少錢。(LedgerMath.monthlySummary) */
  function studentMonth(S, studentId, now) {
    var mk = monthKey(now), r = { attended: 0, makeups: 0, noShows: 0, leaves: 0, consumed: 0 };
    S.sessions.forEach(function (s) {
      if (s.studentId !== studentId || monthKey(s.at) !== mk) return;
      if (s.status === "attended") {
        r.attended++; r.consumed += s.price;
        if (s.kind === "makeup") r.makeups++;
        if (s.noShow) r.noShows++;
      }
      else if (s.status === "leave") r.leaves++;
    });
    var fee = feeOf(S, studentId, now);
    if (fee) r.consumed += fee.paid;
    return r;
  }

  /** 匯出報表前的摘要:目前狀況與要處理的事。(BusinessReport) */
  function reportSummary(S, now) {
    var r = { activeStudents: 0, spendable: 0, owed: 0, totalCollected: 0, liability: 0,
      expiringSoonLessons: 0, expiringSoonAmount: 0, renewalAlerts: 0, forfeitedLessons: 0, forfeitedAmount: 0 };
    S.students.forEach(function (st) {
      if (st.archivedAt) return;
      r.activeStudents++;
      var b = balance(S, st.id, now);
      r.spendable += b.spendable; r.owed += b.owed;
      if (needsRenewal(S, st, now)) r.renewalAlerts++;
    });
    S.packages.forEach(function (p) {
      if (!p.awaiting) r.totalCollected += p.paid;
      if (p.feeKind !== "tuition" || p.refundedAt) return;
      var deferred = p.paid - consumedAmount(S, p);
      if (isExpired(p, now)) { r.forfeitedAmount += deferred; r.forfeitedLessons += remaining(S, p); }
      else r.liability += deferred;
    });
    expiring(S, now, 30).forEach(function (e) {
      if (e.forfeited) return;
      r.expiringSoonLessons += e.remaining; r.expiringSoonAmount += e.deferred;
    });
    return r;
  }

  /** 本月對帳。收款用實際收費日期;教材費當月即認列;只有實際上到的課才認列、才產生應付。 */
  function monthSummary(S, now) {
    var mk = monthKey(now);
    var r = { collected: 0, material: 0, lessonIncome: 0, attended: 0, leaves: 0, cancels: 0,
      trials: 0, trialRevenue: 0, feeIncome: 0, makeups: 0, refunds: 0, liability: 0, forfeited: 0, teachers: [], payable: 0,
      lessonsUnpaid: 0, lessonsPaidLate: 0 };
    var taught = {}, feeCash = 0, begin = monthStart(now), next = monthStart(now, 1);
    S.packages.forEach(function (p) {
      var isFee = p.feeKind === "monthlyFee";
      if (isFee && !p.refundedAt && monthKey(p.billMonth) === mk) r.feeIncome += p.paid;
      if (!p.awaiting && monthKey(cashDate(p)) === mk) {
        r.collected += p.paid;
        if (isFee) feeCash += p.paid;
        if (p.feeKind === "material") r.material += p.paid;
      }
      if (p.refundedAt && monthKey(p.refundedAt) === mk) r.refunds += p.refundedAmount;
      if (p.feeKind !== "tuition" || p.refundedAt) return;
      var deferred = p.paid - consumedAmount(S, p);
      if (isExpired(p, now)) r.forfeited += deferred; else r.liability += deferred;
    });
    S.sessions.forEach(function (s) {
      if (s.status === "attended" && s.kind !== "trial") {
        var by = s.packageId ? byId(S.packages, s.packageId) : null;
        if (!(by && by.feeKind === "monthlyFee")) {
          // 這個月收到的錢,付的是以前月份上的課
          if (s.at < begin && by && !by.awaiting && monthKey(cashDate(by)) === mk) r.lessonsPaidLate += s.price;
          // 這個月上的課,到月底還沒收到錢。只比月份:同一個月先上課、後付錢,月底已經結清
          if (monthKey(s.at) === mk && (!by || by.awaiting || cashDate(by) >= next)) r.lessonsUnpaid += s.price;
        }
      }
      if (monthKey(s.at) !== mk) return;
      if (s.status === "attended") {
        r.attended++; r.lessonIncome += s.price; taught[s.studentId] = true;
        if (s.kind === "trial") { r.trials++; r.trialRevenue += s.price; }
        if (s.kind === "makeup") r.makeups++;
      } else if (s.status === "leave") r.leaves++;
      else if (s.status === "teacherCancel") r.cancels++;
    });
    r.studentsTaught = Object.keys(taught).length;
    // 外聘老師結算:這個月有課或有付款的才列。帶進 = 他上的課認列了多少;價差 = 帶進 − 應付,
    // 賠錢的班看得出來。(ReportBuilder.settlements)
    S.teachers.forEach(function (t) {
      if (t.isSelf) return;
      var payable = 0, paid = 0, lessons = 0, revenue = 0;
      S.sessions.forEach(function (s) {
        if (s.status === "attended" && s.teacherId === t.id && monthKey(s.at) === mk) {
          payable += s.payout; lessons++; revenue += s.price;
        }
      });
      S.payments.forEach(function (p) { if (p.teacherId === t.id && p.month === mk) paid += p.amount; });
      if (!lessons && !paid) return;
      var unpaid = Math.max(0, payable - paid);
      r.teachers.push({ teacher: t, lessons: lessons, revenue: revenue, payable: payable, paid: paid,
        unpaid: unpaid, margin: revenue - payable, isSettled: unpaid === 0 });
      r.payable += payable;
    });
    r.recognized = r.lessonIncome + r.material + r.feeIncome;
    // 新增預收只算真的先收的錢(1.10.0):沒收到的課、付以前的課、月費、試上都不是預收,各自另外列。
    // 五列加起來剛好是「收款 − 認列」,對得回上面兩個數字
    r.feeGap = r.feeIncome - feeCash;
    r.deferredChange = r.collected - r.recognized + r.lessonsUnpaid - r.lessonsPaidLate + r.feeGap + r.trialRevenue;
    r.net = r.recognized - r.payable;
    return r;
  }

  // ---------- 文案(ReportTemplate) ----------
  function salutation(st) {
    if (!st.guardianTitle) return st.name + "的家長";
    if (st.guardianTitle.indexOf(st.name) >= 0) return st.guardianTitle;
    return st.name + st.guardianTitle;
  }
  function signature(teacherName, studio) {
    if (studio && teacherName) return "— " + studio + " " + teacherName + " 老師";
    if (studio) return "— " + studio;
    if (teacherName) return "— " + teacherName + " 老師";
    return "— 老師";
  }
  /** 課前提醒。刻意不含電話與其他學生姓名:一位學生一張,不做總表。 */
  function reminderText(st, timeText, className, remaining, teacherName, studio) {
    var what = className ? className : st.subject + "課";
    var parts = [salutation(st) + "您好：提醒今天 " + timeText + " 有" + what + "，", "請準時上課。"];
    if (remaining !== null && remaining !== undefined) {
      if (remaining <= 0) parts.push("目前堂數已用完，方便的話今天一起處理續費。");
      else if (remaining <= 2) parts.push("上完這堂後剩 " + (remaining - 1) + " 堂，快到期了再麻煩您安排續費。");
      else parts.push("目前還有 " + remaining + " 堂。");
    }
    parts.push(signature(teacherName, studio));
    return parts.join("");
  }

  function money(n) {
    var s = "NT$" + Math.abs(n).toLocaleString("en-US");
    return n < 0 ? "−" + s : s;   // 負數不印成 NT$-100
  }

  return {
    sod: sod, addDays: addDays, toMin: toMin, fromMin: fromMin, atTime: atTime, monthKey: monthKey,
    daysBetween: daysBetween, byId: byId,
    usedLessons: usedLessons, remaining: remaining, isExpired: isExpired, cashDate: cashDate,
    consumedAmount: consumedAmount, packageLessonPrice: packageLessonPrice, settleWith: settleWith,
    renewalPlan: renewalPlan, renewalHeadline: renewalHeadline, balance: balance, balanceText: balanceText, needsRenewal: needsRenewal,
    pickPackage: pickPackage, payoutFor: payoutFor, rateText: rateText, teacherFor: teacherFor,
    daySpecs: daySpecs, groupKey: groupKey, groupLessons: groupLessons, conflicts: conflicts,
    monthStart: monthStart, feeCovers: feeCovers, feeOf: feeOf, feeStanding: feeStanding, feeText: feeText,
    unpaidFees: unpaidFees, makeups: makeups, makeupText: makeupText,
    recordAt: recordAt, newId: newId, reserveIds: reserveIds, attend: attend, mark: mark, undo: undo, pending: pending,
    scheduleExtra: scheduleExtra, cancelExtra: cancelExtra,
    reschedule: reschedule, cancelReschedule: cancelReschedule, movedAway: movedAway, activeSpecs: activeSpecs,
    itemOf: itemOf, suggest: suggest, rescheduleClass: rescheduleClass, isMember: isMember,
    expiring: expiring, teacherSchedule: teacherSchedule, receiptNumber: receiptNumber,
    monthSummary: monthSummary, dayLoad: dayLoad, studentMonth: studentMonth, reportSummary: reportSummary,
    salutation: salutation, signature: signature,
    reminderText: reminderText, money: money
  };
})();
if (typeof module !== "undefined") module.exports = R;
