import { store } from './storage.js';
import { loadCatalog } from './catalog.js';
import { t, L, tagName, lang, setLang } from './i18n.js';

const $app = document.getElementById('app');
const $chip = document.getElementById('userChip');
const $toasts = document.getElementById('toasts');

let catalog = [];
let catalogErrors = [];
const byKey = new Map();
const storeUI = { q: '', tag: '', sort: 'new' };
const libUI = { tab: 'all', sort: 'recent' };
let play = null; // 目前正在玩的遊戲 { game, frame, start }
let site = {};   // site.json：贊助連結等網站設定

/* ---------- 小工具 ---------- */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const enc = encodeURIComponent;
const locale = () => (lang === 'zh' ? 'zh-TW' : 'en-US');
const title = (g) => L(g.title);
const playerName = () => store.data.profile.name || t('player');
const fmtTime = (sec) => {
  sec = Math.round(sec || 0);
  if (sec < 60) return t('sec', { n: sec });
  const m = Math.floor(sec / 60);
  return m < 60 ? t('min', { n: m }) : t('hr', { n: (m / 60).toFixed(1) });
};
const fmtDate = (ts) => (ts ? new Date(ts).toLocaleDateString(locale(), { year: 'numeric', month: 'short', day: 'numeric' }) : '—');
const fmtDay = (d) => (d ? fmtDate(new Date(d + 'T00:00:00').getTime()) : '—');
const fmtAgo = (ts) => {
  if (!ts) return t('never');
  const d = (Date.now() - ts) / 1000;
  if (d < 60) return t('justNow');
  if (d < 3600) return t('mAgo', { n: Math.floor(d / 60) });
  if (d < 86400) return t('hAgo', { n: Math.floor(d / 3600) });
  if (d < 86400 * 30) return t('dAgo', { n: Math.floor(d / 86400) });
  return fmtDate(ts);
};
const fmtScore = (g, v) => (v == null ? '—' : `${v}${g.scoreUnit ? ' ' + L(g.scoreUnit) : ''}`);
const isNew = (g) => g.date && (Date.now() - new Date(g.date + 'T00:00:00').getTime()) / 86400000 < 3;
const isPhone = () => matchMedia('(max-width: 820px), (pointer: coarse)').matches;

function toast(html, kind = '') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.innerHTML = html;
  $toasts.appendChild(el);
  setTimeout(() => el.classList.add('out'), 3200);
  setTimeout(() => el.remove(), 3700);
}

const coverHTML = (g) => g.coverUrl
  ? `<img src="${esc(g.coverUrl)}" alt="" loading="lazy">`
  : `<div class="cover-fallback">${esc(title(g).slice(0, 2))}</div>`;
const tagsHTML = (g) => g.tags.map((x) => `<span class="tag">${esc(tagName(x))}</span>`).join('');

function cardHTML(g) {
  const s = store.peek(g.key);
  return `<a class="card" href="#/game/${enc(g.key)}">
    <div class="cover">${coverHTML(g)}
      ${isNew(g) ? `<span class="badge new">${t('new')}</span>` : ''}
      ${s?.fav ? '<span class="badge fav">★</span>' : ''}
    </div>
    <div class="card-body">
      <div class="card-title">${esc(title(g))}</div>
      <div class="card-meta">${g.tags.slice(0, 3).map((x) => esc(tagName(x))).join(', ')}</div>
    </div>
    ${s?.plays && g.achievements.length ? `<div class="card-progress"><i style="width:${Math.round(100 * Object.keys(s.achievements || {}).length / g.achievements.length)}%"></i></div>` : ''}
  </a>`;
}

/* ---------- 分享 ---------- */
const SHARE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v13M7 8l5-5 5 5M5 14v6h14v-6"/></svg>';
async function shareGame(g) {
  const url = new URL(`#/game/${enc(g.key)}`, document.baseURI.split('#')[0]).href;
  const text = t('shareText', { t: title(g) });
  try {
    if (navigator.share) { await navigator.share({ title: title(g), text, url }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast(esc(t('linkCopied'))); }
  catch { toast(esc(t('copyFail')), 'err'); }
}

/* ---------- 每日上架倒數 ----------
 * 每天固定時間上架新遊戲。DROP_HOUR_UTC = 16 代表台灣時間 00:00。
 * 改排程時間只要改這個數字。 */
const DROP_HOUR_UTC = 16;
let tickTimer = null;
function nextDrop() {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), DROP_HOUR_UTC));
  if (d <= now) d.setUTCDate(d.getUTCDate() + 1);
  return d;
}
function startCountdown() {
  clearInterval(tickTimer);
  const el = document.getElementById('countdown');
  if (!el) return;
  const tick = () => {
    if (!el.isConnected) return clearInterval(tickTimer);
    const ms = nextDrop() - Date.now(), s = Math.max(0, Math.floor(ms / 1000));
    el.textContent = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':');
  };
  tick();
  tickTimer = setInterval(tick, 1000);
}
// 今天上架的遊戲（以上架時間點來算「今天」）
const isToday = (g) => { if (!g.date) return false; const d = Date.now() - new Date(g.date + 'T00:00:00+08:00').getTime(); return d >= 0 && d < 86400000; };

/* ---------- 頻道與原始碼連結（取代原本的上架倒數） ---------- */
const YT_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.7 15.1V8.9l5.8 3.1z"/></svg>';
const GH_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .5a11.5 11.5 0 0 0-3.6 22.4c.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.2c0 .3.2.7.8.6A11.5 11.5 0 0 0 12 .5z"/></svg>';
/* ---------- 預告中的功能（鎖住，點了只會提示「即將推出」） ---------- */
const LOCK_ICON = '<svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 10V8a5 5 0 0 1 10 0v2h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zm2 0h6V8a3 3 0 0 0-6 0z"/></svg>';
const UPCOMING = ['leaderboard', 'daily', 'cloud', 'reviews', 'creator'];
const UPCOMING_ICON = { leaderboard: '🏆', daily: '📅', cloud: '☁️', reviews: '💬', creator: '🛠️' };
function lockedTileHTML(id) {
  return `<button class="locked-tile" data-locked="${id}" aria-disabled="true">
    <span class="lt-icon" aria-hidden="true">${UPCOMING_ICON[id]}</span>
    <span class="lt-text"><b>${esc(t('soon.' + id))}</b><small>${esc(t('soon.' + id + 'D'))}</small></span>
    <span class="lt-badge">${LOCK_ICON}${esc(t('soon.badge'))}</span></button>`;
}
function lockedBtnHTML(id, label) { return `<button class="btn ghost locked-btn" data-locked="${id}" aria-disabled="true">${LOCK_ICON}<span>${esc(label)}</span></button>`; }
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-locked]'); if (!b) return; e.preventDefault(); toast(esc(t('soon.toast', { f: t('soon.' + b.dataset.locked) }))); });

function channelBarHTML() {
  const ch = site.channel || {}; const items = [];
  if (ch.youtube) items.push(`<a class="chan-link yt" href="${esc(ch.youtube)}" target="_blank" rel="noopener">${YT_ICON}<span>${t('chan.youtube')}</span></a>`);
  if (ch.repo) items.push(`<a class="chan-link gh" href="${esc(ch.repo)}" target="_blank" rel="noopener">${GH_ICON}<span>${t('chan.repo')}</span></a>`);
  return items.length ? `<div class="marquee chan-bar">${items.join('')}</div>` : '';
}

/* ---------- 頂部列 / 導覽 / 語言 ---------- */
function renderChrome() {
  const p = store.data.profile;
  $chip.innerHTML = `<span class="avatar">${esc(p.avatar)}</span><span class="chip-name">${esc(playerName())}</span>`;
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.title = t('brand');
}
document.getElementById('langBtn').addEventListener('click', () => {
  setLang(lang === 'zh' ? 'en' : 'zh');
  renderChrome();
  route(true);
});

/* ---------- 全螢幕遊玩 ---------- */
async function enterFullscreen(g) {
  const el = document.documentElement;
  try {
    if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
  } catch { /* iOS 或沙盒環境不支援，改用 CSS 滿版 */ }
  try {
    if (isPhone() && screen.orientation?.lock) {
      await screen.orientation.lock(g.orientation === 'portrait' ? 'portrait' : 'landscape');
    }
  } catch { /* 多數瀏覽器只在全螢幕時允許鎖定方向 */ }
}
function exitFullscreen() {
  try { screen.orientation?.unlock?.(); } catch {}
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
}
// 全螢幕必須由使用者的點擊觸發，所以在點「遊玩」連結的當下就請求
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href^="#/play/"]');
  if (!a) return;
  const g = byKey.get(decodeURIComponent(a.getAttribute('href').slice('#/play/'.length)));
  if (g) enterFullscreen(g);
});

/* ---------- 遊玩時間紀錄 ---------- */
function flushPlaytime() {
  if (!play || play.start == null) return;
  const sec = (performance.now() - play.start) / 1000;
  play.start = performance.now();
  if (sec > 0.5) store.update(play.game.key, (s) => { s.playtime += Math.round(sec); });
}
function endPlay() {
  flushPlaytime();
  play = null;
  exitFullscreen();
}
document.addEventListener('visibilitychange', () => {
  if (!play) return;
  if (document.hidden) { flushPlaytime(); play.start = null; } else play.start = performance.now();
});
window.addEventListener('pagehide', flushPlaytime);

/* ---------- 遊戲 <-> 網站 通訊（SDK 協定 v1） ---------- */
window.addEventListener('message', (e) => {
  if (!play || e.source !== play.frame.contentWindow) return;
  const m = e.data;
  if (!m || typeof m !== 'object' || typeof m.type !== 'string' || !m.type.startsWith('mg:')) return;
  const g = play.game;

  switch (m.type) {
    case 'mg:ready': {
      const s = store.peek(g.key);
      play.frame.contentWindow.postMessage({
        type: 'mg:init', sdk: 1, lang,
        save: s?.save ?? null,
        best: s?.best ?? null,
        achievements: Object.keys(s?.achievements || {}),
        player: { name: playerName() },
      }, '*');
      break;
    }
    case 'mg:score': {
      const v = Number(m.value);
      if (!Number.isFinite(v)) return;
      const prev = store.peek(g.key)?.best;
      const better = prev == null || (g.scoreOrder === 'asc' ? v < prev : v > prev);
      if (!better) return;
      store.update(g.key, (x) => { x.best = v; });
      if (prev != null) toast(`🏆 ${esc(t('newRecord', { v: fmtScore(g, v) }))}`);
      const el = document.getElementById('playBest');
      if (el) el.textContent = t('bestShort', { v: fmtScore(g, v) });
      break;
    }
    case 'mg:achievement': {
      const id = String(m.id || '');
      const def = g.achievements.find((a) => a.id === id);
      if (!def || store.peek(g.key)?.achievements?.[id]) return; // 只接受 game.json 有宣告的成就
      store.update(g.key, (x) => { x.achievements[id] = Date.now(); });
      toast(`<span class="ach-icon">${esc(def.icon || '🏅')}</span><div><b>${t('achUnlocked')}</b><br>${esc(L(def.name))}</div>`, 'ach');
      break;
    }
    case 'mg:save':
      if (!store.setSave(g.key, m.data)) console.warn('[microgames] save data too large, ignored');
      break;
  }
});

/* ---------- 頁面：商店 ---------- */
function viewStore() {
  const tagCount = new Map();
  catalog.forEach((g) => g.tags.forEach((x) => tagCount.set(x, (tagCount.get(x) || 0) + 1)));
  const tags = [...tagCount].sort((a, b) => b[1] - a[1]).map(([x]) => x);
  const f = catalog[0];
  const recent = catalog.filter((g) => store.peek(g.key)?.lastPlayed)
    .sort((a, b) => store.peek(b.key).lastPlayed - store.peek(a.key).lastPlayed).slice(0, 8);

  $app.innerHTML = `
    ${f ? `
    <section class="hero">
      <a class="hero-cover" href="#/game/${enc(f.key)}">${coverHTML(f)}</a>
      <div class="hero-info">
        <div class="hero-kicker">${isToday(f) ? t('todayGame') : t('latestGame')}</div>
        <h1>${esc(title(f))}</h1>
        <p>${esc(L(f.description))}</p>
        <div class="hero-cta">
          <a class="btn play" href="#/play/${enc(f.key)}">▶ ${t('playNow')}</a>
          <a class="btn ghost" href="#/game/${enc(f.key)}">${t('details')}</a>
          <button class="btn ghost icon" id="heroShare" aria-label="${esc(t('share'))}">${SHARE_ICON}</button>
        </div>
      </div>
      ${channelBarHTML()}
    </section>` : ''}
    ${recent.length ? `
    <div class="section-head"><h2>${t('continuePlaying')}</h2><a href="#/library">${t('seeLibrary')}</a></div>
    <section class="shelf scroll-x">${recent.map(cardHTML).join('')}</section>` : ''}
    <div class="section-head"><h2>${t('soon.title')}</h2></div>
    <section class="shelf scroll-x locked-shelf">${UPCOMING.map(lockedTileHTML).join('')}</section>
    <div class="section-head"><h2>${t('allGames')} <small>${catalog.length}</small></h2></div>
    <section class="toolbar">
      <input id="q" class="input" type="search" placeholder="${esc(t('searchPh'))}" value="${esc(storeUI.q)}" aria-label="${esc(t('searchPh'))}">
      <select id="sort" class="input" aria-label="Sort">
        ${['new', 'old', 'title', 'played', 'unplayed'].map((k) => `<option value="${k}">${t('sort.' + k)}</option>`).join('')}
      </select>
    </section>
    ${tags.length > 1 ? `<section class="tagbar scroll-x">
      <button class="chip ${storeUI.tag ? '' : 'on'}" data-tag="">${t('all')}</button>
      ${tags.map((x) => `<button class="chip ${storeUI.tag === x ? 'on' : ''}" data-tag="${esc(x)}">${esc(tagName(x))} <small>${tagCount.get(x)}</small></button>`).join('')}
    </section>` : ''}
    <section id="grid" class="grid"></section>
    ${supportCardHTML()}`;

  const $q = document.getElementById('q');
  const $sort = document.getElementById('sort');
  $sort.value = storeUI.sort;
  $q.addEventListener('input', () => { storeUI.q = $q.value; updateGrid(); });
  $sort.addEventListener('change', () => { storeUI.sort = $sort.value; updateGrid(); });
  $app.querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => {
    storeUI.tag = b.dataset.tag;
    $app.querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === b));
    updateGrid();
  }));
  document.getElementById('heroShare')?.addEventListener('click', () => shareGame(f));
  updateGrid();
}

function updateGrid() {
  const q = storeUI.q.trim().toLowerCase();
  // 搜尋時中英文名稱都比對
  const hay = (g) => [g.title, g.description].flatMap((v) => (v && typeof v === 'object' ? Object.values(v) : [v]))
    .concat(g.tags, g.tags.map(tagName)).join(' ').toLowerCase();
  let list = catalog.filter((g) => (!storeUI.tag || g.tags.includes(storeUI.tag)) && (!q || hay(g).includes(q)));
  const pt = (g) => store.peek(g.key)?.playtime || 0;
  const sorts = {
    new: () => 0,
    old: (a, b) => (a.date || '').localeCompare(b.date || ''),
    title: (a, b) => title(a).localeCompare(title(b), locale()),
    played: (a, b) => pt(b) - pt(a),
    unplayed: (a, b) => (store.peek(a.key)?.plays ? 1 : 0) - (store.peek(b.key)?.plays ? 1 : 0),
  };
  list = [...list].sort(sorts[storeUI.sort] || sorts.new);
  document.getElementById('grid').innerHTML = list.length ? list.map(cardHTML).join('') : `<div class="empty">${t('noResults')}</div>`;
}

/* ---------- 頁面：遊戲詳情 ---------- */
function viewGame(g) {
  const s = store.peek(g.key) || {};
  const unlocked = s.achievements || {};
  const related = catalog.filter((x) => x !== g && x.tags.some((y) => g.tags.includes(y))).slice(0, 4);

  $app.innerHTML = `
    <a class="back" href="#/">← ${t('store')}</a>
    <section class="detail">
      <div class="detail-cover">${coverHTML(g)}</div>
      <div class="detail-side">
        <h1>${esc(title(g))}</h1>
        <p class="desc">${esc(L(g.description))}</p>
        <div class="row cta">
          <a class="btn play big" href="#/play/${enc(g.key)}">▶ ${s.plays ? t('continue') : t('play')}</a>
          <button class="btn ghost" id="favBtn">${s.fav ? t('faved') : t('fav')}</button>
          <button class="btn ghost icon" id="shareBtn" aria-label="${esc(t('share'))}">${SHARE_ICON}</button>
          ${lockedBtnHTML('leaderboard', t('soon.leaderboard'))}
          ${g.video ? `<a class="btn ghost" href="${esc(g.video)}" target="_blank" rel="noopener">▶ ${t('trailer')}</a>` : ''}
        </div>
        <dl class="facts">
          <dt>${t('released')}</dt><dd>${esc(fmtDay(g.date))}</dd>
          <dt>${t('author')}</dt><dd>${esc(g.author?.name || '—')}${g.source !== 'official' ? ` <small>(${esc(t('fromSource', { s: g.sourceName }))})</small>` : ''}</dd>
          <dt>${t('controls')}</dt><dd>${esc(L(g.controls) || '—')}</dd>
        </dl>
        <div class="tags">${tagsHTML(g)}</div>
      </div>
    </section>

    <section class="panels">
      <div class="panel">
        <h2>${t('myStats')}</h2>
        <div class="stats">
          <div><b>${s.plays || 0}</b><span>${t('plays')}</span></div>
          <div><b>${fmtTime(s.playtime)}</b><span>${t('playtime')}</span></div>
          <div><b>${esc(fmtScore(g, s.best))}</b><span>${esc(L(g.scoreLabel) || t('best'))}</span></div>
          <div><b>${fmtAgo(s.lastPlayed)}</b><span>${t('lastPlayed')}</span></div>
        </div>
        <div class="rating" id="rating">
          ${[1, 2, 3, 4, 5].map((n) => `<button data-n="${n}" class="${(s.rating || 0) >= n ? 'on' : ''}" aria-label="${n}">★</button>`).join('')}
          <span>${t('myRating')}</span>
        </div>
      </div>
      <div class="panel">
        <h2>${t('achievements')} <small>${esc(t('achProgress', { a: Object.keys(unlocked).length, b: g.achievements.length }))}</small></h2>
        ${g.achievements.length ? `<div class="ach-bar"><i style="width:${Math.round(100 * Object.keys(unlocked).length / g.achievements.length)}%"></i></div>` : ''}
        ${g.achievements.length ? `<ul class="ach-list">${g.achievements.map((a) => `
          <li class="${unlocked[a.id] ? 'got' : ''}">
            <span class="ach-icon">${esc(a.icon || '🏅')}</span>
            <div><b>${esc(L(a.name))}</b><small>${esc(L(a.desc))}</small></div>
            <time>${unlocked[a.id] ? fmtDate(unlocked[a.id]) : t('locked')}</time>
          </li>`).join('')}</ul>` : `<p class="muted">${t('noAch')}</p>`}
      </div>
    </section>

    ${related.length ? `<div class="section-head"><h2>${t('similar')}</h2></div><section class="grid">${related.map(cardHTML).join('')}</section>` : ''}
    <div class="sticky-play" id="stickyPlay">
      <span class="t">${esc(title(g))}</span>
      <a class="btn play" href="#/play/${enc(g.key)}">▶ ${s.plays ? t('continue') : t('play')}</a>
    </div>`;

  document.getElementById('shareBtn').addEventListener('click', () => shareGame(g));
  // 主要的「開始遊玩」按鈕捲出畫面時，底部顯示固定的遊玩列
  const mainCta = $app.querySelector('.cta .btn.play'), sticky = document.getElementById('stickyPlay');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(([en]) => { if (!sticky.isConnected) return io.disconnect(); sticky.classList.toggle('show', !en.isIntersecting && en.boundingClientRect.top < 0); });
    io.observe(mainCta);
  }

  document.getElementById('favBtn').addEventListener('click', (e) => {
    const on = store.update(g.key, (x) => { x.fav = !x.fav; }).fav;
    e.currentTarget.textContent = on ? t('faved') : t('fav');
  });
  document.querySelectorAll('#rating button').forEach((b) => b.addEventListener('click', () => {
    const n = Number(b.dataset.n);
    const r = store.update(g.key, (x) => { x.rating = x.rating === n ? 0 : n; }).rating;
    document.querySelectorAll('#rating button').forEach((x) => x.classList.toggle('on', Number(x.dataset.n) <= r));
  }));
}

/* ---------- 載入遊戲文件 ----------
 * 由網站自己讀取遊戲的 index.html，把 SDK 直接內嵌進去，再用 srcdoc 交給沙盒 iframe。
 * 原因：沙盒裡的請求不會帶網站的登入憑證或 cookie，在需要驗證的環境（例如預覽）會抓不到 ../../sdk/microgame.js，
 * 遊戲因此全黑。內嵌之後遊戲本身不需要再發任何請求。
 * 若讀取失敗，退回直接用 src 載入。 */
let sdkText = null;
async function buildGameDoc(g) {
  sdkText ??= await fetch(new URL('sdk/microgame.js', document.baseURI)).then((r) => {
    if (!r.ok) throw new Error('sdk ' + r.status);
    return r.text();
  });
  const res = await fetch(g.url, { cache: 'no-cache' });
  if (!res.ok) throw new Error('game ' + res.status);
  let html = await res.text();
  const inject = `<base href="${esc(new URL('.', g.url).href)}"><script>${sdkText.replace(/<\/script/gi, '<\\/script')}</script>`;
  html = html.replace(/<script[^>]*\bsrc=["'][^"']*microgame\.js["'][^>]*>\s*<\/script>/gi, '');
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + inject) : inject + html;
}

/* ---------- 頁面：遊玩（滿版） ---------- */
function viewPlay(g) {
  const s = store.peek(g.key);
  const portrait = g.orientation === 'portrait';
  $app.innerHTML = `
    <section class="play-view">
      <div class="stage ${portrait ? 'portrait' : ''}" id="stage">
        <iframe id="frame" title="${esc(title(g))}"
          sandbox="allow-scripts allow-pointer-lock"
          allow="fullscreen; gamepad; autoplay"></iframe>
      </div>
      <div class="hud" id="hud">
        <span class="hud-best" id="playBest">${s?.best != null ? esc(t('bestShort', { v: fmtScore(g, s.best) })) : ''}</span>
        <a class="hud-btn" href="#/game/${enc(g.key)}" aria-label="${esc(t('exit'))}">✕</a>
      </div>
      <div class="rotate-tip" id="rotTip" hidden>⟳ ${esc(t('rotate'))}</div>
    </section>`;

  const frame = document.getElementById('frame');
  frame.addEventListener('load', () => frame.focus());
  buildGameDoc(g)
    .then((html) => { if (frame.isConnected) frame.srcdoc = html; })
    .catch((err) => { console.warn('[microgames] inline load failed, falling back to src', err); if (frame.isConnected) frame.src = g.url; });

  // 橫向遊戲在直立手機上：提示轉向（遊戲本身仍會自動縮放，不轉也能玩）
  const tip = document.getElementById('rotTip');
  const checkRotate = () => {
    if (!tip.isConnected) return removeEventListener('resize', checkRotate);
    tip.hidden = portrait || !isPhone() || innerWidth >= innerHeight;
  };
  addEventListener('resize', checkRotate);
  checkRotate();
  setTimeout(() => tip.classList.add('fade'), 4000);

  // HUD 一段時間沒動就變淡，避免擋到遊戲
  const hud = document.getElementById('hud');
  let idle;
  const wake = () => { hud.classList.remove('dim'); clearTimeout(idle); idle = setTimeout(() => hud.classList.add('dim'), 2500); };
  hud.addEventListener('pointerenter', wake);
  hud.addEventListener('touchstart', wake, { passive: true });
  wake();

  play = { game: g, frame, start: performance.now() };
  store.update(g.key, (x) => {
    x.plays += 1;
    x.lastPlayed = Date.now();
    x.firstPlayed ||= x.lastPlayed;
  });
}

/* ---------- 頁面：收藏庫 ---------- */
function viewLibrary() {
  const owned = catalog.filter((g) => { const s = store.peek(g.key); return s && (s.fav || s.plays); });
  const S = (g) => store.peek(g.key);
  const tabs = {
    all: owned,
    fav: owned.filter((g) => S(g).fav),
    recent: owned.filter((g) => S(g).lastPlayed && Date.now() - S(g).lastPlayed < 7 * 86400000),
  };
  const sorts = {
    recent: (a, b) => (S(b).lastPlayed || 0) - (S(a).lastPlayed || 0),
    time: (a, b) => S(b).playtime - S(a).playtime,
    title: (a, b) => title(a).localeCompare(title(b), locale()),
  };
  const list = [...tabs[libUI.tab]].sort(sorts[libUI.sort]);
  const totalTime = owned.reduce((n, g) => n + S(g).playtime, 0);

  $app.innerHTML = `
    <div class="lib-head">
      <h1>${t('library')}</h1>
      <span class="muted">${esc(t('libSummary', { n: owned.length, t: fmtTime(totalTime) }))}</span>
    </div>
    <div class="toolbar">
      <div class="tabs scroll-x">
        ${['all', 'fav', 'recent'].map((k) => `<button class="chip ${libUI.tab === k ? 'on' : ''}" data-tab="${k}">${t('tab.' + k)} <small>${tabs[k].length}</small></button>`).join('')}
      </div>
      <select id="libSort" class="input">
        ${['recent', 'time', 'title'].map((k) => `<option value="${k}">${t('lsort.' + k)}</option>`).join('')}
      </select>
    </div>
    ${list.length ? `<ul class="lib-list">${list.map((g) => {
      const s = S(g);
      return `<li>
        <a class="lib-cover" href="#/game/${enc(g.key)}">${coverHTML(g)}</a>
        <div class="lib-info">
          <a href="#/game/${enc(g.key)}" class="lib-title">${s.fav ? '<span class="star">★</span> ' : ''}${esc(title(g))}</a>
          <div class="muted">${esc(t('libMeta', { t: fmtTime(s.playtime), ago: fmtAgo(s.lastPlayed) }))}</div>
          <div class="muted">${esc(t('libMeta2', { label: L(g.scoreLabel) || t('best'), best: fmtScore(g, s.best), a: Object.keys(s.achievements).length, b: g.achievements.length }))}</div>
        </div>
        <a class="btn play round" href="#/play/${enc(g.key)}" aria-label="${esc(t('play'))}">▶</a>
      </li>`;
    }).join('')}</ul>` : `<div class="empty">${libUI.tab === 'fav' ? t('libEmptyFav') : t('libEmpty')}${catalog[0] ? `<br><a class="btn play" href="#/play/${enc(catalog[0].key)}">▶ ${esc(title(catalog[0]))}</a>` : ''}</div>`}`;

  const $s = document.getElementById('libSort');
  $s.value = libUI.sort;
  $s.addEventListener('change', () => { libUI.sort = $s.value; viewLibrary(); });
  $app.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { libUI.tab = b.dataset.tab; viewLibrary(); }));
}

/* ---------- 頁面：個人資料 ---------- */
const AVATARS = ['🎮', '👾', '🕹️', '🐱', '🦊', '🐉', '🚀', '⭐', '🧠', '🔥', '🌙', '🍀'];
function viewProfile() {
  const d = store.data;
  const entries = Object.entries(d.games);
  const played = entries.filter(([, s]) => s.plays > 0);
  const totalTime = entries.reduce((n, [, s]) => n + (s.playtime || 0), 0);
  const achs = [];
  for (const [key, s] of entries) {
    const g = byKey.get(key);
    for (const [id, ts] of Object.entries(s.achievements || {})) {
      achs.push({ g, def: g?.achievements.find((a) => a.id === id), id, ts });
    }
  }
  achs.sort((a, b) => b.ts - a.ts);

  $app.innerHTML = `
    <section class="profile">
      <div class="profile-card">
        <div class="big-avatar">${esc(d.profile.avatar)}</div>
        <div class="profile-main">
          <input id="pname" class="input name-input" maxlength="20" value="${esc(d.profile.name)}" placeholder="${esc(t('player'))}" aria-label="Name">
          <div class="muted">${esc(t('joined', { d: fmtDate(d.profile.createdAt) }))}</div>
          ${lockedBtnHTML('cloud', t('soon.cloudBtn'))}
          <div class="avatars">${AVATARS.map((a) => `<button class="${a === d.profile.avatar ? 'on' : ''}" data-a="${a}">${a}</button>`).join('')}</div>
        </div>
      </div>
      <div class="stats wide">
        <div><b>${played.length}</b><span>${t('gamesPlayed')}</span></div>
        <div><b>${fmtTime(totalTime)}</b><span>${t('totalTime')}</span></div>
        <div><b>${achs.length}</b><span>${t('achCount')}</span></div>
        <div><b>${entries.filter(([, s]) => s.fav).length}</b><span>${t('favorites')}</span></div>
      </div>
    </section>

    <section class="panels">
      <div class="panel">
        <h2>${t('recentAch')}</h2>
        ${achs.length ? `<ul class="ach-list">${achs.slice(0, 10).map((a) => `
          <li class="got">
            <span class="ach-icon">${esc(a.def?.icon || '🏅')}</span>
            <div><b>${esc(L(a.def?.name) || a.id)}</b><small>${esc(a.g ? title(a.g) : t('removedGame'))}</small></div>
            <time>${fmtDate(a.ts)}</time>
          </li>`).join('')}</ul>` : `<p class="muted">${t('noAchYet')}</p>`}
      </div>
      <div class="panel">
        <h2>${t('saveData')}</h2>
        <p class="muted">${t('saveNote')}</p>
        ${store.available ? '' : `<p class="warn">${t('noStorage')}</p>`}
        <div class="row">
          <button class="btn ghost" id="exportBtn">${t('exportSave')}</button>
          <label class="btn ghost">${t('importSave')}<input type="file" id="importFile" accept="application/json,.json" hidden></label>
          <button class="btn danger" id="resetBtn">${t('reset')}</button>
        </div>
      </div>
    </section>`;

  const $n = document.getElementById('pname');
  $n.addEventListener('change', () => { store.setProfile({ name: $n.value.trim() }); toast(esc(t('nameUpdated'))); });
  $app.querySelectorAll('.avatars button').forEach((b) => b.addEventListener('click', () => { store.setProfile({ avatar: b.dataset.a }); viewProfile(); }));
  document.getElementById('exportBtn').addEventListener('click', () => {
    const blob = new Blob([store.exportJSON()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `microgames-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  document.getElementById('importFile').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try { store.importJSON(await f.text()); toast(esc(t('imported'))); viewProfile(); }
    catch { toast(esc(t('importFail', { e: t('badFile') })), 'err'); }
  });
  // 兩段式確認（不用 confirm()，在沙盒環境也能用）
  const $reset = document.getElementById('resetBtn');
  let armed = null;
  $reset.addEventListener('click', () => {
    if (!armed) {
      $reset.textContent = t('resetConfirm');
      armed = setTimeout(() => { armed = null; $reset.textContent = t('reset'); }, 4000);
      return;
    }
    clearTimeout(armed); armed = null;
    store.reset(); viewProfile(); toast(esc(t('erased')));
  });
}

/* ---------- 支持／贊助 ---------- */
// 連結都在 site.json 設定；網址留空的項目會顯示「即將開放」。
function supportLinks() {
  const sp = site.support || {};
  const items = [{ id: 'github', icon: '⭐', name: t('support.star'), desc: t('support.starDesc'), url: sp.github || '' }];
  const links = (sp.links || []).filter((l) => l && l.id);
  if (links.length) links.forEach((l) => items.push({ id: l.id, icon: l.icon || '💛', name: L(l.label) || l.id, desc: L(l.desc) || t('support.donateDesc'), url: l.url || '' }));
  else items.push({ id: 'donate', icon: '💛', name: t('support.donate'), desc: t('support.donateDesc'), url: '' });
  return items;
}
function supportItemHTML(it) {
  const inner = `<span class="sup-icon" aria-hidden="true">${it.icon}</span>
    <span class="sup-text"><strong>${esc(it.name)}</strong><small>${esc(it.desc)}</small></span>
    <span class="sup-go">${it.url ? esc(t('support.open')) + ' ↗' : esc(t('support.soon'))}</span>`;
  return it.url ? `<a class="sup-item" href="${esc(it.url)}" target="_blank" rel="noopener">${inner}</a>` : `<div class="sup-item soon">${inner}</div>`;
}
function supportCardHTML() {
  return `<section class="support-card">
    <div><h2>${t('support.card')}</h2><p>${t('support.cardSub')}</p></div>
    <div class="support-actions">${supportLinks().map(supportItemHTML).join('')}</div>
  </section>`;
}
function viewSupport() {
  const f = catalog[0];
  $app.innerHTML = `<section class="support-page">
    <h1>${t('support.title')}</h1>
    <p class="lead">${t('support.lead')}</p>
    <div class="support-list">
      ${supportLinks().map(supportItemHTML).join('')}
      ${f ? `<button class="sup-item" id="supShare"><span class="sup-icon" aria-hidden="true">📣</span><span class="sup-text"><strong>${esc(t('support.shareT'))}</strong><small>${esc(t('support.shareDesc'))}</small></span><span class="sup-go">${SHARE_ICON}</span></button>` : ''}
    </div>
  </section>`;
  document.getElementById('supShare')?.addEventListener('click', () => shareGame(f));
}

/* ---------- 路由 ---------- */
function route(keepScroll = false) {
  clearInterval(tickTimer);
  const [, page = '', arg = ''] = (location.hash || '#/').split('/');
  const key = decodeURIComponent(arg);
  if (play && !(page === 'play' && keepScroll === true)) endPlay();
  document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('on',
    a.dataset.nav === (['', 'game', 'play'].includes(page) ? 'store' : page)));
  document.body.classList.toggle('playing', page === 'play');
  if (keepScroll !== true) window.scrollTo(0, 0);

  if ((page === 'game' || page === 'play') && !byKey.has(key)) {
    $app.innerHTML = `<div class="empty">${t('notFound')} <a href="#/">${t('backToStore')}</a></div>`;
    return;
  }
  if (page === 'play') return play ? null : viewPlay(byKey.get(key));
  if (page === 'game') return viewGame(byKey.get(key));
  if (page === 'library') return viewLibrary();
  if (page === 'profile') return viewProfile();
  if (page === 'support') return viewSupport();
  return viewStore();
}

/* ---------- 啟動 ---------- */
(async function init() {
  renderChrome();
  store.onChange(renderChrome);
  try { const r = await fetch(new URL('site.json', document.baseURI).href, { cache: 'no-cache' }); if (r.ok) site = await r.json(); } catch {}
  try {
    const res = await loadCatalog();
    catalog = res.games;
    catalogErrors = res.errors;
    catalog.forEach((g) => byKey.set(g.key, g));
  } catch (e) {
    catalogErrors = [{ source: '?', message: String(e) }];
  }
  if (!catalog.length) {
    $app.innerHTML = `<div class="empty">${t('noGames')}<br><small class="muted">${catalogErrors.map((e) => esc(e.message)).join('<br>')}<br>${t('localHint')}</small></div>`;
    return;
  }
  if (catalogErrors.length) console.warn('[microgames] some sources failed', catalogErrors);
  window.addEventListener('hashchange', () => route());
  route();
})();
