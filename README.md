# 課約 TutorLedger・官方網站與網頁示範

- 官方首頁:<https://keyueapp.com/>
- 給家教老師試用的互動示範:<https://keyueapp.com/demo/>

真正的產品是 iPhone 與 Android App(另一個 private repo)。示範裡**全是假資料**,不上傳任何東西,重新整理就復原。

## 結構

```
src/rules.js     規則層:扣堂、選包、對帳、衝突、到期、待確認、外聘課表。純函式,不碰畫面
src/app.js       畫面與互動。所有計算都呼叫 rules.js,這裡只負責取資料與排版
src/style.css    樣式。色票對齊 iOS 版(BrandPrimary 四種版本),Liquid Glass 外觀
src/header.html、src/footer.html  全站共用的上方列與頁尾;src/bar.css 是上方列樣式(隱私權政策和網頁示範也用),src/site.css 是其他共用樣式
src/home.html    官方首頁內容;src/home.css 是首頁與內頁的版面
src/pages/       功能、方案頁的內容與頁尾前的下載區;常見問題和更新日誌由 JSON 產生
src/get.html     下載頁 /get/(QR Code 連到這裡,手機會直接轉到自己的商店);QR 圖是 img/qr.svg
src/shell.html   網頁示範的外框與說明文字
src/faq.json     /faq/ 常見問題(同時產生畫面與 FAQPage 結構化資料)
src/log.json     開發者日誌(同時產生首頁最新 3 則、/updates/ 與 llms.txt;新的放最前面)
src/articles/    教學文章原稿(第一行 JSON 放標題、描述、主圖);build 產出 articles/*.html
src/article.css  教學文章樣式
src/llms.txt     llms.txt 範本({{ARTICLES}} 由 build 填入)
img/             首頁用的 App 截圖
articles/img/    文章用圖:App 實際截圖(來自 TutorLedger/docs/AppStore截圖)與廣告素材
test/rules.test.js  規則測試
build.py         把 src/ 組成 index.html、教學文章、sitemap.xml 與 llms.txt
index.html       建置產物(GitHub Pages 直接服務這個檔)
```

## 改完之後

```bash
# 1. 規則測試(macOS 內建的 JavaScriptCore,不需要 node)
/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc src/rules.js test/rules.test.js

# 2. 組出 index.html
python3 build.py

# 3. 本機預覽
python3 -m http.server 8765    # 開 http://localhost:8765
```

**不要直接改 `index.html`**,它是建置產物,下次 build 會被蓋掉。

## 與 iOS 版的關係

規則是**簡化重寫**,不是共用程式碼。真正的規則在 iOS 版的 LedgerCore(219 條測試);
這裡的 67 條測試只確保示範頁自己說的話是對的。兩邊各寫一份必然會漂移——
所以這個示範頁只用來展示,不回頭影響產品。

規則層的註解標出了對應的 Swift 函式(例如 `pickPackage` ↔ `selectPackageForDeduction`),
iOS 版改了規則,要同步這裡時從那裡找。

## 隱私前提(示範頁也遵守)

- 分享給家長的卡片不放電話——圖片會被轉傳
- 課前提醒一位學生一張,不做全班總表
- 不做帳號、不做家長端、不上傳任何資料

## 英文版與日文版

- 首頁、功能、方案、常見問題有 `/en/` 和 `/ja/`，由 `build.py` 從同一份中文原稿產生；`en/`、`ja/` 資料夾不要手改。
- 譯文在 `src/i18n/en.json`、`src/i18n/ja.json`：`strings` 是中文對照表，`faq` 是各語言自己的問答，`pages` 是標題和描述。
- 中文改了句子，要一起改兩份對照表，不然 `build.py` 會停下來列出缺的句子。
- App 出英文或日文版、或在其他國家上架時，要改 `strings` 裡的公告和說明，以及 `faq` 的前三題。
- 上方列的公告在 `src/header.html`；換新公告時，把裡面的 `notice-1.0.8` 改成新的版本號，關過舊公告的人才會看到。
