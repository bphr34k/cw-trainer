/* CW Trainer: view: lessons
   Weak-spot panel, lesson grid, per-session page. */
const curPool=()=>[...cum(Math.min(8,topMastered()+1))];
const allWords=()=>L.slice(0,Math.min(8,topMastered()+1)).flatMap(l=>lessonItems(l,'words'));
function weakPanel(){const wl=weakList(curPool());setTimeout(()=>{const b=$('#wkb');if(!b)return;
  $('#wkc')&&($('#wkc').onclick=()=>groupCopy(b,{pool:curPool(),fresh:wl.join(''),size:S.set.grpSize,minutes:S.set.grpMin}));
  $('#wks')&&($('#wks').onclick=()=>{const ws=allWords().filter(w=>[...w].some(c=>wl.includes(c)));sendSess(b,{groups:wlist(ws.length?ws:allWords(),10),mimic:true,strict:true})})});
  return `<div class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Weak spots</h3>${wl.length?`<span class="row"><button class="pri" id="wkc">Copy drill (${S.set.grpMin} min)</button><button id="wks">Send drill</button></span>`:''}</div>
  ${wl.length?`<div class="row" style="margin-top:10px">${wl.map(c=>{const s=S.cstat[c];const conf=partners(c);return `<span class="kc" style="min-width:84px;border:1px solid var(--line);border-radius:10px;padding:6px 10px;text-align:center"><b class="mono" style="font-size:24px">${pretty(c)}</b><br><span class="mute" style="font-size:13px">${wkind(c)}${conf.length?' · vs '+conf.map(pretty).join(' '):''}</span></span>`}).join('')}</div>
  <p class="mute" style="font-size:14px;margin:8px 0 0">Every drill already leans toward these. A character lands here only after repeated misses in its recent attempts — a single slip doesn't count — and correct copies and sends bring it back down. Mix-ups show once the same pair repeats, and those characters get extra practice too.</p>`:'<p class="mute" style="margin:6px 0 0">No weak characters yet — characters you miss repeatedly in any copy or send drill will show up here and get extra practice automatically.</p>'}<div id="wkb" style="margin-top:10px"></div></div>`}
/* tile character row: one line on every tile; long sets (S0 digits, S8 prosigns) tighten and scale down */
function chRow(chars){const cs=[...chars],w=cs.reduce((a,c)=>a+(PRO[c]?2:1),0)+cs.length-1,tight=w>13,units=tight?cs.reduce((a,c)=>a+(PRO[c]?2:1),0)+(cs.length-1)*.35:w;
  return `<div class="ch" style="font-size:min(24px,calc(100cqi / ${(units*0.7).toFixed(2)}))">${cs.map(pretty).join(tight?'\u2009':' ')}</div>`}
/* sending readiness: last 5 graded sends tagged with this session (advisory, never gates) */
function sendReady(l,p){const h=TH().filter(e=>e.ss===l.n).slice(-5),sp=[...l.chars].filter(c=>weak(c)&&wkind(c)==='spacing');
  const row=(lbl,cls,w,sub)=>`<div style="margin-top:8px;border-top:1px solid var(--line);padding-top:8px"><div class="row" style="justify-content:space-between;font-size:13px"><span>Sending</span><span style="color:var(--${cls})">${lbl}</span></div>
    <div class="bar" style="height:6px;margin:6px 0"><i style="width:${w}%;background:var(--${cls})"></i></div><div class="mute" style="font-size:12px">${sub}</div></div>`;
  if(h.length<2)return row('Not enough sends','mute',0,l.n?'Send the words back to rate this':'Send the groups back to rate this');
  const ts=avg(h.map(e=>e.ts)),cg=avg(h.map(e=>e.cg)),ok=ts>=.8,cls=ok?'ok':'warn';
  return row(ok?'On track':p.m?'Lagging copy':'Needs work',cls,Math.round(ts*100),`Timing ${Math.round(ts*100)}% · gap ${cg.toFixed(1)}u${cg<2.7?' tight':cg>4?' loose':''}${sp.length?` · spacing: ${sp.map(pretty).join(' ')}`:` · last ${h.length} sends`}`)}
V.lessons=()=>{const tm=topMastered();return `${weakPanel()}<h2>Lessons</h2><p class="mute">Session 0 teaches sending the numbers, then the eight K5LN sessions. Every guided session opens with a numbers listen (1→0→1). All sessions are open; pass the character test (${S.set.charPass}%, session 0: 80%) and the word assessment (${S.set.wordPass}%) to master one. Same order and rules as the MCT3 keyer.</p>
 <div class="grid">${[L0,...L].map(l=>{const p=S.prog[l.n]||{},u=unlocked(l.n);return `<a class="lesson ${u?'':'lock'}" href="#lesson-${l.n}"><div class="row" style="justify-content:space-between"><b>Session ${l.n}</b><span class="badge ${p.m?'ok':u?'cur':''}">${p.m?'Mastered':u?'Open':'Locked'}</span></div>
   ${chRow(l.chars)}<div class="mute" style="font-size:13px">Copy: ${l.n?`chars ${p.char||0}% · words ${p.word||0}%`:`digits ${p.char||0}% · pass 80%`}</div>${sendReady(l,p)}</a>`}).join('')}</div>
 <p class="mute" style="margin-top:14px">${tm===8?'All eight sessions mastered — QSO copy is open on the Practice tab.':`Highest mastered: ${tm||'none yet'}.`}</p>`};
V.lesson=n=>{if(n===0)return lesson0();const l=L[n-1];if(!l)return V.lessons();
  const p=P(n),pool=[...cum(n)],w=lessonItems(l,'words'),c=lessonItems(l,'calls'),nm=lessonItems(l,'nums');
  setTimeout(()=>bindLesson(l,pool,w,c,nm));
  return `<a href="#lessons">← Lessons</a><h2 style="margin-top:8px">Session ${n}</h2>
  <div class="card" style="border-color:var(--acc)"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Today's session</h3><button class="pri" id="lrun">Run today's session</button></div>
   <p class="mute" style="margin:6px 0 0">Steps through the numbers listen, new characters, grouped copy, words and sending in order, then tells you if you're ready for the test. Skip any step. The sections below stay available.</p><div id="lrb" style="margin-top:10px"></div></div>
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
  $('#lsend').onclick=()=>sendSess(sb,{groups:[...l.chars].flatMap(ch=>Array(S.set.charReps).fill(ch)),mimic:true,hide:false,ses:l.n});
  $('#lgp').onclick=()=>groupCopy(box,{pool,fresh:l.chars,size:S.set.grpSize,minutes:S.set.grpMin});
  $('#lcp').onclick=()=>charCopy(box,{pool,fresh:l.chars,count:25});
  $('#lct').onclick=()=>charCopy(box,{pool,fresh:l.chars,count:S.set.charN,test:true,onDone:s=>{p.char=Math.max(p.char,s);save();check()}});
  $('#lwp').onclick=()=>itemCopy(wb,{items:w,reps:3,minutes:S.set.wordMin});$('#lw1').onclick=()=>itemCopy(wb,{items:w,reps:1,minutes:S.set.wordMin});
  if($('#lwc'))$('#lwc').onclick=()=>itemCopy(wb,{items:shuffle([...c,...nm]),reps:3});
  $('#lwt').onclick=()=>{const pool2=shuffle(w).slice(0,Math.min(S.set.wordN,w.length));itemCopy(wb,{items:pool2,test:true,onDone:s=>{p.word=Math.max(p.word,s);save();check()}})};
  $('#lss').onclick=()=>sendSess(sb,{groups:wlist(w,10),mimic:true,strict:true,ses:l.n});
  $('#lrun').onclick=()=>{teardown();runSession($('#lrb'),l,pool,w)};
  if(/-run$/.test(location.hash)){history.replaceState(null,'',`#lesson-${l.n}`);$('#lrun').click();$('#lrb').scrollIntoView({block:'center'})}}

/* ---------- guided session: same drills, in order ---------- */
function runSession(box,l,pool,w){const p=P(l.n);let k=-1;
  const steps=[
   {t:'Numbers: listen 1→0→1 (listen only)',run:(b,done)=>numListen(b,done)},
   {t:'New characters: listen and send back (send)',run:(b,done)=>sendSess(b,{groups:[...l.chars].flatMap(ch=>Array(S.set.charReps).fill(ch)),mimic:true,hide:false,onDone:done,ses:l.n})},
   {t:`Grouped copy (copy: type or send, ${S.set.grpMin} min)`,run:(b,done)=>groupCopy(b,{pool,fresh:l.chars,size:S.set.grpSize,minutes:S.set.grpMin,onDone:pct=>{p.gc=pct;p.gcd=today();save();done()}})},
   {t:`Word sounds 3× (copy: type or send, ${S.set.wordMin} min)`,run:(b,done)=>itemCopy(b,{items:w,reps:3,minutes:S.set.wordMin,onDone:done})},
   {t:`Word sounds 1× (copy: type or send, ${S.set.wordMin} min)`,run:(b,done)=>itemCopy(b,{items:w,reps:1,minutes:S.set.wordMin,onDone:done})},
   {t:'Send the words back (send)',run:(b,done)=>sendSess(b,{groups:wlist(w,10),mimic:true,strict:true,onDone:done,ses:l.n})},
   {t:'Ready for the test?',run:b=>{const g=p.gcd===today()?p.gc:null;
     b.innerHTML=p.m?'<p class="msg ok">You\'ve already mastered this session, so this was review. Nice work.</p>'
      :g!=null&&g>=S.set.charPass?`<p class="msg ok">Grouped copy today: ${g}%. You're ready: take the character test and the word assessment in sections 1 and 2 below.</p>`
      :`<p style="margin:0">Grouped copy today: ${g==null?'skipped':g+'%'}. Take the test once grouped copy reaches ${S.set.charPass}%. Until then, run this session again tomorrow; short daily sessions work best.</p>`;return true}}];
  const next=()=>{teardown();k++;if(k>=steps.length){box.innerHTML='<p class="msg ok">Session complete.</p>';return}
    box.innerHTML=`<div class="row" style="justify-content:space-between"><b>Step ${k+1} of ${steps.length}: ${esc(steps[k].t)}</b><button id="rnx">${k<steps.length-1?'Skip →':'Finish'}</button></div>
     <div class="bar" style="margin:8px 0 12px"><i style="width:${(k+1)/steps.length*100}%"></i></div><div id="rsb"></div>`;
    const b=$('#rnx'),done=()=>{if(b.isConnected){b.className='pri';b.textContent=k<steps.length-1?'Next step →':'Finish'}};
    b.onclick=next;if(steps[k].run($('#rsb'),done)===true)done()};
  next()}

/* ---------- session 0: numbers ---------- */
function lesson0(){const l=L0,p=P(0),pool=[...l.chars],nm=lessonItems(l,'nums'),reps=[...l.chars].map(d=>d.repeat(5));
  const check=s=>{p.char=Math.max(p.char,s);if(p.char>=80&&!p.m){p.m=true;toast('Session 0 mastered. <a href="#lesson-1">Go to session 1 →</a>')}save()};
  setTimeout(()=>{const b=id=>$(id);
    b('#n0l').onclick=()=>{teardown();numListen(b('#n0lb'))};
    b('#n0s').onclick=()=>{teardown();repSend(b('#n0sb'),{toks:reps})};
    b('#n0c').onclick=()=>{teardown();charCopy(b('#n0cb'),{pool,count:25})};
    b('#n0t').onclick=()=>{teardown();charCopy(b('#n0cb'),{pool,count:20,test:true,pass:80,onDone:check})};
    b('#n0g').onclick=()=>{teardown();itemCopy(b('#n0gb'),{items:shuffle(nm).slice(0,10),reps:1})};
    b('#n0gs').onclick=()=>{teardown();sendSess(b('#n0gb'),{groups:shuffle(nm).slice(0,8),mimic:true,strict:true,ses:0})};
    b('#lrun').onclick=()=>{teardown();run0(b('#lrb'),pool,nm,reps,check)};
    if(/-run$/.test(location.hash)){history.replaceState(null,'','#lesson-0');b('#lrun').click()}});
  return `<a href="#lessons">← Lessons</a><h2 style="margin-top:8px">Session 0 · Numbers</h2>
  <div class="card" style="border-color:var(--acc)"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Today's session</h3><button class="pri" id="lrun">Run today's session</button></div>
   <p class="mute" style="margin:6px 0 0">Numbers listen, send each digit 5 times, the digit test (pass 80%), then whole-number groups. Skip any step.</p><div id="lrb" style="margin-top:10px"></div></div>
  <div class="card"><h3>Numbers listen</h3><button id="n0l">Listen 1→0→1 (10× each)</button><div id="n0lb" style="margin-top:10px"></div></div>
  <div class="card"><h3>Send each digit 5×</h3><p class="mute">No clock: a wrong digit starts that digit's count over. HH starts the group over.</p><button id="n0s">Start</button><div id="n0sb" style="margin-top:10px"></div></div>
  <div class="card"><div class="row" style="justify-content:space-between"><h3>Digit copy</h3><span class="badge ${p.char>=80?'ok':''}">best ${p.char}%</span></div>
   <div class="row"><button id="n0c">Practice (25)</button><button class="pri" id="n0t">Take test (20)</button></div><div id="n0cb" style="margin-top:12px"></div></div>
  <div class="card"><h3>Number groups</h3><p class="mute mono" style="font-size:14px">${nm.join(' ')}</p><div class="row"><button id="n0g">Copy (10)</button><button id="n0gs">Send back (8)</button></div><div id="n0gb" style="margin-top:12px"></div></div>`}
function run0(box,pool,nm,reps,check){let k=-1;
  const steps=[
   {t:'Numbers: listen 1→0→1 (listen only)',run:(b,done)=>numListen(b,done)},
   {t:'Send each digit 5× (send)',run:(b,done)=>repSend(b,{toks:reps,onDone:done})},
   {t:'Digit test (copy: type or send, 20, pass 80%)',run:(b,done)=>charCopy(b,{pool,count:20,test:true,pass:80,onDone:s=>{check(s);done()}})},
   {t:'Number groups (copy: type or send)',run:(b,done)=>itemCopy(b,{items:shuffle(nm).slice(0,10),reps:1,onDone:done})},
   {t:'Number groups: send back (send)',run:(b,done)=>sendSess(b,{groups:shuffle(nm).slice(0,8),mimic:true,strict:true,onDone:done,ses:0})}];
  const next=()=>{teardown();k++;if(k>=steps.length){box.innerHTML=`<p class="msg ok">Session complete.${mastered(0)?' <a href="#lesson-1">Go to session 1 →</a>':''}</p>`;return}
    box.innerHTML=`<div class="row" style="justify-content:space-between"><b>Step ${k+1} of ${steps.length}: ${esc(steps[k].t)}</b><button id="rnx">${k<steps.length-1?'Skip →':'Finish'}</button></div>
     <div class="bar" style="margin:8px 0 12px"><i style="width:${(k+1)/steps.length*100}%"></i></div><div id="rsb"></div>`;
    const b=$('#rnx'),done=()=>{if(b.isConnected){b.className='pri';b.textContent=k<steps.length-1?'Next step →':'Finish'}};
    b.onclick=next;steps[k].run($('#rsb'),done)};
  next()}

tab('lessons','Lessons',20);
