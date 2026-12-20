# 話匣子 Talk Box (PWA)

中英雙語聊天卡，純靜態網站，不需要後端，安裝後可離線使用。有兩個模式：

- **快速抽卡**：1,063 題 + 30 張挑戰卡，可依對象（親子／朋友）、等級（暖身／聊聊／走心）、類型篩選，另有「練英文」模式。
- **深度對話**：442 題原創題目，分五層（破冰、日常與喜好、價值觀、情感、身份與意義），
  有開場儀式、換題、請人代答、追問與回應提示、先安靜想幾秒、同意／不同意一起亮牌、
  道具卡（跳過、指定、反轉、同場加映）、遊戲中記下想法、結尾收集感想。可中途離開再繼續。

## 檔案
- `index.html` 主程式（單檔，無外部資源，系統字型）
- `questions.js` 快速抽卡題庫（由 `build_questions.js` 產生，請勿手改）
- `parts/L*.txt` 快速抽卡原始檔，格式 `對象|類型|中文|English`（對象：`f` 親子、`p` 朋友、`fp` 兩者）
- `deep-data.js` 深度對話題庫（由 `build_deep.js` 產生，請勿手改）
- `deep-app.js` 深度對話的遊戲邏輯（手寫）
- `parts/deep_L1~L4.txt` 深度題目，格式 `對象|q 或 vote|中文|English`（vote 是同意／不同意題）
- `parts/deep_ice.txt` 破冰活動，`parts/deep_followups.txt` 追問，`parts/deep_responses.txt` 回應，
  `parts/deep_closing.txt` 收尾題，`parts/deep_misc.json` 開場白、層級說明、道具卡文字
- `sw.js` 離線快取；`manifest.webmanifest` 安裝設定；`icons/` 圖示
- `build_questions.js` 合併並檢查題庫；`make_icons.py` 產生圖示

## 部署到 GitHub Pages
1. 把整個資料夾放進你的 repo（例如 `talkbox/`），或單獨建一個 repo。
2. Settings → Pages → 選分支與資料夾。網址會是 `https://<帳號>.github.io/<repo>/`（或 `/talkbox/`）。
3. 所有路徑都是相對路徑，放在子目錄也能運作。PWA 必須走 HTTPS，GitHub Pages 預設就是。

## 安裝到手機
- Android（Chrome）：開啟網址 → 右上角「安裝到手機」按鈕，或選單 → 安裝應用程式。
- iPhone（Safari）：分享 → 加入主畫面。

## 更新題庫
1. 編輯 `parts/*.txt`，然後執行 `node build_questions.js`（快速抽卡）和 `node build_deep.js`（深度對話）。
   兩支都會檢查欄位、重複題、類型是否正確；深度對話還會擋掉幾個我刻意避開的外部商品用語。
2. 把 `sw.js` 的 `VERSION` 改成新版本號（目前是 `talkbox-v5`，下次改成 `talkbox-v6`）。
3. 推上 GitHub。手機端會在下次開啟時更新（第二次開啟生效）。

## 本機測試
`python3 -m http.server 8000` 後開 `http://localhost:8000`。Service worker 只在 localhost 或 HTTPS 下運作。

## 資料與隱私
- 玩家名字、設定、收藏、遊戲中記下的想法，都只存在這支手機的瀏覽器裡（localStorage），不會上傳。
- 深度對話可以中途離開，下次開啟會出現「繼續上一場」。按「再玩一次」會清掉上一場的進度。
