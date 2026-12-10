/* CW Trainer: audio
   Web Audio tone generator: play(text,{wpm,eff,onTok}) with Farnsworth timing; stopPlay(). */
/* ---------- audio ---------- */
let ac,master,side,sideG;
function A(){if(!ac){const C=window.AudioContext||window.webkitAudioContext;try{ac=new C({latencyHint:0})}catch(e){ac=new C({latencyHint:'interactive'})}master=ac.createGain();master.connect(ac.destination);side=ac.createOscillator();sideG=ac.createGain();sideG.gain.value=0;side.connect(sideG).connect(master);side.start()}
  if(ac.state==='suspended')ac.resume();master.gain.value=S.set.vol;side.frequency.value=S.set.tone;return ac}
function timing(c,s){const u=1.2/c;if(!s||s>=c)return{u,cg:3*u,wg:7*u};const ta=(60*c-37.2*s)/(s*c);return{u,cg:3*ta/19,wg:7*ta/19}}
let cur=null;
function stopPlay(){if(cur){try{cur.o.stop();cur.g.disconnect()}catch(e){}clearTimeout(cur.t);(cur.tt||[]).forEach(clearTimeout);cur.r(false);cur=null}}
function play(text,o={}){stopPlay();const a=A();const {u,cg,wg}=timing(o.wpm||S.set.wpm,o.eff||S.set.eff);
  const g=a.createGain();g.gain.value=0;const os=a.createOscillator();os.frequency.value=S.set.tone;os.connect(g).connect(master);
  let t=a.currentTime+.06;const r=.005,starts=[];let nt=true;
  for(const c of norm(text)){if(c===' '){t+=wg-cg;nt=true;continue}const p=MORSE[c];if(!p)continue;if(nt){starts.push(t);nt=false}
    for(const e of p){const d=e==='-'?3*u:u;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(1,t+r);g.gain.setValueAtTime(1,t+d-r);g.gain.linearRampToValueAtTime(0,t+d);t+=d+u}t+=cg-u}
  os.start();os.stop(t+.05);
  const tt=o.onTok?starts.map((st,k)=>setTimeout(()=>o.onTok(k),Math.max(0,(st-a.currentTime)*1000))):[];
  return new Promise(res=>{cur={o:os,g,r:res,tt,t:setTimeout(()=>{cur=null;res(true)},(t-a.currentTime)*1000)}})}
