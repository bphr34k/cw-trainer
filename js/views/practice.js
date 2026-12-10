/* CW Trainer: view: practice
   Free practice: words, phrases, groups, calls, numbers, QSOs. */
const NAMES='BOB JIM TOM ANN SUE RAY DON KEN JOE PAT AL BILL MARY ED'.split(' '),QTHS='AUSTIN, TX|DENVER, CO|TULSA, OK|RENO, NV|SALEM, OR|DAYTON, OH|MACON, GA|BOISE, ID'.split('|'),RIGS='IC 7300|K3|FT 991|TS 590|KX2'.split('|'),ANTS='DIPOLE|VERTICAL|YAGI|EFHW'.split('|');
const rnd=a=>a[Math.random()*a.length|0];
const call=()=>rnd(['K','W','N','KD','AA','KB','WB'])+(Math.random()*10|0)+Array.from({length:1+(Math.random()*3|0)},()=>String.fromCharCode(65+Math.random()*26|0)).join('');
const qso=()=>{const a=call(),b=call(),r=`5${5+(Math.random()*5|0)}9`;return rnd([
 `${b} DE ${a} = TNX FER THE CALL = UR RST IS ${r} ${r} = QTH IS ${rnd(QTHS)} = NAME IS ${rnd(NAMES)} = HW CPY? + ${b} DE ${a} K`,
 `${a} DE ${b} = R R GUD CPY = WX HR IS SUNNY ABT ${60+(Math.random()*30|0)} DEG = RIG HR IS ${rnd(RIGS)} = ANT IS ${rnd(ANTS)} = BTU + ${a} DE ${b} K`,
 `TNX FER QSO ${rnd(NAMES)} = 73 ES HPE CUAGN + ${b} DE ${a} *`])};
V.practice=()=>{const m=topMastered();if(!m)return `<div class="card"><h2>Practice</h2><p>Master session 1 to open free practice.</p><a href="#lesson-1">Go to session 1</a></div>`;
  const chars=[...cum(m)],words=L.slice(0,m).flatMap(l=>lessonItems(l,'words')),calls=L.slice(0,m).flatMap(l=>lessonItems(l,'calls')),nums=L.slice(0,m).flatMap(l=>lessonItems(l,'nums'));
  const gen={groups:()=>Array.from({length:20},()=>Array.from({length:5},()=>wpick(chars,'')).join('')),words:()=>wlist(words,20),phrases:()=>Array.from({length:10},()=>wlist(words,3).join(' ')),calls:()=>shuffle(calls).slice(0,20),nums:()=>shuffle(nums).slice(0,20),qso:()=>Array.from({length:4},qso)};
  setTimeout(()=>{const box=$('#pb');$('#pgo').onclick=()=>{if($('#psrc').value==='groups')return groupCopy(box,{pool:chars,size:S.set.grpSize,minutes:S.set.grpMin,o:{eff:+$('#peff').value}});const it=gen[$('#psrc').value]();itemCopy(box,{items:it,reps:+$('#preps').value,o:{eff:+$('#peff').value}})};
    $('#psend').onclick=()=>{const it=gen[$('#psrc').value]();sendSess(box,{groups:it.flatMap(x=>x.split(' ')),mimic:true,strict:false})}});
  const opt=(v,t,ok=true)=>ok?`<option value="${v}">${t}</option>`:'';
  return `${weakPanel()}<h2>Practice</h2><p class="mute">Everything through session ${m}. Push the effective speed up when copy is comfortable — the goal is 20/20.</p>
  <div class="card"><div class="grid"><label class="f">Material<select id="psrc">${opt('words','Words')}${opt('phrases','Three-word phrases')}${opt('groups','Koch random groups (timed)')}${opt('calls','Call signs',calls.length)}${opt('nums','Numbers',nums.length)}${opt('qso','QSO exchanges',m===8)}</select></label>
   <label class="f">Repeats<select id="preps"><option>1</option><option>3</option></select></label>
   <label class="f">Effective wpm<select id="peff">${[5,8,10,12,15,18,20].map(v=>`<option ${v===S.set.eff?'selected':''}>${v}</option>`).join('')}</select></label></div>
   <div class="row" style="margin-top:12px"><button class="pri" id="pgo">Copy (listen)</button><button id="psend">Mimic (send)</button></div></div><div class="card" id="pb"><p class="mute">Choose material, then copy or send.</p></div>`};

tab('practice','Practice',40);
