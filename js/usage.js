/* CW Trainer: practice time and streak
   Counts active practice time per day (a key or click in the last minute, page visible), shows
   "Today N min · N-day streak" in the header, and nudges once a day after 30 minutes. */
const USE={last:0,BREAK_S:1800,STREAK_S:300};
const dk=d=>`${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`; // same format as today()
const DAYS=()=>S.days||(S.days={});
const active=()=>{USE.last=performance.now()};
addEventListener('keydown',active,true);addEventListener('pointerdown',active,true);
function streak(){const d=DAYS(),t=new Date();let n=0;
  if((d[dk(t)]||0)<USE.STREAK_S)t.setDate(t.getDate()-1); // today doesn't break the streak until it's over
  while((d[dk(t)]||0)>=USE.STREAK_S){n++;t.setDate(t.getDate()-1)}return n}
function usageShow(){const el=$('#brandSub');if(!el)return;const m=Math.floor((DAYS()[today()]||0)/60),s=streak();
  el.textContent=m||s?`Today ${m} min${s?` · ${s}-day streak`:''}`:'Koch sessions · CWA warm-ups'}
setInterval(()=>{if(document.hidden||performance.now()-USE.last>60000)return;const d=DAYS(),k=today();d[k]=(d[k]||0)+15;
  const old=new Date();old.setDate(old.getDate()-120);for(const x of Object.keys(d)){const[y,m,dd]=x.split('-').map(Number);if(new Date(y,m-1,dd)<old)delete d[x]}
  if(d[k]>=USE.BREAK_S&&S.brk!==k){S.brk=k;const v=$('#view');v&&v.insertAdjacentHTML('afterbegin','<div class="card" style="border-color:var(--acc)"><b>30 minutes today.</b> Short daily sessions beat long ones. This is a good place to take a break and come back tomorrow.</div>')}
  save();usageShow()},15000);
addEventListener('load',usageShow);
