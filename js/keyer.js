/* CW Trainer: keyer
   Iambic A/B keyer, straight/external pass-through, keyboard paddle mapping and key log. */
/* ---------- keyer ---------- */
/* KSRC.pico: while true, the Timing lab feeds the decoder from the Pico's own timestamps and keyboard key events don't add marks */
const KSRC={pico:false};
/* KHOOK: plugins can observe raw key events: f(event, isDown). Used by the Timing lab. */
const KHOOK=[];
const K={dit:false,dah:false,busy:false,cur:null,latch:false,sq:false,t0:0};
const at=t=>ac.currentTime+Math.max(0,(t-performance.now())/1000);
/* page sidetone: glide from whatever level it's at (no jumps, so no clicks). With sidetone off it stays silent:
   it used to jump to full volume and ramp down on every key release, which was the click. */
function tone(on,t){A();const g=sideG.gain,x=at(t);g.cancelScheduledValues(x);g.setTargetAtTime(on&&S.set.sidetone?1:0,x,.0015)}
function led(id,on,cls='on'){const e=$(id);e&&e.classList.toggle(cls,on)}
function startEl(type,t){const u=1200/S.set.kwpm,d=type==='.'?u:3*u,opp=type==='.'?'dah':'dit';
  K.busy=true;K.cur=type;K.latch=false;K.sq=K[opp];
  tone(true,t);tone(false,t+d);mark(t,t+d);
  setTimeout(()=>led('#ledTx',true,'tx'),Math.max(0,t-performance.now()));setTimeout(()=>led('#ledTx',false,'tx'),t+d-performance.now());
  setTimeout(()=>next(t+d+u),t+d+u-performance.now())}
function next(t){const opp=K.cur==='.'?'dah':'dit',same=K.cur==='.'?'dit':'dah';
  let nx=null;if(K[opp]||K.latch||(S.set.mode==='B'&&K.sq))nx=opp;else if(K[same])nx=same;
  if(nx)startEl(nx==='dit'?'.':'-',t);else K.busy=false}
function paddle(which,down,t=performance.now()){A();
  if(S.set.swap)which=which==='dit'?'dah':'dit';
  led(which==='dit'?'#ledDit':'#ledDah',down);
  if(ext()){const now=Math.min(t,performance.now());
    if(down&&!K.t0){K.t0=now;clearTimeout(D.tc);clearTimeout(D.tw);tone(true,now);led('#ledTx',true,'tx')}
    if(!down&&K.t0&&!Object.values(held).some(Boolean)){tone(false,now);led('#ledTx',false,'tx');if(!KSRC.pico)mark(K.t0,now);K.t0=0}
    return}
  if(K[which]===down)return;K[which]=down;
  if(down){if(K.busy){if((which==='dit')!==(K.cur==='.'))K.latch=true}else startEl(which==='dit'?'.':'-',performance.now())}}
const MAP0={BracketLeft:'dit',BracketRight:'dah',ControlLeft:'dit',ControlRight:'dah'};
const pmap=c=>{if(S.set.ditKey&&c===S.set.ditKey)return'dit';if(S.set.dahKey&&c===S.set.dahKey)return'dah';return MAP0[c]};
let copyKey=null,learn=null,klog=null;const gt={dit:0,dah:0},hd={dit:0,dah:0},held={};
const evT=e=>{const t=e.timeStamp,n=performance.now();return t>0&&t<=n&&n-t<1000?t:n};
const logk=(e,p)=>{if(!klog)return;const now=evT(e);let x='';
  if(p&&e.type==='keyup'&&hd[p]){x=` held ${Math.round(now-hd[p])} ms`}
  if(p&&e.type==='keydown'&&!held[e.code||e.key])hd[p]=now;
  klog(`${(now/1000).toFixed(3)}  ${e.type.padEnd(7)} code=${e.code||'(none)'} key=${JSON.stringify(e.key)}${e.repeat?' REPEAT':''} → ${p||'not mapped'}${x}`)};
addEventListener('keydown',e=>{
  if(learn){e.preventDefault();S.set[learn+'Key']=e.code||e.key;save();const l=learn;learn=null;klog&&klog(`Learned ${l.toUpperCase()} = ${e.code||e.key}`);$('#lk')&&($('#lk').textContent=keyLbl());return}
  const p=pmap(e.code||e.key);logk(e,p);KHOOK.forEach(f=>f(e,true));
  if(p){e.preventDefault();const c=e.code||e.key;if(held[c])return;held[c]=1;if(gt[p]){clearTimeout(gt[p]);gt[p]=0;return}paddle(p,true,evT(e));return}
  if(replayFn&&(e.key==='\\'||(e.code==='Space'&&!e.ctrlKey&&!e.altKey&&(!spaceOk||spaceOk(e))))){e.preventDefault();replayFn();return}
  if(copyKey&&!e.ctrlKey&&!e.metaKey&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&e.key.length===1){const c=e.key.toUpperCase();if(MORSE[c]){e.preventDefault();copyKey(c)}}},true);
addEventListener('keyup',e=>{const p=pmap(e.code||e.key);logk(e,p);KHOOK.forEach(f=>f(e,false));if(!p)return;e.preventDefault();held[e.code||e.key]=0;
  const ts=evT(e);if(S.set.grace>0&&!ext()){clearTimeout(gt[p]);gt[p]=setTimeout(()=>{gt[p]=0;paddle(p,false,ts)},S.set.grace)}else paddle(p,false,ts)},true);
const keyLbl=()=>`DIT: ${S.set.ditKey||'[ or Left Ctrl'} · DAH: ${S.set.dahKey||'] or Right Ctrl'}`;
const focusInd=()=>{const f=document.hasFocus();const e=$('#ledTx');e&&e.parentElement.classList.toggle('nofocus',!f)};
addEventListener('focus',focusInd);setInterval(focusInd,1000);
addEventListener('blur',()=>{for(const k in held)held[k]=0;for(const p of['dit','dah']){clearTimeout(gt[p]);gt[p]=0}paddle('dit',false);paddle('dah',false);focusInd()});
const kinfo=()=>$('#kinfo').textContent=`${{S:'Straight key',K:'External keyer'}[S.set.mode]||'Iambic '+S.set.mode} · ${KSRC.pico&&KSRC.wpm?KSRC.wpm:S.set.kwpm} wpm${KSRC.pico?' · Pico timing':''}`;
