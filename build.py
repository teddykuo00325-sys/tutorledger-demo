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
import sys

HERE = os.path.dirname(os.path.abspath(__file__))


def src(name):
    return io.open(os.path.join(HERE, "src", name), encoding="utf-8").read()


SITE = "https://teddykuo00325-sys.github.io/tutorledger-demo/"
APP_STORE = "https://apps.apple.com/tw/app/id6839103093"
# 網頁上給人點的按鈕用追蹤連結（ct=web），結構化資料與 llms.txt 維持乾淨網址
APP_STORE_CTA = APP_STORE + "?pt=129869390&amp;mt=8&amp;ct=web"
GOOGLE_PLAY = "https://play.google.com/store/apps/details?id=tw.tutorledger.app"
# Google Play 的追蹤:referrer 帶 utm_source=web,Play Console 的「取得使用者」報表看得到
GOOGLE_PLAY_CTA = GOOGLE_PLAY + "&amp;referrer=utm_source%3Dweb"
DESC = ("課約是台灣人開發的家教學生管理與堂數帳本 App（iPhone、Android）：學生資料、課表、堂數包一人一頁，下課一鍵扣堂、"
        "課後回報卡傳給家長、月底收款與認列收入分開對帳。學生資料只存在老師手機。可在網頁先玩示範。")

css, shell, rules, app = src("style.css"), src("shell.html"), src("rules.js"), src("app.js")
home = src("home.html").replace("{{APP_STORE}}", APP_STORE_CTA).replace("{{GOOGLE_PLAY}}", GOOGLE_PLAY_CTA)

# 常見問題只寫在 src/faq.json 一個地方:同一份資料產生畫面上的問答與給 Google 的 FAQPage,
# 兩邊不會說不一樣的話。
faq = json.loads(src("faq.json"))
faq_html = "".join(
    "    <details%s><summary>%s</summary><p>%s</p></details>\n"
    % (" open" if i == 0 else "", html.escape(f["q"]), html.escape(f["a"])) for i, f in enumerate(faq)
)

# 開發者日誌也只寫在 src/log.json(新的放最前面):同時產生首頁那一區與 llms.txt。
log = json.loads(src("log.json"))


def log_day(d):
    y, m, day = d.split("-")
    return "%d/%d" % (int(m), int(day))


log_rows = list(
    '      <li><div><time datetime="%s">%s</time><small>%s</small></div><div><h3>%s</h3><p>%s</p></div></li>'
    % (x["date"], log_day(x["date"]), html.escape(x["version"]), html.escape(x["title"]), html.escape(x["text"]))
    for x in log)
# 首頁只露出最近 3 則,更早的收起來
log_html = "    <ol class=\"entries\">\n" + "\n".join(log_rows[:3]) + "\n    </ol>"
if log_rows[3:]:
    log_html += ("\n    <details><summary>更早的更新</summary>\n    <ol class=\"entries\">\n"
                 + "\n".join(log_rows[3:]) + "\n    </ol></details>")


# ---------- 教學文章 ----------
# 每篇是 src/articles/<slug>.html:第一行 <!--{json}--> 放標題、描述、主圖,下面是內文。
# 產出 articles/<slug>.html、articles/index.html,並更新 sitemap.xml 與 llms.txt。
import re

ARTICLE_ORDER = ["tutor-student-management", "tutor-lesson-count", "tuition-receipt", "month-end-reconcile"]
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
        meta["body"] = raw[m.end():]
        found[meta["slug"]] = meta
    assert sorted(found) == sorted(ARTICLE_ORDER), sorted(found)
    return [found[s] for s in ARTICLE_ORDER]


# 首頁「教學文章」清單
articles = load_articles()
home_list = '<ul class="article-links">\n'
for a in articles:
    home_list += '      <li><a href="articles/' + a["slug"] + '.html">' + html.escape(a["title"]) + '</a></li>\n'
home_list += '      <li><a href="articles/">所有教學文章</a></li>\n    </ul>'
assert home.count("<!--ARTICLES-->") == 1
home = home.replace("<!--ARTICLES-->", home_list)

assert home.count("<!--FAQ-->") == 1
home = home.replace("<!--FAQ-->", faq_html)
assert home.count("<!--LOG-->") == 1
home = home.replace("<!--LOG-->", log_html)

# 開發者/網站本身:給搜尋引擎與 AI 助理知道「課約」是誰、怎麼聯絡、App 在哪裡下載
ORG = {
    "@type": "Organization",
    "@id": SITE + "#org",
    "name": "課約",
    "alternateName": "TutorLedger",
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
        "alternateName": "課約 TutorLedger 家教堂數帳本",
        "url": SITE,
        "inLanguage": "zh-Hant-TW",
        "publisher": {"@id": SITE + "#org"},
    },
    {
        "@context": "https://schema.org",
        "@type": "MobileApplication",
        "publisher": {"@id": SITE + "#org"},
        "name": "課約：家教堂數帳本",
        "alternateName": "TutorLedger",
        "description": DESC,
        "operatingSystem": "iOS, Android",
        "applicationCategory": "BusinessApplication",
        "inLanguage": "zh-Hant-TW",
        "countriesSupported": "TW",
        "url": SITE,
        "downloadUrl": [APP_STORE, GOOGLE_PLAY],
        "installUrl": [APP_STORE, GOOGLE_PLAY],
        "featureList": ["家教學生管理", "簽到扣堂", "課後回報卡", "課表放進手機行事曆", "請假、補課與調課紀錄", "排課衝突提醒",
                        "收款與認列收入分開對帳", "收據與退費", "團班", "外聘老師拆帳"],
        "screenshot": [SITE + "img/" + n + ".jpg" for n in ("today", "report", "reconcile", "students", "month")],
        "image": SITE + "og.jpg",
        "offers": {"@type": "Offer", "price": "0", "priceCurrency": "TWD"},
    },
    {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
            {"@type": "Question", "name": f["q"],
             "acceptedAnswer": {"@type": "Answer", "text": f["a"]}} for f in faq
        ],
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
demo_title = "<title>網頁示範｜課約 家教堂數帳本</title>\n"
font = ('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?'
        'family=Noto+Sans+TC:wght@400;500;700&family=Quicksand:wght@500;600;700&display=swap">\n')
# 首頁先用手機內建字型顯示,字型檔晚一點再套,第一屏不用等 Google Fonts
HOME_FONT_URL = "https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;700;900&display=swap"
home_font = ('<link rel="preconnect" href="https://fonts.googleapis.com">\n'
             '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
             '<link rel="stylesheet" href="%s" media="print" onload="this.media=\'all\'">\n'
             '<noscript><link rel="stylesheet" href="%s"></noscript>\n' % (e(HOME_FONT_URL), e(HOME_FONT_URL)))
style = "<style>\n" + css + "</style>\n"
body = shell + '\n<script>\n' + rules + "\n" + app + "\n</script>\n"

index = ('<!doctype html>\n<html lang="zh-Hant">\n<head>\n<meta charset="utf-8">\n'
         '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
         + title + icon_links('') + head_meta + home_font + "<style>\n" + src("home.css") + "</style>\n</head>\n<body>\n"
         + home + "</body>\n</html>\n")
io.open(os.path.join(HERE, "index.html"), "w", encoding="utf-8").write(index)
print("index.html", len(index.encode("utf-8")), "bytes")

# ---------- 網頁示範 ----------
DEMO_DESC = "不用下載，直接在網頁上試用課約：簽到扣堂、課後回報卡、月曆、對帳都能按。學生與金額全是假資料，重新整理就復原。"
demo_meta = ('<meta name="description" content="%s">\n' % e(DEMO_DESC)
             + '<link rel="canonical" href="%sdemo/">\n' % SITE
             + '<meta name="apple-itunes-app" content="app-id=6839103093">\n'
             + '<meta property="og:type" content="website">\n<meta property="og:locale" content="zh_TW">\n'
             + '<meta property="og:site_name" content="課約">\n<meta property="og:title" content="課約｜網頁示範">\n'
             + '<meta property="og:description" content="%s">\n' % e(DEMO_DESC)
             + '<meta property="og:url" content="%sdemo/">\n<meta property="og:image" content="%sog.jpg">\n' % (SITE, SITE)
             + '<meta name="twitter:card" content="summary_large_image">\n')
demo = ('<!doctype html>\n<html lang="zh-Hant">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
        '<style>html,body{margin:0}:root{padding-top:env(safe-area-inset-top,0px);'
        'padding-bottom:env(safe-area-inset-bottom,0px)}[hidden]{display:none!important}</style>\n'
        + demo_title + icon_links('../') + demo_meta + font + style + "</head>\n<body>\n" + body + "</body>\n</html>\n")
os.makedirs(os.path.join(HERE, "demo"), exist_ok=True)
io.open(os.path.join(HERE, "demo", "index.html"), "w", encoding="utf-8").write(demo)
print("demo/index.html", len(demo.encode("utf-8")), "bytes")

if len(sys.argv) > 1:
    fragment = demo_title + '<meta name="claude:viewport-fit-sides" content="cover">\n' + font + style + body
    io.open(sys.argv[1], "w", encoding="utf-8").write(fragment)
    print(sys.argv[1], len(fragment.encode("utf-8")), "bytes")


def ld_script(obj):
    body = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    body = body.replace("<", "\\u003c")
    return '<script type="application/ld+json">' + body + '</script>\n'


def page_head(title, desc, url, image, image_w, image_h, og_type, extra_ld):
    meta = '<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'
    meta += '<title>' + e(title) + '</title>\n'
    meta += icon_links('../')  # 文章都在 articles/ 底下
    meta += '<meta name="description" content="' + e(desc) + '">\n'
    meta += '<link rel="canonical" href="' + url + '">\n'
    meta += '<meta name="apple-itunes-app" content="app-id=6839103093">\n'
    meta += '<meta property="og:type" content="' + og_type + '">\n'
    meta += '<meta property="og:locale" content="zh_TW">\n<meta property="og:site_name" content="課約">\n'
    meta += '<meta property="og:title" content="' + e(title) + '">\n'
    meta += '<meta property="og:description" content="' + e(desc) + '">\n'
    meta += '<meta property="og:url" content="' + url + '">\n'
    meta += '<meta property="og:image" content="' + image + '">\n'
    meta += '<meta property="og:image:width" content="' + str(image_w) + '">\n'
    meta += '<meta property="og:image:height" content="' + str(image_h) + '">\n'
    meta += '<meta name="twitter:card" content="summary_large_image">\n'
    for x in extra_ld:
        meta += ld_script(x)
    head = '<!doctype html>\n<html lang="zh-Hant">\n<head>\n' + meta
    return head + '<style>\n' + src("article.css") + '</style>\n</head>\n<body>\n<main>\n'


UP = '..' + '/'
CTA = '<section class="cta">\n<h2>下課按一下，堂數、回報、對帳都記好</h2>\n'
CTA += '<p>課約是台灣人開發的家教堂數帳本 App，iPhone、Android 都能用。<strong>免費版可以管理 5 位學生</strong>，'
CTA += '簽到扣堂、回報家長、月底對帳都能用；學生資料只存在你的手機。</p>\n'
CTA += '<a class="btn" href="' + APP_STORE_CTA + '">到 App Store 免費下載</a>'
CTA += '<a class="btn" href="' + GOOGLE_PLAY_CTA + '">到 Google Play 免費下載</a>'
CTA += '<a class="btn ghost" href="' + UP + 'demo/">先玩網頁示範</a>\n</section>\n'

MAIL = 'tutorledger.app' + '@' + 'gmail.com'
FOOTER = '<footer>有問題或建議，歡迎來信：<a href="mailto:' + MAIL + '">' + MAIL + '</a>'
FOOTER += '　·　<a href="' + UP + 'privacy.html">隱私權政策</a>　·　<a href="./">所有教學文章</a></footer>\n'
FOOTER += '</main>\n</body>\n</html>\n'


def list_cards(items):
    out = ''
    for a in items:
        out += '<a class="list-card" href="' + a["slug"] + '.html"><strong>' + e(a["title"])
        out += '</strong><span>' + e(a["description"]) + '</span></a>\n'
    return out


def crumb(pos, name, item):
    return {"@type": "ListItem", "position": pos, "name": name, "item": item}


articles = load_articles()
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
    others = list(x for x in articles if x is not a)
    page = page_head(a["title"] + "｜課約", a["description"], url, image, 720, 900, "article",
                     list((ld_article, ld_crumbs)))
    page += '<nav class="crumbs"><a href="' + UP + '">課約</a> &rsaquo; <a href="./">教學文章</a></nav>\n'
    page += '<article>\n<h1>' + e(a["title"]) + '</h1>\n' + ACCENT + '\n'
    page += '<p class="meta">課約教學文章 &middot; ' + day + '</p>\n'
    page += '<figure class="hero"><img src="img/' + a["hero"] + '" alt="' + e(a["hero_alt"])
    page += '" width="720" height="900"></figure>\n'
    page += a["body"] + '</article>\n' + CTA
    page += '<section class="related"><h2>延伸閱讀</h2>\n' + list_cards(others) + '</section>\n'
    page += FOOTER
    out_path = os.path.join(HERE, "articles", a["slug"] + ".html")
    io.open(out_path, "w", encoding="utf-8").write(page)
    print("articles/" + a["slug"] + ".html", len(page.encode("utf-8")), "bytes")


idx_desc = "給家教老師與小型教室的實用教學：家教學生管理、堂數怎麼記、學費收據怎麼開、月底怎麼對帳。"
ld_index = {"@context": "https://schema.org", "@type": "CollectionPage", "name": "家教教學文章",
            "description": idx_desc, "url": SITE + "articles/", "inLanguage": "zh-Hant-TW",
            "isPartOf": {"@id": SITE + "#website"},
            "mainEntity": {"@type": "ItemList", "itemListElement": [
                {"@type": "ListItem", "position": i + 1, "name": a["title"],
                 "url": SITE + "articles/" + a["slug"] + ".html"} for i, a in enumerate(articles)]}}
ld_index_crumbs = {"@context": "https://schema.org", "@type": "BreadcrumbList",
                   "itemListElement": [crumb(1, "課約", SITE), crumb(2, "教學文章", SITE + "articles/")]}
index_page = page_head("家教教學文章｜課約", idx_desc, SITE + "articles/", SITE + "og.jpg", 1200, 628,
                       "website", list((ld_index, ld_index_crumbs)))
index_page += '<nav class="crumbs"><a href="' + UP + '">課約</a> &rsaquo; 教學文章</nav>\n'
index_page += '<h1>家教教學文章</h1>\n' + ACCENT + '\n<p class="meta">' + idx_desc + '</p>\n'
index_page += list_cards(articles) + CTA + FOOTER
io.open(os.path.join(HERE, "articles", "index.html"), "w", encoding="utf-8").write(index_page)

newest = max(a.get("updated", a["date"]) for a in articles)
pages = list()
pages.append(("", "2026-12-22"))
pages.append(("demo/", "2026-12-22"))
pages.append(("privacy.html", "2026-12-11"))
pages.append(("articles/", newest))
for a in articles:
    pages.append(("articles/" + a["slug"] + ".html", a.get("updated", a["date"])))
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
