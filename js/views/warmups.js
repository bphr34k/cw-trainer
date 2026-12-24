/* CW Trainer: view: warm-ups
   One warm-up, scaled to a level (same as the MCT3 keyer). Level S0-S8: 1 to 0, a 5-group of each
   letter learned up to that session, then a line of those letters mixed. Full: CW Academy
   "Everyday Send Code" (WR7Q). Sending uses the forgiving rules (repSend): no clock, no word spaces. */
const curLesson=()=>curSession();
const nextLink=()=>`<a class="btn-link" href="#lesson-${curLesson()}-run">Continue to Session ${curLesson()} →</a>`;
const warmBadge=()=>S.warm===today()?`<span class="badge ok">Today's warm-up done</span> ${nextLink()}`:'<span class="badge cur">Not done today</span>';
const WFULL=9;
const wLevel=()=>S.set.warmLvl!=null&&S.set.warmLvl>=0&&S.set.warmLvl<=WFULL?S.set.warmLvl:curSession();
/* lines for a level: [{id, h (section), toks, req (counts toward "done today")}] */
function wLines(lv){
  if(lv>=WFULL)return [{id:'nums',h:'Numbers',toks:NUMSEQ,req:true,o:{wpm:30,eff:22}},
    ...CWA.flatMap(sec=>sec.lines.map((t,k)=>({id:`${sec.h}-${k}`,h:sec.h,toks:t.split(' '),req:sec.h==='Warm Up'})))];
  const pool=lv?cum(lv):'';const out=[{id:'n1',h:'Numbers',toks:[...'1234567890'].map(d=>d.repeat(5)),req:true}];
  if(pool){out.push({id:'l1',h:'Your letters',toks:[...pool].map(c=>c.repeat(5)),req:true});
    out.push({id:'m1',h:'Mixed',toks:Array.from({length:6},()=>Array.from({length:5},()=>pool[Math.random()*pool.length|0]).join('')),req:true})}
  return out}
let wdone=new Set(),wlines=[];
function wline(x){return `<div class="wl" data-id="${x.id}"><div class="row" style="justify-content:space-between;align-items:flex-start"><div class="toks mono">${x.toks.map(g=>`<span class="tk">${pretty(g)}</span>`).join('')}</div>
  <div class="row" style="flex:none"><button data-a="l">Listen</button><button class="pri" data-a="s">Send</button><span class="ck ${wdone.has(x.id)?'on':''}" title="Done this session">${wdone.has(x.id)?'☑':'☐'}</span></div></div><div class="wlive" hidden></div></div>`}
function wcheck(){const w=$('#wd');if(wlines.filter(x=>x.req).every(x=>wdone.has(x.id))&&S.warm!==today()){S.warm=today();save();toast(`Warm-up done. ${nextLink()}`)}w&&(w.innerHTML=warmBadge())}
function wmark(id){wdone.add(id);const c=$(`[data-id="${id}"] .ck`);if(c){c.textContent='☑';c.classList.add('on')}wcheck()}
function wbind(x){const row=$(`[data-id="${x.id}"]`),live=row.querySelector('.wlive'),tk=[...row.querySelectorAll('.tk')];
  row.querySelector('[data-a=l]').onclick=()=>{teardown();document.querySelectorAll('.wlive').forEach(e=>e.hidden=true);
    play(x.toks.join(' '),{...(x.o||{}),onTok:k=>{tk.forEach(t=>t.classList.remove('cur'));tk[k]&&tk[k].classList.add('cur')}}).then(()=>tk.forEach(t=>t.classList.remove('cur')))};
  row.querySelector('[data-a=s]').onclick=e=>{e.target.blur();teardown();document.querySelectorAll('.wlive').forEach(e=>e.hidden=true);live.hidden=false;
    repSend(live,{toks:x.toks,o:x.o||{},onDone:()=>wmark(x.id)})}}
V.warmups=()=>{const lv=wLevel();wlines=wLines(lv);
  setTimeout(()=>{wlines.forEach(wbind);$('#wlv').onchange=e=>{S.set.warmLvl=+e.target.value;save();wdone=new Set();route()}});
  const secs=[...new Set(wlines.map(x=>x.h))];
  return `<style>.toks{flex:1 1 360px;display:flex;flex-wrap:wrap;gap:2px 6px;font-size:18px}.tk{display:inline-block;padding:2px 4px;border-radius:4px}.tk.cur{background:light-dark(#e3f3f6,#12323a)}
  .wl{border-top:1px solid var(--line);padding:10px 0}.wl:first-of-type{border-top:0}.ck{font-size:26px;color:var(--mute);width:30px;text-align:center}.ck.on{color:var(--ok)}.wlive{margin-top:8px}</style>
  <div class="row" style="justify-content:space-between"><h2>Warm-up</h2><span id="wd">${warmBadge()}</span></div>
  <div class="card"><div class="row" style="justify-content:space-between;align-items:center"><label class="f" style="margin:0">Level <select id="wlv">${[...Array(9)].map((_,n)=>`<option value="${n}" ${n===lv?'selected':''}>Up to session ${n}${n===curSession()?' (yours)':''}</option>`).join('')}<option value="${WFULL}" ${lv===WFULL?'selected':''}>Full CW Academy</option></select></label>
   <span class="mute" style="font-size:14px">${lv>=WFULL?'CW Academy "Everyday Send Code" (WR7Q).':lv?`1 to 0, then your letters: ${pretty(cum(lv))}`:'1 to 0 only'}</span></div>
   <p class="mute" style="margin:8px 0 0">No clock and no word spaces: the character it wants shows large. In a repeated group (11111) a wrong character starts the count over; in a mixed group it holds your place. Send 8 dits (HH) to start a group over. Finish the ${lv>=WFULL?'numbers and the four Warm Up lines':'lines'} to log today's warm-up. Pick any level; Full is always available.</p></div>
  ${secs.map(h=>`<div class="card"><h3>${esc(h)}</h3>${wlines.filter(x=>x.h===h).map(wline).join('')}</div>`).join('')}`};

tab('warmups','Warm-up',42);
