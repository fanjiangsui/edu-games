# edu-games 學習小遊戲

給孩子玩的離線學習遊戲集合，網址：https://fanjiangsui.github.io/edu-games/

| 遊戲 | 路徑 | 說明 |
|---|---|---|
| 成語小達人 | `games/chinese-idiom/` | 500 個常用成語，注音、故事、計時計分、限時配對 |
| 話匣子 | `games/talkbox/` | 中英雙語聊天卡：快速抽卡 1,063 題＋30 張挑戰卡，另有 442 題「深度對話」（五層、道具卡、亮牌表態），可安裝成 PWA 離線用（題庫改 `parts/*.txt`，見該資料夾 README） |
| 西瓜飛鏢 | `games/watermelon-darts/` | 瞄準旋轉的西瓜，避開舊物品，三關挑戰（單檔 Canvas 遊戲） |
| 十萬個為什麼 | `games/why-game/` | 生活化「為什麼」四選一問答，1,500 題（孩子題 793、大人題 707，8 個分類各約 187 題），答完看有趣解釋；題庫改 `parts/*.txt` 後跑 `node build_questions.js`（會檢查格式與選項長度偏差）。題目由 AI 協助產生，未逐題校對，試玩中 |
| 頭頂猜猜樂 | `games/heads-up/` | 手機舉到額頭上，大家比手畫腳給提示，60／90 秒內猜越多越好；6 類 390 題（簡單／挑戰），往下翻＝猜對、往上翻＝跳過，也可點螢幕；題庫改 `assets/words.js` 後跑 `node check_words.js` |

## 結構

```
games/<遊戲>/      每個遊戲的資料與工具（game.json 是遊戲資訊）
docs/              打包結果，GitHub Pages 發佈這個資料夾
build_all.py       檢查並打包所有遊戲、產生首頁
```

## 更新流程

1. 修改 `games/<遊戲>/data/` 裡的資料（例如修正讀音、`tts-overrides.json` 朗讀同音字）
2. `python3 build_all.py`（會自動合併、檢查、打包；檢查有錯就不會打包）
3. commit 並 push，GitHub Pages 約 1～2 分鐘後更新

新增遊戲：在 `games/` 開一個資料夾，放 `game.json`，再放一個 `index.html`（單檔遊戲）或 `build_game.py`（需要打包的遊戲）。詳見 `build_all.py` 開頭說明。

需要 Python 3；資料格式檢查若要完整，需 `pip install jsonschema`。

## 說明

- 內容由 AI（Claude）協助產生與整理，未逐條人工校對；出處與典故標示「推測」或「待查」的部分不是事實陳述。
- 難度「入門／進階／高階」是遊戲自訂分級，不是教育部的年級規定。
