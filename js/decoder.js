/* CW Trainer: decoder
   Turns key-down/up marks into characters; collects spacing stats in D.st. Output goes to D.sink(c). */
/* ---------- decoder ---------- */
const D={rec:[],els:'',last:null,tc:0,tw:0,sink:null,since:false,dit:1200/S.set.kwpm,dah:3600/S.set.kwpm,st:null};
const ext=()=>S.set.mode==='S'||S.set.mode==='K';
/* Straight/external keyer: estimate the dit length from the last 24 marks. Each candidate u (a mark, or a mark/3
   if it was a dah) is scored by how well every mark fits u or 3u, with each mark's error capped so one odd press
   (a held key, a stray Ctrl) can't skew it; a small pull toward the previous estimate breaks ties such as "EEEE"
   vs "TTTT". Re-fit on every mark, so the decoder can't get stuck calling everything a dit. */
function fitDit(r,prev){let bu=prev,be=Infinity;for(const c of r)for(const u of[c,c/3]){if(u<15)continue;let e=.15*Math.abs(Math.log(u/prev));
  for(const d of r)e+=Math.min(Math.abs(Math.log(d/u)),Math.abs(Math.log(d/(3*u))),.7);if(e<be){be=e;bu=u}}return bu}
const unit=()=>ext()?D.dit:1200/S.set.kwpm;
function resetStats(){D.st={char:[],word:[],dit:[],dah:[],marks:[],t:performance.now()}}
resetStats();
let stripTxt='';
function emit(c){if(c===' '){if(!D.since)return;D.since=false}else D.since=true;
  if(c!=='\b'){stripTxt=(stripTxt+c).slice(-80);$('#strip span').innerHTML=pretty(stripTxt)}
  D.sink&&D.sink(c)}
function fin(){if(!D.els)return;const e=D.els;D.els='';const c=/^\.{6,}$/.test(e)?'\b':(REV[e]||'#');
  if(D.pg!=null&&MORSE[c])hitG(c,D.pg>=2.5&&D.pg<=4.2);D.pg=null;emit(c)}
function mark(t0,t1){clearTimeout(D.tc);clearTimeout(D.tw);const u=unit();
  if(D.last!=null){const g=(t0-D.last)/u;
    if(!D.els){D.pg=null;if(g<20){if(g>=5)D.st.word.push(g);else{D.st.char.push(g);D.pg=g}}}}
  const d=(t1-t0);let type;
  if(ext()){if(d<2000){D.rec.push(d);if(D.rec.length>24)D.rec.shift()}if(D.rec.length>=4){D.dit=fitDit(D.rec,D.dit);D.dah=3*D.dit}
    type=d<2*D.dit?'.':'-';D.st[type==='.'?'dit':'dah'].push(d)}
  else type=d<2*u?'.':'-';
  D.els+=type;if(D.els.length>9)D.els='......';
  D.st.marks.push([t0,t1]);if(D.st.marks.length>400)D.st.marks.shift();
  D.last=t1;const now=performance.now();
  D.tc=setTimeout(fin,t1+2*unit()-now);D.tw=setTimeout(()=>emit(' '),t1+5*unit()-now)}
