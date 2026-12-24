/* CW Trainer: drills
   Reusable drill engines: groupCopy, charCopy, itemCopy, sendSess, repSend, numListen. Views call these. */
let cleanup=[];
let replayFn=null,spaceOk=null;
const rbtn=id=>`<button id="${id}" title="Replay (spacebar)">↻ Replay (space)</button>`;
/* toast: a bottom banner that stays until clicked or the user leaves the page */
function toast(html){document.querySelectorAll('.toast').forEach(t=>t.remove());const t=document.createElement('div');t.className='toast';t.innerHTML=html;t.onclick=()=>t.remove();document.body.appendChild(t);cleanup.push(()=>t.remove())}
/* GEN bumps on every teardown; engines capture it so late timers from a drill you left never fire */
let GEN=0;
function teardown(){GEN++;stopPlay();copyKey=null;replayFn=null;spaceOk=null;D.sink=null;cleanup.forEach(f=>f());cleanup=[]}

const mmss=ms=>{const t=Math.max(0,Math.ceil(ms/1000));return `${t/60|0}:${String(t%60).padStart(2,'0')}`};
/* Copy drills can be answered by typing or by sending with the paddle (S.set.copyBy = 'paddle').
   Sent answers are graded when complete or on the first wrong character, the same as the keyer. */
const abHtml=()=>`<div class="row" style="gap:6px;margin:0 0 8px"><span class="mute" style="font-size:14px">Answer by</span><button data-ab="key" class="${S.set.copyBy!=='paddle'?'pri':''}">Typing</button><button data-ab="paddle" class="${S.set.copyBy==='paddle'?'pri':''}">Sending it (paddle)</button></div>`;
function abBind(box){box.querySelectorAll('[data-ab]').forEach(b=>b.onclick=e=>{S.set.copyBy=b.dataset.ab;save();box.querySelectorAll('[data-ab]').forEach(x=>x.className=x.dataset.ab===S.set.copyBy?'pri':'');e.currentTarget.blur()})}
const byPad=()=>S.set.copyBy==='paddle';
/* paddle answers into a text box: target() = expected text, submit() = grade now (or null to rely on oninput) */
function padInput(inp,target,submit){D.sink=c=>{if(!byPad()||inp.disabled)return;
  if(c==='\b'){inp.value='';return}
  if(c===' '){if(target().includes(' ')&&inp.value&&!inp.value.endsWith(' '))inp.value+=' ';return}
  inp.value+=c;inp.oninput&&inp.oninput();if(!submit||inp.disabled)return;
  const t=norm(target()).replace(/ /g,''),g=norm(inp.value).replace(/ /g,'');if(g.length>=t.length||!t.startsWith(g))submit()}}

function groupCopy(box,{pool,fresh='',size,minutes,o={},onDone}){
  const gen=GEN,end0=performance.now()+minutes*60000;let tot=0,ok=0,g='',n=0,done=false,timer;const miss={};
  box.innerHTML=`${abHtml()}<p class="mute">Random groups of ${size} from ${pool.length} characters for ${minutes} min. Copy as it plays; the group is scored when you've typed (or sent) ${size} characters, or press Enter.</p>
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
  inp.oninput=()=>{if(norm(inp.value).replace(/ /g,'').length>=size)score()};inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();score()}};abBind(box);padInput(inp,()=>g,null);
  const end=()=>{if(done&&gen!==GEN)return;done=true;clearInterval(timer);stopPlay();save();inp.disabled=true;const pct=tot?Math.round(ok/tot*100):0;const worst=Object.entries(miss).sort((a,b)=>b[1]-a[1]).slice(0,5);
    $('#gs').className='msg';$('#gs').innerHTML=`Done — ${pct}% overall (${ok}/${tot} characters, ${n} groups).${worst.length?' Most missed: '+worst.map(([k,v])=>pretty(k)+'×'+v).join(', '):''}`;$('#gt').textContent='0:00';onDone&&onDone(pct)};
  replayFn=()=>{if(!done&&g){play(g,o);inp.focus()}};$('#gr').onclick=replayFn;$('#gx').onclick=end;go()}
function charCopy(box,{pool,fresh='',count,test,onDone,pass=S.set.charPass}){
  const gen=GEN;let i=0,ok=0,c=null,locked=false,rp=0,tEnd=null;const rts=[];
  const snd=()=>{tEnd=null;play(c,{eff:S.set.wpm}).then(f=>{if(f&&gen===GEN)tEnd=performance.now()})};
  box.innerHTML=`${abHtml()}<p class="mute">Type (or send) the character the moment you hear it — don't picture it. Prosign keys: + AR, = BT, * SK, &amp; AS, ~ BK.</p>
   <div class="big mono" id="cc">·</div><div class="bar"><i id="ccb" style="width:0"></i></div>
   <div class="row" style="margin-top:12px"><span id="ccs" class="mute"></span>${rbtn('ccr')}<button id="ccx">Stop</button></div>`;
  const pick=()=>{const w=pool.map(ch=>{const s=S.cstat[ch];let x=fresh.includes(ch)?3:1;if(s&&s.n>3)x+=(1-s.ok/s.n)*4;return x});let r=Math.random()*w.reduce((a,b)=>a+b);for(let j=0;j<pool.length;j++){r-=w[j];if(r<=0)return pool[j]}return pool[0]};
  const go=()=>{if(gen!==GEN)return;if(i>=count)return end();c=pick();locked=false;$('#cc').className='big mono';$('#cc').innerHTML='·';snd()};
  copyKey=k=>{if(!c||locked)return;locked=true;const rt=tEnd==null?0:performance.now()-tEnd;stopPlay();const good=k===c;i++;if(good)ok++;
    hitR(c,good,k);if(good){hitT(c,rt);rts.push(rt)}
    $('#cc').className='big mono '+(good?'ok':'bad');$('#cc').innerHTML=pretty(c)+(good?` <span style="font-size:22px;color:${rt>RT_FAST?'var(--warn)':'var(--mute)'}">${(rt/1000).toFixed(2)} s${rt>RT_SLOW?' · very slow':rt>RT_FAST?' · slow':''}</span>`:` <span style="font-size:28px">you: ${pretty(k)}</span>`);
    $('#ccb').style.width=(i/count*100)+'%';$('#ccs').textContent=`${i}/${count} · ${Math.round(ok/i*100)}%`;setTimeout(go,good?350:1100)};
  const end=()=>{copyKey=null;save();const pct=Math.round(ok/count*100),slow=rts.filter(t=>t>RT_FAST).length;box.insertAdjacentHTML('beforeend',`<p class="msg ${test?(pct>=pass?'ok':'bad'):''}">Score ${pct}%${rp?` (${rp} replays)`:''}${rts.length?` · avg response ${(avg(rts)/1000).toFixed(2)} s, ${slow} slow`:''}${test?(pct>=pass?' — passed':` — need ${pass}%`):''}</p>`);onDone&&onDone(pct)};
  $('#ccx').onclick=()=>{stopPlay();copyKey=null;c=null};replayFn=()=>{if(c&&!locked){rp++;snd()}};$('#ccr').onclick=replayFn;
  abBind(box);D.sink=k=>{if(byPad()&&k!==' '&&k!=='\b'&&copyKey)copyKey(k)};
  go()}

const itP=x=>x&&x.play||x,itA=x=>x&&x.ans||x; // item = text, or {play, ans} when what's sent differs from what to copy
function itemCopy(box,{items,reps=1,test,onDone,o={},minutes=0}){
  const gen=GEN;let i=0,res=[],rp=0;const end0=minutes?performance.now()+minutes*60000:0;if(minutes)items=wlist(items,400)
  box.innerHTML=`${abHtml()}<p class="mute">${test?'Assessment: each item is sent once. Type what you copied and press Enter, or send it back.':`Each item plays ${reps}×. Type it and press Enter, or send it back. Missed one? Let it go and catch the next.`}</p>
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
  abBind(box);padInput(inp,()=>itA(items[i])||'',()=>inp.onkeydown({key:'Enter',preventDefault(){}}));
  go()}

function sendSess(box,{groups,strict=true,mimic=false,hide=mimic,o={},onDone,ses}){
  /* Same rules as the MCT3 keyer: pauses never grade; a group is graded when it's complete or on the
     first wrong character. Mimic: a miss replays it (still hidden); after the second miss the answer
     shows and you send it correctly to move on (strict) or move on (not strict). First try scores. */
  const gen=GEN;let i=0,buf='',miss=0,res=[];resetStats();D.st.ses=ses??null;
  box.innerHTML=`<p class="mute">${mimic?'Listen, then send it back.':'Send each group.'} ${hide?'The answer stays hidden until you\'ve sent it; after a second miss it shows. ':''}Pauses are fine: a group is graded when it's complete or a character is wrong. Send 8 dits (HH) to start a group over.</p>
   <div class="groups" id="sg"></div><div class="live" id="sl"></div><p class="msg" id="sm"></p>
   <div class="row">${mimic?'<button id="sp">Play again</button>':''}<button id="sk">Skip group</button><button id="sx">Finish now</button></div><div id="sr"></div>`;
  const shown=j=>!hide||j<i||(j===i&&miss>=2);
  /* chips are built once and updated in place so a flash animation isn't restarted by every redraw */
  const draw=()=>{const sg=$('#sg');if(sg.children.length!==groups.length)sg.innerHTML=groups.map(()=>'<span class="g"></span>').join('');
    [...sg.children].forEach((el,j)=>{const t=shown(j)?pretty(groups[j]):'?';if(el.dataset.t!==t){el.innerHTML=t;el.dataset.t=t}
      el.className=`g ${j<i?(res[j]?'ok':'bad'):j===i?'cur':''} ${el.dataset.f||''}`;el.onanimationend=()=>{delete el.dataset.f;el.classList.remove('fok','fbad')}});
    $('#sl').innerHTML=pretty(buf)||'<span class="mute">…</span>'};
  const msg=(t,c='')=>{$('#sm').className='msg '+c;$('#sm').innerHTML=t};
  const cue=()=>{if(gen!==GEN||!mimic||i>=groups.length)return;play(groups[i],o)};
  const fl=(j,ok)=>{const el=$('#sg')?.children[j],cls=ok?'fok':'fbad';if(!el)return;el.classList.remove('fok','fbad');void el.offsetWidth;el.dataset.f=cls;el.classList.add(cls);
    const sl=$('#sl');if(sl){sl.classList.remove('fok','fbad');void sl.offsetWidth;sl.classList.add(cls);sl.onanimationend=()=>sl.classList.remove('fok','fbad')}};
  const adv=ok=>{const j=i;res[i]=ok;i++;miss=0;buf='';draw();fl(j,ok);if(i>=groups.length)finish();else setTimeout(cue,500)};
  D.sink=c=>{if(i>=groups.length||c===' ')return;  // pauses never grade
    if(c==='\b'){buf='';msg('Erased — send the group again');return draw()}
    const tg=groups[i];buf+=c;
    if(!tg.startsWith(buf)){hitS(tg[buf.length-1],false);save();miss++;fl(i,false);const was=buf;buf='';
      if(!strict&&miss>=2){msg(`It was <b class="mono">${pretty(tg)}</b>`,'bad');return setTimeout(()=>{if(gen===GEN)adv(false)},1200)}
      msg(miss>=2&&hide?`You sent ${pretty(was)} — it was <b class="mono">${pretty(tg)}</b>, send it`:`You sent ${pretty(was)} — again`,'bad');draw();
      if(mimic)setTimeout(()=>{if(gen===GEN)cue()},900);return}
    if(buf===tg){[...tg].forEach(x=>hitS(x,miss===0));save();msg('✓','ok');return adv(miss===0)}
    draw()};
  const finish=()=>{D.sink=null;const acc=res.length?res.filter(Boolean).length/groups.length:0;$('#sr').innerHTML=`<h3 style="margin-top:14px">Results</h3><p>${res.filter(Boolean).length} of ${groups.length} groups right on the first try.</p>`+report(D.st,acc);onDone&&onDone(acc)};
  $('#sk').onclick=()=>{if(i<groups.length)adv(false)};$('#sx').onclick=()=>{i=groups.length;draw();finish()};if($('#sp'))$('#sp').onclick=cue;
  draw();cue()}

/* Forgiving send (warm-ups, digit sending): no clock and no word spaces. The expected character shows
   large. Repeated groups (11111) count correct characters and a wrong one resets the count; mixed
   groups (ABCDEF, words) hold your place until the right character. HH restarts the group.
   A finished group moves on by itself. onDone(cleanFraction). */
function repSend(box,{toks,o={},onDone}){
  const gen=GEN;let i=0,pos=0,err=false,errAny=false,clean=0,lock=false;resetStats();
  box.innerHTML=`<div class="groups" id="rg"></div>
   <div class="row" style="align-items:center;gap:18px;margin:6px 0"><b class="mono" id="rbig" style="font-size:54px;min-width:60px;text-align:center"></b><div><div id="rcount" class="mute"></div><div class="msg" id="rmsg"></div></div></div>
   <div class="row"><button id="rl">Hear it</button><button id="rk">Skip group</button><button id="rx">Finish</button></div><div id="rres"></div>`;
  const same=t=>[...t].every(c=>c===t[0]);
  const draw=()=>{const rg=$('#rg');if(!rg)return;if(rg.children.length!==toks.length)rg.innerHTML=toks.map(t=>`<span class="g">${pretty(t)}</span>`).join('');
    [...rg.children].forEach((el,j)=>el.className=`g ${j<i?'ok':j===i?'cur':''}`);
    const t=toks[i]||'';$('#rbig').innerHTML=lock?'✓':pretty(t[pos]||'');
    $('#rcount').textContent=t?`${pos}/${t.length}${same(t)?' in a row':''}`:'';
    $('#rmsg').className='msg '+(err?'bad':lock?'ok':'');$('#rmsg').textContent=lock?'Good!':err?(same(t)?'Again from 0':'Try again'):'Send it'};
  const next=()=>{if(gen!==GEN)return;if(!errAny)clean++;i++;pos=0;err=false;errAny=false;lock=false;if(i>=toks.length)return fin();draw()};
  const fin=()=>{D.sink=null;i=toks.length;draw();$('#rbig').innerHTML='';$('#rcount').textContent='';
    $('#rres').innerHTML=`<p class="msg ok">${clean} of ${toks.length} groups clean.</p>`+report(D.st,toks.length?clean/toks.length:0);onDone&&onDone(toks.length?clean/toks.length:0)};
  D.sink=c=>{if(i>=toks.length||lock||c===' ')return;const t=toks[i];
    if(c==='\b'){pos=0;err=false;return draw()}
    if(c===t[pos]){hitS(c,true);err=false;pos++;if(pos>=t.length){lock=true;save();draw();setTimeout(next,600)}else draw()}
    else{hitS(t[pos],false);save();err=true;errAny=true;if(same(t))pos=0;draw()}};
  $('#rl').onclick=()=>{if(toks[i])play(toks[i],o)};$('#rk').onclick=()=>{if(i<toks.length){errAny=true;lock=false;next()}};$('#rx').onclick=fin;
  cleanup.push(()=>{D.sink=null});draw()}

/* Numbers listen: 1 to 0 and back to 1, each digit 10 times, at 30 wpm characters / 22 wpm spacing
   (K5LN manual). Listen only; the digit being sent shows large. */
const NUMLISTEN=[...'1234567890987654321'].flatMap(d=>Array(10).fill(d));
function numListen(box,onDone){const gen=GEN;
  box.innerHTML=`<p class="mute">Listen only: 1 to 0 and back to 1, each digit 10 times, at 30 wpm (22 effective), about 3½ minutes. Say each number in your head.</p>
   <div class="row" style="align-items:center;gap:18px"><b class="mono" id="nlb" style="font-size:54px;min-width:60px;text-align:center">·</b><div class="mute" id="nlc">starting…</div></div>
   <div class="bar" style="margin:8px 0"><i id="nlp" style="width:0"></i></div><div class="row"><button id="nls">Skip</button></div>`;
  $('#nls').onclick=()=>{stopPlay();onDone&&onDone()};
  play(NUMLISTEN.join(' ')+' ',{wpm:30,eff:22,onTok:k=>{if(gen!==GEN||!$('#nlb'))return;$('#nlb').textContent=NUMLISTEN[k];
    $('#nlc').textContent=`${k%10+1}/10 · digit ${Math.floor(k/10)+1} of 19`;$('#nlp').style.width=((k+1)/NUMLISTEN.length*100)+'%'}})
   .then(full=>{if(gen===GEN&&full){$('#nlc').textContent='Done';onDone&&onDone()}})}
