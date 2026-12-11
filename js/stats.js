/* CW Trainer: stats
   Per-character copy/send error tracking, weak-spot logic, mix-up alignment, weighted pickers. */
const ST=c=>{const s=S.cstat[c]||(S.cstat[c]={n:0,ok:0});if(s.r===undefined)s.r=s.n>3?1-s.ok/s.n:0;if(s.s===undefined)s.s=0;return s};
const hitR=(c,ok,typed)=>{if(!MORSE[c])return;const s=ST(c);s.n++;if(ok)s.ok++;s.r=.8*s.r+(ok?0:1);
  if(!ok&&typed&&MORSE[typed]&&typed!==c){const m=S.conf[c]||(S.conf[c]={});m[typed]=(m[typed]||0)+1}};
const hitS=(c,ok)=>{if(!MORSE[c])return;const s=ST(c);s.s=.8*s.s+(ok?0:1)};
/* spacing: was the gap before this character (sent) a proper 3-unit character space? */
/* response time (ms from end of the sound to the keypress); slow-but-correct builds a 'speed' weak spot */
const RT_FAST=700,RT_SLOW=1500;
const hitT=(c,rt)=>{if(!MORSE[c])return;const s=ST(c);s.t=.8*(s.t||0)+(rt>RT_FAST?1:0)};
const hitG=(c,ok)=>{if(!MORSE[c]||c==='^')return;const s=ST(c);s.g=.8*(s.g||0)+(ok?0:1)};
/* weak = decaying miss count; one isolated slip peaks at 1.0, so 1.2 needs two misses in recent attempts */
const WEAK_MIN=1.2;
const wkind=c=>{const s=S.cstat[c]||{};return [['copy',s.r||0],['send',s.s||0],['spacing',s.g||0],['speed',s.t||0]].sort((x,y)=>y[1]-x[1])[0][0]};
const weak=c=>{const s=S.cstat[c];if(!s)return 0;const k=Math.max(s.r||0,s.s||0,s.g||0,s.t||0);return k>=WEAK_MIN?k:0};
const partners=c=>Object.entries(S.conf[c]||{}).filter(x=>x[1]>=2).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]);
/* edit-distance alignment: one entry per sent char -> [sent, typed|null]; dropped/extra chars don't shift the rest */
const align=(a,b)=>{const m=a.length,n=b.length,d=Array.from({length:m+1},(_,i)=>Array.from({length:n+1},(_,j)=>i?(j?0:i):j));
  for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
  const out=[];let i=m,j=n;while(i>0){if(j>0&&d[i][j]===d[i-1][j-1]+(a[i-1]===b[j-1]?0:1)){out.push([a[i-1],b[j-1]]);i--;j--}else if(d[i][j]===d[i-1][j]+1){out.push([a[i-1],null]);i--}else j--}
  return out.reverse()};
const wpick=(pool,fresh)=>{const boost={};for(const c of pool){const k=weak(c);if(k>.15)for(const p of partners(c))boost[p]=(boost[p]||0)+k}
  const w=pool.map(ch=>(fresh.includes(ch)?3:1)+8*weak(ch)+3*(boost[ch]||0));let r=Math.random()*w.reduce((a,b)=>a+b);for(let j=0;j<pool.length;j++){r-=w[j];if(r<=0)return pool[j]}return pool[0]};
const wlist=(items,n)=>{if(!items.length)return[];const w=items.map(it=>1+[...new Set(it)].reduce((a,c)=>a+4*weak(c),0));const tot=w.reduce((a,b)=>a+b);const out=[];
  while(out.length<n){let r=Math.random()*tot,j=0;for(;j<items.length-1;j++){r-=w[j];if(r<=0)break}if(items.length>1&&out[out.length-1]===items[j])continue;out.push(items[j])}return out};
const weakList=(pool,lim=8)=>[...pool].filter(c=>weak(c)>.15).sort((a,b)=>weak(b)-weak(a)).slice(0,lim);
