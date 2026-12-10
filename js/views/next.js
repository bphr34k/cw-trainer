/* CW Trainer: view: next steps
   Call Sign Sprint (RufzXP-style) and outside resources. */
/* ---------- call sign sprint (RufzXP-style) ---------- */
const PFX_US='K W N AA AB AC AD AE AF AG AI AJ AK KA KB KC KD KE KF KG KI KJ KK KM KN KO KQ KW WA WB WD WQ'.split(' ');
const PFX_DX='G M 2E DL DK DJ F EA I IK IZ ON PA OH SM LA OZ SP OK OM HA YO LZ 9A S5 OE HB9 EI GM GW CT UA RA UR JA JH JR VE VA VK ZL ZS PY LU CE XE KP4 KH6 KL7 4X SV TA'.split(' ');
const ltrs=n=>Array.from({length:n},()=>String.fromCharCode(65+Math.random()*26|0)).join('');
function rcall(){let c;
  if(Math.random()<.55){const p=rnd(PFX_US);c=p+(Math.random()*10|0)+ltrs(p.length===1?2+(Math.random()*2|0):1+(Math.random()*3|0))}
  else{const p=rnd(PFX_DX);c=p+(p.length===3&&/\d$/.test(p)?'':(Math.random()*10|0))+ltrs(2+(Math.random()*2|0))}
  const r=Math.random();if(r<.05)c+='/P';else if(r<.08)c+='/M';else if(r<.11)c+='/'+(Math.random()*10|0);return c}
const RZ=()=>S.rz||(S.rz={best:0,peak:0,runs:[]});
function sprint(box,{n,start}){
  let i=0,w=start,c='',pts=0,ok=0,peak=0,rep=0,done=false;
  box.innerHTML=`<p class="mute">${n} calls, each sent once at the current speed. Type it and press Enter. Right: +2 wpm. Wrong: −3 wpm. Replay (space) halves that call's points.</p>
   <div class="stats"><div class="stat"><b id="rzw">${start}</b><span>current wpm</span></div><div class="stat"><b id="rzp">0</b><span>score</span></div><div class="stat"><b id="rzn">0/${n}</b><span>calls · <span id="rzo">0</span> right</span></div></div>
   <div class="row"><input type="text" id="rzi" autocomplete="off" autocapitalize="characters" spellcheck="false" class="mono" style="flex:1;min-width:180px;font-size:22px;letter-spacing:.1em" placeholder="call sign, Enter">${rbtn('rzr')}<button id="rzx">Stop</button></div>
   <div class="bar" style="margin-top:10px"><i id="rzb" style="width:0"></i></div><div class="msg" id="rzm"></div>
   <table class="mono" style="margin-top:8px;font-size:15px"><thead><tr><th>Sent</th><th>You</th><th>wpm</th><th>pts</th></tr></thead><tbody id="rzl"></tbody></table>`;
  const inp=$('#rzi');
  const go=()=>{if(done)return;if(i>=n)return end();c=rcall();rep=0;inp.value='';inp.focus();play(c,{wpm:w,eff:w})};
  inp.onkeydown=e=>{if(e.key!=='Enter'||!c||done)return;e.preventDefault();stopPlay();
    const g=norm(inp.value).replace(/ /g,''),good=g===c,at=w;
    for(const[x,y]of align(c,g))hitR(x,x===y,y);
    const p=good?Math.round(c.length*at*(rep?.5:1)):0;pts+=p;if(good){ok++;peak=Math.max(peak,at)}
    $('#rzl').insertAdjacentHTML('afterbegin',`<tr style="color:${good?'var(--ok)':'var(--bad)'}"><td>${esc(c)}</td><td>${good?'✓':esc(g||'—')}</td><td>${at}</td><td>${p}${rep?' (½)':''}</td></tr>`);
    w=good?Math.min(60,w+2):Math.max(8,w-3);i++;c='';
    $('#rzw').textContent=w;$('#rzp').textContent=pts;$('#rzn').textContent=`${i}/${n}`;$('#rzo').textContent=ok;$('#rzb').style.width=(i/n*100)+'%';
    setTimeout(go,good?400:900)};
  const end=()=>{if(done)return;done=true;stopPlay();c='';inp.disabled=true;const r=RZ(),nb=pts>r.best&&i>=n;
    if(i){r.runs.unshift({d:today(),pts,ok,calls:i,start,peak});r.runs=r.runs.slice(0,10);if(i>=n){r.best=Math.max(r.best,pts);r.peak=Math.max(r.peak,peak)}}save();
    $('#rzm').className='msg ok';$('#rzm').textContent=`${i>=n?'Done':'Stopped'} — ${pts} points, ${ok}/${i} right, peak copy ${peak||'—'} wpm.${nb?' New best!':''}${i<n?' (Partial runs don\'t count toward best.)':''}`};
  replayFn=()=>{if(c&&!done){rep++;play(c,{wpm:w,eff:w});inp.focus()}};$('#rzr').onclick=replayFn;$('#rzx').onclick=end;cleanup.push(()=>{done=true});
  go()}

const RES=[
 {t:'LCWO.net',u:'https://lcwo.net/',tag:'Web · free · login',d:'The depth this page doesn\'t carry: word training with large lists, plain text training on real sentences, callsign training and code groups. Word and callsign training speed up as you get them right.',x:['CW Academy LCWO settings by level','https://cwops.org/wp-content/uploads/2025/03/LCWO-ICR-Guidelines.htm']},
 {t:'RufzXP',u:'http://www.rufzxp.net/',tag:'Windows · free',d:'The original call sign speed trainer: 50 real calls, speed adapts up and down, and an international toplist to compare scores. Use it once the sprint here feels comfortable.'},
 {t:'Morse Runner (Community Edition)',u:'https://github.com/w7sst/MorseRunner',tag:'Windows · free',d:'Contest pileup simulator with QRM, QSB and multiple callers. The step after Rufz — copying calls out of noise and running a log.'},
 {t:'Morse Walker',u:'https://github.com/sc0tfree/morsewalker',tag:'Web · free',d:'Browser pileup trainer inspired by Morse Runner, with POTA, SST and CWT modes and Farnsworth spacing. Runs on any device.'}];
V.next=()=>{const r=RZ(),last=S.set.rzStart||Math.max(15,S.set.wpm);
  setTimeout(()=>{$('#rzgo').onclick=()=>{const st=+$('#rzs').value,n=+$('#rzc').value;S.set.rzStart=st;save();sprint($('#rzbox'),{n,start:st})}});
  return `<h2>Next steps</h2><p class="mute">After the eight sessions: keep the daily warm-up, then add call sign speed, word depth and real plain text.</p>
  <div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Call Sign Sprint</h3><span class="badge ${r.best?'ok':''}">best ${r.best} pts${r.peak?' · peak '+r.peak+' wpm':''}</span></div>
   <p class="mute">RufzXP-style: realistic US and DX calls (including /P, /M), sent once each. Speed climbs with every correct copy and drops on a miss, so you finish at the edge of your ability. Points = characters × wpm; replays earn half. Misses feed your weak-spot stats.</p>
   <div class="grid"><label class="f">Start speed (wpm)<select id="rzs">${[12,15,18,20,22,25,28,30,35].map(v=>`<option ${v===last?'selected':''}>${v}</option>`).join('')}</select></label><label class="f">Calls<select id="rzc"><option>25</option><option selected>50</option></select></label></div>
   <div class="row" style="margin-top:12px"><button class="pri" id="rzgo">Start sprint</button></div>
   ${r.runs.length?`<details style="margin-top:10px"><summary class="mute">Recent runs</summary><table><tr><th>Date</th><th>Score</th><th>Right</th><th>Start → peak</th></tr>${r.runs.map(x=>`<tr><td>${x.d}</td><td>${x.pts}</td><td>${x.ok}/${x.calls}</td><td>${x.start} → ${x.peak||'—'} wpm</td></tr>`).join('')}</table></details>`:''}
   <div id="rzbox" style="margin-top:12px"></div></div>
  <div class="card"><h3>Suggested daily routine</h3><p style="margin:0">Warm-up (5 min) → one Call Sign Sprint → 10 min LCWO word or plain text training → a pileup session in Morse Runner or Morse Walker a few times a week → get on the air.</p></div>
  <h3 style="margin-top:22px">Outside tools</h3>
  <div class="grid">${RES.map(x=>`<div class="lesson"><div class="row" style="justify-content:space-between"><a href="${x.u}" target="_blank" rel="noopener"><b>${esc(x.t)}</b></a><span class="badge">${esc(x.tag)}</span></div><p style="margin:8px 0 0;font-size:15px">${esc(x.d)}</p>${x.x?`<p style="margin:6px 0 0;font-size:14px"><a href="${x.x[1]}" target="_blank" rel="noopener">${esc(x.x[0])} →</a></p>`:''}</div>`).join('')}</div>`};

tab('next','Next steps',50);
