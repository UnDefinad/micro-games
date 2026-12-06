import { candidate, makeUnique, difficulty, mulberry32, GW } from './engine.mjs';
import fs from 'fs';
const [tier, seed, secs] = process.argv.slice(2).map(Number);
const P = [
 {nSrc:1,nPieces:3,splitP:0.15,filters:0,white:false,rotP:0.25},
 {nSrc:2,nPieces:4,splitP:0.2,filters:0,white:false,rotP:0.25},
 {nSrc:2,nPieces:5,splitP:0.3,filters:1,white:false,rotP:0.2},
 {nSrc:3,nPieces:5,splitP:0.3,filters:1,white:true,rotP:0.2},
 {nSrc:3,nPieces:6,splitP:0.35,filters:2,white:true,rotP:0.2},
];
const rng = mulberry32(seed), end = Date.now() + secs * 1000;
const out = fs.createWriteStream(`pool_t${tier}_${seed}.jsonl`);
let n = 0;
while (Date.now() < end) {
  const c = candidate(rng, P[tier]); if (!c) continue;
  const u = makeUnique(c, rng); if (!u) continue;
  if (u.inv.m + u.inv.s < 2) continue;
  const d = difficulty(u);
  const p = [];
  u.cells.forEach((c, i) => { if (!c) return; const x = i % GW, y = (i / GW) | 0;
    if (c.k === 'src') p.push([x, y, 'src', c.dir, c.c]);
    else if (c.k === 'flw') p.push([x, y, 'flw', c.need]);
    else if (c.k === 'wall') p.push([x, y, 'wall']);
    else if (c.k === 'f') p.push([x, y, 'f', c.c]);
    else if (c.rot) p.push([x, y, c.k, c.o, 'rot']); });
  out.write(JSON.stringify({ tier, score: d.score, nodes: d.nodes, spec: { p, inv: u.inv, sol: u.sol } }) + '\n'); n++;
}
out.end(); console.log('tier', tier, 'n', n);
