/* CW Trainer: drills
   Reusable drill engines: groupCopy, charCopy, itemCopy, sendSess. Views call these. */
let cleanup=[];
let replayFn=null,spaceOk=null;
const rbtn=id=>`<button id="${id}" title="Replay (spacebar)">↻ Replay (space)</button>`;
/* toast: a bottom banner that stays until clicked or the user leaves the page */
function toast(html){document.querySelectorAll('.toast').forEach(t=>t.remove());const t=document.createElement('div');t.className='toast';t.innerHTML=html;t.onclick=()=>t.remove();document.body.appendChild(t);cleanup.push(()=>t.remove())}
/* GEN bumps on every teardown; engines capture it so late timers from a drill you left never fire */
let GEN=0;
function teardown(){GEN++;stopPlay();copyKey=null;replayFn=null;spaceOk=null;D.sink=null;cleanup.forEach(f=>f());cleanup=[]}

const mmss=ms=>{const t=Math.max(0,Math.ceil(ms/1000));return `${t/60|0}:${String(t%60).padStart(2,'0')}`};
function groupCopy(box,{pool,fresh='',size,minutes,o={},onDone}){
  const gen=GEN,end0=performance.now()+minutes*60000;let tot=0,ok=0,g='',n=0,done=false,timer;const miss={};
  box.innerHTML=`<p class="mute">Random groups of ${size} from ${pool.length} characters for ${minutes} min. Copy as it plays; the group is scored when you've typed ${size} characters (or press Enter).</p>
   <div class="row"><input type="text" id="gc" autocomplete="off" autocapitalize="characters" spellcheck="false" class="mono" style="flex:1;min-width:180px;font-size:22px;letter-spacing:.15em" placeholder="type here"><span class="mono" id="gt" style="font-size:22px"></span>${rbtn('gr')}<button id="gx">Stop</button></div>
   <div class="bar" style="margin-top:10px"><i id="gb" style="width:0"></i></div><div class="msg" id="gs"></div><div id="gl" class="mono" style="margin-top:8px;max-height:260px;overflow:auto"></div>`;
  const inp=$('#gc');
  const tick=()=>{const left=end0-performance.now();$('#gt').textContent=mmss(left);$('#gb').style.width=Math.min(100,(1-left/(minutes*60000))*100)+'%'};timer=setInterval(tick,250);cleanup.push(()=>{clearInterval(timer);done=true});
  const go=()=>{if(done||gen!==GEN)return;if(performance.now()>=end0)return end();g=Array.from({length:size},()=>wpick(pool,fresh)).join('');inp.value='';inp.focus();play(g,o)};
  const score=()=>{stopPlay();const t=norm(inp.value).replace(/ /g,'');let c=0,h='';n++;
    for(const[x,y]of align(g,t)){const r=x===y;if(r)c++;else miss[x]=(miss[x]||0)+1;hitR(x,r,y);
      h+=`<span style="color:${r?'var(--ok)':'var(--bad)'}">${pretty(x)}</span>`}
    tot+=g.length;ok+=c;$('#gs').textContent=`Group ${n}: ${c}/${g.length} · running ${Math.round(ok/tot*100)}%`;$('#gs').className='msg '+(c===g.length?'ok':'bad');
    $('#gl').insertAdjacentHTML('afterbegin',`<div>${h}${c===g.length?'':' <span class="mute">you: '+pretty(t||'—')+'</span>'}</div>`);setTimeout(go,700)};
  inp.oninput=()=>{if(norm(inp.value).replace(/ /g,'').length>=size)score()};inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();score()}};
  const end=()=>{if(done&&gen!==GEN)return;done=true;clearInterval(timer);stopPlay();save();inp.disabled=true;const pct=tot?Math.round(ok/tot*100):0;const worst=Object.entries(miss).sort((a,b)=>b[1]-a[1]).slice(0,5);
    $('#gs').className='msg';$('#gs').innerHTML=`Done — ${pct}% overall (${ok}/${tot} characters, ${n} groups).${worst.length?' Most missed: '+worst.map(([k,v])=>pretty(k)+'×'+v).join(', '):''}`;$('#gt').textContent='0:00';onDone&&onDone(pct)};
  replayFn=()=>{if(!done&&g){play(g,o);inp.focus()}};$('#gr').onclick=replayFn;$('#gx').onclick=end;go()}
function charCopy(box,{pool,fresh='',count,test,onDone}){
  const gen=GEN;let i=0,ok=0,c=null,locked=false,rp=0,tEnd=null;const rts=[];
  const snd=()=>{tEnd=null;play(c,{eff:S.set.wpm}).then(f=>{if(f&&gen===GEN)tEnd=performance.now()})};
  box.innerHTML=`<p class="mute">Type the character the moment you hear it — don't picture it. Prosign keys: + AR, = BT, * SK, &amp; AS, ~ BK.</p>
   <div class="big mono" id="cc">·</div><div class="bar"><i id="ccb" style="width:0"></i></div>
   <div class="row" style="margin-top:12px"><span id="ccs" class="mute"></span>${rbtn('ccr')}<button id="ccx">Stop</button></div>`;
  const pick=()=>{const w=pool.map(ch=>{const s=S.cstat[ch];let x=fresh.includes(ch)?3:1;if(s&&s.n>3)x+=(1-s.ok/s.n)*4;return x});let r=Math.random()*w.reduce((a,b)=>a+b);for(let j=0;j<pool.length;j++){r-=w[j];if(r<=0)return pool[j]}return pool[0]};
  const go=()=>{if(gen!==GEN)return;if(i>=count)return end();c=pick();locked=false;$('#cc').className='big mono';$('#cc').innerHTML='·';snd()};
  copyKey=k=>{if(!c||locked)return;locked=true;const rt=tEnd==null?0:performance.now()-tEnd;stopPlay();const good=k===c;i++;if(good)ok++;
    hitR(c,good,k);if(good){hitT(c,rt);rts.push(rt)}
    $('#cc').className='big mono '+(good?'ok':'bad');$('#cc').innerHTML=pretty(c)+(good?` <span style="font-size:22px;color:${rt>RT_FAST?'var(--warn)':'var(--mute)'}">${(rt/1000).toFixed(2)} s${rt>RT_SLOW?' · very slow':rt>RT_FAST?' · slow':''}</span>`:` <span style="font-size:28px">you: ${pretty(k)}</span>`);
    $('#ccb').style.width=(i/count*100)+'%';$('#ccs').textContent=`${i}/${count} · ${Math.round(ok/i*100)}%`;setTimeout(go,good?350:1100)};
  const end=()=>{copyKey=null;save();const pct=Math.round(ok/count*100),slow=rts.filter(t=>t>RT_FAST).length;box.insertAdjacentHTML('beforeend',`<p class="msg ${test?(pct>=S.set.charPass?'ok':'bad'):''}">Score ${pct}%${rp?` (${rp} replays)`:''}${rts.length?` · avg response ${(avg(rts)/1000).toFixed(2)} s, ${slow} slow`:''}${test?(pct>=S.set.charPass?' — passed':` — need ${S.set.charPass}%`):''}</p>`);onDone&&onDone(pct)};
  $('#ccx').onclick=()=>{stopPlay();copyKey=null;c=null};replayFn=()=>{if(c&&!locked){rp++;snd()}};$('#ccr').onclick=replayFn;
  go()}

const itP=x=>x&&x.play||x,itA=x=>x&&x.ans||x; // item = text, or {play, ans} when what's sent differs from what to copy
function itemCopy(box,{items,reps=1,test,onDone,o={},minutes=0}){
  const gen=GEN;let i=0,res=[],rp=0;const end0=minutes?performance.now()+minutes*60000:0;if(minutes)items=wlist(items,400)
  box.innerHTML=`<p class="mute">${test?'Assessment: each item is sent once. Type what you copied and press Enter.':`Each item plays ${reps}×. Type it and press Enter. Missed one? Let it go and catch the next.`}</p>
   <div class="row"><input type="text" id="ic" autocomplete="off" autocapitalize="characters" spellcheck="false" style="flex:1;min-width:200px" placeholder="Type here, Enter to submit">${rbtn('icr')}<button id="icx">Stop</button></div>
   <div class="bar" style="margin-top:10px"><i id="icb" style="width:0"></i></div><div id="icl" style="margin-top:10px"></div>`;
  const inp=$('#ic');
  const go=()=>{if(gen!==GEN)return;if(i>=items.length||(end0&&performance.now()>=end0))return end();inp.value='';inp.focus();play(Array(reps).fill(itP(items[i])).join(' '),o)};
  inp.onkeydown=e=>{if(e.key!=='Enter')return;e.preventDefault();stopPlay();const t=norm(itA(items[i])),g=norm(inp.value);
    const tw=t.split(' '),gw=g.split(' ').filter(Boolean);const sc=tw.length>1?Math.max(0,1-lev(tw,gw)/tw.length):(t===g?1:0);res.push(sc);{const a=t.replace(/ /g,''),b=g.replace(/ /g,'');for(const[x,y]of(sc===1?[...a].map(x=>[x,x]):align(a,b)))hitR(x,x===y,y)}save();
    $('#icl').insertAdjacentHTML('afterbegin',`<div class="mono" style="color:${sc===1?'var(--ok)':'var(--bad)'}">${sc===1?'✓':'✗'} ${pretty(t)}${sc===1?'':' — you: '+pretty(g||'(blank)')}</div>`);
    i++;$('#icb').style.width=(end0?Math.min(100,(1-(end0-performance.now())/(minutes*60000))*100):i/items.length*100)+'%';setTimeout(go,400)};
  const end=()=>{stopPlay();inp.disabled=true;const pct=Math.round((avg(res)||0)*100);box.insertAdjacentHTML('afterbegin',`<p class="msg ${test?(pct>=S.set.wordPass?'ok':'bad'):''}">Score ${pct}%${rp?` (${rp} replays)`:''}${test?(pct>=S.set.wordPass?' — passed':` — need ${S.set.wordPass}%`):''}</p>`);onDone&&onDone(pct)};
  $('#icx').onclick=stopPlay;replayFn=()=>{if(i<items.length){rp++;play(Array(reps).fill(itP(items[i])).join(' '),o);inp.focus()}};$('#icr').onclick=replayFn;spaceOk=()=>!(items[i]&&itA(items[i]).includes(' ')&&inp.value.trim());
  go()}

function sendSess(box,{groups,strict=true,mimic=false,o={},onDone,ses}){
  const gen=GEN;let i=0,buf='',first=true,res=[];resetStats();D.st.ses=ses||null;
  box.innerHTML=`<p class="mute">${mimic?'Listen, then send it back to mimic the sound.':'Send each group.'} ${strict?'A group must be sent without error — otherwise start it again.':''} A group completes as soon as it's right; a pause mid-group is fine. Wrong character? Pause, then resend the group, or send 8 dits to erase.</p>
   <div class="groups" id="sg"></div><div class="live" id="sl"></div><p class="msg" id="sm"></p>
   <div class="row">${mimic?'<button id="sp">Play again</button>':''}<button id="sk">Skip group</button><button id="sx">Finish now</button></div><div id="sr"></div>`;
  /* chips are built once and updated in place so a flash animation isn't restarted by every redraw */
  const draw=()=>{const sg=$('#sg');if(sg.children.length!==groups.length)sg.innerHTML=groups.map(g=>`<span class="g">${pretty(g)}</span>`).join('');
    [...sg.children].forEach((el,j)=>{el.className=`g ${j<i?(res[j]?'ok':'bad'):j===i?'cur':''} ${el.dataset.f||''}`;el.onanimationend=()=>{delete el.dataset.f;el.classList.remove('fok','fbad')}});
    $('#sl').innerHTML=pretty(buf)||'<span class="mute">…</span>';$('#sl').classList.toggle('err',!!buf&&!groups[i]?.startsWith(buf))};
  const msg=(t,c='')=>{$('#sm').className='msg '+c;$('#sm').textContent=t};
  /* mimic: if nothing is keyed within a few seconds after the cue, count it as missed and move on */
  const cue=()=>{if(gen!==GEN||!mimic||i>=groups.length)return;const k=i;clearTimeout(missT);
    play(groups[k],o).then(f=>{if(!f||gen!==GEN||i!==k)return;mark0=D.st.marks.length;
      missT=setTimeout(()=>{if(gen===GEN&&i===k&&!buf&&D.st.marks.length===mark0){msg('Missed: listen and send it back','bad');adv(false)}},3000+groups[k].length*600)})};
  cleanup.push(()=>clearTimeout(missT));
  let flagged=false,missT=0,mark0=0;
  const fl=(j,ok)=>{const el=$('#sg')?.children[j],cls=ok?'fok':'fbad';if(!el)return;el.classList.remove('fok','fbad');void el.offsetWidth;el.dataset.f=cls;el.classList.add(cls);
    const sl=$('#sl');if(sl){sl.classList.remove('fok','fbad');void sl.offsetWidth;sl.classList.add(cls);sl.onanimationend=()=>sl.classList.remove('fok','fbad')}};
  const adv=(ok,echoed=ok)=>{clearTimeout(missT);const j=i;res[i]=ok;i++;first=true;buf='';flagged=false;draw();fl(j,echoed);if(i>=groups.length)finish();else setTimeout(cue,500)};
  D.sink=c=>{if(i>=groups.length)return;
    if(c==='\b'){buf='';flagged=false;msg('Erased — send the group again');return draw()}
    const tg=groups[i];
    if(c===' '){if(!buf||(tg.startsWith(buf)&&buf.length<tg.length))return;first=false;msg(`You sent ${buf} — ${strict?'start the group again':'moving on'}`,'bad');if(strict){buf='';flagged=false;draw()}else adv(false);return}
    buf+=c;clearTimeout(missT);if(!tg.startsWith(buf)&&tg.startsWith(buf.slice(0,-1)))hitS(tg[buf.length-1],false);if(!tg.startsWith(buf)&&!flagged){flagged=true;fl(i,false)}if(buf===tg){[...tg].forEach(x=>hitS(x,true));save();msg('✓','ok');adv(first,true);return}draw()};
  const finish=()=>{D.sink=null;const acc=res.length?res.filter(Boolean).length/groups.length:0;$('#sr').innerHTML=`<h3 style="margin-top:14px">Results</h3><p>${res.filter(Boolean).length} of ${groups.length} groups right on the first try.</p>`+report(D.st,acc);onDone&&onDone(acc)};
  $('#sk').onclick=()=>{if(i<groups.length)adv(false)};$('#sx').onclick=()=>{i=groups.length;draw();finish()};if($('#sp'))$('#sp').onclick=cue;
  draw();cue()}
