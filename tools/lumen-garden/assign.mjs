import fs from 'fs';
import { solve, trace, GW, GH } from './engine.mjs';
const all = {};
for (const f of fs.readdirSync('.').filter(f=>f.startsWith('pool_t'))) {
  for (const l of fs.readFileSync(f,'utf8').trim().split('\n').filter(Boolean)) { const o=JSON.parse(l); (all[o.tier]??=[]).push(o); }
}
const key = o => JSON.stringify(o.spec.p.filter(q=>q[2]==='src'));
const used = new Set();
function check(o){
  if (o._ok!==undefined) return o._ok;
  const cells=new Array(GW*GH).fill(null);
  for (const [x,y,k,a,b] of o.spec.p){const i=y*GW+x; cells[i]= k==='src'?{k,dir:a,c:b}:k==='flw'?{k,need:a}:k==='wall'?{k}:k==='f'?{k,c:a}:{k,o:a,rot:true};}
  const u=solve(cells,o.spec.inv,{cap:2,nodeCap:2e6});
  if (u.count!==1) return o._ok=false;
  const sol=u.sols[0]; const fin=cells.map(c=>c?{...c}:null);
  for (const [x,y,k,oo] of sol) fin[y*GW+x]={k,o:oo};
  const path=new Set(trace(fin,true).path);
  // 每個可轉零件、濾色片、背包零件都要在光路上
  const ok = cells.every((c,i)=>!c||!(c.rot||c.k==='f')||path.has(i)) && sol.every(([x,y])=>path.has(y*GW+x));
  if (ok) o.spec.sol=sol;
  return o._ok=ok;
}
// 每關可用的層級＋目標難度（9→60 遞增，每 5 關一個稍低的喘息關）
function allowed(L){ if(L<14) return [0,1]; if(L<22) return [1]; if(L<30) return [1,2]; if(L<42) return [2,3,1]; if(L<52) return [3,2,4]; return [4,3]; }
const levels=[], rep=[];
for (let L=8; L<60; L++){
  const t=(L-8)/51;
  let target = 12.5 + t*13; if (L%5===4 && L<59) target -= 2.5; if (L===59) target = 26.5;
  let best=null, bd=1e9;
  for (const tr of allowed(L)) for (const o of all[tr]||[]) {
    if (used.has(key(o))) continue;
    const pen0 = Math.abs(o.score-target); if (best && pen0>bd) continue; if (!check(o)) continue;
    const pen = Math.abs(o.score-target) + (tr===allowed(L)[0]?0:0.4);
    if (pen<bd){bd=pen;best=o;}
  }
  used.add(key(best));
  // 再確認：唯一解
  const cells=new Array(GW*GH).fill(null);
  for (const [x,y,k,a,b] of best.spec.p){const i=y*GW+x; cells[i]= k==='src'?{k,dir:a,c:b}:k==='flw'?{k,need:a}:k==='wall'?{k}:k==='f'?{k,c:a}:{k,o:a,rot:true};}
  const u=solve(cells,best.spec.inv,{cap:3,nodeCap:2e6});
  levels.push(best.spec);
  rep.push(`${L+1}\tT${best.tier}\ttarget ${target.toFixed(1)}\tscore ${best.score.toFixed(1)}\tinv ${best.spec.inv.m}m${best.spec.inv.s}s\trot ${best.spec.p.filter(q=>q[4]==='rot').length}\twalls ${best.spec.p.filter(q=>q[2]==='wall').length}\tsols ${u.count}`);
}
console.log(rep.join('\n'));
// 每日：從剩下的 T1~T3 中選難度 ≥17 的
const daily=[]; for (const tr of [1,2,3]) for (const o of all[tr]) if(!used.has(key(o))&&o.score>=17&&daily.length<150&&check(o)){used.add(key(o));daily.push(o.spec);}
console.log('daily pool', daily.length);
fs.writeFileSync('levels.json',JSON.stringify(levels)); fs.writeFileSync('daily.json',JSON.stringify(daily.slice(0,150)));
