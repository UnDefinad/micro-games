# MicroGames 自動推送（在你的電腦上由「工作排程器」定時執行）
# 排程的 Claude 只負責把新遊戲寫進這個資料夾，並留下 .autopush-message.txt 當作 commit 訊息。
# 這支腳本發現有變更就用 UnDefinad 的身分 commit 並 push；沒有變更就什麼都不做。
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$log = Join-Path (Get-Location) '.autopush.log'
function Log($m) { Add-Content -Path $log -Value ("{0}  {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $m) }
try {
  $msgFile = '.autopush-message.txt'
  if (-not (Test-Path $msgFile)) { exit 0 }            # 沒有新的交付就不動作
  git add -A
  git diff --cached --quiet
  if ($LASTEXITCODE -eq 0) { Remove-Item $msgFile; Log 'no changes'; exit 0 }
  $msg = (Get-Content $msgFile -Raw -Encoding UTF8).Trim()
  if (-not $msg) { $msg = 'feat(games): update' }
  git -c user.name=UnDefinad -c user.email=undefinad0124@gmail.com commit -q -m $msg
  git push -q origin main
  if ($LASTEXITCODE -ne 0) { throw 'git push failed' }
  Remove-Item $msgFile
  Log "pushed: $msg"
} catch {
  Log "ERROR: $_"
  exit 1
}
