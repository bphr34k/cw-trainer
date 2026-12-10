/* CW Trainer: decoder
   Turns key-down/up marks into characters; collects spacing stats in D.st. Output goes to D.sink(c). */
/* ---------- decoder ---------- */
const D={els:'',last:null,tc:0,tw:0,sink:null,since:false,dit:1200/S.set.kwpm,dah:3600/S.set.kwpm,st:null};
const ext=()=>S.set.mode==='S'||S.set.mode==='K';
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
  if(ext()){type=d<(D.dit+D.dah)/2?'.':'-';if(type==='.')D.dit=.8*D.dit+.2*d;else D.dah=.8*D.dah+.2*d;if(D.dah<1.8*D.dit)D.dah=1.8*D.dit;if(D.dah>4.5*D.dit)D.dit=D.dah/4.5;D.st[type==='.'?'dit':'dah'].push(d)}
  else type=d<2*u?'.':'-';
  D.els+=type;if(D.els.length>9)D.els='......';
  D.st.marks.push([t0,t1]);if(D.st.marks.length>400)D.st.marks.shift();
  D.last=t1;const now=performance.now();
  D.tc=setTimeout(fin,t1+2*unit()-now);D.tw=setTimeout(()=>emit(' '),t1+5*unit()-now)}
