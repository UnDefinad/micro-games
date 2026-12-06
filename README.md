# 微型遊戲庫

類似 Steam 的微型遊戲網站，純靜態，部署在 GitHub Pages。

- **商店**：最新主打、搜尋、標籤篩選、排序
- **遊戲頁**：說明、我的紀錄、評分、成就、相似遊戲、介紹影片連結
- **收藏庫**：收藏與玩過的遊戲、遊玩時間、上次遊玩
- **個人資料**：暱稱、頭像、統計、成就、存檔匯出／匯入

玩家資料全部存在瀏覽器（localStorage），不需要登入。

- **手機優先**：底部分頁列；遊玩時滿版（Android 會進入真正全螢幕並嘗試鎖定方向，iOS 以滿版顯示）
- **英文為主、中英切換**：右上角按鈕切換；第一次進站時，瀏覽器是中文就顯示中文。介面文字在 `assets/js/i18n.js`，遊戲文字寫在各自的 `game.json` 與遊戲內 `T` 物件

## 第一次設定

1. 把這個資料夾推到 GitHub repo 的 `main` 分支
2. repo → **Settings → Pages → Source** 選 **GitHub Actions**
3. 等 Actions 跑完（約 1 分鐘），網址會出現在 Actions 的 deploy 步驟

## 每天新增遊戲

1. 照 [`GAME_SPEC.md`](GAME_SPEC.md) 在 `games/` 新增一個資料夾
2. `node scripts/build-catalog.mjs --check games/<資料夾>` 檢查
3. commit + push，完成

網站程式碼完全不用動。`catalog.json` 由 Actions 自動產生，已加入 `.gitignore`，不要手動提交。

> 給自動排程：每次只需要讀 `GAME_SPEC.md`（和需要時讀 `games/_template/`），不需要讀網站其他程式碼。

## 本機預覽

```bash
node scripts/build-catalog.mjs
python -m http.server 8000
# 打開 http://localhost:8000
```

（必須用本機伺服器開，直接雙擊 index.html 會讀不到 catalog.json。）

## 架構

```
index.html, assets/        網站本體（商店／收藏庫／個人資料）
sdk/microgame.js           遊戲與網站溝通的 SDK
games/<id>/                每款遊戲獨立一個資料夾
scripts/build-catalog.mjs  掃描 games/ → catalog.json（含格式檢查）
sources.json               遊戲來源清單（現在只有官方）
.github/workflows/         push 時自動建目錄並部署
```

### 安全性

遊戲在 `sandbox="allow-scripts"` 的 iframe 中執行，沒有網站的同源權限，讀不到玩家存檔，也無法跳轉網站。遊戲只能透過 SDK 的訊息回報分數、成就與自己的存檔，網站會驗證內容（成就必須在 game.json 宣告、存檔有大小上限）。這也是未來開放他人上傳的前提。

## 預留的擴充接口（尚未實作）

**1. 多來源（給其他創作者）**
`sources.json` 可以列多個遊戲來源，網站會自動合併：

```json
[
  { "id": "official",  "name": "官方", "catalog": "catalog.json" },
  { "id": "community", "name": "社群", "catalog": "https://<帳號>.github.io/microgames-community/catalog.json", "enabled": false }
]
```

社群來源用同一套結構（`games/` + `build-catalog.mjs` + workflow）另開 repo，投稿走 Pull Request，CI 用 `--strict` 擋掉不合規格的遊戲。玩家資料的 key 是 `<來源>:<遊戲id>`，不同來源不會衝突。GitHub Pages 預設允許跨網域讀取，所以直接放網址即可。

**2. 作者資訊**：`game.json` 的 `author` 已是物件，之後可加 `id`、`url`。詳情頁在非官方來源時會顯示來源名稱。

**3. 雲端同步**：`assets/js/storage.js` 是唯一碰玩家資料的地方，資料整包是一個帶 `version` 的 JSON。之後要接登入或雲端，只需替換這個檔案的讀寫，畫面程式碼不用改。

**4. SDK 版本**：訊息都帶 `sdk: 1`，未來加功能（例如排行榜）時可以用版本號相容舊遊戲。


## 支持／贊助連結（site.json）

網站右上角的愛心、商店最下方的「玩得開心嗎？」卡片，以及 `#/support` 頁面，連結都從根目錄的 `site.json` 讀取，不用改程式：

```json
{
  "support": {
    "github": "https://github.com/<帳號>/<repo>",
    "links": [
      { "id": "kofi", "icon": "☕", "label": { "en": "...", "zh": "..." }, "desc": { "en": "...", "zh": "..." }, "url": "https://ko-fi.com/<帳號>" }
    ]
  }
}
```

網址留空的項目會顯示「即將開放」。`links` 可以放多個（例如 Ko-fi、Patreon、台灣在地的贊助平台）。
