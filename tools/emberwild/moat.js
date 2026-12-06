const isP=n=>{if(n<2)return false;if(n%2==0)return n==2;for(let d=3;d*d<=n;d+=2)if(n%d==0)return false;return true};
const gp=(a,b)=>{a=Math.abs(a);b=Math.abs(b); if(a&&b) return isP(a*a+b*b); const c=a||b; return isP(c)&&c%4==3;};
const R=260; const pts=[]; const idx=new Map();
for(let a=-R;a<=R;a++)for(let b=-R;b<=R;b++){ if(a*a+b*b>R*R) continue; if(gp(a,b)){idx.set(a+','+b,pts.length);pts.push([a,b]);}}
console.log('primes',pts.length);
for(const k of [1.5,2,2.3,2.9,3.2,3.7,4.2,5]){
  const K=Math.ceil(k), seen=new Set(), q=[];
  for(const [a,b] of pts) if(a*a+b*b<=2){ seen.add(a+','+b); q.push([a,b]); }
  let far=0;
  while(q.length){const [a,b]=q.pop(); far=Math.max(far,Math.hypot(a,b)); for(let da=-K;da<=K;da++)for(let db=-K;db<=K;db++){ if(da*da+db*db>k*k) continue; const key=(a+da)+','+(b+db); if(!seen.has(key)&&idx.has(key)){seen.add(key);q.push([a+da,b+db]);}}}
  console.log('step',k,'reach |z|',far.toFixed(1), far>=R-5?'(edge)':'', 'nodes',seen.size);
}
