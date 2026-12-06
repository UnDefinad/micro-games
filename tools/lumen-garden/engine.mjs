// Lumen Garden 光路引擎＋解題器＋關卡生成器（Node 與瀏覽器共用）
export const GW = 6, GH = 8;
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const REFL = { '/': [1, 0, 3, 2], '\\': [3, 2, 1, 0] };

// 追蹤光路：回傳每朵花收到的顏色、光經過的格子（依經過順序）
export function trace(cells, wantPath = false) {
  const recv = {}, seen = new Set(), q = [], path = [], onPath = new Set();
  cells.forEach((c, i) => { if (c && c.k === 'src') q.push([i % GW, (i / GW) | 0, c.dir, c.c]); });
  let guard = 0;
  while (q.length && guard++ < 400) {
    let [x, y, d, c] = q.shift();
    for (let step = 0; step < 60; step++) {
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) break;
      const i = ny * GW + nx, cell = cells[i];
      const key = i * 32 + d * 8 + c;
      if (seen.has(key)) break; seen.add(key);
      if (wantPath && !onPath.has(i)) { onPath.add(i); path.push(i); }
      if (!cell) { x = nx; y = ny; continue; }
      if (cell.k === 'wall' || cell.k === 'src') break;
      if (cell.k === 'flw') { recv[i] = (recv[i] || 0) | c; break; }
      if (cell.k === 'm') d = REFL[cell.o][d];
      else if (cell.k === 's') q.push([nx, ny, REFL[cell.o][d], c]);
      else if (cell.k === 'f') { c &= cell.c; if (!c) break; }
      x = nx; y = ny;
    }
  }
  let solved = true, any = false;
  cells.forEach((c, i) => { if (c && c.k === 'flw') { any = true; if ((recv[i] || 0) !== c.need) solved = false; } });
  return { recv, solved: solved && any, path };
}

// 解題器專用：追蹤光路，並標記「已確定」的光（沒經過未決定格子）。
// 若某朵花被已確定的光打到不需要的顏色，這條分支一定失敗，可以剪掉。
function strace(cells, undec) {
  const recv = {}, hard = {}, seen = new Set(), q = [], path = [], onPath = new Set();
  cells.forEach((c, i) => { if (c && c.k === 'src') q.push([i % GW, (i / GW) | 0, c.dir, c.c, 0]); });
  let guard = 0, bad = false;
  while (q.length && guard++ < 400) {
    let [x, y, d, c, tent] = q.shift();
    for (let step = 0; step < 60; step++) {
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) break;
      const i = ny * GW + nx, cell = cells[i];
      const key = i * 64 + d * 16 + c * 2 + tent;
      if (seen.has(key)) break; seen.add(key);
      if (!onPath.has(i)) { onPath.add(i); path.push(i); }
      if (undec(i)) tent = 1;
      if (!cell) { x = nx; y = ny; continue; }
      if (cell.k === 'wall' || cell.k === 'src') break;
      if (cell.k === 'flw') { recv[i] = (recv[i] || 0) | c; if (!tent) { hard[i] = (hard[i] || 0) | c; if (c & ~cell.need) bad = true; } break; }
      if (cell.k === 'm') d = REFL[cell.o][d];
      else if (cell.k === 's') q.push([nx, ny, REFL[cell.o][d], c, tent]);
      else if (cell.k === 'f') { c &= cell.c; if (!c) break; }
      x = nx; y = ny;
    }
  }
  let solved = true, any = false;
  cells.forEach((c, i) => { if (c && c.k === 'flw') { any = true; if ((recv[i] || 0) !== c.need) solved = false; } });
  return { solved: solved && any, path, bad };
}

// 解題器：只在「光經過的格子」上做決定（不在光路上的零件沒有作用）。
// 每格決定一次：留空、或放某種零件的某個方向；可轉零件決定方向。
// 回傳：解法數（最多 cap）、搜尋節點數（難度指標）、找到的解。
export function solve(cells0, inv0, { cap = 20, nodeCap = 400000, requireAll = true } = {}) {
  const cells = cells0.map((c) => (c ? { ...c } : null));
  const decided = new Uint8Array(GW * GH);
  const inv = { ...inv0 };
  let nodes = 0, count = 0;
  const sols = [];
  const types = ['m', 's'];
  function rec() {
    if (count >= cap || nodes > nodeCap) return;
    nodes++;
    const r = strace(cells, (i) => !decided[i] && (cells[i] ? cells[i].rot : inv.m + inv.s > 0));
    if (r.bad) return;
    // 找下一個還沒決定、在光路上的格子
    let next = -1;
    for (const i of r.path) {
      const c = cells[i];
      if (decided[i]) continue;
      if (!c) { if (inv.m + inv.s > 0) { next = i; break; } continue; }
      if (c.rot) { next = i; break; }
    }
    if (next < 0) {
      if (r.solved && (!requireAll || inv.m + inv.s === 0)) {
        count++;
        if (sols.length < 4) sols.push(cells.map((c, i) => (c && (c.k === 'm' || c.k === 's') && (c.rot || c.placed) ? [i % GW, (i / GW) | 0, c.k, c.o] : null)).filter(Boolean));
      }
      return;
    }
    decided[next] = 1;
    const c = cells[next];
    if (c && c.rot) {
      const o0 = c.o;
      for (const o of ['/', '\\']) { c.o = o; rec(); }
      c.o = o0;
    } else {
      rec(); // 留空
      for (const k of types) {
        if (!inv[k]) continue;
        inv[k]--;
        for (const o of ['/', '\\']) { cells[next] = { k, o, placed: true }; rec(); }
        cells[next] = null; inv[k]++;
      }
    }
    decided[next] = 0;
  }
  rec();
  return { count, nodes, sols, capped: nodes > nodeCap };
}

export function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function hashStr(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

// 產生一個「唯一解、每個要素都有作用」的候選關卡
// p：{ nSrc, nPieces, splitP, filters, white, rotP }
export function candidate(rng, p) {
  const ri = (k) => Math.floor(rng() * k);
  const cells = new Array(GW * GH).fill(null);
  const colors = p.nSrc === 1 ? [[1, 2, 4][ri(3)]] : p.nSrc === 2 ? [[1, 2], [1, 4], [2, 4]][ri(3)] : [1, 2, 4];
  if (p.white && rng() < 0.5) colors[0] = 7;
  for (const c of colors) {
    for (let t = 0; t < 40; t++) {
      const side = ri(4); let x, y, d;
      if (side === 0) { x = ri(GW); y = 0; d = 2; } else if (side === 1) { x = GW - 1; y = ri(GH); d = 3; } else if (side === 2) { x = ri(GW); y = GH - 1; d = 0; } else { x = 0; y = ri(GH); d = 1; }
      const i = y * GW + x;
      if (!cells[i]) { cells[i] = { k: 'src', dir: d, c }; break; }
    }
  }
  // 答案零件：放在目前光路上
  const sol = [];
  for (let k = 0; k < p.nPieces; k++) {
    const r = trace(cells, true);
    const cand = r.path.filter((i) => !cells[i]);
    if (!cand.length) break;
    const i = cand[ri(cand.length)];
    cells[i] = { k: rng() < p.splitP ? 's' : 'm', o: rng() < 0.5 ? '/' : '\\' };
    sol.push(i);
  }
  for (let k = 0; k < p.filters; k++) {
    const r = trace(cells, true), cand = r.path.filter((i) => !cells[i]);
    if (!cand.length) break;
    const i = cand[ri(cand.length)];
    cells[i] = { k: 'f', c: [1, 2, 4, 3, 5, 6][ri(6)] };
  }
  // 種花：光最後停下的格子，以及不同顏色交會的格子
  const ends = endsOf(cells);
  for (const [i] of ends) if (!cells[i]) cells[i] = { k: 'flw', need: 1 };
  for (let it = 0; it < 6; it++) {
    const r = trace(cells); let ch = false;
    cells.forEach((c, i) => { if (c && c.k === 'flw') { const g = r.recv[i] || 0; if (!g) { cells[i] = null; ch = true; } else if (g !== c.need) { c.need = g; ch = true; } } });
    if (!ch) break;
  }
  // 濾色片必須真的改變顏色，否則拿掉
  const fin = trace(cells);
  if (!fin.solved) return null;
  const flowers = cells.filter((c) => c && c.k === 'flw');
  if (!flowers.length || flowers.length > 4) return null;
  const solution = sol.filter((i) => cells[i] && (cells[i].k === 'm' || cells[i].k === 's')).map((i) => [i % GW, (i / GW) | 0, cells[i].k, cells[i].o]);
  // 把答案拿掉：部分收進背包、部分改成「可轉但轉錯」
  const inv = { m: 0, s: 0 };
  for (const i of sol) {
    const c = cells[i];
    if (rng() < p.rotP) { c.rot = true; c.o = c.o === '/' ? '\\' : '/'; }
    else { inv[c.k]++; cells[i] = null; }
  }
  if (inv.m + inv.s === 0) return null;
  return { cells, inv, sol: solution };
}
function endsOf(cells) {
  // 每道光最後所在的格子（離開盤面或撞牆前），以及兩種以上顏色經過的格子
  const ends = new Map(), passes = new Map();
  const seen = new Set(), q = [];
  cells.forEach((c, i) => { if (c && c.k === 'src') q.push([i % GW, (i / GW) | 0, c.dir, c.c]); });
  while (q.length) {
    let [x, y, d, c] = q.shift();
    for (let s = 0; s < 60; s++) {
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) { const i = y * GW + x; if (!cells[i]) ends.set(i, (ends.get(i) || 0) | c); break; }
      const i = ny * GW + nx, cell = cells[i], key = i * 32 + d * 8 + c;
      if (seen.has(key)) break; seen.add(key);
      if (cell && (cell.k === 'wall' || cell.k === 'src')) { const j = y * GW + x; if (!cells[j]) ends.set(j, (ends.get(j) || 0) | c); break; }
      if (!cell) passes.set(i, (passes.get(i) || 0) | c);
      if (cell && cell.k === 'm') d = REFL[cell.o][d];
      else if (cell && cell.k === 's') q.push([nx, ny, REFL[cell.o][d], c]);
      else if (cell && cell.k === 'f') { c &= cell.c; if (!c) break; }
      x = nx; y = ny;
    }
  }
  for (const [i, c] of passes) if ([3, 5, 6, 7].includes(c)) ends.set(i, c);
  return ends;
}

// 讓關卡變成唯一解：找到其他解法，就在那條解法用到、但正解沒用到的格子放石頭
export function makeUnique(lv, rng, maxWalls = 8) {
  const cells = lv.cells;
  const solCells = new Set(lv.sol.map(([x, y]) => y * GW + x));
  const solved = cells.map((c) => (c ? { ...c } : null));
  for (const [x, y, k, o] of lv.sol) solved[y * GW + x] = { k, o };
  const solPath = new Set(trace(solved, true).path);
  let walls = 0;
  for (let it = 0; it < 14; it++) {
    const r = solve(cells, lv.inv, { cap: 2, nodeCap: 120000 });
    if (r.capped) return null;
    if (r.count === 0) return null;
    if (r.count === 1) break;
    // 找一個不同於正解的解
    const alt = r.sols.find((s) => !sameSol(s, lv.sol)) || r.sols[1];
    if (!alt) return null;
    const altCells = cells.map((c) => (c ? { ...c } : null));
    for (const [x, y, k, o] of alt) altCells[y * GW + x] = { k, o };
    const altPath = trace(altCells, true).path.filter((i) => !solPath.has(i) && !solCells.has(i) && !cells[i]);
    // 也可以擋在替代解放零件的位置
    const altPieces = alt.map(([x, y]) => y * GW + x).filter((i) => !solPath.has(i) && !cells[i]);
    const options = altPieces.length ? altPieces : altPath;
    if (!options.length || walls >= maxWalls) return null;
    cells[options[Math.floor(rng() * options.length)]] = { k: 'wall' };
    walls++;
  }
  if (solve(cells, lv.inv, { cap: 2 }).count !== 1) return null;
  // 拿掉沒作用的石頭：拿掉後仍唯一解，就不需要它
  for (let i = 0; i < cells.length; i++) {
    if (!cells[i] || cells[i].k !== 'wall') continue;
    cells[i] = null;
    if (solve(cells, lv.inv, { cap: 2 }).count !== 1) cells[i] = { k: 'wall' };
  }
  return lv;
}
function sameSol(a, b) { const k = (s) => s.map((p) => p.join()).sort().join('|'); return k(a) === k(b); }

// 難度：完整搜尋的節點數（取對數），加上零件數、混色等加權
export function difficulty(lv) {
  const r = solve(lv.cells, lv.inv, { cap: 50, nodeCap: 150000, requireAll: false });
  const free = lv.inv.m + lv.inv.s;
  const rot = lv.cells.filter((c) => c && c.rot).length;
  const mixed = lv.cells.filter((c) => c && c.k === 'flw' && [3, 5, 6, 7].includes(c.need)).length;
  const split = lv.sol.filter((p) => p[2] === 's').length;
  const filt = lv.cells.filter((c) => c && c.k === 'f').length;
  const flw = lv.cells.filter((c) => c && c.k === 'flw').length;
  return { nodes: r.nodes, near: r.count, score: Math.log2(r.nodes + 1) + free * 1.2 + rot * 0.3 + mixed * 0.7 + split * 0.8 + filt * 0.5 + flw * 0.3 };
}
