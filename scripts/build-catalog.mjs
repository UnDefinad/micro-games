#!/usr/bin/env node
// 掃描 games/ 底下每個資料夾的 game.json，產生 catalog.json。
// GitHub Actions 每次 push 都會跑這支，所以新增遊戲時不用改網站任何程式碼。
//
//   node scripts/build-catalog.mjs           # 有問題的遊戲會被跳過並警告
//   node scripts/build-catalog.mjs --strict  # 有任何問題就失敗（適合給排程上傳前自我檢查）
//   node scripts/build-catalog.mjs --check games/2026-12-01-xxx   # 只檢查單一遊戲

import { readdir, readFile, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAMES_DIR = path.join(ROOT, 'games');
const OUT = path.join(ROOT, 'catalog.json');
const args = process.argv.slice(2);
const STRICT = args.includes('--strict');
const checkIdx = args.indexOf('--check');
const ONLY = checkIdx >= 0 ? path.basename(path.resolve(args[checkIdx + 1] || '')) : null;

const MAX_GAME_BYTES = 5 * 1024 * 1024; // 單一遊戲資料夾上限 5MB
const ID_RE = /^[a-z0-9][a-z0-9-]{2,79}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// catalog.json 只收這些欄位，其他欄位保留給未來擴充（不會報錯，但不會輸出）
const FIELDS = ['id', 'title', 'description', 'date', 'tags', 'author', 'entry', 'cover',
  'controls', 'orientation', 'scoreLabel', 'scoreUnit', 'scoreOrder', 'achievements', 'video', 'sdk'];

const exists = (p) => stat(p).then(() => true, () => false);
const TAG_RE = /^[a-z0-9][a-z0-9-]*$/;

// 多語文字：字串，或 { "en": "...", "zh": "..." }（en 必填，網站以英文為主）
const isText = (v) => (typeof v === 'string' && v.trim() !== '') ||
  (v && typeof v === 'object' && !Array.isArray(v) && typeof v.en === 'string' && v.en.trim() !== '' &&
   Object.values(v).every((x) => typeof x === 'string'));
const optText = (v) => v === undefined || v === '' || isText(v);
const missingZh = (v) => v && typeof v === 'object' && !v.zh;

async function dirSize(dir) {
  let total = 0;
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    total += e.isDirectory() ? await dirSize(p) : (await stat(p)).size;
  }
  return total;
}

async function validate(folder) {
  const dir = path.join(GAMES_DIR, folder);
  const errors = [];
  let meta;
  try {
    meta = JSON.parse(await readFile(path.join(dir, 'game.json'), 'utf8'));
  } catch (e) {
    return { errors: [`game.json 讀取失敗：${e.message}`] };
  }

  const req = (cond, msg) => { if (!cond) errors.push(msg); };
  req(meta.id === folder, `id 必須等於資料夾名稱（"${folder}"），目前是 "${meta.id}"`);
  req(ID_RE.test(folder), `資料夾名稱只能用小寫英數與 "-"，長度 3–80`);
  req(isText(meta.title), 'title 必填：字串或 { "en": ..., "zh": ... }（en 必填）');
  req(isText(meta.description), 'description 必填：字串或 { "en": ..., "zh": ... }（en 必填）');
  for (const k of ['controls', 'scoreLabel', 'scoreUnit']) req(optText(meta[k]), `${k} 格式錯誤：字串或 { "en": ..., "zh": ... }`);
  req(DATE_RE.test(meta.date || ''), 'date 必須是 YYYY-MM-DD');
  req(!meta.tags || (Array.isArray(meta.tags) && meta.tags.every((t) => typeof t === 'string' && TAG_RE.test(t))), 'tags 必須是英文小寫 id 陣列，例如 ["action","one-button"]');
  req(!meta.scoreOrder || ['asc', 'desc'].includes(meta.scoreOrder), 'scoreOrder 只能是 "asc" 或 "desc"');
  req(!meta.orientation || ['landscape', 'portrait'].includes(meta.orientation), 'orientation 只能是 "landscape" 或 "portrait"');

  const entry = meta.entry || 'index.html';
  req(!entry.includes('..') && await exists(path.join(dir, entry)), `找不到入口檔 ${entry}`);
  if (meta.cover) req(!meta.cover.includes('..') && await exists(path.join(dir, meta.cover)), `找不到封面 ${meta.cover}`);

  if (meta.achievements != null) {
    const ok = Array.isArray(meta.achievements) && meta.achievements.every((a) => a && typeof a.id === 'string' && isText(a.name) && optText(a.desc));
    req(ok, 'achievements 每一項都要有 id 與 name（name/desc 可為雙語物件）');
    if (ok) {
      const ids = meta.achievements.map((a) => a.id);
      req(new Set(ids).size === ids.length, 'achievements 的 id 不能重複');
    }
  }

  const size = await dirSize(dir);
  req(size <= MAX_GAME_BYTES, `資料夾太大：${(size / 1048576).toFixed(1)}MB（上限 5MB）`);

  // 缺中文只警告，不擋上架（會自動顯示英文）
  const noZh = ['title', 'description', 'controls'].filter((k) => missingZh(meta[k]));
  if (noZh.length) console.warn(`  ! ${folder}：${noZh.join(', ')} 沒有 zh，中文介面會顯示英文`);

  const out = { path: `games/${folder}/` };
  for (const k of FIELDS) if (meta[k] !== undefined) out[k] = meta[k];
  return { errors, entry: out };
}

const folders = (await readdir(GAMES_DIR, { withFileTypes: true }))
  .filter((d) => d.isDirectory() && !d.name.startsWith('_') && !d.name.startsWith('.'))
  .map((d) => d.name)
  .filter((n) => !ONLY || n === ONLY)
  .sort();

if (ONLY && !folders.length) {
  console.error(`✗ 找不到 games/${ONLY}`);
  process.exit(1);
}

const games = [];
let failed = 0;
for (const f of folders) {
  const { errors, entry } = await validate(f);
  if (errors.length) {
    failed++;
    console.warn(`✗ ${f}\n  - ${errors.join('\n  - ')}`);
  } else {
    games.push(entry);
    console.log(`✓ ${f}`);
  }
}

if (ONLY) process.exit(failed ? 1 : 0);

games.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
await writeFile(OUT, JSON.stringify({ version: 1, generatedAt: new Date().toISOString(), base: '.', games }, null, 2));
console.log(`\n已寫入 catalog.json：${games.length} 款遊戲${failed ? `，略過 ${failed} 款有問題的遊戲` : ''}`);
if (STRICT && failed) process.exit(1);
