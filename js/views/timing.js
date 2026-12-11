/* CW Trainer: view: timing lab
   Reads timestamped edges from the Pico keyer (firmware/pico v3) over Web Serial:
   K = keyed output (what the Pico sent as the HID key), D/A = dit/dah paddle contacts.
   Keyed (or, in "paddles" output mode, D/A) edges are paired with the browser's keyboard events.
   The Pico timestamps are ground truth; the difference is the delay and jitter USB HID + browser add.
   Needs Chrome or Edge on https:// or file:// (Web Serial). */
const SER={loop:[],wpm:null,mode:'',kt0:null,port:null,reader:null,piped:null,fw:'',out:'keyed',view:'K',seq:0,drops:0,q:{},pairs:[],bySeq:{},open:{},lastUp:{},rows:[],dirty:false,msg:''};
const HIDK=['ControlLeft','ControlRight','BracketLeft','BracketRight'];
const serLbl=s=>({K:'KEY',D:'DIT',A:'DAH'})[s]||s;

/* keyed output: whatever key the Pico holds = K. paddles output: Right Ctrl / ] = dah, others = dit */
KHOOK.push((e,down)=>{if(!SER.port||e.repeat||!HIDK.includes(e.code))return;
  const s=SER.out==='paddles'?(/Right$/.test(e.code)?'A':'D'):'K';serPair('h',{s,down,t:evT(e)})});

/* FIFO-pair Pico edges with HID events of the same key and direction; d = HID time - Pico time.
   The smallest d in the recent window is the fixed clock offset; anything above it is added delay. */
const serBase=()=>{const r=SER.pairs.slice(-200);return r.length?Math.min(...r.map(x=>x.d)):null};
function serPair(src,ev){const k=ev.s+(ev.down?1:0),q=SER.q[k]||(SER.q[k]={p:[],h:[]});q[src].push(ev);
  while(q.p.length&&q.h.length){const p=q.p[0],h=q.h[0],d=h.t-p.us/1000,b=serBase();
    if(b!=null&&Math.abs(d-b)>80){if(d<b)q.h.shift();else q.p.shift();continue} // stream out of step: drop the stray event
    q.p.shift();q.h.shift();SER.pairs.push({seq:p.seq,s:p.s,down:p.down,us:p.us,t:h.t,d});SER.bySeq[p.seq]=h.t;
    if(SER.pairs.length>2000)SER.pairs.splice(0,500)}
  serDirty()}
function serContact(ev){
  const g=ev.s==='K'?'K':'P';
  if(ev.down){SER.open[ev.s]={us:ev.us,seq:ev.seq,gap:SER.lastUp[g]==null?null:(ev.us-SER.lastUp[g])/1000};return}
  const o=SER.open[ev.s];SER.open[ev.s]=null;SER.lastUp[g]=ev.us;if(!o)return;
  SER.rows.push({s:ev.s,held:(ev.us-o.us)/1000,gap:o.gap,dseq:o.seq,useq:ev.seq});if(SER.rows.length>500)SER.rows.shift()}
/* Pico grading: once ~10 edges are paired the clock offset is known; keyed (K) edges then drive the decoder directly */
const picoOn=()=>!!SER.port&&SER.out==='keyed'&&ext()&&S.set.picoGrade!==false&&SER.pairs.length>=10;
function picoSync(){const on=picoOn();if(on!==KSRC.pico){KSRC.pico=on;SER.kt0=null;kinfo()}return on}
function picoEdge(ev){if(ev.s!=='K'||!picoSync())return;const t=ev.us/1000+serBase();
  if(ev.down){SER.kt0=t;clearTimeout(D.tc);clearTimeout(D.tw)}else if(SER.kt0!=null){mark(SER.kt0,t);SER.kt0=null}}
function serLine(l){SER.lines=(SER.lines||0)+1;if(l)SER.lastLine=l.slice(0,80);
  if(/>>>|CircuitPython|Traceback|code\.py output/.test(l)&&!SER.fw)SER.msg='This looks like the REPL console port. Disconnect and pick the Pico\'s other serial port (the data port).';
  let m=/^E (\d+) (\d+) ([KDA]) ([01])$/.exec(l);
  if(m){const ev={seq:+m[1],us:+m[2],s:m[3],down:m[4]==='1'};if(SER.seq&&ev.seq>SER.seq+1)SER.drops+=ev.seq-SER.seq-1;SER.seq=ev.seq;serContact(ev);serPair('p',ev);picoEdge(ev);return}
  if((m=/^L (\d+) (\d+) (\d+)(?: (\d+))?(?: (\d+))?$/.exec(l))){SER.loop.push({t:Date.now(),max:+m[1],st:+m[2],hid:m[5]!=null?+m[5]:null});if(m[4]!=null)SER.gc=+m[4];if(SER.loop.length>600)SER.loop.shift();if(+m[3]!==SER.wpm){SER.wpm=+m[3];KSRC.wpm=SER.wpm;kinfo()}if(/Waiting/.test(SER.msg))SER.msg='';return serDirty()}
  if((m=/^H (.*)$/.exec(l))){SER.fw=m[1];SER.out=(/out=(\w+)/.exec(m[1])||[])[1]||'keyed';SER.mode=(/mode=(\w+)/.exec(m[1])||[])[1]||'';SER.wpm=+((/wpm=(\d+)/.exec(m[1])||[])[1])||SER.wpm;if(SER.wpm&&ext()){D.dit=1200/SER.wpm;D.dah=3*D.dit;D.rec=[]}if(/Waiting/.test(SER.msg))SER.msg='';KSRC.wpm=SER.wpm;kinfo();SER.view=SER.out==='paddles'?'P':'K';serDirty()}}
async function serConnect(){
  if(!('serial' in navigator)){SER.msg='Web Serial isn\'t available here. Use Chrome or Edge, from the GitHub Pages link or a local file.';return serDirty()}
  try{SER.port=await navigator.serial.requestPort();await SER.port.open({baudRate:115200});
    try{await SER.port.setSignals({dataTerminalReady:true,requestToSend:true})}catch(e){} /* CircuitPython only writes to the data port while DTR is set */}
  catch(e){SER.port=null;SER.msg=/policy|allowed|secure/i.test(e.message)?'This page is blocked from using serial ports here. Open it from GitHub Pages instead.':'Not connected: '+e.message;return serDirty()}
  Object.assign(SER,{gc:null,lines:0,lastLine:'',loop:[],wpm:null,mode:'',kt0:null,fw:'',out:'keyed',seq:0,drops:0,q:{},open:{},lastUp:{},msg:'Connected. Waiting for the Pico hello and paddle events.'});serDirty();
  const dec=new TextDecoderStream();SER.piped=SER.port.readable.pipeTo(dec.writable).catch(()=>{});SER.reader=dec.readable.getReader();let buf='';
  try{for(;;){const {value,done}=await SER.reader.read();if(done)break;buf+=value;let i;while((i=buf.indexOf('\n'))>=0){serLine(buf.slice(0,i).trim());buf=buf.slice(i+1)}}}catch(e){}
  await serClose('Disconnected.')}
async function serClose(msg){const p=SER.port;if(!p)return;SER.port=null;try{await SER.reader?.cancel()}catch(e){}try{await SER.piped}catch(e){}try{await p.close()}catch(e){}SER.reader=null;SER.msg=msg||'Disconnected.';picoSync();serDirty()}
function serDirty(){if(SER.dirty)return;SER.dirty=true;requestAnimationFrame(()=>{SER.dirty=false;serRender()})}

const pct=(a,q)=>{if(!a.length)return null;const b=[...a].sort((x,y)=>x-y);return b[Math.min(b.length-1,Math.floor(q*b.length))]};
const f1=v=>v==null?'—':v.toFixed(1);
const msf=v=>v==null?'—':v.toFixed(1)+' ms';
function serRender(){const el=$('#serStats');if(!el)return;
  $('#serState').innerHTML=SER.port?`<span class="badge ok">Connected</span> <span class="mute mono" style="font-size:13px">${esc(SER.fw||'no hello yet: is boot.py enabling the data port, and did you pick the data port (not the console)?')}</span>`:'<span class="badge">Not connected</span>';
  if(SER.port)$('#serState').insertAdjacentHTML('beforeend',`<div class="mute mono" style="font-size:12px;margin-top:4px">${SER.lines||0} lines received${SER.lastLine?` · last: ${esc(SER.lastLine)}`:''}</div>`);
  $('#serMsg').textContent=SER.msg;$('#serGo').textContent=SER.port?'Disconnect':'Connect Pico';
  const b=serBase(),lat=SER.pairs.slice(-500).map(p=>p.d-b);
  const rows=SER.rows.filter(r=>SER.view==='K'?r.s==='K':r.s!=='K').slice(-200).map(r=>({...r,hid:(SER.bySeq[r.useq]!=null&&SER.bySeq[r.dseq]!=null)?SER.bySeq[r.useq]-SER.bySeq[r.dseq]:null}));
  const err=rows.filter(r=>r.hid!=null).map(r=>Math.abs(r.hid-r.held));
  const lp=SER.loop.slice(-10),lp60=SER.loop.slice(-60),lmax=lp.length?Math.max(...lp.map(x=>x.max))/1000:null,lst=lp60.reduce((a,x)=>a+x.st,0);
  const u=SER.wpm?1200/SER.wpm:null,iam=/^iambic/.test(SER.mode),kel=u&&iam?SER.rows.filter(r=>r.s==='K').slice(-200).map(r=>{const id=Math.abs(r.held-u)<Math.abs(r.held-3*u)?u:3*u;return r.held-id}):[];
  picoSync();
  el.innerHTML=`<div class="row" style="justify-content:space-between;margin-bottom:6px"><label class="f" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="serPg" ${S.set.picoGrade!==false?'checked':''} style="width:20px;height:20px"> Grade from Pico timing</label>
   <span class="badge ${KSRC.pico?'ok':''}">${KSRC.pico?'Drills are graded from Pico timing':SER.port?(SER.out!=='keyed'?'Needs keyed output':!ext()?'Set Settings → External keyer':SER.pairs.length<10?`Syncing clocks (${SER.pairs.length}/10 edges)`:'Off'):'Not connected'}</span></div>
  <div class="stats">
   <div class="stat"><b style="color:${lmax!=null&&lmax>2?'var(--warn)':'inherit'}">${f1(lmax)} ms</b><span>longest firmware loop pause, last 10 s${lmax==null?' (needs firmware v4)':''}</span></div>
   <div class="stat"><b>${lp60.length?lst:'—'}</b><span>loop pauses over 2 ms, last minute</span></div>
   ${lp.some(x=>x.hid!=null)?`<div class="stat"><b>${f1(Math.max(...lp.map(x=>x.hid||0))/1000)} ms</b><span>longest USB key write, last 10 s (left out of the pause count; doesn't change element length)</span></div>`:''}
   ${SER.gc!=null?`<div class="stat"><b>${f1(SER.gc/1000)} ms</b><span>last memory cleanup (runs in quiet time between characters, not counted as a pause)</span></div>`:''}
   ${kel.length?`<div class="stat"><b style="color:${Math.max(...kel.map(Math.abs))>2?'var(--warn)':'inherit'}">${f1(avg(kel.map(Math.abs)))} ms</b><span>keyer element error vs ideal at ${SER.wpm} wpm (worst ${f1(Math.max(...kel.map(Math.abs)))}). The Pico forms these, so any error here is firmware, not you</span></div>`:''}</div>
  <div class="stats">
   <div class="stat"><b>${SER.pairs.length}</b><span>edges matched${SER.drops?` · ${SER.drops} dropped by Pico`:''}</span></div>
   <div class="stat"><b>${f1(pct(lat,.5))} ms</b><span>median added delay (USB + browser, beyond the fastest edge)</span></div>
   <div class="stat"><b>${f1(pct(lat,.95))} ms</b><span>95th percentile added delay</span></div>
   <div class="stat"><b>${f1(lat.length?Math.max(...lat):null)} ms</b><span>worst added delay</span></div>
   <div class="stat"><b>${f1(err.length?avg(err):null)} ms</b><span>avg error in ${SER.view==='K'?'element':'contact'} length, browser vs Pico (worst ${f1(err.length?Math.max(...err):null)})</span></div></div>
   <div class="row" style="margin:6px 0"><label class="f" style="flex-direction:row">Show <select id="serView"><option value="K" ${SER.view==='K'?'selected':''}>Keyed elements (what was sent)</option><option value="P" ${SER.view==='P'?'selected':''}>Paddle contacts (your hands)</option></select></label></div>
   <table class="mono" style="font-size:14px"><thead><tr><th>${SER.view==='K'?'Element':'Paddle'}</th><th>Held (Pico)</th><th>Held (browser)</th><th>Error</th><th>Gap before</th></tr></thead><tbody>
   ${rows.slice(-25).reverse().map(r=>`<tr><td>${serLbl(r.s)}</td><td>${msf(r.held)}</td><td>${msf(r.hid)}</td><td style="color:${r.hid!=null&&Math.abs(r.hid-r.held)>5?'var(--warn)':'inherit'}">${r.hid==null?'—':(r.hid-r.held>=0?'+':'')+msf(r.hid-r.held)}</td><td>${msf(r.gap)}</td></tr>`).join('')||'<tr><td colspan="5" class="mute">Work the paddles. Each element or contact shows up here.</td></tr>'}</tbody></table>`;
  $('#serView').onchange=e=>{SER.view=e.target.value;serRender()};$('#serPg').onchange=e=>{S.set.picoGrade=e.target.checked;save();picoSync();serRender()}}
function serCsv(){const b=serBase()||0;const lines=['seq,pico_us,paddle,state,browser_ms,added_delay_ms',...SER.pairs.map(p=>[p.seq,p.us,serLbl(p.s),p.down?'closed':'open',p.t.toFixed(3),(p.d-b).toFixed(3)].join(','))];
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/csv'}));a.download=`cw-timing-${today()}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}

V.timing=()=>{setTimeout(()=>{$('#serGo').onclick=()=>SER.port?serClose():serConnect();
    $('#serClr').onclick=()=>{Object.assign(SER,{q:{},pairs:[],bySeq:{},open:{},lastUp:{},rows:[],drops:0});serDirty()};$('#serCsv').onclick=serCsv;serRender()});
  return `<h2>Timing lab</h2><p class="mute">Ground-truth timing from the Pico keyer. It timestamps every keyed element and every paddle contact on its own clock and sends them over a serial port, alongside the normal keyboard key. This page lines those up with the browser's keyboard events. The difference is how much USB and the browser bend your timing.</p>
  <div class="card"><div class="row" style="justify-content:space-between"><div id="serState"></div><div class="row"><button class="pri" id="serGo">Connect Pico</button><button id="serClr">Clear</button><button id="serCsv">Export CSV</button></div></div>
   <p class="msg" id="serMsg"></p><div id="serStats"></div></div>
  <div class="card"><h3>Setup</h3><p style="margin:0">1. Copy the current firmware <span class="mono">code.py</span> and <span class="mono">boot.py</span> (<span class="mono">firmware/pico</span> in the repo) to the Pico, then unplug and replug it. 2. In Settings, set the keyer to <b>External keyer</b>. 3. In Chrome or Edge, click <b>Connect Pico</b> and pick the Pico's <i>second</i> serial port (the data port; the first is the REPL console). 4. Click this page and send. <b>Keyed elements</b> shows what USB and the browser do to the Pico's timing; <b>Paddle contacts</b> shows your hand timing.</p>
   <p class="mute" style="font-size:14px;margin:8px 0 0">"Added delay" is measured against the fastest edge seen, so it shows variation (jitter), not the fixed USB delay. That variation is what distorts element and spacing timing.</p></div>`};
/* Web Serial only works in Chrome/Edge on desktop, from https:// or a local file, and not inside frames that block it
   (the claude.ai preview). Elsewhere (iPhone, Safari, Firefox, plain-http servers like the NAS) the tab is hidden. */
const SERIAL_OK=('serial' in navigator)&&window.isSecureContext&&!(document.featurePolicy&&!document.featurePolicy.allowsFeature('serial'));
if(SERIAL_OK)tab('timing','Timing lab',80);
