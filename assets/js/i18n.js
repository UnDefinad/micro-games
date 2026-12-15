// 介面語言：英文為主，支援繁體中文。
// 選擇順序：使用者手動切換過的語言 > 瀏覽器是中文就用中文 > 英文
const KEY = 'microgames:lang';
export const LANGS = ['en', 'zh'];

function detect() {
  try { const s = localStorage.getItem(KEY); if (LANGS.includes(s)) return s; } catch {}
  return /^zh\b/i.test(navigator.language || '') ? 'zh' : 'en';
}

export let lang = detect();
document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en';

export function setLang(l) {
  lang = l;
  document.documentElement.lang = l === 'zh' ? 'zh-Hant' : 'en';
  try { localStorage.setItem(KEY, l); } catch {}
}

const S = {
  en: {
    brand: 'MicroGames', 'nav.store': 'Store', 'nav.library': 'Library', 'nav.profile': 'Profile',
    loading: 'Loading…', player: 'Player', switchLang: '中文',
    'hero.today': 'New today', 'hero.latest': 'Latest release', playNow: 'Play now', details: 'Details',
    searchPh: 'Search games…', 'sort.new': 'Newest', 'sort.old': 'Oldest', 'sort.title': 'Name',
    'sort.played': 'Most played', 'sort.unplayed': 'Not played yet', all: 'All', noResults: 'No games found',
    store: 'Store', released: 'Released', author: 'Author', controls: 'Controls',
    play: 'Play', continue: 'Continue', faved: '★ Favorited', fav: '☆ Favorite', trailer: 'Watch Short',
    myStats: 'My stats', plays: 'Plays', playtime: 'Play time', best: 'Best', lastPlayed: 'Last played',
    myRating: 'My rating', achievements: 'Achievements', locked: 'Locked', noAch: 'This game has no achievements.',
    similar: 'More like this', notFound: 'Game not found.', backToStore: 'Back to store',
    exit: 'Exit', bestShort: 'Best {v}', newRecord: 'New record: {v}', achUnlocked: 'Achievement unlocked',
    rotate: 'Turn your phone sideways for a bigger view', seeInGame: 'See in-game instructions',
    library: 'Library', libSummary: '{n} games, {t} played', 'tab.all': 'All', 'tab.fav': 'Favorites', 'tab.recent': 'Last 7 days',
    'lsort.recent': 'Recently played', 'lsort.time': 'Play time', 'lsort.title': 'Name',
    libEmptyFav: 'No favorites yet. Tap “☆ Favorite” on a game page.',
    libEmpty: 'You haven’t played anything yet. Browse the <a href="#/">store</a>.',
    libMeta: 'Played {t}, last {ago}', libMeta2: '{label}: {best}   Achievements {a}/{b}',
    joined: 'Joined {d}', gamesPlayed: 'Games played', totalTime: 'Total play time', achCount: 'Achievements', favorites: 'Favorites',
    recentAch: 'Recent achievements', noAchYet: 'No achievements yet.', removedGame: 'Removed game',
    saveData: 'Save data',
    saveNote: 'Your data lives only in <b>this browser</b> — no account needed. Clearing browser data or switching devices erases it, so export a backup now and then.',
    noStorage: '⚠ This browser can’t save data right now (private mode?). Your progress will be lost when you close the page.',
    exportSave: '⬇ Export save', importSave: '⬆ Import save', reset: 'Erase all data', resetConfirm: 'Tap again to erase — can’t be undone',
    nameUpdated: 'Name updated', imported: 'Save imported', importFail: 'Import failed: {e}', erased: 'All data erased', badFile: 'Not a valid save file',
    'support.nav': 'Support', 'support.title': 'Support MicroGames',
    'support.lead': 'Every game here is free, with no ads and no sign-up. If you enjoy them, here is how you can help keep new games coming.',
    'support.star': 'Star on GitHub', 'support.starDesc': 'Free and takes one tap. Stars help more people find the project.',
    'support.donate': 'Chip in', 'support.donateDesc': 'A support page is on the way. Thanks for waiting!', 'support.soon': 'Coming soon',
    'support.shareT': 'Share a game', 'support.shareDesc': 'Send your favorite to a friend. It helps more than you think.',
    'support.card': 'Enjoying the games?', 'support.cardSub': 'Star the project on GitHub or chip in to keep new games coming every Wednesday and Saturday.',
    'support.more': 'Ways to support', 'support.open': 'Open',
    noGames: 'No games yet.', localHint: 'For a local preview, run <code>node scripts/build-catalog.mjs</code> first.',
    sec: '{n}s', min: '{n} min', hr: '{n} h', never: 'Never', justNow: 'Just now',
    mAgo: '{n} min ago', hAgo: '{n} h ago', dAgo: '{n} days ago', 'new': 'NEW', fromSource: 'from {s}',
    todayGame: 'Today’s game', latestGame: 'Latest game', nextIn: 'Next game in', 'chan.youtube': 'YouTube channel', 'chan.repo': 'Source on GitHub',
    'soon.title': 'Coming soon', 'soon.badge': 'Soon', 'soon.toast': '{f} is coming soon.',
    'soon.leaderboard': 'Leaderboards', 'soon.leaderboardD': 'See how your best scores rank against other players',
    'soon.daily': 'Daily challenge', 'soon.dailyD': 'One shared seed a day, same run for everyone',
    'soon.cloud': 'Cloud save', 'soon.cloudD': 'Sign in to keep your progress on every device', 'soon.cloudBtn': 'Sign in to sync',
    'soon.reviews': 'Ratings & comments', 'soon.reviewsD': 'Rate games and tell us what to build next',
    'soon.creator': 'Submit your game', 'soon.creatorD': 'Publish your own micro game to the store',
    continuePlaying: 'Continue playing', allGames: 'All games', seeLibrary: 'Library',
    share: 'Share', linkCopied: 'Link copied', shareText: 'Try “{t}” — a free tiny game you can play in your browser.',
    copyFail: 'Couldn’t copy the link. Copy it from the address bar.', achProgress: '{a} of {b} unlocked',
  },
  zh: {
    brand: '微型遊戲庫', 'nav.store': '商店', 'nav.library': '收藏庫', 'nav.profile': '個人資料',
    loading: '載入中…', player: '玩家', switchLang: 'EN',
    'hero.today': '今日新作', 'hero.latest': '最新上架', playNow: '立即遊玩', details: '查看詳情',
    searchPh: '搜尋遊戲…', 'sort.new': '最新上架', 'sort.old': '最早上架', 'sort.title': '名稱',
    'sort.played': '我玩最久', 'sort.unplayed': '還沒玩過', all: '全部', noResults: '找不到符合的遊戲',
    store: '商店', released: '上架日期', author: '作者', controls: '操作',
    play: '開始遊玩', continue: '繼續遊玩', faved: '★ 已收藏', fav: '☆ 加入收藏', trailer: '介紹影片',
    myStats: '我的紀錄', plays: '遊玩次數', playtime: '遊玩時間', best: '最佳成績', lastPlayed: '上次遊玩',
    myRating: '我的評分', achievements: '成就', locked: '未解鎖', noAch: '這款遊戲沒有成就。',
    similar: '相似遊戲', notFound: '找不到這款遊戲。', backToStore: '回商店',
    exit: '離開', bestShort: '最佳 {v}', newRecord: '新紀錄：{v}', achUnlocked: '成就解鎖',
    rotate: '橫放手機，畫面更大', seeInGame: '見遊戲內說明',
    library: '收藏庫', libSummary: '{n} 款遊戲，共玩了 {t}', 'tab.all': '全部', 'tab.fav': '收藏', 'tab.recent': '近 7 天',
    'lsort.recent': '最近遊玩', 'lsort.time': '遊玩時間', 'lsort.title': '名稱',
    libEmptyFav: '還沒有收藏的遊戲。在遊戲頁面按「☆ 加入收藏」。',
    libEmpty: '還沒玩過任何遊戲，去<a href="#/">商店</a>逛逛吧。',
    libMeta: '遊玩 {t}，上次 {ago}', libMeta2: '{label}：{best}　成就 {a}/{b}',
    joined: '加入於 {d}', gamesPlayed: '玩過的遊戲', totalTime: '總遊玩時間', achCount: '解鎖成就', favorites: '收藏',
    recentAch: '最近解鎖的成就', noAchYet: '還沒有成就。', removedGame: '已下架的遊戲',
    saveData: '存檔資料',
    saveNote: '玩家資料只存在<b>這個瀏覽器</b>，不需要登入。清除瀏覽資料或換裝置就會消失，建議定期匯出備份。',
    noStorage: '⚠ 這個瀏覽器目前無法儲存資料（可能是無痕模式），關閉頁面後紀錄會消失。',
    exportSave: '⬇ 匯出存檔', importSave: '⬆ 匯入存檔', reset: '清除全部資料', resetConfirm: '再按一次確認清除（無法復原）',
    nameUpdated: '已更新名稱', imported: '存檔已匯入', importFail: '匯入失敗：{e}', erased: '已清除全部資料', badFile: '檔案格式不符',
    'support.nav': '支持', 'support.title': '支持微型遊戲庫',
    'support.lead': '這裡的每款遊戲都免費、沒有廣告、不用註冊。如果你玩得開心，可以用下面這些方式幫忙讓新遊戲持續推出。',
    'support.star': '到 GitHub 按星星', 'support.starDesc': '免費，點一下就好。星星能讓更多人發現這個專案。',
    'support.donate': '贊助', 'support.donateDesc': '贊助頁面準備中，謝謝你願意等！', 'support.soon': '即將開放',
    'support.shareT': '分享遊戲', 'support.shareDesc': '把你最喜歡的一款傳給朋友，幫助比你想的還大。',
    'support.card': '玩得開心嗎？', 'support.cardSub': '到 GitHub 按顆星星或贊助，讓每週三、週六的新遊戲持續推出。',
    'support.more': '支持方式', 'support.open': '前往',
    noGames: '目前沒有遊戲。', localHint: '本機預覽請先執行 <code>node scripts/build-catalog.mjs</code>。',
    sec: '{n} 秒', min: '{n} 分鐘', hr: '{n} 小時', never: '從未', justNow: '剛剛',
    mAgo: '{n} 分鐘前', hAgo: '{n} 小時前', dAgo: '{n} 天前', 'new': 'NEW', fromSource: '來自 {s}',
    todayGame: '今日遊戲', latestGame: '最新遊戲', nextIn: '下一款倒數', 'chan.youtube': 'YouTube 頻道', 'chan.repo': 'GitHub 原始碼',
    'soon.title': '即將推出', 'soon.badge': '即將推出', 'soon.toast': '{f}即將推出。',
    'soon.leaderboard': '排行榜', 'soon.leaderboardD': '看看你的最佳分數在所有玩家中排第幾',
    'soon.daily': '每日挑戰', 'soon.dailyD': '每天一個共同種子，大家玩同一局',
    'soon.cloud': '雲端存檔', 'soon.cloudD': '登入後在每台裝置都保有進度', 'soon.cloudBtn': '登入以同步',
    'soon.reviews': '評分與留言', 'soon.reviewsD': '替遊戲評分，告訴我們下一款想玩什麼',
    'soon.creator': '投稿你的遊戲', 'soon.creatorD': '把你自己做的微型遊戲上架到商店',
    continuePlaying: '繼續遊玩', allGames: '所有遊戲', seeLibrary: '收藏庫',
    share: '分享', linkCopied: '已複製連結', shareText: '來玩「{t}」，免費的小遊戲，打開瀏覽器就能玩。',
    copyFail: '無法複製連結，請從網址列複製。', achProgress: '已解鎖 {a} / {b}',
  },
};

/** 介面字串 */
export function t(key, vars) {
  let s = S[lang][key] ?? S.en[key] ?? key;
  if (vars) for (const k in vars) s = s.split(`{${k}}`).join(vars[k]);
  return s;
}

/** game.json 裡的多語欄位：可以是字串，或 { "en": "...", "zh": "..." } */
export function L(v) {
  if (v == null) return '';
  if (typeof v !== 'object') return String(v);
  return v[lang] ?? v.en ?? v.zh ?? Object.values(v)[0] ?? '';
}

// 標籤一律用英文小寫 id；這裡負責顯示名稱。沒列到的標籤直接顯示原文。
const TAGS = {
  action: ['Action', '動作'], arcade: ['Arcade', '街機'], casual: ['Casual', '休閒'], dodge: ['Dodge', '閃避'],
  reaction: ['Reaction', '反應'], 'one-button': ['One-button', '單鍵'], puzzle: ['Puzzle', '益智'],
  physics: ['Physics', '物理'], rhythm: ['Rhythm', '節奏'], strategy: ['Strategy', '策略'],
  platformer: ['Platformer', '平台跳躍'], shooter: ['Shooter', '射擊'], idle: ['Idle', '放置'],
  math: ['Math', '數學'], word: ['Word', '文字'], memory: ['Memory', '記憶'], timing: ['Timing', '時機'],
  racing: ['Racing', '競速'], sports: ['Sports', '運動'], survival: ['Survival', '生存'], endless: ['Endless', '無盡'],
  'one-hand': ['One-hand', '單手'], simulation: ['Simulation', '模擬'], 'brain-teaser': ['Brain teaser', '燒腦'],
};
export const tagName = (id) => (TAGS[id] ? TAGS[id][lang === 'zh' ? 1 : 0] : id);
