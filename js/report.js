/* CW Trainer: report
   Timing score, spacing report and keying timeline SVG. */
/* ---------- timing report ---------- */
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
function timingScore(st){const s=[];for(const g of st.char)s.push(Math.max(0,1-Math.abs(g-3)/3));for(const g of st.word)s.push(Math.max(0,1-Math.abs(g-7)/7));
  if(S.set.mode==='S'&&st.dit.length&&st.dah.length){const r=avg(st.dah)/avg(st.dit);s.push(Math.max(0,1-Math.abs(r-3)/3))}
  return s.length?avg(s):null}
function report(st,acc){const ts=timingScore(st),cg=avg(st.char),wg=avg(st.word);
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
   ${total!=null?`<div class="stat"><b>${Math.round(total*100)}</b><span>overall (60% accuracy, 40% timing)</span></div>`:''}</div>
   ${timeline(st)}<p class="mute">${tips.length?tips.map(esc).join('<br>'):'Spacing looks good.'}</p>`}
function timeline(st){const m=st.marks.slice(-60);if(m.length<2)return'';const a=m[0][0],b=m[m.length-1][1],W=1000,sc=W/(b-a);const u=unit();
  let r='';for(let i=0;i<m.length;i++){const[x0,x1]=m[i];r+=`<rect x="${(x0-a)*sc}" y="8" width="${Math.max(1,(x1-x0)*sc)}" height="22" style="fill:var(--acc)"/>`;
    if(i){const g=(x0-m[i-1][1])/u;if(g>1.5&&g<20){const bad=(g<5&&(g<2.5||g>4.2))||(g>=5&&(g<6||g>10));r+=`<rect x="${(m[i-1][1]-a)*sc}" y="36" width="${(x0-m[i-1][1])*sc}" height="6" style="fill:${bad?'var(--warn)':'var(--ok)'}"/>`}}}
  return `<svg class="tl" viewBox="0 0 ${W} 48" preserveAspectRatio="none" aria-label="Keying timeline">${r}</svg><p class="mute" style="font-size:13px;margin:2px 0 0">Keying timeline (last 60 elements). Bars below the gaps: green = good spacing, amber = off.</p>`}
