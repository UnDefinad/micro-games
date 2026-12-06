# 微型遊戲規格 v1

這份文件是**製作新遊戲時唯一需要讀的東西**。照著做，把資料夾放進 `games/` 推上去，網站就會自動多一款遊戲，不需要也**不可以**修改網站其他檔案。

網站主要給**手機**玩，受眾包含外國人：**英文為主，所有玩家看得到的文字都要附繁體中文**。

## 1. 資料夾

```
games/
  2026-12-02-star-catch/     ← 資料夾名稱 = 遊戲 id
    game.json                ← 必要：遊戲資料
    index.html               ← 必要：遊戲本體（入口）
    cover.svg                ← 建議：封面 16:9（640×360），封面上的字用英文；也可用 .png / .webp
    （其他素材自由放，總大小 ≤ 5MB）
```

- id 格式：`YYYY-MM-DD-英文短名`，只能用小寫英數和 `-`
- 同一天多款就換短名
- `_` 開頭的資料夾（例如 `_template`）不會上架

## 2. game.json

**雙語欄位**寫成 `{ "en": "...", "zh": "..." }`。`en` 必填；`zh` 缺少時中文介面會自動顯示英文（建置時會警告）。也可以只寫一個字串（兩種語言都顯示同一段，適合 `"ms"` 這種單位）。

| 欄位 | 必填 | 雙語 | 說明 |
|---|---|---|---|
| `id` | ✔ | | 必須等於資料夾名稱 |
| `title` | ✔ | ✔ | 遊戲名稱 |
| `description` | ✔ | ✔ | 一兩句玩法說明 |
| `date` | ✔ | | 上架日期 `YYYY-MM-DD`，決定排序 |
| `tags` | | | 英文小寫 id 陣列。優先使用：`action` `arcade` `casual` `dodge` `reaction` `one-button` `one-hand` `puzzle` `physics` `rhythm` `strategy` `platformer` `shooter` `idle` `math` `word` `memory` `timing` `racing` `sports` `survival` `endless` `simulation` `brain-teaser`（這些網站會自動翻譯） |
| `author` | | | `{ "name": "HSU" }` |
| `entry` | | | 入口檔，預設 `index.html` |
| `cover` | | | 封面檔名 |
| `controls` | | ✔ | 操作說明，**先寫觸控**，例如 `{"en":"Drag to move","zh":"拖曳移動"}` |
| `orientation` | | | `landscape`（預設）或 `portrait`。手機直拿玩的選 `portrait` |
| `scoreLabel` | | ✔ | 成績名稱，例如 `{"en":"High score","zh":"最高分"}` |
| `scoreUnit` | | ✔ | 單位，例如 `{"en":"pts","zh":"分"}`、`"ms"` |
| `scoreOrder` | | | `desc`＝越大越好（預設）；`asc`＝越小越好（計時類） |
| `achievements` | | | `[{ "id", "name", "desc", "icon" }]`，`name`、`desc` 雙語，id 不可重複，建議 2–4 個 |
| `video` | | | YouTube Short 網址，詳情頁會出現按鈕 |
| `sdk` | | | 固定填 `1` |

## 3. 和網站溝通：MicroGame SDK

在 `index.html` 的 `<head>` 加入：

```html
<script src="../../sdk/microgame.js"></script>
```

```js
MicroGame.ready().then(({ best, achievements, save, lang }) => { /* 讀取上次紀錄 */ });
MicroGame.score(123);        // 每局結束回報一次成績，網站自動判斷是否破紀錄
MicroGame.unlock('id');      // 解鎖成就，id 必須寫在 game.json 裡
MicroGame.save({ lv: 3 });   // 選用：存檔（JSON，≤ 64KB），下次從 ready() 的 save 拿回
MicroGame.lang               // 'en' 或 'zh'
MicroGame.t({ en: 'Tap to start', zh: '點擊開始' })  // 依目前語言取字
```

遊戲內文字一律集中在一個 `T` 物件，用 `MicroGame.t()` 取用（見模板）。不要把任何中文或英文字串直接寫死在畫面上。

## 4. 執行環境限制（很重要）

遊戲在**沙盒 iframe** 中**滿版**執行（網站會隱藏所有介面，只留右上角一個離開按鈕，手機上會嘗試全螢幕）：

- ❌ 不能用 `localStorage`、`sessionStorage`、`cookie`、`IndexedDB`（會報錯），存檔一律用 `MicroGame.save`
- ❌ 不能用 `alert` / `confirm` / `prompt`，不能開新視窗或跳轉頁面
- ❌ 不要載入外部網路資源（CDN、字型、API），所有東西放在資料夾裡
- ✔ **盡量做成單一 `index.html`**：圖片、音效用程式繪製／合成，或用 data URI 內嵌。網站會把 SDK 直接注入遊戲頁，所以單檔遊戲在任何環境都不需要額外請求；另外放的素材檔在需要登入的預覽環境可能載不到（GitHub Pages 上沒問題）
- ❌ 右上角約 120×56px 會被離開按鈕和最佳成績蓋住，不要把重要按鈕放那裡
- ✔ **手機優先**：以觸控為主要操作，按鈕至少 44px，字體至少 16px；同時支援鍵盤
- ✔ 畫面要跟著視窗大小縮放（監聽 `resize`、支援高 DPI），直放、橫放手機都要能玩
- ✔ `html, body` 加上 `touch-action: none; user-select: none;`，避免手勢捲動或選取文字
- ✔ 開頭要有「點擊開始」畫面，結束後能直接再玩一局
- ✔ 單獨打開 `index.html` 也要能玩（SDK 會自動切成離線模式）

## 4.5 可以用的資源

- **像素特效**：可以使用 pixelfx（https://github.com/patch-gg/pixelfx，MIT），用 esbuild 只打包需要的特效，內嵌進 `index.html`。做法參考 `tools/rune-siege/`。
- 精靈圖建議用字串陣列在程式裡畫（見 Rune Siege），不需要圖片檔。
- 遊戲 HTML 可以很大（數百 KB 沒問題），重點是單一檔案、不連外網。

## 5. 上傳前檢查

```bash
node scripts/build-catalog.mjs --check games/2026-12-02-star-catch
```

顯示 `✓` 才推；`✗` 會列出要修的地方；`!` 是缺中文的提醒。就算推上去的遊戲有錯，網站也只會跳過那一款。

## 6. 最小範例

直接複製 `games/_template/`，改資料夾名稱、`game.json` 的 id / title / date，再改 `index.html` 裡「遊戲本體」和 `T` 文字那兩段即可。


## 7. 設計流程（自動排程必讀）

每天的新遊戲照這個流程做，不可跳過第 1、3 步。目標：**拿掉題材知識，這款遊戲依然有理由讓人想玩。**

1. **發散**：同一個題材先列 5～8 個類型完全不同的概念，不先限制類型（動作、物理、策略、模擬、創造……都要考慮）。
2. **拆解**：每個概念寫一行「玩家每分鐘實際在做什麼、按什麼、為什麼有趣」。
3. **刪除偽玩法**：刪掉以下任何一種
   - 問答、選答案、填數字、背知識
   - 只是一直按同一個鍵、或操作沒有決策
   - 題材只是外皮，換成別的題材玩法完全一樣
   - 要靠手工設計大量關卡才撐得起來（AI 難以平衡）
4. **收斂**：選一個，寫清楚 Core Loop（一輪 10～60 秒的循環）、每個機制帶來的「有意義的決策」、失敗代價、重玩理由。
5. **知識藏在規則裡**：題材要變成世界生成、物理、敵人行為或資源規則，而不是文字。說明文字最多放在結尾的揭曉，玩完才發現自己接觸了這個概念。
6. **系統生成難度**：優先用程序生成、真實數據或數學本身產生難度曲線；用模擬玩家（bot）驗證可通關與平衡，不靠手工關卡。
7. **原型先行**：先做能在 1～3 分鐘體驗到核心樂趣的版本，用 bot 和截圖檢查，再補美術與內容。
8. **自我批評**：完成前列出這款遊戲最無聊的三個地方，至少修掉一個。

參考研究的作品（研究樂趣怎麼來，不要複製）：The Witness（環境即規則）、Baba Is You（改變規則本身）、Noita（系統交互與物理）、Outer Wilds（知識就是進度）、Balatro（簡單規則產生深度）、Into the Breach（有限資訊下的決策）。

### 美術檢查
- 主角要有存在感：比例夠大、有發光／描邊／陰影，動作要有擠壓與回饋。
- 場景要有縱深：多層視差、霧、前中後景；3D 可用 Three.js（打包進單一 HTML，見 `tools/emberwild`）。
- 同一個畫面最多一個視覺焦點；文字不要疊在重要畫面上。
- 直式與橫式都要截圖檢查。
