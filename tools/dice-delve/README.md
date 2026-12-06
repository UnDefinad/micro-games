# Dice Delve 原始碼

`games/2026-12-03-dice-delve/index.html` 是由這裡的 `game.src.html` 加上 pixelfx 特效打包而成（單一檔案）。

修改遊戲時：
1. 編輯 `game.src.html`
2. 在 pixelfx（https://github.com/patch-gg/pixelfx，MIT）資料夾旁執行：
   `npx esbuild pfx-entry.js --bundle --minify --format=iife --outfile=pfx.min.js`
3. 把 `pfx.min.js` 的內容放進 `game.src.html` 的 `<script>/*PFX*/</script>`，輸出成 `games/2026-12-03-dice-delve/index.html`
