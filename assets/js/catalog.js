// 遊戲目錄：從 sources.json 列出的每個來源讀取 catalog.json，合併成一份清單。
// 現在只有「官方」一個來源；未來開放其他人上傳時，
// 只要在 sources.json 加一筆社群來源（另一個 repo 的 catalog.json 網址）即可。

async function fetchJSON(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}

const DEFAULT_SOURCES = [{ id: 'official', name: '官方', catalog: 'catalog.json' }];

export async function loadCatalog() {
  let sources;
  try { sources = await fetchJSON(new URL('sources.json', document.baseURI).href); } catch { sources = DEFAULT_SOURCES; }

  const games = [];
  const errors = [];
  await Promise.all(
    sources.filter((s) => s.enabled !== false).map(async (src) => {
      try {
        // 用 document.baseURI 而不是 location.href：頁面被嵌入或以 srcdoc 載入時，location 可能不是真實網址
        const catUrl = new URL(src.catalog, document.baseURI);
        const cat = await fetchJSON(catUrl.href);
        const base = new URL(cat.base || '.', catUrl);
        for (const g of cat.games || []) games.push(normalize(g, src, base));
      } catch (e) {
        errors.push({ source: src.id, message: String(e.message || e) });
      }
    })
  );

  games.sort((a, b) => (b.date || '').localeCompare(a.date || '') || a.id.localeCompare(b.id));
  return { games, sources, errors };
}

function normalize(g, src, base) {
  const dir = new URL(g.path.endsWith('/') ? g.path : g.path + '/', base);
  return {
    ...g,
    tags: Array.isArray(g.tags) ? g.tags : [],
    achievements: Array.isArray(g.achievements) ? g.achievements : [],
    scoreOrder: g.scoreOrder === 'asc' ? 'asc' : 'desc',
    source: src.id,
    sourceName: src.name || src.id,
    key: `${src.id}:${g.id}`,
    url: new URL(g.entry || 'index.html', dir).href,
    coverUrl: g.cover ? new URL(g.cover, dir).href : null,
  };
}
