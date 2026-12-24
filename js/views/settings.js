/* CW Trainer: view: settings
   Listening, keyer, key test, practice lengths, gates, progress import/export. */
V.settings=()=>{const s=S.set;setTimeout(()=>{
  document.querySelectorAll('[data-s]').forEach(e=>e.onchange=()=>{const k=e.dataset.s;s[k]=e.type==='checkbox'?e.checked:(isNaN(+e.value)?e.value:+e.value);if(k==='kwpm'||k==='mode'){D.dit=1200/s.kwpm;D.dah=3*D.dit;D.rec=[]}save();kinfo();if(ac){master.gain.value=s.vol;side.frequency.value=s.tone}});
  $('#xc').onclick=()=>{$('#xt').value=JSON.stringify(S);$('#xt').select();navigator.clipboard?.writeText($('#xt').value).catch(()=>{});$('#xm').textContent='Progress copied (also shown in the box).'};
  $('#xi').onclick=()=>{try{const o=JSON.parse($('#xt').value);S.set={...DEF.set,...o.set};S.prog=o.prog||{};S.cstat=o.cstat||{};S.conf=o.conf||{};S.rz=o.rz||S.rz;S.th=o.th||S.th||[];S.games=o.games||S.games;S.days=o.days||S.days;save();$('#xm').textContent='Imported.';kinfo()}catch(e){$('#xm').textContent='That is not valid progress JSON.'}};
  $('#xr').onclick=()=>{$('#xr2').hidden=false};$('#xr2').onclick=()=>{S.prog={};S.cstat={};S.conf={};S.rz={best:0,peak:0,runs:[]};S.th=[];S.games={};save();$('#xm').textContent='Progress reset.';$('#xr2').hidden=true};
  $('#tp').onclick=()=>play('PARIS PARIS');
  if($('#kcon')){$('#kcon').onclick=async()=>{if(SER.port)await serClose('Disconnected.');else if(!await serConnect())toast(esc(SER.msg));route()};
    $('#kask').onchange=e=>{S.set.keyerAsk=e.target.checked;save()}}
  if(ac){const b=(ac.baseLatency||0)*1000,o=(ac.outputLatency||0)*1000;$('#lat').textContent=`Audio latency: ${Math.round(b+o)} ms (engine ${Math.round(b)} + device ${Math.round(o)}).${b+o>40?' Above ~40 ms: check for Bluetooth/wireless output or Windows audio enhancements.':''}`}
  const lg=$('#klog'),lines=[];klog=t=>{lines.push(t);if(lines.length>200)lines.shift();lg.textContent=lines.join('\n');lg.scrollTop=lg.scrollHeight};cleanup.push(()=>{klog=null;learn=null});
  $('#lk').textContent=keyLbl();
  $('#ld').onclick=e=>{learn='dit';e.target.blur();klog('Press the DIT paddle…')};$('#lh').onclick=e=>{learn='dah';e.target.blur();klog('Press the DAH paddle…')};
  $('#lc').onclick=()=>{S.set.ditKey=S.set.dahKey='';save();$('#lk').textContent=keyLbl();klog('Mappings reset')};$('#lx').onclick=()=>{lines.length=0;lg.textContent=''}});
  const num=(k,t,a,b,st=1)=>`<label class="f">${t}<input type="number" data-s="${k}" value="${s[k]}" min="${a}" max="${b}" step="${st}" style="border:1px solid var(--line);background:var(--bg);border-radius:8px;padding:10px;min-height:44px"></label>`;
  return `<h2>Settings</h2>
  <div class="card"><h3>Listening</h3><div class="grid">${num('wpm','Character speed (wpm)',10,40)}${num('eff','Effective / Farnsworth (wpm)',2,40)}${num('tone','Tone (Hz)',300,1000,10)}${num('vol','Volume (0–1)',0,1,.05)}</div><div class="row" style="margin-top:10px"><button id="tp">Test: PARIS</button></div></div>
  ${SERIAL_OK?`<div class="card"><div class="row" style="justify-content:space-between;align-items:center"><h3 style="margin:0">Hardware keyer</h3><span class="row"><button class="pri" id="kcon">${SER.port?'Disconnect':'Connect keyer'}</button><a class="btn-link" href="#timing">Timing lab →</a></span></div>
   <p class="mute" style="margin:8px 0 0">${SER.port?`Connected: <span class="mono">${esc(SER.fw||'waiting for hello')}</span>. `:''}MCT3 or Pico keyer over USB. The port list shows only keyers; once approved, the page reconnects by itself. The Timing lab shows the keyer's raw timing against the browser's.</p>
   <label class="f" style="margin-top:8px">Ask to connect when the page opens<input type="checkbox" id="kask" ${S.set.keyerAsk!==false?'checked':''} style="width:24px;height:24px"></label></div>`:''}
  <div class="card"><h3>Keyer &amp; decoder</h3>
   <p class="mute">Inputs: <b>[</b> = dit, <b>]</b> = dah (Morse Mania-style), or <b>Left Ctrl</b> = dit, <b>Right Ctrl</b> = dah (Vail-style). Both work at once. Click the page once first so audio can start.</p>
   <div class="grid"><label class="f">Mode<select data-s="mode">${[['B','Iambic B'],['A','Iambic A'],['S','Straight key'],['K','External keyer (Pico / hardware keyer)']].map(([v,t])=>`<option value="${v}" ${s.mode===v?'selected':''}>${t}</option>`).join('')}</select></label>
   ${num('kwpm','Keyer speed (wpm)',10,45)}<label class="f">Swap paddles<input type="checkbox" data-s="swap" ${s.swap?'checked':''} style="width:24px;height:24px"></label><label class="f">Page sidetone<input type="checkbox" data-s="sidetone" ${s.sidetone?'checked':''} style="width:24px;height:24px"></label></div>
   <p class="mute" style="font-size:14px" id="lat">Audio latency: click the page, then reopen Settings to measure.</p>
   <p class="mute" style="font-size:14px">Use <b>External keyer</b> when your interface forms the dits and dahs itself (e.g. the Pico keyer) and just sends key-down/up: the decoder adapts to your speed, and dah:dit ratio isn't scored because the keyer sets it. Use <b>Straight key</b> for a hand key, where dah:dit ratio is graded. Key timing uses the browser's event timestamps.</p>
   <h3 style="margin-top:14px">Key test &amp; mapping</h3>
   <p class="mute" style="font-size:14px">Click inside this page first. Then work your paddles: each event shows the key code, auto-repeats, and how long each contact was held. A good squeeze shows <b>dit keydown</b> and <b>dah keydown</b> both before either keyup.</p>
   <div class="row"><button id="ld">Learn DIT key</button><button id="lh">Learn DAH key</button><button id="lc">Reset to defaults</button><button id="lx">Clear log</button><span class="mute" id="lk"></span></div>
   <div class="grid" style="margin-top:10px">${num('grace','Release grace (ms) — try 20–40 if the log shows quick up/down chatter',0,100,5)}</div>
   <pre id="klog" class="mono" style="font-size:13px;height:220px;overflow:auto;background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:8px;margin-top:10px"></pre>
   <h3 style="margin-top:14px">On-screen paddles</h3><div class="paddles"><button id="pd">DIT</button><button id="ph">DAH</button></div></div>
  <div class="card"><h3>Practice lengths</h3><div class="grid">${num('grpSize','Group size (characters)',2,8)}${num('grpMin','Grouped copy duration (min)',1,15)}${num('wordMin','Word practice duration (min)',1,15)}${num('charReps','New-character repeats',3,20)}</div></div>
  <div class="card"><h3>Mastery gates</h3><div class="grid">${num('charPass','Character test pass %',50,100)}${num('charN','Character test length',20,200,5)}${num('wordPass','Word assessment pass %',50,100)}${num('wordN','Word assessment length',10,60)}</div></div>
  <div class="card"><h3>Progress</h3><p class="mute">Saved in this browser only. Copy it out to move to another browser or as a backup.</p>
   <div class="row"><button id="xc">Copy progress</button><button id="xi">Import from box</button><button id="xr">Reset progress</button><button id="xr2" hidden style="color:var(--bad)">Confirm reset</button></div>
   <textarea id="xt" rows="3" style="margin-top:10px" placeholder="Paste progress JSON here to import"></textarea><p class="msg" id="xm"></p></div>`};

tab('settings','Settings',90);
