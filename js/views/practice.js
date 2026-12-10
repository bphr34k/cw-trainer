/* CW Trainer: view: practice
   Free practice: words, phrases, groups, calls, numbers, QSOs. */
V.practice=()=>{const m=topMastered();if(!m)return `<div class="card"><h2>Practice</h2><p>Master session 1 to open free practice.</p><a href="#lesson-1">Go to session 1</a></div>`;
  const chars=[...cum(m)],words=L.slice(0,m).flatMap(l=>lessonItems(l,'words')),calls=L.slice(0,m).flatMap(l=>lessonItems(l,'calls')),nums=L.slice(0,m).flatMap(l=>lessonItems(l,'nums'));
  const gen={groups:()=>Array.from({length:20},()=>Array.from({length:5},()=>wpick(chars,'')).join('')),words:()=>wlist(words,20),phrases:()=>Array.from({length:10},()=>wlist(words,3).join(' ')),calls:()=>shuffle(calls).slice(0,20),nums:()=>shuffle(nums).slice(0,20)};
  const mk=()=>{const k=$('#psrc').value;return QSO.kinds[k]?QSO.make(k,+$('#pmis').value):gen[k]()};
  setTimeout(()=>{const box=$('#pb');$('#pgo').onclick=()=>{if($('#psrc').value==='groups')return groupCopy(box,{pool:chars,size:S.set.grpSize,minutes:S.set.grpMin,o:{eff:+$('#peff').value}});const it=mk();itemCopy(box,{items:it,reps:+$('#preps').value,o:{eff:+$('#peff').value}})};
    $('#psend').onclick=()=>{const it=mk();sendSess(box,{groups:it.flatMap(x=>itA(x).split(' ')),mimic:true,strict:false})}});
  const opt=(v,t,ok=true)=>ok?`<option value="${v}">${t}</option>`:'';
  return `${weakPanel()}<h2>Practice</h2><p class="mute">Everything through session ${m}. Push the effective speed up when copy is comfortable — the goal is 20/20.${m===8?' QSO and contest material is generated fresh each time. With missends on, the operator sometimes slips, sends <span class="ps">HH</span> (8 dits) and resends the word: copy the corrected text only.':' QSO and contest material opens after session 8.'}</p>
  <div class="card"><div class="grid"><label class="f">Material<select id="psrc">${opt('words','Words')}${opt('phrases','Three-word phrases')}${opt('groups','Koch random groups (timed)')}${opt('calls','Call signs',calls.length)}${opt('nums','Numbers',nums.length)}${Object.entries(QSO.kinds).map(([k,t])=>opt(k,t,m===8)).join('')}</select></label>
   <label class="f">Missends (QSO/contest)<select id="pmis"><option value="0">Off</option><option value="0.15" selected>Occasional</option><option value="0.35">Frequent</option></select></label>
   <label class="f">Repeats<select id="preps"><option>1</option><option>3</option></select></label>
   <label class="f">Effective wpm<select id="peff">${[5,8,10,12,15,18,20].map(v=>`<option ${v===S.set.eff?'selected':''}>${v}</option>`).join('')}</select></label></div>
   <div class="row" style="margin-top:12px"><button class="pri" id="pgo">Copy (listen)</button><button id="psend">Mimic (send)</button></div></div><div class="card" id="pb"><p class="mute">Choose material, then copy or send.</p></div>`};

tab('practice','Practice',40);
