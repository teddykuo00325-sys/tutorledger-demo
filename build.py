"""從 src/ 組出單一 HTML。

    python3 build.py                 # 產出 index.html(官方首頁)、demo/index.html(網頁示範)、文章
    python3 build.py fragment.html   # 另外產出不含 <html>/<head> 骨架的片段(claude.ai 會自己包)

規則在 src/rules.js(有測試),畫面在 src/app.js。改完先跑測試:
    /System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc src/rules.js test/rules.test.js
"""
import html
import io
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))


# ---------- 哪一版上架了 ----------
# src/live.json 寫每個平台、每一版的上架日期,還沒上架就留空白。上架後填日期、重跑 build,下面這些會自己換:
#   {{IF android-1.8.0}}上架後的句子{{ELSE}}上架前的句子{{END}}
#   條件可以用 + 接(都要成立)、| 接(有一個就好),前面加 ! 表示還沒上架。不能一層包一層。
#   src/log.json 的 "on" 寫這一則要等哪些版本:都沒上架就不出現,只有一邊上架會自動加「目前只有 … 版」。
# 預覽時不要改檔案,用環境變數:KEYUE_LIVE="ios-1.8.0=2026-12-28,android-1.8.0=2026-12-29" python3 build.py
LIVE = json.loads(io.open(os.path.join(HERE, "src", "live.json"), encoding="utf-8").read())
LIVE.update(x.split("=") for x in os.environ.get("KEYUE_LIVE", "").split(",") if x)
RELEASE_DAY = max(d for k, d in LIVE.items() if k != "android-overseas")  # 最近一次上架的日期,給 sitemap 用;Android 海外開放只影響英日文頁


def is_live(rule):
    def one(key):
        assert key.lstrip("!") in LIVE, key + " 不在 src/live.json"
        return bool(LIVE[key.lstrip("!")]) != key.startswith("!")
    return any(all(one(k) for k in part.split("+")) for part in rule.split("|"))


def by_live(text):
    text = re.sub(r"\{\{IF ([^}]+)\}\}(.*?)(?:\{\{ELSE\}\}(.*?))?\{\{END\}\}",
                  lambda m: m.group(2) if is_live(m.group(1)) else (m.group(3) or ""), text, flags=re.S)
    assert "{{IF" not in text and "{{END" not in text, "{{IF}} 沒有成對"
    return text


def src(name):
    text = by_live(io.open(os.path.join(HERE, "src", name), encoding="utf-8").read())
    # {{BADGES}} 是 App Store、Google Play 的官方徽章加上網頁試用體驗。
    # 徽章是官方原檔(img/badge/),不能改色、不能改圖;Apple 規定一個版面只放一個,所以每頁只用一次。
    return text.replace("{{BADGES}}", src("badges.html")) if "{{BADGES}}" in text else text


SITE = "https://keyueapp.com/"
APP_STORE = "https://apps.apple.com/tw/app/id6839103093"
# 網頁上給人點的按鈕用追蹤連結（ct=web），結構化資料與 llms.txt 維持乾淨網址
APP_STORE_CTA = APP_STORE + "?pt=129869390&amp;mt=8&amp;ct=web"
# 英文頁連到美國的商店頁,日文頁連到日本的
STORE_BY_LANG = {"en": APP_STORE.replace("/tw/", "/us/"), "ja": APP_STORE.replace("/tw/", "/jp/")}
GOOGLE_PLAY = "https://play.google.com/store/apps/details?id=tw.tutorledger.app"
# Google Play 的追蹤:referrer 帶 utm_source=web,Play Console 的「取得使用者」報表看得到
GOOGLE_PLAY_CTA = GOOGLE_PLAY + "&amp;referrer=utm_source%3Dweb"
DESC = ("家教老師教完課，還要對行事曆、傳訊息給家長、月底用計算機算學費。課約是台灣人開發的家教學生管理與堂數帳本 App，"
        "下課按簽到就扣堂數，回報卡傳給家長，月底對帳也算好了。iPhone、Android 都能用，學生資料只存在老師手機。")

css, shell, rules, app = src("style.css"), src("shell.html"), src("rules.js"), src("app.js")
home = src("home.html")

# 常見問題只寫在 src/faq.json 一個地方:同一份資料產生畫面上的問答與給 Google 的 FAQPage,
# 兩邊不會說不一樣的話。
faq = json.loads(src("faq.json"))
faq_html = "".join(
    "    <details%s><summary>%s</summary><p>%s</p></details>\n"
    % (" open" if i == 0 else "", html.escape(f["q"]), html.escape(f["a"])) for i, f in enumerate(faq)
)

# 開發者日誌也只寫在 src/log.json(新的放最前面):同時產生首頁的最新 3 則、/updates/ 與 llms.txt。
def log_entries():
    out = []
    for x in json.loads(src("log.json")):
        days = [LIVE[k] for k in x.get("on", [])]
        if "on" in x and not any(days):
            continue
        x.setdefault("date", min(d for d in days if d) if days else "")
        if not all(days):  # 只有一邊上架
            x["text"] += "目前只有 %s 版。" % ("iPhone" if any(k.startswith("ios") and LIVE[k] for k in x["on"]) else "Android")
        out.append(x)
    return sorted(out, key=lambda x: x["date"], reverse=True)  # 同一天的照檔案裡的順序


log = log_entries()


def log_day(d):
    y, m, day = d.split("-")
    return "%d/%d" % (int(m), int(day))


log_rows = list(
    '      <li><div><time datetime="%s">%s</time><small>%s</small></div><div><h3>%s</h3><p>%s</p></div></li>'
    % (x["date"], log_day(x["date"]), html.escape(x["version"]), html.escape(x["title"]), html.escape(x["text"]))
    for x in log)


def log_list(rows):
    return "    <ol class=\"entries\">\n" + "\n".join(rows) + "\n    </ol>"


def log_shots(rows):
    # "image" 是 img/ 裡的 App 畫面,只放更新日誌頁,首頁不放。圖還沒拍好就先不放;預覽時設 KEYUE_SHOTS=1 會留一格寫著缺圖
    out = []
    for x, row in zip(log, rows):
        if "image" in x:
            if os.path.exists(os.path.join(HERE, "img", x["image"])):
                shot = '<img class="shot" src="../img/%s" loading="lazy" width="680" height="%d" alt="%s">' % (x["image"], x["height"], html.escape(x["alt"]))
            else:
                print("  缺圖 img/%s(更新日誌 %s)" % (x["image"], x["version"]))
                shot = '<div class="shot todo">這裡放一張畫面：%s</div>' % html.escape(x["alt"]) if os.environ.get("KEYUE_SHOTS") else ""
            row = row.replace("</p></div></li>", "</p>" + shot + "</div></li>")
        out.append(row)
    return out


log_html = log_list(log_shots(log_rows))
home = home.replace("{{LOG}}", log_list(log_rows[:3]))

# ---------- 影片 ----------
# 資料在 src/videos.json,頁面裡寫 {{VIDEO:名稱}}。先只顯示封面,按了才換成 YouTube 的播放器(src/video.js)。
# 影片是中文,只放中文頁。
videos = json.loads(src("videos.json"))


def with_videos(text, up):
    """把 {{VIDEO:名稱}} 換成封面;回傳 (內文, 這頁影片的結構化資料)"""
    used = re.findall(r"\{\{VIDEO:([a-z-]+)\}\}", text)
    ld = []
    for name in used:
        v = videos[name]
        text = text.replace("{{VIDEO:%s}}" % name, (
            '<a class="yt" href="https://www.youtube.com/watch?v=%s" data-id="%s" data-title="%s" aria-label="播放影片：%s">'
            '<img src="%simg/video/%s" loading="lazy" width="1280" height="720" alt="%s">'
            '<span class="play" aria-hidden="true"></span><span class="len" aria-hidden="true">%d:%02d</span></a>')
            % (v["id"], v["id"], html.escape(v["name"]), html.escape(v["name"]), up, v["image"], html.escape(v["alt"]),
               v["seconds"] // 60, v["seconds"] % 60))
        ld.append({"@context": "https://schema.org", "@type": "VideoObject", "name": v["name"],
                   "description": v["description"], "thumbnailUrl": [SITE + "img/video/" + v["image"]],
                   "uploadDate": v["uploaded"], "duration": "PT%dM%dS" % divmod(v["seconds"], 60),
                   "embedUrl": "https://www.youtube.com/embed/" + v["id"], "inLanguage": "zh-Hant-TW",
                   "publisher": {"@type": "Organization", "@id": SITE + "#org", "name": "課約"}})
    if used:
        text += "<script>\n" + src("video.js") + "</script>\n"
    return text, ld


# ---------- 教學文章 ----------
# 每篇是 src/articles/<slug>.html:第一行 <!--{json}--> 放標題、描述、主圖,下面是內文。
# 產出 articles/<slug>.html、articles/index.html,並更新 sitemap.xml 與 llms.txt。

ARTICLE_ORDER = ["tutor-student-management", "tutor-lesson-count", "tuition-receipt", "month-end-reconcile",
                 "tutor-leave-rules", "tutor-fee-methods", "first-time-tutor", "exam-schedule-116", "cap-hard-questions", "freshman-tutor",
    "gsat-standards", "admission-results", "score-placement-guide", "tcte-standards",
                 "tutor-app-comparison", "piano-lesson-leave", "talent-class-refund",
                 "coach-contract-refund", "beauty-course-refund", "nail-booking-rules"]
ARTICLE_GROUPS = ["堂數、收據、對帳", "家教", "音樂、才藝", "健身、瑜珈、游泳", "美容、美甲"]
ACCENT = ('<div class="accent" aria-hidden="true"><span style="background:#9FDCD2"></span>'
          '<span style="background:#F6E9A8"></span><span style="background:#F08F9F"></span>'
          '<span style="background:#E7C3E0"></span><span style="background:#E5B04C"></span></div>')


def load_articles():
    found = {}
    folder = os.path.join(HERE, "src", "articles")
    for name in os.listdir(folder):
        if not name.endswith(".html"):
            continue
        raw = io.open(os.path.join(folder, name), encoding="utf-8").read()
        m = re.match(r"<!--(\{.*?\})-->\n", raw, re.S)
        assert m, name
        meta = json.loads(m.group(1))
        meta["body"] = by_live(raw[m.end():])
        # "live" 寫哪些版本上架會動到這篇的內容,上架那天自動當成更新日期
        meta["updated"] = max([meta.get("updated", meta["date"])] + [LIVE[k] for k in meta.get("live", [])])
        # 文章的問答寫在第一行的 "faq":{{FAQ}} 換成畫面上的問答,同一份也給 Google
        assert ("{{FAQ}}" in meta["body"]) == bool(meta.get("faq")), name
        meta["body"] = meta["body"].replace("{{FAQ}}", "\n".join(
            "<h3>%s</h3>\n<p>%s</p>" % (html.escape(f["q"]), html.escape(f["a"])) for f in meta.get("faq", [])))
        meta.setdefault("group", ARTICLE_GROUPS[0])
        assert meta["group"] in ARTICLE_GROUPS, name
        found[meta["slug"]] = meta
    assert sorted(found) == sorted(ARTICLE_ORDER), sorted(found)
    return [found[s] for s in ARTICLE_ORDER]


articles = load_articles()

# 影片頁 /videos/:影片是主角,下面放章節和逐字稿。按了才連到 YouTube,隱私權頁這樣寫的,不能改成自動載入。
WATCH = ["settle", "fee-table"]
VIDEO_DAY = "2026-12-27"  # 影片頁最後改的日期,給 sitemap 用

# ---------- 語言 ----------
# 中文是唯一的原稿。英文、日文用 src/i18n/<語言>.json 的對照表逐句換掉,
# 中文改了一句、對照表沒跟著改,build 會停下來列出缺的句子,不會漏出半中半英的頁面。
TOTALS_ALT = {"en": "Totals for December: $740 received, $670 earned, 17 lessons",
              "ja": "12月の集計：入金59,200円、実施分の売上53,600円、レッスン17回"}
LANGS = {"zh": {"label": "中文", "og": "zh_TW", "html": "zh-Hant"}}
for code in ("en", "ja"):
    LANGS[code] = dict(json.loads(src("i18n/" + code + ".json")), html=code)
SHARED = ("", "features/", "plans/", "faq/")  # 三種語言都有的頁
PRIVACY = ("zh", "en", "ja")  # 隱私權政策有哪些語言


def has_page(page, lang):
    return page in SHARED or (page == "tokushoho/" and lang == "ja") or (page == "privacy.html" and lang in PRIVACY)


CJK = re.compile("[\u3400-\u9fff]")


def translate(text, lang):
    if lang != "ja":  # <!--JA--> 裡面直接寫日文,只放在日文頁
        text = re.sub(r"[ \t]*<!--JA-->.*?<!--/JA-->\n|<!--JA-->.*?<!--/JA-->", "", text, flags=re.S)
    else:
        for block in re.findall(r"<!--JA-->(.*?)<!--/JA-->", text, re.S):
            LANGS["ja"]["strings"].update({x.strip(): x.strip() for x in re.findall(r">([^<]+)<", block)})
        text = text.replace("<!--JA-->", "").replace("<!--/JA-->", "")
    if lang == "zh":
        return text.replace("<!--ZH-->", "").replace("<!--/ZH-->", "").replace("<!--NOTE-->", "")
    table, missing = LANGS[lang]["strings"], set()
    text = re.sub(r"<!--ZH-->.*?<!--/ZH-->", "", text, flags=re.S)

    def say(s):
        if not CJK.search(s):
            return s
        core = s.strip()
        if core not in table:
            missing.add(core)
            return s
        return s.replace(core, table[core])

    def script(m):
        return re.sub(r"'([^'\n]*)'", lambda q: "'" + say(q.group(1)).replace("'", "\\'") + "'",
                      re.sub(r"(?m)^\s*//.*\n", "", m.group(0)))

    parts = re.split(r"(<script>.*?</script>)", text, flags=re.S)
    for i, part in enumerate(parts):
        if part.startswith("<script>"):
            parts[i] = script(re.match(r"(?s).*", part))
        else:
            part = re.sub(r'(alt|aria-label)="([^"]*)"', lambda m: '%s="%s"' % (m.group(1), html.escape(say(m.group(2)))), part)
            parts[i] = re.sub(r">([^<]+)<", lambda m: ">" + say(m.group(1)) + "<", part)
    assert not missing, (lang, sorted(missing))
    return "".join(parts)


def lang_url(code, page):
    return SITE + ("" if code == "zh" else code + "/") + page


def alternates(page):
    langs = [c for c in LANGS if has_page(page, c)]
    if len(langs) < 2:
        return ""
    out = "".join('<link rel="alternate" hreflang="%s" href="%s">\n' % (LANGS[c]["html"], lang_url(c, page)) for c in langs)
    return out + '<link rel="alternate" hreflang="x-default" href="%s">\n' % lang_url("en", page)


# ---------- 上方列與頁尾:全站同一份 ----------
NAV = [("features/", "功能"), ("plans/", "方案"), ("faq/", "常見問題"), ("articles/", "教學文章"), ("demo/", "網頁試用體驗")]


def fill(text, up, lang="zh"):
    """{{UP}} 是到網站根目錄的相對路徑,{{L}} 是到這個語言首頁的相對路徑"""
    root = up if lang == "zh" else up[3:]
    get = up + "get/" if lang == "zh" else (root or "") + "#download"
    store = STORE_BY_LANG.get(lang, APP_STORE)
    return (text.replace("{{APP_STORE}}", APP_STORE_CTA.replace(APP_STORE, store)).replace("{{GOOGLE_PLAY}}", GOOGLE_PLAY_CTA).replace("{{UP}}", up).replace("{{LC}}", lang).replace("{{L}}", root).replace("{{GET}}", get)
            .replace("{{PRIVACY}}", (root if lang in PRIVACY else up) + "privacy.html")
            .replace("{{HOME}}", root or "./").replace("{{NOTICE}}", up + "updates/" if lang == "zh" else root + "faq/"))


# ---------- 官網的瀏覽統計(GA4) ----------
# 填評估 ID(G- 開頭)才會有提示條和頁尾的「網站統計設定」,留空就什麼都不放。
# 只放在有頁尾的頁:示範頁、下載頁、隱私權頁、/stats/、/office/ 都沒有。
# KEYUE_GA= python3 build.py 可以做出沒有統計的版本;KEYUE_GA_DEBUG=1 只給本機測試用,資料會標成除錯
GA_ID = os.environ.get("KEYUE_GA", "G-YMVVC3M1VY")
assert re.fullmatch(r"(G-[A-Z0-9]+)?", GA_ID), GA_ID


def site_part(name, up, here="", lang="zh", notice=True):
    """name 是 header.html 或 footer.html;here 是目前所在的頁"""
    nav = ""
    for p, t in NAV:
        if lang != "zh" and p == "articles/":
            continue  # 教學文章只有中文
        base = "{{UP}}" if p in ("articles/", "demo/") else "{{L}}"
        nav += '    <a%s href="%s%s"%s>%s</a>\n' % (' class="sb-row"' if p == "demo/" else "", base, p,
                                                  ' aria-current="page"' if p == here else "", t)
    langs = ""
    for c in LANGS:
        page = here if has_page(here, c) else ""
        langs += '<a href="%s" lang="%s"%s>%s</a>' % ((up + ("" if c == "zh" else c + "/") + page) or "./", LANGS[c]["html"],
                                                     ' aria-current="true"' if c == lang else "", "{{%s}}" % c)
    reads = "".join('<a href="{{UP}}articles/%s.html">%s</a>' % (a["slug"], html.escape(a["short"]))
                    for a in (next(x for x in articles if x["group"] == g) for g in ARTICLE_GROUPS))
    reads += '<a href="{{UP}}articles/">全部文章</a><a href="{{UP}}videos/">教學影片</a>'
    text = src(name)
    if not notice:
        text = re.sub(r"<!--NOTICE-->.*?<!--/NOTICE-->", "", text, flags=re.S)
    elif lang != "zh" and is_live("android-overseas"):  # 英日文的公告換了,關過舊公告的人也要看得到
        text = text.replace("key = 'notice-", "key = 'notice-overseas-")
    if here == "privacy.html":  # 隱私權頁不提 iOS、Android,只留「下載」
        text = re.sub(r"<!--STORES-->.*?<!--/STORES-->", "", text, flags=re.S)
    text = text.replace("<!--STORES-->", "").replace("<!--/STORES-->", "")
    text = text.replace("<!--NOTICE-->", "").replace("<!--/NOTICE-->", "")
    if name == "footer.html":
        text = text.replace("{{GA_SET}}", '<button type="button" class="ga-set">網站統計設定</button>' if GA_ID else "")
        text += src("ga.html") if GA_ID else ""
    text = translate(text.replace("{{NAV}}", nav).replace("{{READS}}", reads), lang)
    text = text.replace("{{LANGS}}", langs).replace("{{LANG}}", LANGS[lang]["label"])
    for c in LANGS:
        text = text.replace("{{%s}}" % c, LANGS[c]["label"])
    return fill(text, up, lang).replace("{{GA_JS}}", re.sub(r"(?m)^\s*//.*\n|\s{2}// .*$", "", src("ga.js")).replace("{{GA_ID}}", GA_ID).replace("/*DEBUG*/", "debug_mode: true, " if os.environ.get("KEYUE_GA_DEBUG") else ""))


# 開發者/網站本身:給搜尋引擎與 AI 助理知道「課約」是誰、怎麼聯絡、App 在哪裡下載
ORG = {
    "@type": "Organization",
    "@id": SITE + "#org",
    "name": "課約",
    "alternateName": ["Keyue", "TutorLedger"],
    "url": SITE,
    "logo": SITE + "icon-192.png",
    "email": "tutorledger.app@gmail.com",
    "sameAs": [APP_STORE, GOOGLE_PLAY, "https://www.instagram.com/tutorledger.app",
               "https://www.threads.com/@tutorledger.app"],
}
ld = [
    dict({"@context": "https://schema.org"}, **ORG),
    {
        "@context": "https://schema.org",
        "@type": "WebSite",
        "@id": SITE + "#website",
        "name": "課約",
        "alternateName": ["Keyue", "TutorLedger", "課約 家教學生管理"],
        "url": SITE,
        "inLanguage": "zh-Hant-TW",
        "publisher": {"@id": SITE + "#org"},
    },
    {
        "@context": "https://schema.org",
        "@type": "MobileApplication",
        "publisher": {"@id": SITE + "#org"},
        # App Store 的名稱跟著 iPhone 1.8.0 一起換
        "name": "課約：家教學生管理・堂數帳本" if is_live("ios-1.8.0") else "課約：家教堂數帳本",
        "alternateName": ["Keyue", "TutorLedger"],
        "description": DESC,
        "operatingSystem": "iOS, Android",
        "applicationCategory": "BusinessApplication",
        "inLanguage": "zh-Hant-TW",
        "countriesSupported": "TW",
        "url": SITE,
        "downloadUrl": [APP_STORE, GOOGLE_PLAY],
        "installUrl": [APP_STORE, GOOGLE_PLAY],
        "featureList": ["家教學生管理", "簽到扣堂", "課後回報卡", "課表放進手機行事曆", "請假、補課與調課紀錄", "課程時間部分重疊提醒",
                        "收款與認列收入分開對帳", "續費提醒", "收據與退費", "一週課表", "團班", "外聘老師拆帳",
                        "合作教室薪資核對", "支出與本月淨收入"],
        "screenshot": [SITE + "img/" + n + ".jpg" for n in ("today", "report", "reconcile", "students", "month")],
        "image": SITE + "og.jpg",
        "offers": {"@type": "Offer", "price": "0", "priceCurrency": "TWD"},
    },
]
ld_html = "".join(
    '<script type="application/ld+json">%s</script>\n'
    % json.dumps(x, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") for x in ld
)
e = html.escape
head_meta = (
    '<meta name="description" content="%s">\n' % e(DESC)
    + '<link rel="canonical" href="%s">\n' % SITE
    + '<meta name="apple-itunes-app" content="app-id=6839103093">\n'
    + '<meta property="og:type" content="website">\n'
    + '<meta property="og:locale" content="zh_TW">\n'
    + '<meta property="og:site_name" content="課約">\n'
    + '<meta property="og:title" content="課約｜家教學生管理・堂數帳本 App">\n'
    + '<meta property="og:description" content="%s">\n' % e(DESC)
    + '<meta property="og:url" content="%s">\n' % SITE
    + '<meta property="og:image" content="%sog.jpg">\n' % SITE
    + '<meta property="og:image:width" content="1200">\n'
    + '<meta property="og:image:height" content="628">\n'
    + '<meta property="og:image:alt" content="課約 App 畫面示意：今日課表簽到後剩 8 堂，旁邊是課後回報卡">\n'
    + '<meta name="twitter:card" content="summary_large_image">\n'
    + ld_html
)
def icon_links(prefix):
    """分頁小圖示(favicon)與加到主畫面的圖示,用 App 圖示縮的。prefix 是到網站根目錄的相對路徑"""
    return ('<link rel="icon" type="image/png" sizes="32x32" href="' + prefix + 'favicon-32.png">\n'
            '<link rel="icon" type="image/png" sizes="192x192" href="' + prefix + 'icon-192.png">\n'
            '<link rel="apple-touch-icon" href="' + prefix + 'apple-touch-icon.png">\n')


title = "<title>課約｜家教學生管理・堂數帳本 App（台灣人開發）</title>\n"
demo_title = "<title>網頁示範｜課約 家教學生管理 App</title>\n"
style = "<style>\n" + css + "</style>\n"
body = fill(shell, "../") + '\n<script>\n' + rules + "\n" + app + "\n</script>\n"

home_zh, home_video = with_videos(home, "")
index = ('<!doctype html>\n<html lang="zh-Hant">\n<head>\n<meta charset="utf-8">\n'
         '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
         + title + icon_links('') + alternates("") + head_meta + "<style>\n" + src("bar.css") + src("site.css") + src("home.css") + src("video.css") + "</style>\n"
         + "".join('<script type="application/ld+json">' + json.dumps(x, ensure_ascii=False) + "</script>\n" for x in home_video)
         + "</head>\n<body>\n"
         + site_part("header.html", "") + fill(translate(home_zh, "zh"), "") + site_part("footer.html", "") + "</body>\n</html>\n")
io.open(os.path.join(HERE, "index.html"), "w", encoding="utf-8").write(index)
print("index.html", len(index.encode("utf-8")), "bytes")

# ---------- 下載頁 /get/ ----------
# QR Code 和「免費下載」按鈕都連到這裡:手機直接轉到自己的商店,電腦顯示兩顆按鈕。
get_page = src("get.html").replace("{{APP_STORE}}", APP_STORE_CTA).replace("{{GOOGLE_PLAY}}", GOOGLE_PLAY_CTA)
get_page = get_page.replace("{{ICONS}}", icon_links("../")).replace("{{SITE}}", SITE)
os.makedirs(os.path.join(HERE, "get"), exist_ok=True)
io.open(os.path.join(HERE, "get", "index.html"), "w", encoding="utf-8").write(get_page)

# ---------- 隱私權政策 ----------
# privacy.html、en/privacy.html、ja/privacy.html 的內文直接手寫在檔案裡;這裡只換掉標記中間的上方列和語言連結,內文不動。
# 中文是原稿:中文改了,英文、日文要一起改(下面會比對「最後更新」是同一天)。
policy = {}
for code in PRIVACY:
    out = "" if code == "zh" else code + "/"
    text = io.open(os.path.join(HERE, out + "privacy.html"), encoding="utf-8").read()
    bar = site_part("header.html", "../" * out.count("/"), "privacy.html", code, notice=False)
    bar = bar.replace('href="#download"', 'href="./#download"')  # 下載區在這個語言的首頁
    for tag, part in (("BAR-CSS", "<style>\n" + src("bar.css") + "</style>\n"), ("BAR", bar), ("LANGS", alternates("privacy.html"))):
        a, z = "<!--%s-->\n" % tag, "<!--/%s-->\n" % tag
        assert text.count(a) == 1 and text.count(z) == 1, (code, tag)
        text = text[:text.index(a) + len(a)] + part + text[text.index(z):]
    io.open(os.path.join(HERE, out + "privacy.html"), "w", encoding="utf-8").write(text)
    policy[code] = text
y, m, d = map(int, re.search(r"最後更新:(\d+) 年 (\d+) 月 (\d+) 日", policy["zh"]).groups())
policy_day = "%d-%02d-%02d" % (y, m, d)
MONTHS = "January February March April May June July August September October November December".split()
assert "Last updated: %s %d, %d" % (MONTHS[m - 1], d, y) in policy["en"], "英文隱私權政策的日期跟中文不一樣"
assert "最終更新日：%d年%d月%d日" % (y, m, d) in policy["ja"], "日文隱私權政策的最後更新日和中文不同"

# ---------- 網頁示範 ----------
DEMO_DESC = "不用下載，直接在網頁上試用課約：簽到扣堂、點選上課重點、做回報卡、提醒繳費、開收據、翻以前月份的帳。學生和金額都是假資料，重新整理就復原。"
demo_meta = ('<meta name="description" content="%s">\n' % e(DEMO_DESC)
             + '<link rel="canonical" href="%sdemo/">\n' % SITE
             + '<meta name="apple-itunes-app" content="app-id=6839103093">\n'
             + '<meta property="og:type" content="website">\n<meta property="og:locale" content="zh_TW">\n'
             + '<meta property="og:site_name" content="課約">\n<meta property="og:title" content="課約｜網頁示範">\n'
             + '<meta property="og:description" content="%s">\n' % e(DEMO_DESC)
             + '<meta property="og:url" content="%sdemo/">\n<meta property="og:image" content="%sog.jpg">\n' % (SITE, SITE)
             + '<meta name="twitter:card" content="summary_large_image">\n')
demo_ld = "".join('<script type="application/ld+json">' + json.dumps(x, ensure_ascii=False) + "</script>\n" for x in (
    {"@context": "https://schema.org", "@type": "WebPage", "name": "課約網頁示範", "url": SITE + "demo/", "inLanguage": "zh-Hant-TW",
     "description": "用假資料操作課約：簽到扣堂、看課後回報卡、對帳，不用下載。", "isPartOf": {"@id": SITE + "#website"},
     "publisher": {"@id": SITE + "#org"}},
    {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "課約", "item": SITE},
        {"@type": "ListItem", "position": 2, "name": "網頁示範", "item": SITE + "demo/"}]}))
demo = ('<!doctype html>\n<html lang="zh-Hant">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
        '<style>html,body{margin:0}:root{padding-top:env(safe-area-inset-top,0px);'
        'padding-bottom:env(safe-area-inset-bottom,0px)}[hidden]{display:none!important}</style>\n'
        + demo_title + icon_links('../') + demo_meta + demo_ld + style
        # 示範頁的手機要留完整高度,上方列跟著頁面捲走
        + "<style>\n" + src("bar.css") + ".sitebar { position: static; }\n"
        # 首頁用 demo/?embed 把這頁嵌進去,只留手機
        ".embed .sitebar, .embed .intro, .embed .tour, .embed .get, .embed .notes { display: none; }\n"
        ".embed body { background: none; } .embed .wrap.try { display: block; padding: 0; max-width: none; } .embed .wrap.try .phone { position: relative; top: 0; margin: 0; height: 100vh; border-radius: 0; box-shadow: none; }\n</style>\n"
        "<script>if (location.search === '?embed') document.documentElement.classList.add('embed');</script>\n</head>\n<body>\n"
        + site_part("header.html", "../", "demo/", notice=False) + body + "</body>\n</html>\n")
os.makedirs(os.path.join(HERE, "demo"), exist_ok=True)
io.open(os.path.join(HERE, "demo", "index.html"), "w", encoding="utf-8").write(demo)
print("demo/index.html", len(demo.encode("utf-8")), "bytes")

if len(sys.argv) > 1:
    fragment = demo_title + '<meta name="claude:viewport-fit-sides" content="cover">\n' + style + body
    io.open(sys.argv[1], "w", encoding="utf-8").write(fragment)
    print(sys.argv[1], len(fragment.encode("utf-8")), "bytes")


def ld_script(obj):
    body = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    body = body.replace("<", "\\u003c")
    return '<script type="application/ld+json">' + body + '</script>\n'


def page_head(title, desc, url, image, image_w, image_h, og_type, extra_ld, sheet="article.css", here="articles/", up="../", lang="zh"):
    meta = '<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'
    meta += '<title>' + e(title) + '</title>\n'
    meta += icon_links(up) + (alternates(here) if sheet == "home.css" else "")
    meta += '<meta name="description" content="' + e(desc) + '">\n'
    meta += '<link rel="canonical" href="' + url + '">\n'
    meta += '<meta name="apple-itunes-app" content="app-id=6839103093">\n'
    meta += '<meta property="og:type" content="' + og_type + '">\n'
    meta += '<meta property="og:locale" content="' + LANGS[lang]["og"] + '">\n<meta property="og:site_name" content="' + ("課約" if lang == "zh" else "Keyue") + '">\n'
    meta += '<meta property="og:title" content="' + e(title) + '">\n'
    meta += '<meta property="og:description" content="' + e(desc) + '">\n'
    meta += '<meta property="og:url" content="' + url + '">\n'
    meta += '<meta property="og:image" content="' + image + '">\n'
    meta += '<meta property="og:image:width" content="' + str(image_w) + '">\n'
    meta += '<meta property="og:image:height" content="' + str(image_h) + '">\n'
    meta += '<meta name="twitter:card" content="summary_large_image">\n'
    for x in extra_ld:
        meta += ld_script(x)
    head = '<!doctype html>\n<html lang="' + LANGS[lang]["html"] + '">\n<head>\n' + meta
    head += '<style>\n' + src("bar.css") + src("site.css") + src(sheet)
    head += (src("video.css") if any(x["@type"] == "VideoObject" for x in extra_ld) else "") + '</style>\n</head>\n<body>\n' + site_part("header.html", up, here, lang)
    return head + ('<main class="read">\n' if sheet == "article.css" else '<main>\n')


UP = '..' + '/'
CTA = '<section class="cta">\n<h2>下課按一下，堂數、回報、對帳都記好</h2>\n'
CTA += '<p>課約是台灣人開發的家教學生管理 App，iPhone、Android 都能用。<strong>免費版可以管理 5 位學生</strong>，'
CTA += '簽到扣堂、回報家長、月底對帳都能用；學生資料只存在你的手機。</p>\n'
CTA += '<a class="btn" href="' + APP_STORE_CTA + '">到 App Store 免費下載</a>'
CTA += '<a class="btn" href="' + GOOGLE_PLAY_CTA + '">到 Google Play 免費下載</a>'
CTA += '<a class="btn ghost" href="' + UP + 'demo/">先玩網頁示範</a>\n</section>\n'

FOOTER = '</main>\n' + site_part("footer.html", UP) + '</body>\n</html>\n'


def list_cards(items, dated=False):
    out = ''
    for a in items:
        out += '<a class="list-card" href="' + a["slug"] + '.html"><strong>' + e(a["title"])
        out += '</strong><span>' + e(a["description"]) + '</span>'
        if dated:
            day = a.get("updated", a["date"])
            out += '<time datetime="' + day + '">更新日期 ' + day.replace("-", "/") + '</time>'
        out += '</a>\n'
    return out


def crumb(pos, name, item):
    return {"@type": "ListItem", "position": pos, "name": name, "item": item}


# ---------- 功能、方案、常見問題、更新日誌 ----------
def write_page(slug, title, name, desc, content, extra_ld=(), lang="zh"):
    """slug 是 features、plans…,空字串是首頁(只有英日文用到,中文首頁在上面單獨組)"""
    here = slug + "/" if slug else ""
    out = ("" if lang == "zh" else lang + "/") + here
    up, url = "../" * out.count("/"), lang_url(lang, here)
    ld = list(extra_ld)
    if lang == "zh":
        content, video_ld = with_videos(content, up)
        ld += video_ld
    if slug:
        ld.append({"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            crumb(1, "課約" if lang == "zh" else "Keyue", lang_url(lang, "")), crumb(2, name, url)]})
    page = page_head(title, desc, url, SITE + "og.jpg", 1200, 628, "website", ld, "home.css", here, up, lang)
    body = fill(translate(content + (src("pages/cta.html") if slug else ""), lang), up, lang)
    for old, new in LANGS[lang].get("amounts", {}).items():  # 示範手機裡的金額和電話換成當地的
        body = body.replace(old, new)
    if lang != "zh":  # 還沒有這個語言的截圖:先不放那支手機,並列出缺哪一張,不要讓中文截圖混進英日文頁
        for name in re.findall(r'<div class="phone "><img src="(?:\.\./)*img/([a-z-]+\.jpg)"', body):
            if not os.path.exists(os.path.join(HERE, "img", lang, name)):
                print("  缺圖 img/%s/%s(%s)" % (lang, name, out + "index.html"))
                body = re.sub(r'<div class="phone "><img src="(?:\.\./)*img/%s"[^>]*></div>' % re.escape(name), "", body)
        body = body.replace('<div class="panel two"></div>', "")
    if slug == "features" and lang in TOTALS_ALT:  # 功能頁的對帳圖要跟旁邊的淨收入圖同一份資料;首頁繼續用 reconcile.jpg
        body, n = re.subn(r'(<img src="(?:\.\./)*img/)reconcile\.jpg("[^>]*? alt=)"[^"]*"',
                          lambda m: m.group(1) + "totals.jpg" + m.group(2) + '"' + TOTALS_ALT[lang] + '"', body)
        assert n == 1, "功能頁的對帳圖找不到"
    # 語言有自己的 App 截圖(img/en/)就換過去
    page += re.sub(r'((?:\.\./)*)img/([a-z-]+\.jpg)', lambda m: m.group(1) + "img/" + lang + "/" + m.group(2)
                   if os.path.exists(os.path.join(HERE, "img", lang, m.group(2))) else m.group(0), body)
    if lang == "en":  # 英文截圖的版面和中文不同,首頁小圖裁切的位置另外調
        page = page.replace("object-position:0 25%", "object-position:0 31%").replace("object-position:0 32%", "object-position:0 25%")
    elif lang == "ja":
        page = page.replace("object-position:0 25%", "object-position:0 30%").replace("object-position:0 32%", "object-position:0 37%")
    page += '</main>\n' + site_part("footer.html", up, here, lang) + '</body>\n</html>\n'
    os.makedirs(os.path.join(HERE, out), exist_ok=True)
    io.open(os.path.join(HERE, out, "index.html"), "w", encoding="utf-8").write(page)
    print(out + "index.html", len(page.encode("utf-8")), "bytes")


def faq_ld(items):
    return {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": f["q"], "acceptedAnswer": {"@type": "Answer", "text": f["a"]}} for f in items]}


def simple_head(h1, sub):
    return '<section class="ph"><div class="in slim">\n  <h1>' + h1 + '</h1>\n  <p class="sub">' + sub + '</p>\n'


write_page("features", "家教學生管理功能：簽到扣堂、課後回報卡、月底對帳｜課約", "功能",
           "課約的功能：下課簽到自動扣堂、課後回報卡傳給家長、續費提醒和收據、一週課表、月底對帳，補習班的薪資和房租支出也能一起算。",
           src("pages/features.html"))
write_page("plans", "免費版和完整版差在哪｜課約 家教學生管理 App", "方案",
           "課約免費版可以管理 5 位學生、1 個團班、1 間合作教室，簽到扣堂和課後回報卡都能用。完整版不限學生數，季訂 NT$599、年訂 NT$1,880、買斷 NT$2,490。",
           src("pages/plans.html"))
write_page("faq", "常見問題：費用、學生資料、換手機、對帳｜課約", "常見問題",
           "課約要錢嗎、學生資料會不會上傳、家長要不要裝 App、從 iPhone 換到 Android 資料怎麼帶、月底對帳怎麼算，13 個常見問題的回答。".replace("13", str(len(faq))),
           simple_head("常見問題", '找不到答案的話，寫信到 <a href="mailto:tutorledger.app@gmail.com">tutorledger.app@gmail.com</a>。')
           + '  <div class="qa">\n' + faq_html + '  </div>\n</div></section>\n',
           [faq_ld(faq)])
write_page("updates", "更新日誌：每一版改了什麼｜課約", "更新日誌",
           "課約 iPhone 版和 Android 版的更新紀錄，每一版改了什麼、為什麼這樣改。",
           simple_head("更新日誌", '每一版改了什麼、為什麼這樣改。用起來哪裡不順，寫信跟我說：<a href="mailto:tutorledger.app@gmail.com">tutorledger.app@gmail.com</a>')
           + log_html + '\n</div></section>\n')

# ---------- 英文、日文 ----------
MAIL_LINK = '<a href="mailto:tutorledger.app@gmail.com">tutorledger.app@gmail.com</a>'
for code in ("en", "ja"):
    t = LANGS[code]
    note = '<p class="note-lang">%s</p>'
    LANGS[code]["strings"].update({e(t[k]): e(t[k]) for k in ("note_demo", "note_shots")})
    home_body = re.sub(r"^<main>\n|</main>\n", "", home).replace("<!--NOTE-->", note % e(t["note_demo"]))
    home_app = dict(ld[2], name="Keyue", alternateName=["課約", "TutorLedger"], description=t["pages"][""][1],
                    url=lang_url(code, ""), featureList=t["features"])
    if code == "en":  # iPhone 版 1.1.0 起有英文、美國可以下載;Android 海外看 android-overseas
        stores = [STORE_BY_LANG["en"], GOOGLE_PLAY]
        home_app.update(inLanguage=["en", "ja", "zh-Hant-TW"], countriesSupported="US, JP, HK, SG, MY, TW", downloadUrl=stores, installUrl=stores,
                        offers={"@type": "Offer", "price": "0", "priceCurrency": "USD"},
                        screenshot=[x.replace("/img/", "/img/en/") for x in home_app["screenshot"]])
    else:  # iPhone 版 1.2.0 起有日文、日本可以下載
        stores = [STORE_BY_LANG["ja"], GOOGLE_PLAY]
        home_app.update(inLanguage=["ja", "en", "zh-Hant-TW"], countriesSupported="JP, US, HK, SG, MY, TW", downloadUrl=stores, installUrl=stores,
                        offers={"@type": "Offer", "price": "0", "priceCurrency": "JPY"},
                        screenshot=[x.replace("/img/", "/img/ja/") for x in home_app["screenshot"]])
    write_page("", *[t["pages"][""][i] for i in (0, 2, 1)], home_body, [ld[0], home_app], lang=code)
    for slug in ("features", "plans"):
        body_text = src("pages/" + slug + ".html").replace("<!--NOTE-->", note % e(t["note_shots"]))
        write_page(slug, *[t["pages"][slug][i] for i in (0, 2, 1)], body_text, lang=code)
    qa = "".join("    <details%s><summary>%s</summary><p>%s</p></details>\n" % (
        " open" if i < 3 else "", e(f["q"]), e(f["a"])) for i, f in enumerate(t["faq"]))
    # 問答和說明本來就是各語言寫好的,換掉中文標題後再放進去
    LANGS[code]["strings"].update({x: x for f in t["faq"] for x in (e(f["q"]), e(f["a"]))})
    LANGS[code]["strings"].update({x.strip(): x.strip() for x in t["faq_sub"].split("{mail}") if x.strip()})
    write_page("faq", *[t["pages"]["faq"][i] for i in (0, 2, 1)],
               simple_head("常見問題", t["faq_sub"].replace("{mail}", MAIL_LINK)) + '  <div class="qa">\n' + qa + '  </div>\n</div></section>\n',
               [faq_ld(t["faq"])], lang=code)



# ---------- 日文:特定商取引法に基づく表記 ----------
# 日本法律規定賣家要公開的資料,只有日文。姓名、地址、電話不要寫進網頁或這個 repo,有人來信要求才用 email 提供。
# 價格要跟日本 App Store 一致;動作環境要跟 App 專案的設定一致。
LAW_DAY = "2026-12-29"
LAW_CSS = (".law { margin: 32px 0 0; border-top: 1px solid var(--line); }\n"
           ".law > div { display: grid; grid-template-columns: 190px minmax(0, 1fr); gap: 4px 28px; padding: 18px 0; border-bottom: 1px solid var(--line); }\n"
           ".law dt { font-weight: 600; }\n.law dd { margin: 0; }\n.ph .law p { margin: 0; }\n.ph .law p + p, .ph .law ul + p { margin-top: 10px; }\n"
           ".law ul { margin: 0; padding-left: 1.2em; list-style: disc; }\n.law a { overflow-wrap: anywhere; }\n"
           "@media (max-width: 700px) { .law > div { grid-template-columns: minmax(0, 1fr); } }\n")
law_name, law_url = "特定商取引法に基づく表記", lang_url("ja", "tokushoho/")
law = page_head(law_name + "｜Keyue", "Keyue完全版の価格、お支払い、自動更新、解約、返金、動作環境のご案内です。", law_url, SITE + "og.jpg", 1200, 628, "website",
                [{"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
                    crumb(1, "Keyue", lang_url("ja", "")), crumb(2, law_name, law_url)]}], "home.css", "tokushoho/", "../../", "ja")
law = law.replace("</style>\n</head>", LAW_CSS + "</style>\n</head>", 1) + fill(src("pages/tokushoho.html"), "../../", "ja")
law += '</main>\n' + site_part("footer.html", "../../", "tokushoho/", "ja") + '</body>\n</html>\n'
os.makedirs(os.path.join(HERE, "ja", "tokushoho"), exist_ok=True)
io.open(os.path.join(HERE, "ja", "tokushoho", "index.html"), "w", encoding="utf-8").write(law)
print("ja/tokushoho/index.html", len(law.encode("utf-8")), "bytes")


def article_cta(line):
    return ('<section class="cta">\n<p>' + e(line) + '</p>\n<a class="btn" href="' + APP_STORE_CTA + '">App Store 下載</a>'
            '<a class="btn" href="' + GOOGLE_PLAY_CTA + '">Google Play 下載</a>\n</section>\n')


# 升學資訊的來源標記。Apple 一個標記要滿 5 次首次下載才顯示,所以共用 web-edu;Google Play 每頁各自一個。
def store_tags(page, campaign):
    page, n = re.subn(r'ct=web(?=")', "ct=web-edu", page)
    page, m = re.subn(r'utm_source%3Dweb(?=")', "utm_source%3Dweb%26utm_medium%3Darticle%26utm_campaign%3D" + campaign, page)
    assert n and m, "找不到商店按鈕"
    return page


os.makedirs(os.path.join(HERE, "articles"), exist_ok=True)
for a in articles:
    url = SITE + "articles/" + a["slug"] + ".html"
    image = SITE + "articles/img/" + a["hero"]
    day = a.get("updated", a["date"])
    org = {"@type": "Organization", "@id": SITE + "#org", "name": "課約", "url": SITE,
           "logo": {"@type": "ImageObject", "url": SITE + "icon-192.png"}}
    ld_article = {"@context": "https://schema.org", "@type": "Article"}
    ld_article["headline"] = a["title"]
    ld_article["description"] = a["description"]
    ld_article["abstract"] = a["answer"]
    ld_article["image"] = image
    ld_article["datePublished"] = a["date"]
    ld_article["dateModified"] = day
    ld_article["inLanguage"] = "zh-Hant-TW"
    ld_article["mainEntityOfPage"] = url
    ld_article["author"] = org
    ld_article["publisher"] = org
    ld_crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList"}
    ld_crumbs["itemListElement"] = list()
    ld_crumbs["itemListElement"].append(crumb(1, "課約", SITE))
    ld_crumbs["itemListElement"].append(crumb(2, "教學文章", SITE + "articles/"))
    ld_crumbs["itemListElement"].append(crumb(3, a["short"], url))
    others = [next(x for x in articles if x["slug"] == s) for s in a["related"]]  # 每篇自己指定,每篇都要有人連過去
    article_body, video_ld = with_videos(a["body"], UP)
    page = page_head(a["title"] + "｜課約", a["description"], url, image, 720, 900, "article",
                     [ld_article, ld_crumbs] + ([faq_ld(a["faq"])] if a.get("faq") else []) + video_ld)
    page += '<nav class="crumbs"><a href="' + UP + '">課約</a> &rsaquo; <a href="./">教學文章</a></nav>\n'
    page += '<article>\n<h1>' + e(a["title"]) + '</h1>\n' + ACCENT + '\n'
    page += '<p class="meta">課約教學文章 &middot; 更新日期 <time datetime="' + day + '">' + day + '</time></p>\n'
    page += '<p class="answer">' + e(a["answer"]) + '</p>\n'  # 開頭直接回答標題的問題
    page += '<figure class="hero"><img src="img/' + a["hero"] + '" alt="' + e(a["hero_alt"])
    page += '" width="720" height="900"></figure>\n'
    page += article_body + '</article>\n' + (article_cta(a["cta"]) if a.get("cta") else CTA)
    page += '<section class="related"><h2>延伸閱讀</h2>\n' + list_cards(others) + '</section>\n'
    page += FOOTER
    if a.get("campaign"):  # 整頁的商店按鈕(含上方選單)換成這一頁的來源標記
        page = store_tags(page, a["campaign"])
    out_path = os.path.join(HERE, "articles", a["slug"] + ".html")
    io.open(out_path, "w", encoding="utf-8").write(page)
    print("articles/" + a["slug"] + ".html", len(page.encode("utf-8")), "bytes")


idx_desc = "給家教、音樂才藝老師、教練和美業的文章：請假規則、收費方式、退費計算、學費收據和月底對帳，附範本和算好的例子。"
ld_index = {"@context": "https://schema.org", "@type": "CollectionPage", "name": "家教教學文章",
            "description": idx_desc, "url": SITE + "articles/", "inLanguage": "zh-Hant-TW",
            "isPartOf": {"@id": SITE + "#website"},
            "mainEntity": {"@type": "ItemList", "itemListElement": [
                {"@type": "ListItem", "position": i + 1, "name": a["title"],
                 "url": SITE + "articles/" + a["slug"] + ".html"} for i, a in enumerate(articles)]}}
ld_index_crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList",
                   "itemListElement": [crumb(1, "課約", SITE), crumb(2, "教學文章", SITE + "articles/")]}
index_page = page_head("教學文章：請假、收費、退費的範本與算法｜課約", idx_desc, SITE + "articles/", SITE + "og.jpg", 1200, 628,
                       "website", list((ld_index, ld_index_crumbs)))
index_page += '<nav class="crumbs"><a href="' + UP + '">課約</a> &rsaquo; 教學文章</nav>\n'
index_page += '<h1>教學文章</h1>\n' + ACCENT + '\n<p class="meta">' + idx_desc + '</p>\n'
for g in ARTICLE_GROUPS:
    index_page += '<h2>' + g + '</h2>\n' + list_cards([a for a in articles if a["group"] == g], dated=True)
index_page += CTA + FOOTER
io.open(os.path.join(HERE, "articles", "index.html"), "w", encoding="utf-8").write(index_page)

# ---------- 影片頁 ----------
def clock(s):
    return "%d:%02d" % divmod(s, 60)


os.makedirs(os.path.join(HERE, "videos"), exist_ok=True)
video_cards = ""
for name in WATCH:
    v = videos[name]
    url = SITE + "videos/" + v["slug"] + ".html"
    cover, watch_ld = with_videos("{{VIDEO:%s}}" % name, UP)
    starts = [c[0] for c in v["chapters"]] + [v["seconds"]]
    watch_ld[0].update(url=url, mainEntityOfPage=url, isPartOf={"@id": SITE + "#website"},
                       transcript="".join(p for _, p in v["transcript"]),
                       hasPart=[{"@type": "Clip", "name": c[1], "startOffset": c[0], "endOffset": starts[i + 1],
                                 "url": url + "?t=%d" % c[0]} for i, c in enumerate(v["chapters"])])
    crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        crumb(1, "課約", SITE), crumb(2, "教學影片", SITE + "videos/"), crumb(3, v["short"], url)]}
    page = page_head(v["title"] + "｜課約", v["description"], url, SITE + "img/video/" + v["image"], 1280, 720, "video.other",
                     watch_ld + [crumbs], here="videos/")
    page += '<nav class="crumbs"><a href="' + UP + '">課約</a> &rsaquo; <a href="./">教學影片</a></nav>\n'
    page += '<article>\n<h1>' + e(v["title"]) + '</h1>\n' + ACCENT + '\n'
    page += '<p class="meta">課約教學影片 &middot; ' + clock(v["seconds"]) + ' &middot; ' + v["date"] + '</p>\n'
    page += cover.replace('loading="lazy" ', '')
    page += '<p class="answer">' + e(v["answer"]) + '</p>\n<h2>章節</h2>\n<ol class="chapters">\n'
    for t, label in v["chapters"]:
        page += '  <li><a href="?t=%d" data-t="%d"><time>%s</time><span>%s</span></a></li>\n' % (t, t, clock(t), e(label))
    page += '</ol>\n'
    if "table" in v:
        page += '<h2>影片裡的學費表</h2>\n<div class="table-wrap"><table>\n'
        for i, row in enumerate(v["table"]):
            tag = "td" if i else "th"
            page += '  <tr>' + "".join("<%s>%s</%s>" % (tag, e(x), tag) for x in row) + '</tr>\n'
        page += '</table></div>\n'
    page += '<h2>逐字稿</h2>\n' + "".join('<h3>%s</h3>\n<p>%s</p>\n' % (e(h), e(p)) for h, p in v["transcript"])
    page += '<script>\n' + src("watch.js") + '</script>\n</article>\n' + CTA
    page += '<section class="related"><h2>延伸閱讀</h2>\n' + list_cards(
        [next(x for x in articles if x["slug"] == s) for s in v["read"]]).replace('href="', 'href="../articles/') + '</section>\n' + FOOTER
    io.open(os.path.join(HERE, "videos", v["slug"] + ".html"), "w", encoding="utf-8").write(page)
    video_cards += '<a class="list-card" href="%s.html"><strong>%s</strong><span>%s</span><time datetime="%s">%s</time></a>\n' % (
        v["slug"], e(v["title"]), e(v["description"]), v["date"], clock(v["seconds"]))
    print("videos/" + v["slug"] + ".html", len(page.encode("utf-8")), "bytes")
vid_desc = "家教老師算學費、記堂數、回報家長的教學影片，附章節和逐字稿，不想看影片也可以直接讀。"
page = page_head("教學影片：算學費、記堂數、回報家長｜課約", vid_desc, SITE + "videos/", SITE + "og.jpg", 1200, 628, "website", [
    {"@context": "https://schema.org", "@type": "CollectionPage", "name": "家教教學影片", "description": vid_desc, "url": SITE + "videos/",
     "inLanguage": "zh-Hant-TW", "isPartOf": {"@id": SITE + "#website"},
     "mainEntity": {"@type": "ItemList", "itemListElement": [
         {"@type": "ListItem", "position": i + 1, "name": videos[n]["title"], "url": SITE + "videos/" + videos[n]["slug"] + ".html"}
         for i, n in enumerate(WATCH)]}},
    {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        crumb(1, "課約", SITE), crumb(2, "教學影片", SITE + "videos/")]}], here="videos/")
page += '<nav class="crumbs"><a href="' + UP + '">課約</a> &rsaquo; 教學影片</nav>\n<h1>教學影片</h1>\n' + ACCENT
page += '\n<p class="meta">' + vid_desc + '</p>\n' + video_cards + CTA + FOOTER
io.open(os.path.join(HERE, "videos", "index.html"), "w", encoding="utf-8").write(page)

newest = max(a.get("updated", a["date"]) for a in articles)
pages = list()
pages.append(("", "2026-12-25"))
for slug, day in (("features/", "2026-12-27"), ("plans/", "2026-12-24"), ("faq/", "2026-12-24"), ("updates/", "2026-12-25")):
    pages.append((slug, day))
for code in ("en/", "ja/"):
    for slug in SHARED:
        pages.append((code + slug, "2026-12-27" if slug == "features/" else "2026-12-25"))
pages.append(("ja/tokushoho/", LAW_DAY))
pages.append(("demo/", "2026-12-31"))
for code in PRIVACY:
    pages.append((("" if code == "zh" else code + "/") + "privacy.html", policy_day))
pages.append(("articles/", newest))
for a in articles:
    pages.append(("articles/" + a["slug"] + ".html", a.get("updated", a["date"])))
for path in [""] + [videos[n]["slug"] + ".html" for n in WATCH]:
    pages.append(("videos/" + path, VIDEO_DAY))
# 這幾頁有跟著上架日期換的句子
pages = [(p, max(d, RELEASE_DAY, LIVE["android-overseas"] if p.startswith(("en/", "ja/")) else "") if p in ("", "updates/", "demo/", "features/", "plans/", "faq/", "articles/tutor-app-comparison.html")
          or p.startswith(("en/", "ja/")) and "privacy" not in p else d)
         for p, d in pages]
sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n'
sitemap += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
for path, day in pages:
    sitemap += '  <url>\n    <loc>' + SITE + path + '</loc>\n    <lastmod>' + day + '</lastmod>\n  </url>\n'
sitemap += '</urlset>\n'
io.open(os.path.join(HERE, "sitemap.xml"), "w", encoding="utf-8").write(sitemap)

article_lines = ""
for a in articles:
    article_lines += "- [" + a["title"] + "](" + SITE + "articles/" + a["slug"] + ".html)：" + a["description"] + "\n"
llms = src("llms.txt").replace("{{ARTICLES}}", article_lines).replace(
    "{{LOG}}", "".join("- %s（%s）%s：%s\n" % (x["date"], x["version"], x["title"], x["text"]) for x in log))
io.open(os.path.join(HERE, "llms.txt"), "w", encoding="utf-8").write(llms)
print("sitemap.xml", len(pages), "urls; llms.txt", len(articles), "articles")
