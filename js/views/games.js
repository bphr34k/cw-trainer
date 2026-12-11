/* CW Trainer: view: games
   Duck Blind: instant character recognition. A duck sounds a character; type it before the duck gets away.
   Decoy Words: copy behind. A word plays with typing locked; when it ends you have a short window to type it.
   Both draw only from completed (mastered) sessions and feed the same weak-spot stats as the drills. */
const GS=()=>S.games||(S.games={});
const DUCK='<svg viewBox="0 0 64 44" width="64" height="44" aria-hidden="true"><ellipse cx="28" cy="28" rx="20" ry="11" fill="#7a5a32"/><path d="M14 24 q14 -20 28 -3 z" fill="#a07a44"/><rect x="38" y="20" width="9" height="4" rx="1" fill="#f2f2f2"/><circle cx="47" cy="15" r="9" fill="#2e7040"/><circle cx="50" cy="13" r="1.8" fill="#fff"/><path d="M55 15 l9 2 -9 3 z" fill="#e3a12f"/><path d="M8 28 l-7 -4 2 6 z" fill="#5d4425"/></svg>';
function gameShell(box,id,hint){box.innerHTML=`<style>.sky{position:relative;height:220px;border-radius:10px;overflow:hidden;margin:10px 0;background:linear-gradient(light-dark(#bfe3f2,#16303d),light-dark(#e9f6fb,#1d3c49) 70%,light-dark(#7fb069,#2d4a2a) 70%)}
  .duck{position:absolute;left:4%;transition:left .2s linear;animation:flap .3s steps(2) infinite}.duck.hit{transition:top .7s ease-in,transform .7s;top:95%!important;transform:rotate(160deg)}.duck.away{transition:left .6s ease-in,top .6s ease-in;left:110%!important;top:-20%!important}
  @keyframes flap{50%{transform:translateY(-3px)}}.duck .lbl{position:absolute;top:-22px;left:14px;font:600 18px 'IBM Plex Mono',monospace;color:var(--ink)}</style>
  <div class="row" style="justify-content:space-between"><span>Score <b id="${id}s">0</b></span><span>Streak <b id="${id}k">0</b></span><span>Lives <b id="${id}l">♥♥♥</b></span><span class="mute" id="${id}w"></span></div>
  <div class="sky" id="${id}sky"></div><p class="msg" id="${id}m">${hint}</p><div id="${id}x"></div>`}
function gameCore(id,key){const gen=GEN;const st={score:0,streak:0,lives:3,cur:null,alive:true,gen};
  st.duck=()=>{const el=document.createElement('div');el.className='duck';el.innerHTML=DUCK;el.style.top=(8+Math.random()*50)+'%';$(`#${id}sky`).appendChild(el);return el};
  st.fly=(el,ms)=>{el.style.transition=`left ${ms}ms linear`;requestAnimationFrame(()=>requestAnimationFrame(()=>{el.style.left='92%'}))};
  st.gone=(el,cls,lbl)=>{el.style.transition='';if(lbl)el.insertAdjacentHTML('beforeend',`<span class="lbl">${lbl}</span>`);el.style.left=getComputedStyle(el).left;el.classList.add(cls);setTimeout(()=>el.remove(),1400)};
  st.draw=()=>{$(`#${id}s`).textContent=st.score;$(`#${id}k`).textContent=st.streak;$(`#${id}l`).textContent='♥'.repeat(st.lives)+'♡'.repeat(3-st.lives)};
  st.msg=(t,c='')=>{const m=$(`#${id}m`);m.className='msg '+c;m.innerHTML=t};
  st.over=again=>{st.alive=false;copyKey=null;stopPlay();const g=GS(),b=g[key]||(g[key]={best:0,plays:0});b.plays++;const nb=st.score>b.best;if(nb)b.best=st.score;save();
    st.msg(`Game over: ${st.score} points${nb?' · new best!':` · best ${b.best}`}`,'ok');$(`#${id}x`).innerHTML=`<button class="pri" id="${id}again">Play again</button>`;$(`#${id}again`).onclick=again};
  return st}

function duckBlind(box){const pool=[...cum(topMastered())];
  gameShell(box,'db','Type the character you hear before the duck gets away. Answering while it\'s still sounding counts as instant.');
  const st=gameCore('db','blind'),win=()=>Math.max(500,1500-st.streak*40);
  const spawn=()=>{if(!st.alive||st.gen!==GEN)return;const c=wpick(pool,''),el=st.duck(),me={c,el,tEnd:null,open:true};st.cur=me;
    play(c,{eff:S.set.wpm}).then(f=>{if(!f||st.cur!==me||!me.open||st.gen!==GEN)return;me.tEnd=performance.now();const w=win();
      $('#dbw').textContent=`${(w/1000).toFixed(2)} s window`;st.fly(el,w);me.to=setTimeout(()=>lose(me,'Got away'),w)})};
  const lose=(me,why)=>{if(!me.open)return;me.open=false;clearTimeout(me.to);stopPlay();st.streak=0;st.lives--;st.gone(me.el,'away',pretty(me.c));
    st.msg(`${why}: that was <b class="mono">${pretty(me.c)}</b> (${sounds(me.c)})`,'bad');st.draw();if(st.lives<=0)return st.over(()=>duckBlind(box));setTimeout(spawn,1100)};
  copyKey=k=>{const me=st.cur;if(!st.alive||!me||!me.open)return;
    if(k!==me.c){hitR(me.c,false,k);save();return lose(me,`You typed ${pretty(k)}`)}
    me.open=false;clearTimeout(me.to);stopPlay();const rt=me.tEnd?performance.now()-me.tEnd:0;hitR(me.c,true,k);hitT(me.c,rt);save();
    st.streak++;st.score+=Math.round((100+Math.max(0,1500-rt)/10)*(1+Math.floor(st.streak/5)));st.gone(me.el,'hit');
    st.msg(`${pretty(me.c)} in ${(rt/1000).toFixed(2)} s${st.streak%5===0?` · ${st.streak} in a row, multiplier up`:''}`,'ok');st.draw();setTimeout(spawn,600)};
  st.draw();setTimeout(spawn,500)}

function decoyWords(box){const words=L.slice(0,topMastered()).flatMap(l=>lessonItems(l,'words'));
  gameShell(box,'dw','Copy behind: typing stays locked while the word plays. Copy it in your head, then type it and press Enter before the decoy flies off.');
  $('#dwx').insertAdjacentHTML('beforebegin',`<div class="row"><input type="text" id="dwi" disabled autocomplete="off" autocapitalize="characters" spellcheck="false" class="mono" style="flex:1;font-size:22px;letter-spacing:.1em" placeholder="listening…"></div>`);
  const st=gameCore('dw','decoy'),inp=$('#dwi'),win=w=>Math.max(1200+100*w.length,2500+250*w.length-st.streak*100);
  const spawn=()=>{if(!st.alive||st.gen!==GEN)return;const w=wlist(words,1)[0],el=st.duck(),me={w,el,open:true};st.cur=me;inp.value='';inp.disabled=true;inp.placeholder='listening… (copy behind)';
    play(w).then(f=>{if(!f||st.cur!==me||st.gen!==GEN)return;const t=win(w);inp.disabled=false;inp.placeholder='type it, Enter';inp.focus();
      $('#dww').textContent=`${(t/1000).toFixed(1)} s window`;st.fly(el,t);me.to=setTimeout(()=>lose(me,'Too slow'),t)})};
  const lose=(me,why)=>{if(!me.open)return;me.open=false;clearTimeout(me.to);inp.disabled=true;st.streak=0;st.lives--;st.gone(me.el,'away');
    st.msg(`${why}: the word was <b class="mono">${pretty(me.w)}</b>`,'bad');st.draw();if(st.lives<=0)return st.over(()=>decoyWords(box));setTimeout(spawn,1300)};
  inp.onkeydown=e=>{const me=st.cur;if(e.key!=='Enter'||!me||!me.open||inp.disabled)return;e.preventDefault();const g=norm(inp.value).replace(/ /g,'');
    for(const[x,y]of align(me.w,g))hitR(x,x===y,y);save();
    if(g!==me.w)return lose(me,`You typed ${pretty(g||'—')}`);
    me.open=false;clearTimeout(me.to);inp.disabled=true;st.streak++;st.score+=me.w.length*10*(1+Math.floor(st.streak/5));st.gone(me.el,'hit');
    st.msg(`${pretty(me.w)} ✓${st.streak%5===0?` · ${st.streak} in a row, multiplier up`:''}`,'ok');st.draw();setTimeout(spawn,700)};
  st.draw();setTimeout(spawn,500)}

V.games=()=>{const m=topMastered(),g=GS(),b=k=>(g[k]&&g[k].best)||0;
  setTimeout(()=>{if(!m)return;$('#gbl').onclick=()=>{teardown();$('#gdw').innerHTML='';duckBlind($('#gdb'))};$('#gdc').onclick=()=>{teardown();$('#gdb').innerHTML='';decoyWords($('#gdw'))}});
  if(!m)return `<h2>Games</h2><div class="card"><p>Master session 1 to unlock the games. They only use characters and words from sessions you've completed.</p><a href="#lesson-1">Go to session 1</a></div>`;
  return `<h2>Games</h2><p class="mute">Built from sessions 1–${m} (completed sessions only). Hits and misses count toward your weak spots like any drill.</p>
  <div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Duck Blind <span class="mute" style="font-size:14px;font-weight:400">instant characters</span></h3><span class="row"><span class="badge ${b('blind')?'ok':''}">best ${b('blind')}</span><button class="pri" id="gbl">Play</button></span></div>
   <p class="mute" style="margin:6px 0 0">${cum(m).length} characters. Each duck sounds one; type it before it gets away. The window starts at 1.5 s and shrinks as your streak grows. Faster answers score more.</p><div id="gdb"></div></div>
  <div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Decoy Words <span class="mute" style="font-size:14px;font-weight:400">copy behind</span></h3><span class="row"><span class="badge ${b('decoy')?'ok':''}">best ${b('decoy')}</span><button class="pri" id="gdc">Play</button></span></div>
   <p class="mute" style="margin:6px 0 0">${L.slice(0,m).flatMap(l=>lessonItems(l,'words')).length} words from your completed sessions. Typing unlocks only when the word ends. The window shrinks as your streak grows.</p><div id="gdw"></div></div>`};
tab('games','Games',45);
