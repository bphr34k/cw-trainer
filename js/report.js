/* CW Trainer: report
   Timing score, spacing report and keying timeline SVG. */
/* ---------- timing report ---------- */
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
function timingScore(st){const s=[];for(const g of st.char)s.push(Math.max(0,1-Math.abs(g-3)/3));for(const g of st.word)s.push(Math.max(0,1-Math.abs(g-7)/7));
  if(S.set.mode==='S'&&st.dit.length&&st.dah.length){const r=avg(st.dah)/avg(st.dit);s.push(Math.max(0,1-Math.abs(r-3)/3))}
  return s.length?avg(s):null}
/* ---------- timing history ---------- */
const TH=()=>S.th||(S.th=[]);
function logTiming(st,acc){if(st.logged||st.char.length<5)return;const ts=timingScore(st);if(ts==null)return;st.logged=true;
  const e={t:Date.now(),ss:st.ses||null,pico:KSRC.pico||undefined,ts:+ts.toFixed(3),cg:+avg(st.char).toFixed(2),wg:st.word.length?+avg(st.word).toFixed(2):null,acc:acc==null?null:+acc.toFixed(3),m:S.set.mode,w:S.set.kwpm};
  if(S.set.mode==='S'&&st.dit.length&&st.dah.length)e.r=+(avg(st.dah)/avg(st.dit)).toFixed(2);
  const h=TH();h.push(e);if(h.length>300)h.splice(0,h.length-300);save()}
function spark(vals,{min,max,ideal}){const W=460,H=90,n=vals.length;if(n<2)return'<p class="mute" style="margin:0">Needs at least two sessions.</p>';
  const x=i=>5+i*(W-10)/(n-1),y=v=>H-6-(Math.min(max,Math.max(min,v))-min)/(max-min)*(H-12);
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="width:100%;height:90px">${ideal!=null?`<line x1="0" x2="${W}" y1="${y(ideal)}" y2="${y(ideal)}" style="stroke:var(--ok);stroke-dasharray:4 4"/>`:''}<polyline points="${vals.map((v,i)=>x(i).toFixed(1)+','+y(v).toFixed(1)).join(' ')}" style="fill:none;stroke:var(--acc);stroke-width:2"/></svg>`}
function historyCard(){const h=TH(),r=h.slice(-40),last=h.slice(-10),prev=h.slice(-20,-10),m=a=>avg(a.map(e=>e.ts));
  const d=last.length&&prev.length?Math.round((m(last)-m(prev))*100):null,wl=weakList([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789']).filter(c=>wkind(c)==='spacing');
  return `<div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Timing history</h3><span class="mute" style="font-size:14px">${h.length} graded sessions</span></div>
   ${h.length?`<div class="stats"><div class="stat"><b>${Math.round(m(last)*100)}%</b><span>avg timing score, last ${last.length}</span></div>
    <div class="stat"><b>${d==null?'—':(d>=0?'+':'')+d}</b><span>vs the ${prev.length} sessions before</span></div>
    <div class="stat"><b>${avg(last.map(e=>e.cg)).toFixed(1)}u</b><span>avg character gap, last ${last.length} (ideal 3)</span></div></div>
   <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))"><div><div class="mute" style="font-size:13px">Timing score (%), last ${r.length}</div>${spark(r.map(e=>e.ts*100),{min:0,max:100})}</div>
    <div><div class="mute" style="font-size:13px">Avg character gap (units); dashed = ideal 3</div>${spark(r.map(e=>e.cg),{min:1,max:6,ideal:3})}</div></div>
   ${wl.length?`<p style="margin:6px 0 0">Spacing weak spots: <span class="mono">${wl.map(pretty).join(' ')}</span> <span class="mute">(the gap before these is repeatedly off; they get extra send practice)</span></p>`:''}`
   :'<p class="mute" style="margin:6px 0 0">Every graded send (warm-ups, lesson sending, free sending) is logged here once it has at least a few character gaps.</p>'}</div>`}
function report(st,acc){logTiming(st,acc);const ts=timingScore(st),cg=avg(st.char),wg=avg(st.word);
  const tight=st.char.filter(g=>g<2.5).length,loose=st.char.filter(g=>g>4.2).length;
  const tips=[];
  if(cg!=null&&cg<2.7)tips.push('Character spacing is tight — letters are close to running together. Leave a full 3-unit pause between characters.');
  if(cg!=null&&cg>4)tips.push('Character spacing is loose — you are pausing inside words. Think of the word, not the letters.');
  if(wg!=null&&wg<6)tips.push('Word spacing is short — leave extra space between words while learning.');
  if(wg!=null&&wg>10)tips.push('Word spacing is long — tighten up toward 7 units.');
  let ratio='';if(S.set.mode==='S'&&st.dit.length&&st.dah.length){const r=avg(st.dah)/avg(st.dit);ratio=`<div class="stat"><b>${r.toFixed(2)}:1</b><span>dah:dit (ideal 3:1)</span></div>`;if(Math.abs(r-3)>.6)tips.push(`Dah:dit ratio is ${r.toFixed(1)}:1 — aim for 3:1.`)}
  const total=acc==null?ts:(ts==null?acc:acc*.6+ts*.4);
  return `<div class="stats">
   ${acc!=null?`<div class="stat"><b>${Math.round(acc*100)}%</b><span>accuracy</span></div>`:''}
   <div class="stat"><b>${ts==null?'—':Math.round(ts*100)+'%'}</b><span>timing score</span></div>
   <div class="stat"><b>${cg==null?'—':cg.toFixed(1)+'u'}</b><span>avg character gap (ideal 3) · ${tight} tight / ${loose} loose</span></div>
   <div class="stat"><b>${wg==null?'—':wg.toFixed(1)+'u'}</b><span>avg word gap (ideal 7)</span></div>${ratio}
   ${total!=null?`<div class="stat"><b>${Math.round(total*100)}</b><span>overall (60% accuracy, 40% timing)</span></div>`:''}${ts!=null&&TH().length>1?(()=>{const p=TH().slice(-11,-1);const d=Math.round((ts-avg(p.map(e=>e.ts)))*100);return `<div class="stat"><b>${d>=0?'+':''}${d}</b><span>timing vs your last ${p.length} sessions</span></div>`})():''}</div>
   ${timeline(st)}<p class="mute">${tips.length?tips.map(esc).join('<br>'):'Spacing looks good.'}</p>`}
function timeline(st){const m=st.marks.slice(-60);if(m.length<2)return'';const a=m[0][0],b=m[m.length-1][1],W=1000,sc=W/(b-a);const u=unit();
  let r='';for(let i=0;i<m.length;i++){const[x0,x1]=m[i];r+=`<rect x="${(x0-a)*sc}" y="8" width="${Math.max(1,(x1-x0)*sc)}" height="22" style="fill:var(--acc)"/>`;
    if(i){const g=(x0-m[i-1][1])/u;if(g>1.5&&g<20){const bad=(g<5&&(g<2.5||g>4.2))||(g>=5&&(g<6||g>10));r+=`<rect x="${(m[i-1][1]-a)*sc}" y="36" width="${(x0-m[i-1][1])*sc}" height="6" style="fill:${bad?'var(--warn)':'var(--ok)'}"/>`}}}
  return `<svg class="tl" viewBox="0 0 ${W} 48" preserveAspectRatio="none" aria-label="Keying timeline">${r}</svg><p class="mute" style="font-size:13px;margin:2px 0 0">Keying timeline (last 60 elements). Bars below the gaps: green = good spacing, amber = off.</p>`}
