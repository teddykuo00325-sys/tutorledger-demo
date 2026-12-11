"""從 src/ 組出單一 HTML。

    python3 build.py                 # 產出 index.html(GitHub Pages 用)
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
DESC = ("課約是台灣人開發的家教堂數帳本 iPhone App：下課一鍵扣堂、課後回報卡用 LINE 傳給家長、"
        "月底收款與認列收入分開對帳。學生資料只存在老師手機。可在網頁先玩示範。")

css, shell, rules, app = src("style.css"), src("shell.html"), src("rules.js"), src("app.js")

# 常見問題只寫在 src/faq.json 一個地方:同一份資料產生畫面上的問答與給 Google 的 FAQPage,
# 兩邊不會說不一樣的話。
faq = json.loads(src("faq.json"))
faq_html = '<div class="faq">\n' + "".join(
    "      <h3>%s</h3>\n      <p>%s</p>\n" % (html.escape(f["q"]), html.escape(f["a"])) for f in faq
) + "    </div>"
assert shell.count("<!--FAQ-->") == 1
shell = shell.replace("<!--FAQ-->", faq_html)

ld = [
    {
        "@context": "https://schema.org",
        "@type": "MobileApplication",
        "name": "課約：家教堂數帳本",
        "alternateName": "TutorLedger",
        "description": DESC,
        "operatingSystem": "iOS",
        "applicationCategory": "BusinessApplication",
        "inLanguage": "zh-Hant-TW",
        "countriesSupported": "TW",
        "url": SITE,
        "downloadUrl": APP_STORE,
        "installUrl": APP_STORE,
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
    + '<meta property="og:title" content="課約｜台灣人開發的家教堂數帳本">\n'
    + '<meta property="og:description" content="%s">\n' % e(DESC)
    + '<meta property="og:url" content="%s">\n' % SITE
    + '<meta property="og:image" content="%sog.jpg">\n' % SITE
    + '<meta property="og:image:width" content="1200">\n'
    + '<meta property="og:image:height" content="628">\n'
    + '<meta property="og:image:alt" content="課約 App 畫面示意：今日課表簽到後剩 8 堂，旁邊是課後回報卡">\n'
    + '<meta name="twitter:card" content="summary_large_image">\n'
    + ld_html
)
title = "<title>課約｜台灣人開發的家教堂數帳本 App・網頁示範</title>\n"
font = ('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?'
        'family=Noto+Sans+TC:wght@400;500;700&family=Quicksand:wght@500;600;700&display=swap">\n')
style = "<style>\n" + css + "</style>\n"
body = shell + '\n<script>\n' + rules + "\n" + app + "\n</script>\n"

index = ('<!doctype html>\n<html lang="zh-Hant">\n<head>\n<meta charset="utf-8">\n'
         '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
         '<style>html,body{margin:0}:root{padding-top:env(safe-area-inset-top,0px);'
         'padding-bottom:env(safe-area-inset-bottom,0px)}[hidden]{display:none!important}</style>\n'
         + title + head_meta + font + style + "</head>\n<body>\n" + body + "</body>\n</html>\n")
io.open(os.path.join(HERE, "index.html"), "w", encoding="utf-8").write(index)
print("index.html", len(index.encode("utf-8")), "bytes")

if len(sys.argv) > 1:
    fragment = title + '<meta name="claude:viewport-fit-sides" content="cover">\n' + font + style + body
    io.open(sys.argv[1], "w", encoding="utf-8").write(fragment)
    print(sys.argv[1], len(fragment.encode("utf-8")), "bytes")
