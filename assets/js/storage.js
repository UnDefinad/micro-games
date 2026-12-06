// 玩家資料：全部存在瀏覽器 localStorage，不需要登入。
// 結構保留 version 欄位，日後若改成雲端同步，可以整包上傳/下載這份 JSON。
const KEY = 'microgames:v1';
const SAVE_LIMIT = 64 * 1024; // 每個遊戲的存檔上限（字元數）

const emptyData = () => ({
  version: 1,
  profile: { name: '', avatar: '🎮', createdAt: Date.now() },
  games: {},     // key = "<source>:<gameId>"
  settings: {},
});

const emptyGame = () => ({
  fav: false,
  plays: 0,
  playtime: 0,        // 秒
  firstPlayed: null,
  lastPlayed: null,
  best: null,
  rating: 0,          // 0–5，自己的評分
  achievements: {},   // id -> 解鎖時間
  save: null,         // 遊戲自訂存檔
});

let mem = null;
let storageOK = true;
const listeners = new Set();

function load() {
  if (mem) return mem;
  try {
    const raw = localStorage.getItem(KEY);
    mem = raw ? { ...emptyData(), ...JSON.parse(raw) } : emptyData();
  } catch {
    storageOK = false;
    mem = emptyData();
  }
  return mem;
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(mem));
  } catch {
    storageOK = false;
  }
  listeners.forEach((fn) => fn());
}

export const store = {
  get data() { return load(); },
  get available() { load(); return storageOK; },
  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  /** 只讀，不會建立紀錄 */
  peek(key) { return load().games[key] || null; },

  update(key, fn) {
    const d = load();
    const g = (d.games[key] ||= emptyGame());
    fn(g);
    persist();
    return g;
  },

  setSave(key, data) {
    const json = JSON.stringify(data ?? null);
    if (json.length > SAVE_LIMIT) return false;
    this.update(key, (g) => { g.save = JSON.parse(json); });
    return true;
  },

  setProfile(patch) { Object.assign(load().profile, patch); persist(); },

  exportJSON() { return JSON.stringify(load(), null, 2); },

  importJSON(text) {
    const obj = JSON.parse(text);
    if (!obj || typeof obj !== 'object' || typeof obj.games !== 'object') {
      throw new Error('檔案格式不符');
    }
    mem = { ...emptyData(), ...obj };
    persist();
  },

  reset() { mem = emptyData(); persist(); },
};
