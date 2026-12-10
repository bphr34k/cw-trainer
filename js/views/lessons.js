/* CW Trainer: view: lessons
   Weak-spot panel, lesson grid, per-session page. */
const curPool=()=>[...cum(Math.min(8,topMastered()+1))];
const allWords=()=>L.slice(0,Math.min(8,topMastered()+1)).flatMap(l=>lessonItems(l,'words'));
function weakPanel(){const wl=weakList(curPool());setTimeout(()=>{const b=$('#wkb');if(!b)return;
  $('#wkc')&&($('#wkc').onclick=()=>groupCopy(b,{pool:curPool(),fresh:wl.join(''),size:S.set.grpSize,minutes:S.set.grpMin}));
  $('#wks')&&($('#wks').onclick=()=>{const ws=allWords().filter(w=>[...w].some(c=>wl.includes(c)));sendSess(b,{groups:wlist(ws.length?ws:allWords(),10),mimic:true,strict:true})})});
  return `<div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Weak spots</h3>${wl.length?`<span class="row"><button class="pri" id="wkc">Copy drill (${S.set.grpMin} min)</button><button id="wks">Send drill</button></span>`:''}</div>
  ${wl.length?`<div class="row" style="margin-top:10px">${wl.map(c=>{const s=S.cstat[c];const conf=partners(c);return `<span class="kc" style="min-width:84px;border:1px solid var(--line);border-radius:10px;padding:6px 10px;text-align:center"><b class="mono" style="font-size:24px">${pretty(c)}</b><br><span class="mute" style="font-size:13px">${(s.r||0)>=(s.s||0)?'copy':'send'}${conf.length?' · vs '+conf.map(pretty).join(' '):''}</span></span>`}).join('')}</div>
  <p class="mute" style="font-size:14px;margin:8px 0 0">Every drill already leans toward these. A character lands here only after repeated misses in its recent attempts — a single slip doesn't count — and correct copies and sends bring it back down. Mix-ups show once the same pair repeats, and those characters get extra practice too.</p>`:'<p class="mute" style="margin:6px 0 0">No weak characters yet — characters you miss repeatedly in any copy or send drill will show up here and get extra practice automatically.</p>'}<div id="wkb" style="margin-top:10px"></div></div>`}
V.lessons=()=>{const tm=topMastered();return `${S.warm===today()?'':'<div class="card" style="border-color:var(--warn)">Warm up first — <a href="#warmups">do today\'s warm-up</a> before training.</div>'}${weakPanel()}<h2>Lessons</h2><p class="mute">Eight sessions in order. Pass the character test (${S.set.charPass}%) and the word assessment (${S.set.wordPass}%) to master a session and unlock the next. Anything at or below your mastery stays open.</p>
 <div class="grid">${L.map(l=>{const p=S.prog[l.n]||{},u=unlocked(l.n);return `<a class="lesson ${u?'':'lock'}" href="#lesson-${l.n}"><div class="row" style="justify-content:space-between"><b>Session ${l.n}</b><span class="badge ${p.m?'ok':u?'cur':''}">${p.m?'Mastered':u?'Open':'Locked'}</span></div>
   <div class="ch">${pretty(l.chars.split('').join(' '))}</div><div class="mute" style="font-size:13px">Chars ${p.char||0}% · Words ${p.word||0}%</div></a>`}).join('')}</div>
 <p class="mute" style="margin-top:14px">${tm===8?'All eight sessions mastered — QSO copy is open on the Practice tab.':`Highest mastered: ${tm||'none yet'}.`}</p>`};
V.lesson=n=>{const l=L[n-1];if(!l)return V.lessons();if(!unlocked(n))return `<div class="card"><h2>Session ${n} is locked</h2><p>Master session ${n-1} first.</p><a href="#lessons">Back to lessons</a></div>`;
  const p=P(n),pool=[...cum(n)],w=lessonItems(l,'words'),c=lessonItems(l,'calls'),nm=lessonItems(l,'nums');
  setTimeout(()=>bindLesson(l,pool,w,c,nm));
  return `<a href="#lessons">← Lessons</a><h2 style="margin-top:8px">Session ${n}</h2>
  <div class="card"><h3>New characters</h3><p class="mute">Click to hear it ${S.set.charReps}× at ${S.set.wpm} wpm (spaced so you can send it back). Say it in your head, then send it.${[...l.chars].some(ch=>IAMBIC.includes(ch))?' Iambic characters marked ◆ — use the squeeze (Mode B).':''}</p>
   <div class="keys">${[...l.chars].map(ch=>`<button class="kc" data-p="${esc(ch)}"><b>${pretty(ch)}${IAMBIC.includes(ch)?'<sup style="font-size:13px">◆</sup>':''}</b><span>${sounds(ch)}</span></button>`).join('')}</div>
   <div class="row" style="margin-top:12px"><button id="lsend">Listen &amp; send back (${S.set.charReps}× each)</button></div></div>
  <div class="card"><div class="row" style="justify-content:space-between"><h3>1 · Character copy</h3><span class="badge ${p.char>=S.set.charPass?'ok':''}">best ${p.char}%</span></div>
   <p class="mute">Random characters from all ${pool.length} learned so far, weighted toward the new ones and your weak spots.</p>
   <div class="row"><button class="pri" id="lgp">Grouped copy (${S.set.grpSize}s, ${S.set.grpMin} min)</button><button id="lcp">Single characters (25)</button><button class="pri" id="lct">Take test (${S.set.charN})</button></div><div id="lcb" style="margin-top:12px"></div></div>
  <div class="card"><div class="row" style="justify-content:space-between"><h3>2 · Word sounds</h3><span class="badge ${p.word>=S.set.wordPass?'ok':''}">best ${p.word}%</span></div>
   <p class="mute mono" style="font-size:14px">${pretty(w.join(' '))}${c.length?'<br>Calls: '+pretty(c.join(' ')):''}${nm.length?'<br>Numbers: '+pretty(nm.join(' ')):''}</p>
   <div class="row"><button id="lwp">Practice words (${S.set.wordMin} min, 3×)</button><button id="lw1">Words 1× (${S.set.wordMin} min)</button>${c.length||nm.length?'<button id="lwc">Calls &amp; numbers (3×)</button>':''}<button class="pri" id="lwt">Assessment</button></div><div id="lwb" style="margin-top:12px"></div></div>
  <div class="card"><h3>3 · Send word sounds</h3><p class="mute">Hear the word, then mimic it with your paddle. Graded on accuracy and spacing; not gated.</p>
   <div class="row"><button id="lss">Start sending practice</button></div><div id="lsb" style="margin-top:12px"></div></div>`};
function bindLesson(l,pool,w,c,nm){
  document.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>play(Array(S.set.charReps).fill(b.dataset.p).join(' '),{eff:5}));
  const box=$('#lcb'),wb=$('#lwb'),sb=$('#lsb');const p=P(l.n);
  const check=()=>{if(p.char>=S.set.charPass&&p.word>=S.set.wordPass&&!p.m){p.m=true;save();(box.closest('main')).insertAdjacentHTML('afterbegin',`<div class="card" style="border-color:var(--ok)"><h3 style="color:var(--ok)">Session ${l.n} mastered</h3>${l.n<8?`<a href="#lesson-${l.n+1}">Go to session ${l.n+1} →</a>`:'All sessions complete.'}</div>`)}};
  $('#lsend').onclick=()=>sendSess(sb,{groups:[...l.chars].flatMap(ch=>Array(S.set.charReps).fill(ch)),mimic:true});
  $('#lgp').onclick=()=>groupCopy(box,{pool,fresh:l.chars,size:S.set.grpSize,minutes:S.set.grpMin});
  $('#lcp').onclick=()=>charCopy(box,{pool,fresh:l.chars,count:25});
  $('#lct').onclick=()=>charCopy(box,{pool,fresh:l.chars,count:S.set.charN,test:true,onDone:s=>{p.char=Math.max(p.char,s);save();check()}});
  $('#lwp').onclick=()=>itemCopy(wb,{items:w,reps:3,minutes:S.set.wordMin});$('#lw1').onclick=()=>itemCopy(wb,{items:w,reps:1,minutes:S.set.wordMin});
  if($('#lwc'))$('#lwc').onclick=()=>itemCopy(wb,{items:shuffle([...c,...nm]),reps:3});
  $('#lwt').onclick=()=>{const pool2=shuffle(w).slice(0,Math.min(S.set.wordN,w.length));itemCopy(wb,{items:pool2,test:true,onDone:s=>{p.word=Math.max(p.word,s);save();check()}})};
  $('#lss').onclick=()=>sendSess(sb,{groups:wlist(w,10),mimic:true,strict:true});}

tab('lessons','Lessons',20);
