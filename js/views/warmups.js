/* CW Trainer: view: warm-ups
   CWA daily warm-ups with listen/send per line. */
const curLesson=()=>Math.min(8,topMastered()+1);
const nextLink=()=>`<a class="btn-link" href="#lesson-${curLesson()}-run">Continue to Session ${curLesson()} →</a>`;
const warmBadge=()=>S.warm===today()?`<span class="badge ok">Today's warm-up done</span> ${nextLink()}`:'<span class="badge cur">Not done today</span>';
const WREQ=['nums','Warm Up-0','Warm Up-1','Warm Up-2','Warm Up-3'];let wdone=new Set();
function wline(id,toks,label){return `<div class="wl" data-id="${id}"><div class="row" style="justify-content:space-between;align-items:flex-start"><div class="toks mono">${toks.map((g,j)=>`<span class="tk" data-j="${j}"><i class="mk"></i>${pretty(g)}</span>`).join('')}</div>
  <div class="row" style="flex:none"><button data-a="l">${label||'Listen'}</button><button class="pri" data-a="s">Send</button><span class="ck ${wdone.has(id)?'on':''}" title="Done this session">${wdone.has(id)?'☑':'☐'}</span></div></div><div class="wlive" hidden></div></div>`}
function wcheck(){const w=$('#wd');if(WREQ.every(k=>wdone.has(k))&&S.warm!==today()){S.warm=today();save();toast(`Warm-up done. ${nextLink()}`)}w&&(w.innerHTML=warmBadge())}
let wact=null;
function wreset(){if(wact){wact.querySelectorAll('.tk.cur').forEach(x=>x.classList.remove('cur'))}stopPlay();D.sink=null}
function wmark(row){const id=row.dataset.id;wdone.add(id);const c=row.querySelector('.ck');c.textContent='☑';c.classList.add('on');wcheck()}
function wbind(row,toks,o){const tk=[...row.querySelectorAll('.tk')],live=row.querySelector('.wlive');
  row.querySelector('[data-a=l]').onclick=()=>{wreset();wact=row;live.hidden=true;tk.forEach(x=>x.classList.remove('ok','bad'));
    play(toks.join(' '),{...o,onTok:k=>{tk.forEach(x=>x.classList.remove('cur'));tk[k]&&tk[k].classList.add('cur')}}).then(full=>{tk.forEach(x=>x.classList.remove('cur'));if(full&&row.dataset.id==='nums')wmark(row)})};
  row.querySelector('[data-a=s]').onclick=e=>{e.target.blur();wreset();wact=row;let i=0,buf='',first=true,res=[];resetStats();live.hidden=false;
    const draw=(m='',c='')=>{tk.forEach((x,j)=>{x.classList.toggle('cur',j===i);x.classList.toggle('ok',j<i&&res[j]);x.classList.toggle('bad',j<i&&!res[j])});
      live.innerHTML=`<div class="live ${buf&&!toks[i]?.startsWith(buf)?'err':''}" style="font-size:22px;min-height:40px">${pretty(buf)||'<span class="mute">send the marked group…</span>'}</div><div class="msg ${c}">${esc(m)}</div><div class="row"><button data-x="k">Skip group</button><button data-x="f">Finish</button></div>`;
      live.querySelector('[data-x=k]').onclick=()=>{if(i<toks.length)adv(false)};live.querySelector('[data-x=f]').onclick=()=>{i=toks.length;fin()}};
    const adv=ok=>{res[i]=ok;i++;first=true;buf='';if(i>=toks.length)fin();else draw('✓','ok')};
    const fin=()=>{D.sink=null;draw();tk.forEach(x=>x.classList.remove('cur'));const n=res.filter(Boolean).length;
      live.innerHTML=`<p class="msg ${n===toks.length?'ok':''}">${n} of ${toks.length} groups right on the first try.</p>`+report(D.st,toks.length?n/toks.length:0);
      if(res.length===toks.length)wmark(row)};
    D.sink=c=>{if(i>=toks.length)return;const tg=toks[i];
      if(c==='\b'){buf='';return draw('Erased — send the group again')}
      if(c===' '){if(!buf||(tg.startsWith(buf)&&buf.length<tg.length))return;first=false;buf='';return draw(`Not quite — send that group again`,'bad')}
      buf+=c;if(!tg.startsWith(buf)&&tg.startsWith(buf.slice(0,-1)))hitS(tg[buf.length-1],false);if(buf===tg){[...tg].forEach(x=>hitS(x,true));save();return adv(first)}draw()};
    draw()}}
V.warmups=()=>{wact=null;setTimeout(()=>{wbind($('[data-id=nums]'),NUMSEQ,{wpm:30,eff:22});
  CWA.forEach(sec=>sec.lines.forEach((t,k)=>wbind($(`[data-id="${sec.h}-${k}"]`),t.split(' '),{})));cleanup.push(()=>{D.sink=null})});
  return `<style>.toks{flex:1 1 360px;display:flex;flex-wrap:wrap;gap:2px 6px;font-size:18px}.tk{position:relative;display:inline-block;padding:16px 4px 2px;border-radius:4px}
  .tk .mk{position:absolute;top:0;left:0;right:0;text-align:center;font:normal 13px 'IBM Plex Sans',sans-serif;line-height:16px}
  .tk.cur{background:light-dark(#e3f3f6,#12323a)}.tk.cur .mk::before{content:'▼';color:var(--acc)}.tk.ok .mk::before{content:'✓';color:var(--ok)}.tk.bad .mk::before{content:'✓';color:var(--warn)}
  .wl{border-top:1px solid var(--line);padding:10px 0}.wl:first-of-type{border-top:0}.ck{font-size:26px;color:var(--mute);width:30px;text-align:center}.ck.on{color:var(--ok)}.wlive{margin-top:8px}</style>
  <div class="row" style="justify-content:space-between"><h2>Daily warm-ups</h2><span id="wd">${warmBadge()}</span></div>
  <p class="mute">Do the numbers and all four Warm Up lines to log today's warm-up (resets tomorrow). Checkmarks clear when you reload. CW Academy "Everyday Send Code" (WR7Q): send each group without error, or start it again.</p>
  <div class="card"><h3>Numbers</h3><p class="mute">1→0→1 at 30 wpm (22 effective). Say each number in your head as the arrow moves. Listen all the way through, or send them in order.</p>${wline('nums',NUMSEQ,'Listen 1→0→1')}</div>
  ${CWA.map(sec=>`<div class="card"><h3>${sec.h}${sec.h==='Warm Up'?' <span class="badge cur" style="vertical-align:middle">required daily</span>':''}</h3>${sec.lines.map((t,k)=>wline(`${sec.h}-${k}`,t.split(' '))).join('')}</div>`).join('')}`};

tab('warmups','Warm-ups',10);
